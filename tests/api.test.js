import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { ObjectId } from 'mongodb';

// Base aislada: estas pruebas no alteran las cuentas de la demostración.
test('Administrador y permisos de los tres roles', async () => {
    const mongo = await MongoMemoryReplSet.create({ binary: { version: process.env.MONGOMS_VERSION || '8.0.17' }, replSet: { count: 1 } });
    process.env.MONGODB_URI = mongo.getUri();
    process.env.MONGODB_DB = 'marketops_test';
    const { seedDemo } = await import('../backend/scripts/seed-data.js');
    const { app } = await import('../backend/src/app.js');
    const { database, closeDatabase } = await import('../backend/src/config/database.js');
    const password = 'Prueba-local-2026!';
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api`;
    async function request(route, method = 'GET', body, auth, csrf = true) {
        const res = await fetch(base + route, { method, headers: {
            'Content-Type': 'application/json', ...(auth ? { Cookie: auth.cookie } : {}),
            ...(auth && csrf ? { 'X-CSRF-Token': auth.csrfToken } : {})
        }, body: body === undefined ? undefined : JSON.stringify(body) });
        return { status: res.status, data: res.status === 204 ? null : await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] };
    }
    async function login(correo, contrasena = password) {
        const r = await request('/auth/login', 'POST', { correo, contrasena });
        assert.equal(r.status, 200, correo);
        return { ...r.data, cookie: r.cookie };
    }
    try {
        await seedDemo(password);
        const { db } = await database();
        assert.equal((await request('/admin/usuarios')).status, 401);
        const admin = await login('admin@marketops.cl');
        const tecnico = await login('tecnico@marketops.cl');
        const encargado = await login('encargado.centro@marketops.cl');
        for (const auth of [tecnico, encargado]) {
            assert.equal((await request('/admin/usuarios', 'GET', undefined, auth)).status, 403);
            assert.equal((await request('/admin/usuarios', 'POST', {}, auth)).status, 403);
        }
        const users = await request('/admin/usuarios', 'GET', undefined, admin);
        assert.equal(users.data.items.length, 4);
        assert.ok(!JSON.stringify(users.data).includes('passwordHash'));
        const body = { nombre: 'Usuario Prueba', correo: 'prueba@marketops.cl', rol: 'encargado', sucursalId: '000000000000000000000001', activo: true, contrasena: password };
        assert.equal((await request('/admin/usuarios', 'POST', body, admin, false)).status, 403);
        for (const changes of [{ rol: 'otro' }, { nombre: ' ' }, { correo: 'invalido' }, { contrasena: '123' }, { sucursalId: '000000000000000000000099' }, { activo: 'true' }])
            assert.equal((await request('/admin/usuarios', 'POST', { ...body, ...changes }, admin)).status, 400);
        let r = await request('/admin/usuarios', 'POST', body, admin);
        assert.equal(r.status, 201);
        const id = r.data.item.id;
        const saved = await db.collection('usuarios').findOne({ _id: new ObjectId(id) });
        assert.ok(saved.passwordHash.startsWith('scrypt:'));
        assert.notEqual(saved.passwordHash, password);
        assert.equal((await request('/admin/usuarios', 'POST', { ...body, correo: 'PRUEBA@MARKETOPS.CL' }, admin)).status, 409);
        const user = await login(body.correo);
        r = await request('/equipos', 'GET', undefined, user);
        assert.equal(r.status, 200); assert.equal(r.data.items.length, 3);
        const update = { ...body, rol: 'tecnico', sucursalId: '', contrasena: '' };
        assert.equal((await request('/admin/usuarios/' + id, 'PUT', update, admin)).status, 200);
        assert.equal((await request('/auth/me', 'GET', undefined, user)).status, 401);
        let updated = await login(body.correo);
        assert.equal(updated.usuario.rol, 'tecnico'); assert.equal(updated.usuario.sucursal, null);
        assert.equal((await request('/tecnico/sucursales', 'GET', undefined, updated)).status, 200);
        assert.equal((await request('/admin/usuarios/' + id, 'PUT', { ...update, activo: false }, admin)).status, 200);
        assert.equal((await request('/auth/me', 'GET', undefined, updated)).status, 401);
        assert.equal((await request('/auth/login', 'POST', { correo: body.correo, contrasena: password })).status, 401);
        const newPassword = 'Nueva-clave-segura-2026';
        await request('/admin/usuarios/' + id, 'PUT', { ...update, contrasena: newPassword }, admin);
        assert.equal((await request('/auth/login', 'POST', { correo: body.correo, contrasena: password })).status, 401);
        updated = await login(body.correo, newPassword);
        assert.equal((await request('/admin/usuarios/' + admin.usuario.id, 'DELETE', {}, admin)).status, 409);
        assert.equal((await request('/admin/usuarios/' + admin.usuario.id, 'PUT', update, admin)).status, 409);
        assert.equal((await request('/admin/usuarios/invalido', 'DELETE', {}, admin)).status, 400);
        assert.equal((await request('/admin/usuarios/' + id, 'DELETE', {}, admin)).status, 204);
        assert.equal(await db.collection('usuarios').countDocuments({ _id: new ObjectId(id) }), 0);
        assert.equal((await request('/auth/me', 'GET', undefined, updated)).status, 401);
        assert.equal((await request('/admin/usuarios/' + id, 'DELETE', {}, admin)).status, 404);
        // Integración encargado -> incidencia -> técnico.
        r = await fetch(base + '/incidencias', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: encargado.cookie, 'X-CSRF-Token': encargado.csrfToken, 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ equipoId: '000000000000000000000201', descripcion: 'Falla registrada desde prueba de integración.', estadoReportado: 'con falla' }) });
        assert.equal(r.status, 201);
        const incident = (await r.json()).item;
        assert.equal((await request('/tecnico/incidencias/' + incident.id + '/resolver', 'PATCH', {}, tecnico)).status, 200);
        assert.equal((await request('/auth/logout', 'POST', {}, admin)).status, 204);
        assert.equal((await request('/admin/usuarios', 'GET', undefined, admin)).status, 401);
    } finally {
        await new Promise(resolve => server.close(resolve));
        await closeDatabase(); await mongo.stop();
    }
});
