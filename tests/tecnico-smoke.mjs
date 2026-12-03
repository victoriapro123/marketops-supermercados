// Prueba sin destruir datos: login, lecturas y re-guardar el mismo estado.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const { contrasena } = JSON.parse(await readFile('tmp/acceso-local.json', 'utf8'));
const root = process.env.BASE_URL || 'http://localhost:3000';
const request = (path, options = {}) => fetch(root + path, { ...options, headers: {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {})
} });

let response = await request('/api/auth/login', {
    method: 'POST', body: JSON.stringify({ correo: 'tecnico@marketops.cl', contrasena })
});
assert.equal(response.status, 200, 'Login del Técnico debe ser válido');
const cookie = response.headers.get('set-cookie').split(';')[0];
const login = await response.json();
assert.equal(login.usuario.rol, 'tecnico');
const secure = (route, options = {}) => request(route, {
    ...options, headers: { Cookie: cookie, ...(options.headers || {}) }
});

response = await secure('/api/tecnico/sucursales');
assert.equal(response.status, 200);
const branches = (await response.json()).items;
assert.ok(branches.length >= 1, 'Debe haber sucursales');

response = await secure(`/api/tecnico/sucursales/${branches[0].id}/equipos`);
assert.equal(response.status, 200);
const machines = (await response.json()).items;
assert.ok(machines.length >= 1, 'La sucursal debe tener equipos');

response = await secure('/api/tecnico/incidencias');
assert.equal(response.status, 200);
assert.ok(Array.isArray((await response.json()).items));

response = await secure(`/api/tecnico/equipos/${machines[0].id}/estado`, {
    method: 'PATCH', body: JSON.stringify({ estado: machines[0].estado })
});
assert.equal(response.status, 403, 'Sin CSRF no puede modificar');

response = await secure(`/api/tecnico/equipos/${machines[0].id}/estado`, {
    method: 'PATCH', body: JSON.stringify({ estado: machines[0].estado }),
    headers: { 'X-CSRF-Token': login.csrfToken }
});
assert.equal(response.status, 200, 'Actualización del equipo debe persistir');
assert.equal((await response.json()).item.estado, machines[0].estado);

response = await request('/api/tecnico/sucursales');
assert.equal(response.status, 401, 'Sin iniciar sesión no puede leer');
console.log('OK: login, sucursales, equipos, historial, autorización, CSRF y actualización en MongoDB.');
