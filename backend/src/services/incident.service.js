import { ObjectId } from 'mongodb';
import { incidentRepository } from '../repositories/incident.repository.js';
import { AppError } from '../lib/errors.js';
import { DateTime } from 'luxon';

function serialize(item) {
    return {
        id: item._id.toString(), equipoId: item.equipoId.toString(), equipoNombre: item.equipoNombre,
        descripcion: item.descripcion, estadoReportado: item.estadoReportado,
        fechaReporte: item.fechaReporte, fechaResolucion: item.fechaResolucion, estado: item.estado
    };
}

function dateBoundary(value, end) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new AppError(400, 'El filtro de fecha no es válido.');
    }
    let date = DateTime.fromISO(value, { zone: 'America/Santiago' }).startOf('day');
    if (!date.isValid || date.toISODate() !== value) {
        throw new AppError(400, 'El filtro de fecha no es válido.');
    }
    if (end) date = date.plus({ days: 1 });
    return date.toJSDate();
}

export const incidentService = {
    async list(user, query) {
        const filter = { sucursalId: user.sucursalId };
        if (query.estado && query.estado !== 'todas') {
            if (!['pendiente', 'resuelta'].includes(query.estado)) throw new AppError(400, 'Estado no válido.');
            filter.estado = query.estado;
        }
        if (query.desde || query.hasta) {
            filter.fechaReporte = {};
            if (query.desde) filter.fechaReporte.$gte = dateBoundary(query.desde, false);
            if (query.hasta) filter.fechaReporte.$lt = dateBoundary(query.hasta, true);
            if (filter.fechaReporte.$gte >= filter.fechaReporte.$lt) throw new AppError(400, 'Revisa el rango de fechas.');
        }
        const pagina = Number(query.pagina || 1);
        if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > 100000) throw new AppError(400, 'Página no válida.');
        const result = await incidentRepository.list(filter, pagina, 20);
        return { ...result, items: result.items.map(serialize) };
    },
    async create(user, body, key) {
        const fields = {};
        if (typeof body?.equipoId !== 'string' || !/^[a-f0-9]{24}$/i.test(body.equipoId)) fields.equipoId = 'Selecciona un equipo.';
        if (typeof body?.descripcion !== 'string' || body.descripcion.trim().length < 10 || body.descripcion.trim().length > 2000) {
            fields.descripcion = 'Describe la falla con entre 10 y 2000 caracteres.';
        }
        if (!['con falla', 'fuera de servicio'].includes(body?.estadoReportado)) fields.estadoReportado = 'Selecciona el estado del equipo.';
        if (Object.keys(fields).length) throw new AppError(400, 'Revisa los campos del reporte.', fields);
        if (typeof key !== 'string' || !/^[a-z0-9-]{16,80}$/i.test(key)) throw new AppError(400, 'La solicitud no es válida. Recarga la página.');
        const result = await incidentRepository.create({
            equipoId: new ObjectId(body.equipoId), descripcion: body.descripcion.trim(),
            estadoReportado: body.estadoReportado, sucursalId: user.sucursalId,
            creadoPor: user._id, claveSolicitud: key
        });
        return { item: serialize(result.item), created: result.created };
    }
};
