import { ObjectId } from 'mongodb';
import { database } from '../config/database.js';
import { AppError } from '../lib/errors.js';

function repeated(item, input) {
    if (!item.equipoId.equals(input.equipoId) || item.descripcion !== input.descripcion || item.estadoReportado !== input.estadoReportado) {
        throw new AppError(409, 'Esta solicitud ya se usó para otro reporte. Recarga la página.');
    }
    return { item, created: false };
}

export const incidentRepository = {
    async list(filter, page, limit) {
        const { db } = await database();
        const [items, total] = await Promise.all([
            db.collection('incidencias').find(filter).sort({ fechaReporte: -1, _id: -1 })
                .skip((page - 1) * limit).limit(limit).toArray(),
            db.collection('incidencias').countDocuments(filter)
        ]);
        return { items, total, pagina: page, limite: limit };
    },
    async create(input) {
        const { db, client } = await database();
        const request = { creadoPor: input.creadoPor, claveSolicitud: input.claveSolicitud };
        const existing = await db.collection('incidencias').findOne(request);
        if (existing) return repeated(existing, input);

        const session = client.startSession();
        try {
            return await session.withTransaction(async () => {
                const equipo = await db.collection('equipos').findOne({
                    _id: input.equipoId, sucursalId: input.sucursalId
                }, { session });
                if (!equipo) throw new AppError(404, 'El equipo no está disponible en tu sucursal.');
                const item = {
                    _id: new ObjectId(), ...input, equipoNombre: equipo.nombre,
                    fechaReporte: new Date(), fechaResolucion: null, estado: 'pendiente'
                };
                await db.collection('incidencias').insertOne(item, { session });
                // Un reporte de menor gravedad no reactiva un equipo fuera de servicio.
                const estado = equipo.estado === 'fuera de servicio' ? equipo.estado : input.estadoReportado;
                await db.collection('equipos').updateOne({ _id: equipo._id }, {
                    $set: { estado, actualizadoEn: item.fechaReporte }
                }, { session });
                return { item, created: true };
            });
        } catch (error) {
            if (error.code === 11000) {
                const item = await db.collection('incidencias').findOne(request);
                if (item) return repeated(item, input);
            }
            throw error;
        } finally {
            await session.endSession();
        }
    }
};
