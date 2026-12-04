import { ObjectId } from 'mongodb';
import { database } from '../src/config/database.js';
import { hashPassword } from '../src/lib/passwords.js';

export const ids = {
    centro: new ObjectId('000000000000000000000001'), norte: new ObjectId('000000000000000000000002'),
    centroUser: new ObjectId('000000000000000000000101'), norteUser: new ObjectId('000000000000000000000102'),
    caja: new ObjectId('000000000000000000000201'), balanza: new ObjectId('000000000000000000000202'),
    impresora: new ObjectId('000000000000000000000203'), norteCaja: new ObjectId('000000000000000000000204')
};

export async function seedDemo(password = process.env.DEMO_PASSWORD) {
    if (!password || password.length < 12 || password.length > 128) throw new Error('DEMO_PASSWORD debe tener entre 12 y 128 caracteres.');
    const { db } = await database();
    const passwordHash = await hashPassword(password);
    const put = async (collection, items) => {
        for (const item of items) await db.collection(collection).updateOne({ _id: item._id }, { $setOnInsert: item }, { upsert: true });
    };
    await put('sucursales', [{ _id: ids.centro, nombre: 'Sucursal Centro' }, { _id: ids.norte, nombre: 'Sucursal Norte' }]);
    await put('usuarios', [
        { _id: ids.centroUser, nombre: 'Camila Soto', correo: 'encargado.centro@marketops.cl', rol: 'encargado', sucursalId: ids.centro, passwordHash, activo: true },
        { _id: ids.norteUser, nombre: 'Diego Rojas', correo: 'encargado.norte@marketops.cl', rol: 'encargado', sucursalId: ids.norte, passwordHash, activo: true }
    ]);
    await put('usuarios', [{
        _id: new ObjectId('000000000000000000000103'),
        nombre: 'Técnico de prueba', correo: 'tecnico@marketops.cl',
        rol: 'tecnico', sucursalId: null, passwordHash, activo: true
    }]);
    await put('usuarios', [{
        _id: new ObjectId('000000000000000000000104'), nombre: 'Administrador de prueba',
        correo: 'admin@marketops.cl', rol: 'administrador', sucursalId: null, passwordHash, activo: true
    }]);
    await put('equipos', [
        { _id: ids.caja, nombre: 'Caja 1', tipo: 'Caja', estado: 'funcionando', sucursalId: ids.centro },
        { _id: ids.balanza, nombre: 'Balanza 1', tipo: 'Balanza', estado: 'con falla', sucursalId: ids.centro },
        { _id: ids.impresora, nombre: 'Impresora 1', tipo: 'Impresora', estado: 'fuera de servicio', sucursalId: ids.centro },
        { _id: ids.norteCaja, nombre: 'Caja Norte 1', tipo: 'Caja', estado: 'funcionando', sucursalId: ids.norte }
    ]);
    await put('incidencias', [
        { _id: new ObjectId('000000000000000000000301'), equipoId: ids.balanza, equipoNombre: 'Balanza 1', sucursalId: ids.centro, creadoPor: ids.centroUser, descripcion: 'La balanza no enciende al conectar la alimentación.', estadoReportado: 'con falla', fechaReporte: new Date('2026-11-30T13:00:00Z'), fechaResolucion: null, estado: 'pendiente', claveSolicitud: 'seed-incidencia-301' },
        { _id: new ObjectId('000000000000000000000302'), equipoId: ids.caja, equipoNombre: 'Caja 1', sucursalId: ids.centro, creadoPor: ids.centroUser, descripcion: 'Error de conexión al imprimir el comprobante.', estadoReportado: 'con falla', fechaReporte: new Date('2026-11-28T12:00:00Z'), fechaResolucion: new Date('2026-11-29T15:30:00Z'), estado: 'resuelta', claveSolicitud: 'seed-incidencia-302' },
        { _id: new ObjectId('000000000000000000000303'), equipoId: ids.impresora, equipoNombre: 'Impresora 1', sucursalId: ids.centro, creadoPor: ids.centroUser, descripcion: 'Atasco persistente que impide imprimir comprobantes.', estadoReportado: 'fuera de servicio', fechaReporte: new Date('2026-12-01T14:20:00Z'), fechaResolucion: null, estado: 'pendiente', claveSolicitud: 'seed-incidencia-303' }
    ]);
}

let seeded;
export async function ensureDemoSeed() {
    if (!seeded) seeded = seedDemo().catch((error) => { seeded = undefined; throw error; });
    return seeded;
}
