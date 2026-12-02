import { chromium, expect } from '@playwright/test';
import { config } from 'dotenv';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { ObjectId } from 'mongodb';

config({ path: '.env.local', quiet: true });
process.env.MONGODB_DB ||= 'marketops';
const access = JSON.parse(await readFile('tmp/acceso-vercel.json', 'utf8'));
const base = process.env.BASE_URL || access.url;
const folder = path.resolve('output/entrega3-encargado/video');
await mkdir(folder, { recursive: true });
const { database, closeDatabase } = await import('../backend/src/config/database.js');
const { db } = await database();
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, recordVideo: { dir: folder, size: { width: 1280, height: 900 } } });
const page = await context.newPage();
const video = page.video();
const start = Date.now();
const hold = async (seconds) => {
    const remaining = seconds * 1000 - (Date.now() - start);
    if (remaining > 0) await new Promise(resolve => setTimeout(resolve, Math.min(remaining, 45000)));
};
const login = async (email) => {
    await page.goto(`${base}/index.html`);
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(access.contrasena);
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    await expect(page.locator('#totalEquipos')).not.toHaveText('—');
};
try {
    console.log('Grabando login en Vercel.');
    await page.goto(`${base}/index.html`);
    await hold(4);
    await page.getByLabel('Correo electrónico').pressSequentially(access.correo, { delay: 80 });
    await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    await expect(page.locator('#mensaje')).toContainText('incorrectos');
    await hold(15);
    await page.getByLabel('Contraseña', { exact: true }).fill(access.contrasena);
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    await expect(page.locator('#totalEquipos')).not.toHaveText('—');
    await hold(22);

    console.log('Grabando equipos, búsqueda y filtros.');
    await hold(27);
    await page.getByLabel('Estado', { exact: true }).selectOption('con falla');
    await hold(33);
    await page.getByLabel('Estado', { exact: true }).selectOption('todos');
    await page.getByLabel('Buscar equipo').pressSequentially('Caja', { delay: 180 });
    await hold(40);
    await page.getByLabel('Buscar equipo').fill('');
    await page.getByLabel('Ordenar por').selectOption('estado');
    await hold(47);

    console.log('Grabando registro de una incidencia real.');
    const equipoId = new ObjectId('000000000000000000000201');
    const before = await db.collection('equipos').findOne({ _id: equipoId });
    await page.getByRole('link', { name: 'Reportar falla de Caja 1', exact: true }).click();
    await expect(page.locator('#equipo')).toBeEnabled();
    await hold(51);
    await page.getByLabel('Descripción de la falla').fill(' '.repeat(12));
    await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
    await hold(56);
    await page.getByLabel('Descripción de la falla').fill('');
    await page.getByLabel('Descripción de la falla').pressSequentially('La caja no imprime el comprobante al finalizar una compra.', { delay: 110 });
    await hold(66);
    page.once('dialog', dialog => dialog.dismiss());
    await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
    await hold(75);
    const pending = page.waitForResponse(r => r.url().includes('/api/incidencias') && r.request().method() === 'POST');
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
    const response = await pending;
    expect(response.status()).toBe(201);
    const id = (await response.json()).item.id;
    await expect(page.locator('#mensaje')).toContainText('fue registrada');
    await hold(90);

    console.log('Grabando consulta directa a MongoDB Atlas.');
    const [incident, after] = await Promise.all([
        db.collection('incidencias').findOne({ _id: new ObjectId(id) }),
        db.collection('equipos').findOne({ _id: equipoId })
    ]);
    const evidence = {
        base: db.databaseName,
        consulta: { equipo: equipoId.toString(), incidencia: id },
        equipos: { nombre: after.nombre, estadoAntes: before.estado, estadoDespues: after.estado },
        incidencias: {
            _id: id, equipoNombre: incident.equipoNombre, descripcion: incident.descripcion,
            sucursalId: incident.sucursalId.toString(), fechaReporte: incident.fechaReporte,
            fechaResolucion: incident.fechaResolucion, estado: incident.estado
        }
    };
    await writeFile(`${folder}/consulta-mongodb.json`, JSON.stringify(evidence, null, 2));
    await page.goto(pathToFileURL(`${folder}/consulta-mongodb.json`).href);
    await page.addStyleTag({ content: 'body { font: 20px/1.55 monospace; margin: 36px; color: #202020; background: white; } pre { white-space: pre-wrap; overflow-wrap: anywhere; }' });
    await hold(120);

    console.log('Grabando historial y persistencia tras recarga.');
    await page.goto(`${base}/historial-local.html`);
    await expect(page.locator('#incidencias')).toContainText(incident.descripcion);
    await hold(130);
    await page.reload();
    await expect(page.locator('#incidencias')).toContainText(incident.descripcion);
    await hold(138);
    await page.getByLabel('Estado', { exact: true }).selectOption('resuelta');
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await expect(page.locator('#incidencias')).toContainText('Resuelta');
    await hold(148);
    await page.getByRole('button', { name: 'Limpiar', exact: true }).click();
    await hold(153);

    console.log('Grabando separación entre sucursales.');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/index\.html/);
    await login(access.correoNorte);
    await expect(page.locator('.sucursal')).toHaveText('Sucursal Norte');
    await hold(168);
    await page.getByRole('link', { name: 'Historial local', exact: true }).click();
    await expect(page.locator('#incidencias')).toContainText('No hay incidencias');
    await hold(178);

    console.log('Grabando cierre de sesión.');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/index\.html/);
    await hold(185);
    await page.goto(`${base}/historial-local.html`);
    await expect(page).toHaveURL(/index\.html/);
    await hold(195);
    await context.close();
    await video.saveAs(`${folder}/recorrido-original.webm`);
    await writeFile(`${folder}/grabacion.json`, JSON.stringify({ url: base, fecha: new Date().toISOString(), duracionMinimaSegundos: 195, incidencia: id, origen: 'Grabación de navegador y consulta directa con driver de MongoDB', narracion: 'Voz sintética opcional; sustituible por la explicación del integrante' }, null, 2));
    console.log('Grabación completada: recorrido-original.webm.');
} finally {
    await context.close().catch(() => {}); await browser.close(); await closeDatabase();
}
