import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

let mongo, server, base, db, app, closeDatabase, ids;
const password = 'Pruebas-MarketOps-2026!';
before(async () => {
    mongo = await MongoMemoryReplSet.create({ binary: { version: '8.0.17' }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
    process.env.MONGODB_URI = mongo.getUri('marketops_test');
    process.env.MONGODB_DB = 'marketops_test';
    process.env.NODE_ENV = 'test';
    process.env.SEED_DEMO = 'false';
    const config = await import('../backend/src/config/database.js');
    closeDatabase = config.closeDatabase;
    db = (await config.database()).db;
    const seed = await import('../backend/scripts/seed-data.js');
    ids = seed.ids;
    await seed.seedDemo(password);
    app = (await import('../backend/src/app.js')).app;
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    if (closeDatabase) await closeDatabase();
    if (mongo) await mongo.stop();
});
async function call(path, { method = 'GET', body, session, csrf = true, headers = {} } = {}) {
    const response = await fetch(`${base}${path}`, {
        method, headers: {
            'Content-Type': 'application/json',
            ...(session ? { Cookie: session.cookie } : {}),
            ...(csrf && session ? { 'X-CSRF-Token': session.csrfToken } : {}), ...headers
        }, ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const data = await response.json().catch(() => null);
    return { response, status: response.status, data };
}
async function login(correo = 'encargado.centro@marketops.cl') {
    const result = await call('/api/auth/login', { method: 'POST', body: { correo, contrasena: password } });
    assert.equal(result.status, 200);
    return { ...result.data, cookie: result.response.headers.get('set-cookie').split(';')[0] };
}
const report = (extra = {}) => ({ equipoId: ids.caja.toString(), descripcion: 'La caja deja de imprimir al registrar una compra.', estadoReportado: 'con falla', ...extra });

test('salud confirma MongoDB y no expone configuracion', async () => {
    const r = await call('/api/health'); assert.equal(r.status, 200); assert.deepEqual(r.data, { estado: 'ok' });
});
test('login rechaza credenciales incorrectas e inyeccion de objetos', async () => {
    assert.equal((await call('/api/auth/login', { method: 'POST', body: { correo: { $ne: null }, contrasena: password } })).status, 400);
    const r = await call('/api/auth/login', { method: 'POST', body: { correo: 'encargado.centro@marketops.cl', contrasena: 'incorrecta' } });
    assert.equal(r.status, 401); assert.equal(r.response.headers.get('set-cookie'), null);
});
test('la cookie es HttpOnly y el perfil no publica hash ni permite elegir otro rol', async () => {
    const r = await call('/api/auth/login', { method: 'POST', body: { correo: 'ENCARGADO.CENTRO@marketops.cl', contrasena: password, rol: 'administrador' } });
    assert.equal(r.status, 200); assert.match(r.response.headers.get('set-cookie'), /HttpOnly/); assert.match(r.response.headers.get('set-cookie'), /SameSite=Strict/);
    assert.equal(r.data.usuario.rol, 'encargado'); assert.equal(r.data.usuario.passwordHash, undefined);
});
test('consulta y escritura requieren sesion', async () => {
    for (const route of ['/api/auth/me', '/api/equipos', '/api/incidencias']) assert.equal((await call(route)).status, 401);
    assert.equal((await call('/api/incidencias', { method: 'POST', body: report() })).status, 401);
});
test('filtros manipulados nunca amplian la sucursal del encargado', async () => {
    const centro = await login(); const norte = await login('encargado.norte@marketops.cl');
    const a = await call(`/api/equipos?sucursalId=${ids.norte}`, { session: centro });
    assert.equal(a.data.items.length, 3); assert.ok(a.data.items.every(e => e.sucursalId === ids.centro.toString()));
    const b = await call(`/api/equipos?sucursalId=${ids.centro}`, { session: norte });
    assert.equal(b.data.items.length, 1); assert.equal(b.data.items[0].nombre, 'Caja Norte 1');
    assert.equal((await call('/api/incidencias', { session: norte })).data.total, 0);
});
test('reporte a otro local devuelve 404 sin modificar equipo ni historial', async () => {
    const session = await login(); const before = await db.collection('incidencias').countDocuments();
    const r = await call('/api/incidencias', { method: 'POST', session, body: report({ equipoId: ids.norteCaja.toString(), sucursalId: ids.centro.toString() }), headers: { 'Idempotency-Key': randomUUID() } });
    assert.equal(r.status, 404); assert.equal(await db.collection('incidencias').countDocuments(), before);
    assert.equal((await db.collection('equipos').findOne({ _id: ids.norteCaja })).estado, 'funcionando');
});
test('validacion rechaza vacios, IDs falsos y el estado funcionando', async () => {
    const session = await login();
    for (const body of [report({ descripcion: '          ' }), report({ equipoId: 'falso' }), report({ estadoReportado: 'funcionando' }), report({ descripcion: 'a'.repeat(2001) })]) {
        assert.equal((await call('/api/incidencias', { method: 'POST', session, body, headers: { 'Idempotency-Key': randomUUID() } })).status, 400);
    }
});
test('CSRF y origen ajeno no pueden crear reportes', async () => {
    const session = await login();
    assert.equal((await call('/api/incidencias', { method: 'POST', session, csrf: false, body: report() })).status, 403);
    assert.equal((await call('/api/incidencias', { method: 'POST', session, body: report(), headers: { Origin: 'https://sitio-ajeno.test' } })).status, 403);
});
test('otro rol no puede usar las rutas exclusivas del encargado', async () => {
    const manager = await db.collection('usuarios').findOne({ _id: ids.centroUser });
    const { _id, ...fields } = manager;
    await db.collection('usuarios').insertOne({ ...fields, correo: 'tecnico@marketops.test', rol: 'tecnico', sucursalId: null });
    const session = await login('tecnico@marketops.test');
    assert.equal((await call('/api/equipos', { session })).status, 403);
    assert.equal((await call('/api/incidencias', { method: 'POST', session, body: report() })).status, 403);
});
test('crear persiste incidencia y estado; reintentar no duplica ni permite cambiar el contenido', async () => {
    const session = await login(); const key = randomUUID(); const before = await db.collection('incidencias').countDocuments();
    const options = { method: 'POST', session, body: report(), headers: { 'Idempotency-Key': key } };
    const created = await call('/api/incidencias', options); assert.equal(created.status, 201);
    const again = await call('/api/incidencias', options); assert.equal(again.status, 200); assert.equal(again.data.item.id, created.data.item.id);
    assert.equal((await call('/api/incidencias', { ...options, body: report({ descripcion: 'Otro reporte con una descripcion diferente.' }) })).status, 409);
    assert.equal(await db.collection('incidencias').countDocuments(), before + 1);
    assert.equal((await db.collection('equipos').findOne({ _id: ids.caja })).estado, 'con falla');
    const item = await db.collection('incidencias').findOne({ claveSolicitud: key });
    assert.ok(item.fechaReporte instanceof Date); assert.equal(item.fechaResolucion, null); assert.ok(item.creadoPor.equals(ids.centroUser));
});
test('dos envios simultaneos con la misma clave producen una sola incidencia', async () => {
    const session = await login(); const key = randomUUID();
    const results = await Promise.all([1, 2].map(() => call('/api/incidencias', { method: 'POST', session, body: report(), headers: { 'Idempotency-Key': key } })));
    assert.ok(results.every(r => [200, 201].includes(r.status)));
    assert.equal(await db.collection('incidencias').countDocuments({ claveSolicitud: key }), 1);
});
test('una falla al persistir revierte el cambio de estado del equipo', async () => {
    const session = await login();
    await db.command({ collMod: 'incidencias', validator: { descripcion: { $ne: 'PRUEBA_DE_ROLLBACK' } }, validationLevel: 'strict' });
    try {
        const r = await call('/api/incidencias', { method: 'POST', session, body: report({ descripcion: 'PRUEBA_DE_ROLLBACK', estadoReportado: 'fuera de servicio' }), headers: { 'Idempotency-Key': randomUUID() } });
        assert.equal(r.status, 503);
        assert.equal((await db.collection('equipos').findOne({ _id: ids.caja })).estado, 'con falla');
        assert.equal(await db.collection('incidencias').countDocuments({ descripcion: 'PRUEBA_DE_ROLLBACK' }), 0);
    } finally { await db.command({ collMod: 'incidencias', validator: {} }); }
});
test('un reporte leve no reactiva un equipo fuera de servicio', async () => {
    const session = await login();
    const r = await call('/api/incidencias', { method: 'POST', session, body: report({ equipoId: ids.impresora.toString() }), headers: { 'Idempotency-Key': randomUUID() } });
    assert.equal(r.status, 201); assert.equal((await db.collection('equipos').findOne({ _id: ids.impresora })).estado, 'fuera de servicio');
});
test('historial filtra estados y fechas chilenas y rechaza rangos invalidos', async () => {
    const session = await login();
    const r = await call('/api/incidencias?estado=resuelta&desde=2026-11-28&hasta=2026-11-28', { session });
    assert.equal(r.status, 200); assert.equal(r.data.total, 1); assert.ok(r.data.items[0].fechaResolucion);
    for (const query of ['desde=2026-02-30', 'desde=2026-12-02&hasta=2026-11-01', 'pagina=-1', 'estado=inventado', 'pagina[$ne]=1']) {
        const result = await call(`/api/incidencias?${query}`, { session });
        if (query.startsWith('pagina[')) assert.equal(result.status, 200); else assert.equal(result.status, 400);
    }
});
test('cerrar sesion revoca el token anterior en MongoDB', async () => {
    const session = await login();
    assert.equal((await call('/api/auth/logout', { method: 'POST', session, body: {} })).status, 204);
    assert.equal((await call('/api/auth/me', { session })).status, 401);
});
test('sesiones vencidas y usuarios desactivados pierden acceso inmediatamente', async () => {
    const session = await login();
    await db.collection('usuarios').updateOne({ _id: ids.centroUser }, { $set: { activo: false } });
    assert.equal((await call('/api/equipos', { session })).status, 401);
    await db.collection('usuarios').updateOne({ _id: ids.centroUser }, { $set: { activo: true } });
    const expired = await login();
    await db.collection('sesiones').updateMany({ usuarioId: ids.centroUser }, { $set: { expiresAt: new Date(0) } });
    assert.equal((await call('/api/auth/me', { session: expired })).status, 401);
});
test('no se publican fuentes ni secretos; las vistas integradas se sirven desde pages', async () => {
    const home = await fetch(base); assert.equal(home.status, 200); assert.match(await home.text(), /Iniciar sesión/);
    for (const path of ['/.env.local', '/backend/src/config/database.js', '/package.json']) assert.equal((await fetch(base + path)).status, 404);
    for (const path of ['/pages/encargado.html', '/pages/tecnico.html', '/pages/admin.html']) assert.equal((await fetch(base + path)).status, 200);
});
test('repetir la carga inicial no borra reportes ni restablece estados', async () => {
    const before = await db.collection('incidencias').countDocuments();
    const { seedDemo } = await import('../backend/scripts/seed-data.js');
    await seedDemo(password);
    assert.equal(await db.collection('incidencias').countDocuments(), before);
    assert.equal((await db.collection('equipos').findOne({ _id: ids.caja })).estado, 'con falla');
});
