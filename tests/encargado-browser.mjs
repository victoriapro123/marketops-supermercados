import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { ObjectId } from 'mongodb';
import { config } from 'dotenv';

const production = Boolean(process.env.BASE_URL);
const access = JSON.parse(await readFile(production ? 'tmp/acceso-vercel.json' : 'tmp/acceso-local.json', 'utf8'));
if (production) config({ path: '.env.local', quiet: true });
else { process.env.MONGODB_URI = access.mongodbUri; process.env.MONGODB_DB = access.database; }
process.env.SEED_DEMO = 'false';
const { database, closeDatabase } = await import('../backend/src/config/database.js');
const { db } = await database();
let server;
let base = process.env.BASE_URL;
if (!base) {
    const { app } = await import('../backend/src/app.js');
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
}
const folder = `output/entrega3-encargado/evidencias/${production ? 'vercel' : 'local'}`;
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
const checks = [];
let createdId;
let originalEquipment;
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const login = async (email = access.correo) => {
    await page.goto(`${base}/index.html`);
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(access.contrasena);
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    await expect(page).toHaveURL(/encargado\.html/);
    await expect(page.locator('#totalEquipos')).not.toHaveText('—');
};
try {
    await page.goto(`${base}/encargado.html`);
    await expect(page).toHaveURL(/index\.html/);
    checks.push('Acceso directo sin sesión redirige al login');
    await page.screenshot({ path: `${folder}/01-login-escritorio.png`, fullPage: true });
    await page.getByLabel('Correo electrónico').fill(access.correo);
    await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    await expect(page.locator('#mensaje')).toContainText('Correo o contraseña incorrectos');
    await login();
    await expect(page.locator('.sucursal')).toHaveText('Sucursal Centro');
    await expect(page.locator('#equipos tr')).toHaveCount(3);
    await page.screenshot({ path: `${folder}/02-equipos-escritorio.png`, fullPage: true });
    checks.push('Login real y equipos de la sucursal asignada');
    await page.getByLabel('Estado', { exact: true }).selectOption('con falla');
    await expect(page.locator('#equipos tr')).toHaveCount(1);
    await page.getByLabel('Buscar equipo').fill('no existe');
    await expect(page.locator('#equipos')).toContainText('No hay equipos');
    await page.getByLabel('Buscar equipo').fill('');
    await page.getByLabel('Estado', { exact: true }).selectOption('todos');
    checks.push('Búsqueda, filtro y estado sin resultados');
    await page.getByRole('link', { name: 'Reportar falla de Caja 1', exact: true }).click();
    await expect(page.locator('#equipo')).toHaveValue('000000000000000000000201');
    await page.getByLabel('Descripción de la falla').fill(' '.repeat(12));
    await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
    await expect(page.locator('#descripcion')).toHaveJSProperty('validationMessage', 'Describe la falla con al menos 10 caracteres.');
    await page.getByLabel('Descripción de la falla').fill('La caja muestra un error al imprimir el comprobante de compra.');
    page.once('dialog', dialog => dialog.dismiss());
    await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
    await expect(page.locator('#descripcion')).not.toHaveValue('');
    checks.push('Validación de descripción y cancelación de confirmación');
    await page.screenshot({ path: `${folder}/03-reporte-escritorio.png`, fullPage: true });
    originalEquipment = await db.collection('equipos').findOne({ _id: new ObjectId('000000000000000000000201') });
    const responsePromise = page.waitForResponse(r => r.url().includes('/api/incidencias') && r.request().method() === 'POST');
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(201);
    createdId = (await response.json()).item.id;
    await expect(page.locator('#mensaje')).toHaveText('La falla fue registrada.');
    const persisted = await db.collection('incidencias').findOne({ _id: new ObjectId(createdId) });
    expect(persisted.descripcion).toBe('La caja muestra un error al imprimir el comprobante de compra.');
    expect(persisted.sucursalId.toString()).toBe('000000000000000000000001');
    expect((await db.collection('equipos').findOne({ _id: originalEquipment._id })).estado).toBe('con falla');
    await writeFile(`${folder}/persistencia-mongodb.json`, JSON.stringify({
        database: db.databaseName, incidencia: {
            id: createdId, equipoId: persisted.equipoId.toString(), descripcion: persisted.descripcion,
            fechaReporte: persisted.fechaReporte, fechaResolucion: persisted.fechaResolucion,
            sucursalId: persisted.sucursalId.toString(), estado: persisted.estado
        }, equipo: { nombre: originalEquipment.nombre, estadoAntes: originalEquipment.estado, estadoDespues: 'con falla' }
    }, null, 2));
    checks.push('Navegador → POST API → incidencia y estado verificados directamente en MongoDB');
    await page.getByRole('link', { name: 'Ver en el historial', exact: true }).click();
    await expect(page.locator('#incidencias')).toContainText(persisted.descripcion);
    await page.reload();
    await expect(page.locator('#incidencias')).toContainText(persisted.descripcion);
    checks.push('Persistencia tras recargar y navegación al historial');
    await page.screenshot({ path: `${folder}/04-historial-escritorio.png`, fullPage: true });
    await page.getByLabel('Estado', { exact: true }).selectOption('resuelta');
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await expect(page.locator('#incidencias tr')).toHaveCount(1);
    await expect(page.locator('#incidencias')).toContainText('Resuelta');
    checks.push('Historial con fecha de resolución y filtro de estado');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/index\.html/);
    await login('encargado.norte@marketops.cl');
    await expect(page.locator('.sucursal')).toHaveText('Sucursal Norte');
    await expect(page.locator('#equipos tr')).toHaveCount(1);
    await expect(page.locator('#equipos')).not.toContainText('Balanza');
    await page.getByRole('link', { name: 'Historial local', exact: true }).click();
    await expect(page.locator('#incidencias')).toContainText('No hay incidencias');
    checks.push('Segundo encargado no puede ver equipos ni incidencias de Centro');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/index\.html/);
    await login();
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [name, route, ready] of [['05-equipos-movil','encargado.html','#totalEquipos'],['06-reporte-movil','reporte-falla.html','#equipo:not([disabled])'],['07-historial-movil','historial-local.html','#cantidad']]) {
        await page.goto(`${base}/${route}`);
        await expect(page.locator(ready)).toBeVisible();
        if (route === 'historial-local.html') await expect(page.locator('#cantidad')).not.toHaveText('');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.screenshot({ path: `${folder}/${name}.png`, fullPage: true });
    }
    checks.push('Tres vistas verificadas en móvil de 390 px sin desbordamiento de página');
    await page.goto(`${base}/reporte-falla.html`);
    await expect(page.locator('#equipo')).toBeEnabled();
    await page.getByLabel('Equipo', { exact: true }).selectOption('000000000000000000000201');
    await page.getByLabel('Descripción de la falla').fill('El equipo no permite imprimir después de seleccionar el medio de pago.');
    await page.route('**/api/incidencias', route => route.abort());
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
    await expect(page.locator('#mensaje')).toContainText('No se pudo conectar');
    await expect(page.locator('#descripcion')).not.toHaveValue('');
    await page.unroute('**/api/incidencias');
    checks.push('Un fallo de red conserva el reporte y permite reintentar');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/index\.html/);
    await page.goto(`${base}/historial-local.html`);
    await expect(page).toHaveURL(/index\.html/);
    expect(errors).toEqual([]);
    checks.push('Logout y acceso posterior bloqueado; sin errores JavaScript');
    await writeFile(`${folder}/resultado.json`, JSON.stringify({ fecha: new Date().toISOString(), url: base, estado: 'aprobado', comprobaciones: checks, erroresJavaScript: errors }, null, 2));
    console.log(JSON.stringify({ estado: 'aprobado', url: base, comprobaciones: checks.length, capturas: 7, erroresJavaScript: errors }, null, 2));
} finally {
    // Limpiar solamente el documento creado por esta prueba en los datos ficticios.
    if (createdId) {
        await db.collection('incidencias').deleteOne({ _id: new ObjectId(createdId) });
        if (originalEquipment) await db.collection('equipos').updateOne({ _id: originalEquipment._id }, { $set: { estado: originalEquipment.estado } });
    }
    await context.close(); await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
    await closeDatabase();
}
