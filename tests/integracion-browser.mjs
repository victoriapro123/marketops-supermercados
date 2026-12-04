import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { config } from 'dotenv';

const remote = Boolean(process.env.BASE_URL);
let mongo, server;
let base = process.env.BASE_URL;
let access;
if (remote) {
    config({ path: '.env.local', quiet: true });
    access = JSON.parse(await readFile(process.env.MARKETOPS_ACCESS_FILE || 'tmp/acceso-vercel.json', 'utf8'));
    process.env.MONGODB_DB ||= 'marketops';
} else {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    mongo = await MongoMemoryReplSet.create({ binary: { version: '8.0.17' }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
    process.env.MONGODB_URI = mongo.getUri('marketops_browser');
    process.env.MONGODB_DB = 'marketops_browser';
    process.env.NODE_ENV = 'test';
    process.env.SEED_DEMO = 'false';
    access = { correo: 'encargado.centro@marketops.cl', correoTecnico: 'tecnico@marketops.cl', correoAdmin: 'admin@marketops.cl', contrasena: randomUUID() };
    const { seedDemo } = await import('../backend/scripts/seed-data.js');
    await seedDemo(access.contrasena);
    const { app } = await import('../backend/src/app.js');
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
}
const { database, closeDatabase } = await import('../backend/src/config/database.js');
const { db } = await database();
const folder = `output/integracion-e3/${remote ? 'vercel' : 'local'}`;
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
const checks = [];
page.on('pageerror', e => errors.push(e.message));
page.on('dialog', dialog => dialog.accept());
let createdUser, createdIncident, originalEquipment;
const tag = randomUUID().slice(0, 8);
const userEmail = `cuenta.${tag}@marketops.test`;
const password = randomUUID();
async function login(email, expected, key = access.contrasena) {
    await page.goto(`${base}/index.html`);
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(key);
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/pages/${expected}\\.html`));
}
async function logout(selector) {
    if (await page.locator('#contenido').count()) {
        await expect(page.locator('#contenido')).toHaveAttribute('aria-busy', 'false');
    }
    await page.locator(selector).click();
    await expect(page).toHaveURL(/\/index\.html/);
}
async function capture(name) {
    await page.screenshot({ path: `${folder}/${name}.png`, fullPage: true });
}
try {
    for (const asset of ['/css/encargado.css', '/css/admin.css', '/css/tecnico.css', '/css/styles.css']) {
        const response = await fetch(base + asset);
        expect(response.status, asset).toBe(200);
        expect(response.headers.get('content-type'), asset).toMatch(/^text\/css/);
    }
    checks.push('Los estilos de los tres roles se publican con el tipo de contenido correcto');
    await page.goto(`${base}/pages/encargado.html`);
    await expect(page).toHaveURL(/index\.html/);
    await login(access.correoAdmin || 'admin@marketops.cl', 'admin');
    await expect(page.locator('#totalUsuarios')).not.toHaveText('—');
    await capture('01-administrador-escritorio');
    checks.push('Login real del administrador y listado desde MongoDB');
    await page.locator('#nombreUsuario').fill(`Cuenta Nueva ${tag}`);
    await page.locator('#correoUsuario').fill(userEmail);
    await page.locator('#rolUsuario').selectOption('encargado');
    await page.locator('#sucursalUsuario').selectOption('000000000000000000000001');
    await page.locator('#contrasenaUsuario').fill(password);
    const createUserResponse = page.waitForResponse(r => r.url().endsWith('/api/admin/usuarios') && r.request().method() === 'POST');
    await page.locator('#guardarUsuario').click();
    const createUser = await createUserResponse;
    expect(createUser.status()).toBe(201);
    createdUser = (await createUser.json()).item.id;
    expect(await db.collection('usuarios').countDocuments({ _id: new ObjectId(createdUser), correo: userEmail })).toBe(1);
    await page.reload();
    await expect(page.locator('#tablaUsuarios')).toContainText(userEmail);
    await page.locator('#buscarUsuario').fill(userEmail);
    await expect(page.locator('#tablaUsuarios tr')).toHaveCount(1);
    await page.locator('#tablaUsuarios .admin-edit').click();
    await page.locator('#nombreUsuario').fill(`Cuenta Actualizada ${tag}`);
    await page.locator('#guardarUsuario').click();
    await expect(page.locator('#mensaje')).toContainText('guardado correctamente');
    expect((await db.collection('usuarios').findOne({ _id: new ObjectId(createdUser) })).nombre).toBe(`Cuenta Actualizada ${tag}`);
    checks.push('Administrador crea y edita una cuenta; la recarga conserva los cambios en MongoDB');
    await page.locator('#tablaUsuarios .admin-delete').click();
    await expect(page.locator('#mensaje')).toHaveText('Usuario eliminado.');
    expect(await db.collection('usuarios').countDocuments({ _id: new ObjectId(createdUser) })).toBe(0);
    createdUser = undefined;
    checks.push('Administrador elimina la cuenta creada durante la prueba');
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await capture('02-administrador-movil');
    await page.setViewportSize({ width: 1440, height: 1000 });
    await logout('#cerrarSesion');

    await login(access.correo, 'encargado');
    await expect(page.locator('#totalEquipos')).not.toHaveText('—');
    await expect(page.locator('.sucursal')).toHaveText('Sucursal Centro');
    await capture('03-encargado-escritorio');
    await page.getByLabel('Estado', { exact: true }).selectOption('con falla');
    await expect(page.locator('#equipos')).toContainText('Balanza');
    await page.getByLabel('Estado', { exact: true }).selectOption('todos');
    await page.getByLabel('Buscar equipo').fill('Caja');
    await expect(page.locator('#equipos tr')).toHaveCount(1);
    await page.getByLabel('Buscar equipo').fill('');
    await page.getByRole('link', { name: 'Reportar falla de Caja 1', exact: true }).click();
    await expect(page.locator('#equipo')).toBeEnabled();
    await capture('04-reporte-escritorio');
    const equipmentId = new ObjectId('000000000000000000000201');
    originalEquipment = await db.collection('equipos').findOne({ _id: equipmentId });
    const description = `La caja no imprime los comprobantes de compra. Referencia ${tag}.`;
    await page.locator('#descripcion').fill(description);
    const createIncidentResponse = page.waitForResponse(r => r.url().includes('/api/incidencias') && r.request().method() === 'POST');
    await page.locator('#enviarReporte').click();
    const createIncident = await createIncidentResponse;
    expect(createIncident.status()).toBe(201);
    createdIncident = (await createIncident.json()).item.id;
    await expect(page.locator('#mensaje')).toHaveText('La falla fue registrada.');
    expect((await db.collection('incidencias').findOne({ _id: new ObjectId(createdIncident) })).descripcion).toBe(description);
    await page.getByRole('link', { name: 'Ver en el historial', exact: true }).click();
    await expect(page.locator('#incidencias')).toContainText(description);
    await page.reload();
    await expect(page.locator('#incidencias')).toContainText(description);
    await capture('05-historial-encargado-escritorio');
    checks.push('Encargado consulta, filtra y registra una falla; MongoDB e historial confirman la persistencia');
    for (const route of ['encargado', 'reporte-falla', 'historial-local']) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`${base}/pages/${route}.html`);
        await expect(page.locator('#contenido')).toHaveAttribute('aria-busy', 'false');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await capture(`movil-${route}`);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await logout('.cerrar-sesion');

    await login(access.correoTecnico || 'tecnico@marketops.cl', 'tecnico');
    await expect(page.locator('#sucursales tr')).toHaveCount(2);
    await capture('06-tecnico-escritorio');
    await page.locator('#filtroSucursal').selectOption('grave');
    await expect(page.locator('#sucursales')).toContainText('Sucursal Centro');
    await page.locator('#filtroSucursal').selectOption('todos');
    await page.locator('#sucursales tr').filter({ hasText: 'Sucursal Norte' }).getByRole('link', { name: 'Ver equipos' }).click();
    await expect(page.locator('#sucursal')).toHaveValue('000000000000000000000002');
    await expect(page.locator('#tablaEquipos')).toContainText('Caja Norte 1');
    await page.locator('#sucursal').selectOption('000000000000000000000001');
    const machine = page.getByLabel('Estado de Caja 1', { exact: true });
    await expect(machine).toBeVisible();
    await machine.selectOption('fuera de servicio');
    const stateResponse = page.waitForResponse(r => r.url().includes('/api/tecnico/equipos/') && r.request().method() === 'PATCH');
    await page.locator('#guardarEstados').click();
    expect((await stateResponse).status()).toBe(200);
    await expect(page.locator('#mensaje')).toContainText('Se actualizaron');
    expect((await db.collection('equipos').findOne({ _id: equipmentId })).estado).toBe('fuera de servicio');
    await capture('07-detalle-tecnico-escritorio');
    checks.push('Técnico filtra sucursales, abre Norte correctamente y guarda el estado de un equipo en MongoDB');
    await page.goto(`${base}/pages/historial-incidencias.html`);
    const row = page.locator('#incidencias tr').filter({ hasText: description });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Resolver', exact: true }).click();
    await expect(row).toContainText('Resuelta');
    const persisted = await db.collection('incidencias').findOne({ _id: new ObjectId(createdIncident) });
    expect(persisted.estado).toBe('resuelta');
    expect(persisted.fechaResolucion >= persisted.fechaReporte).toBe(true);
    await writeFile(`${folder}/persistencia-mongodb.json`, JSON.stringify({ incidencia: { id: createdIncident, equipo: persisted.equipoNombre, estado: persisted.estado, fechaReporte: persisted.fechaReporte, fechaResolucion: persisted.fechaResolucion }, cuentaCreadaEditadaEliminada: true }, null, 2));
    await capture('08-historial-tecnico-escritorio');
    checks.push('La incidencia del encargado llega al técnico, se resuelve y guarda una fecha válida en MongoDB');
    for (const route of ['tecnico', 'detalle-sucursal', 'historial-incidencias']) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`${base}/pages/${route}.html`);
        const ready = route === 'tecnico' ? '#sucursales tr' : route === 'detalle-sucursal' ? '#tablaEquipos tr' : '#incidencias tr';
        await expect(page.locator(ready).first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await capture(`movil-${route}`);
    }
    checks.push('Las siete vistas se comprobaron en escritorio y móvil de 390 px sin desbordar la página');
    await logout('.tech-signout');
    await login(access.correo, 'encargado');
    await page.goto(`${base}/pages/historial-local.html`);
    await expect(page.locator('#incidencias tr').filter({ hasText: description })).toContainText('Resuelta');
    await page.goto(`${base}/pages/admin.html`);
    await expect(page).toHaveURL(/\/pages\/encargado\.html/);
    await logout('.cerrar-sesion');
    checks.push('El encargado ve la resolución, no entra al administrador y el cierre de sesión funciona');
    expect(errors).toEqual([]);
    const result = { fecha: new Date().toISOString(), url: base, estado: 'aprobado', comprobaciones: checks, erroresJavaScript: errors };
    await writeFile(`${folder}/resultado.json`, JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ estado: 'aprobado', url: base, comprobaciones: checks.length, erroresJavaScript: errors }));
} finally {
    if (createdUser) {
        await db.collection('sesiones').deleteMany({ usuarioId: new ObjectId(createdUser) });
        await db.collection('usuarios').deleteOne({ _id: new ObjectId(createdUser), correo: userEmail });
    }
    if (createdIncident) await db.collection('incidencias').deleteOne({ _id: new ObjectId(createdIncident) });
    if (originalEquipment) {
        const update = { $set: { estado: originalEquipment.estado } };
        if (originalEquipment.actualizadoEn) update.$set.actualizadoEn = originalEquipment.actualizadoEn;
        else update.$unset = { actualizadoEn: '' };
        await db.collection('equipos').updateOne({ _id: originalEquipment._id }, update);
    }
    await context.close(); await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
    await closeDatabase(); if (mongo) await mongo.stop();
}
