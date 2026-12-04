// Comprueba la interfaz con respuestas simuladas; no sustituye la prueba de MongoDB.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { app } from '../backend/src/app.js';
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: process.env.CHROMIUM_PATH ? undefined : 'chrome', executablePath: process.env.CHROMIUM_PATH || undefined, headless: true });
const context = await browser.newContext({ serviceWorkers: 'block' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('dialog', dialog => dialog.accept());
let role = 'administrador';
let signedIn = true;
let users = [
    { id: '1', nombre: 'Administrador', correo: 'admin@marketops.cl', rol: 'administrador', sucursalId: '', activo: true },
    { id: '2', nombre: 'Camila Soto', correo: 'camila@marketops.cl', rol: 'encargado', sucursalId: 'centro', activo: true }
];
await context.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    let data = {};
    if (path === '/api/auth/logout') { signedIn = false; return route.fulfill({ status: 204 }); }
    if (!signedIn) return route.fulfill({ status: 401, json: { error: 'Inicia sesión.' } });
    if (path === '/api/auth/me') data = { usuario: { id: '1', nombre: 'Administrador', rol: role, sucursal: { id: 'centro', nombre: 'Centro' } }, csrfToken: 'test' };
    else if (path === '/api/admin/sucursales') data = { items: [{ id: 'centro', nombre: 'Centro' }] };
    else if (path === '/api/admin/usuarios' && method === 'GET') data = { items: users };
    else if (path === '/api/admin/usuarios' && method === 'POST') {
        const body = request.postDataJSON();
        if (users.some(u => u.correo === body.correo)) return route.fulfill({ status: 409, json: { error: 'Este correo ya está registrado.' } });
        const user = { ...body, id: '3' }; delete user.contrasena; users.push(user); data = { item: user };
    } else if (path.startsWith('/api/admin/usuarios/') && method === 'PUT') {
        const id = path.split('/').pop(); const user = { ...request.postDataJSON(), id }; users = users.map(u => u.id === id ? user : u); data = { item: user };
    } else if (path.startsWith('/api/admin/usuarios/') && method === 'DELETE') {
        users = users.filter(u => u.id !== path.split('/').pop()); return route.fulfill({ status: 204 });
    } else if (path === '/api/equipos') data = { items: [{ id: 'caja', nombre: 'Caja 1', tipo: 'Caja', estado: 'funcionando' }] };
    else if (path === '/api/incidencias') data = { items: [], total: 0, limite: 20 };
    else return route.fulfill({ status: 404, json: { error: 'Ruta no simulada' } });
    await route.fulfill({ json: data });
});
try {
    await page.goto(base + '/pages/admin.html');
    await page.waitForFunction(() => document.querySelector('#totalUsuarios').textContent === '2');
    await page.fill('#nombreUsuario', 'Usuario Navegador'); await page.fill('#correoUsuario', 'navegador@marketops.cl');
    await page.selectOption('#rolUsuario', 'encargado'); await page.selectOption('#sucursalUsuario', 'centro');
    await page.fill('#contrasenaUsuario', 'Clave-prueba-2026'); await page.click('#guardarUsuario');
    await page.waitForFunction(() => document.querySelector('#totalUsuarios').textContent === '3');
    await page.reload(); await page.waitForFunction(() => document.querySelector('#totalUsuarios').textContent === '3');
    await page.fill('#buscarUsuario', 'navegador');
    await page.locator('#tablaUsuarios .admin-edit').click();
    await page.selectOption('#rolUsuario', 'tecnico'); await page.click('#guardarUsuario');
    await page.waitForFunction(() => document.querySelector('#mensaje').textContent.includes('guardado'));
    await page.waitForFunction(() => document.querySelector('#tablaUsuarios').textContent.includes('Técnico'));
    await page.fill('#buscarUsuario', '');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Sin desborde horizontal en móvil');
    await page.screenshot({ path: 'tmp/admin-movil.png', fullPage: true });
    await page.setViewportSize({ width: 1365, height: 1000 });
    await page.screenshot({ path: 'tmp/admin-desktop.png', fullPage: true });
    await page.fill('#buscarUsuario', 'navegador'); await page.locator('#tablaUsuarios .admin-delete').click();
    await page.waitForFunction(() => document.querySelector('#totalUsuarios').textContent === '2');
    role = 'encargado';
    for (const name of ['encargado', 'reporte-falla', 'historial-local']) {
        await page.goto(base + '/pages/' + name + '.html');
        await page.waitForFunction(() => document.querySelector('#contenido').getAttribute('aria-busy') === 'false');
        assert.equal(await page.locator('#mensaje').textContent(), '');
    }
    role = 'administrador'; await page.goto(base + '/pages/admin.html');
    await page.waitForFunction(() => document.querySelector('#totalUsuarios').textContent === '2');
    await page.click('#cerrarSesion'); await page.waitForURL('**/index.html');
    assert.equal(await page.locator('#rol').count(), 0);
    assert.deepEqual(errors, []);
    console.log('OK: interfaz simulada, CRUD, recarga, filtros, móvil, cierre de sesión y vistas del encargado.');
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
