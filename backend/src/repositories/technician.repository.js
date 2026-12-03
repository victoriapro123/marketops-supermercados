import { ObjectId } from 'mongodb';
import { database } from '../config/database.js';
import { AppError } from '../lib/errors.js';

const id = (value) => new ObjectId(value);

export const technicianRepository = {
    async branches() {
        const { db } = await database();
        const [branches, equipment] = await Promise.all([
            db.collection('sucursales').find({}).sort({ nombre: 1 }).toArray(),
            db.collection('equipos').find({}, { projection: { sucursalId: 1, estado: 1 } }).toArray()
        ]);
        return branches.map((branch) => {
            const machines = equipment.filter((item) => item.sucursalId?.equals(branch._id));
            return {
                id: branch._id.toString(), nombre: branch.nombre,
                cantidadEquipos: machines.length,
                problemas: machines.filter((item) => item.estado !== 'funcionando').length
            };
        });
    },

    async equipment(branchId) {
        const { db } = await database();
        const branch = await db.collection('sucursales').findOne({ _id: id(branchId) });
        if (!branch) throw new AppError(404, 'Sucursal no encontrada.');
        const equipment = await db.collection('equipos')
            .find({ sucursalId: branch._id }).sort({ nombre: 1 }).toArray();
        return {
            sucursal: { id: branch._id.toString(), nombre: branch.nombre },
            items: equipment.map((item) => ({
                id: item._id.toString(), nombre: item.nombre,
                tipo: item.tipo, estado: item.estado
            }))
        };
    },

    async changeEquipmentState(equipmentId, estado) {
        const { db } = await database();
        const updated = await db.collection('equipos').findOneAndUpdate(
            { _id: id(equipmentId) },
            { $set: { estado, actualizadoEn: new Date() } },
            { returnDocument: 'after' }
        );
        if (!updated) throw new AppError(404, 'Equipo no encontrado.');
        return { id: updated._id.toString(), nombre: updated.nombre, estado: updated.estado };
    },

    async incidents(filters) {
        const { db } = await database();
        const [items, branches] = await Promise.all([
            db.collection('incidencias').find(filters)
                .sort({ fechaReporte: -1, _id: -1 }).limit(300).toArray(),
            db.collection('sucursales').find({}, { projection: { nombre: 1 } }).toArray()
        ]);
        const names = new Map(branches.map((item) => [item._id.toString(), item.nombre]));
        return items.map((item) => ({
            id: item._id.toString(), equipoId: item.equipoId.toString(),
            equipoNombre: item.equipoNombre, descripcion: item.descripcion,
            sucursalId: item.sucursalId.toString(),
            sucursalNombre: names.get(item.sucursalId.toString()) || 'Sucursal',
            fechaReporte: item.fechaReporte, fechaResolucion: item.fechaResolucion,
            estado: item.estado
        }));
    },

    async resolveIncident(incidentId) {
        const { db, client } = await database();
        const session = client.startSession();
        try {
            return await session.withTransaction(async () => {
                const incident = await db.collection('incidencias')
                    .findOne({ _id: id(incidentId) }, { session });
                if (!incident) throw new AppError(404, 'Incidencia no encontrada.');
                if (incident.estado === 'resuelta') throw new AppError(409, 'Esta incidencia ya está resuelta.');
                const resolvedAt = new Date();
                if (resolvedAt < incident.fechaReporte) {
                    throw new AppError(409, 'La resolución no puede ser anterior al reporte.');
                }
                await db.collection('incidencias').updateOne(
                    { _id: incident._id },
                    { $set: { estado: 'resuelta', fechaResolucion: resolvedAt } }, { session }
                );
                // No marcar un equipo como operativo si sigue teniendo fallas pendientes.
                const open = await db.collection('incidencias').countDocuments({
                    equipoId: incident.equipoId, estado: 'pendiente'
                }, { session });
                if (open === 0) {
                    await db.collection('equipos').updateOne(
                        { _id: incident.equipoId },
                        { $set: { estado: 'funcionando', actualizadoEn: resolvedAt } }, { session }
                    );
                }
                return { id: incident._id.toString(), estado: 'resuelta', fechaResolucion: resolvedAt };
            });
        } finally {
            await session.endSession();
        }
    }
};
