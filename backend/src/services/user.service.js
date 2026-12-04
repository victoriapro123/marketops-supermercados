import { ObjectId } from 'mongodb';
import { userRepository as repo } from '../repositories/user.repository.js';
import { hashPassword } from '../lib/passwords.js';
import { AppError } from '../lib/errors.js';

function id(value) {
    if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw new AppError(400, 'Identificador inválido.');
    return new ObjectId(value);
}
function publicUser(user) {
    return { id: user._id.toString(), nombre: user.nombre, correo: user.correo,
        rol: user.rol, sucursalId: user.sucursalId?.toString() || '', activo: user.activo };
}
export const userService = {
    async list() { return (await repo.list()).map(publicUser); },
    async branches() { return (await repo.branches()).map(b => ({ id: b._id.toString(), nombre: b.nombre })); },
    async save(userId, body, actor) {
        const _id = userId ? id(userId) : null;
        if (_id && !await repo.find(_id)) throw new AppError(404, 'Usuario no encontrado.');
        // La cuenta propia debe modificarla otro administrador.
        if (_id?.equals(actor._id)) throw new AppError(409, 'Tu propia cuenta debe ser editada por otro administrador.');
        if (typeof body?.nombre !== 'string' || body.nombre.trim().length < 3 || body.nombre.trim().length > 80)
            throw new AppError(400, 'El nombre debe tener entre 3 y 80 caracteres.');
        if (typeof body.correo !== 'string' || body.correo.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.correo.trim()))
            throw new AppError(400, 'Ingresa un correo válido.');
        if (!['encargado', 'tecnico', 'administrador'].includes(body.rol)) throw new AppError(400, 'Selecciona un rol válido.');
        if (typeof body.activo !== 'boolean') throw new AppError(400, 'Indica si la cuenta está activa.');
        let sucursalId = null;
        if (body.rol === 'encargado') {
            sucursalId = id(body.sucursalId);
            if (!(await repo.branches()).some(b => b._id.equals(sucursalId))) throw new AppError(400, 'Selecciona una sucursal existente.');
        }
        const values = { nombre: body.nombre.trim(), correo: body.correo.trim().toLowerCase(),
            rol: body.rol, activo: body.activo, sucursalId };
        const password = body.contrasena;
        if (!_id || (password !== undefined && password !== '')) {
            if (typeof password !== 'string' || password.length < 12 || password.length > 128)
                throw new AppError(400, 'La contraseña debe tener entre 12 y 128 caracteres.');
            values.passwordHash = await hashPassword(password);
        }
        try {
            const savedId = await repo.save(_id, values);
            return publicUser(await repo.find(savedId));
        } catch (error) {
            if (error.code === 11000) throw new AppError(409, 'Este correo ya está registrado.');
            throw error;
        }
    },
    async remove(userId, actor) {
        const _id = id(userId);
        if (_id.equals(actor._id)) throw new AppError(409, 'No puedes eliminar tu propia cuenta.');
        if (!await repo.find(_id)) throw new AppError(404, 'Usuario no encontrado.');
        await repo.remove(_id);
    }
};
