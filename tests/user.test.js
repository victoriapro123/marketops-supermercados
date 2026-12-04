import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { userRepository as repo } from '../backend/src/repositories/user.repository.js';
import { userService as service } from '../backend/src/services/user.service.js';
import { checkPassword } from '../backend/src/lib/passwords.js';

test('Reglas del administrador con repositorio simulado', async () => {
    const actor = { _id: new ObjectId() };
    const branch = new ObjectId();
    const users = new Map();
    const original = { ...repo };
    repo.find = async id => users.get(String(id));
    repo.list = async () => [...users.values()];
    repo.branches = async () => [{ _id: branch, nombre: 'Centro' }];
    repo.save = async (id, values) => {
        if ([...users.values()].some(u => u.correo === values.correo && String(u._id) !== String(id))) throw { code: 11000 };
        id ||= new ObjectId(); users.set(String(id), { ...users.get(String(id)), ...values, _id: id }); return id;
    };
    repo.remove = async id => users.delete(String(id));
    const body = { nombre: 'Cuenta prueba', correo: ' PRUEBA@marketops.cl ', rol: 'encargado', sucursalId: String(branch), activo: true, contrasena: 'Una-clave-segura-2026' };
    try {
        const user = await service.save(null, body, actor);
        assert.equal(user.correo, 'prueba@marketops.cl');
        assert.equal(user.sucursalId, String(branch));
        assert.equal(user.passwordHash, undefined);
        assert.ok(await checkPassword(body.contrasena, users.get(user.id).passwordHash));
        await assert.rejects(service.save(null, body, actor), e => e.status === 409);
        for (const bad of [{ nombre: 'a' }, { correo: 'invalido' }, { rol: 'root' }, { activo: 'true' }, { contrasena: 'corta' }, { sucursalId: String(new ObjectId()) }])
            await assert.rejects(service.save(null, { ...body, ...bad }, actor), e => e.status === 400);
        const updated = await service.save(user.id, { ...body, rol: 'tecnico', contrasena: '' }, actor);
        assert.equal(updated.sucursalId, '');
        assert.ok(await checkPassword(body.contrasena, users.get(user.id).passwordHash));
        await service.save(user.id, { ...body, activo: false, contrasena: 'Otra-contrasena-2026' }, actor);
        assert.equal(users.get(user.id).activo, false);
        assert.ok(await checkPassword('Otra-contrasena-2026', users.get(user.id).passwordHash));
        const self = { _id: new ObjectId(user.id) };
        await assert.rejects(service.remove(user.id, self), e => e.status === 409);
        await assert.rejects(service.save(user.id, body, self), e => e.status === 409);
        assert.ok(!(await service.list())[0].passwordHash);
        await service.remove(user.id, actor);
        await assert.rejects(service.remove(user.id, actor), e => e.status === 404);
        await assert.rejects(service.remove('incorrecto', actor), e => e.status === 400);
    } finally { Object.assign(repo, original); }
});
