import { ObjectId } from 'mongodb';
import { DateTime } from 'luxon';
import { AppError } from '../lib/errors.js';
import { technicianRepository as repo } from '../repositories/technician.repository.js';

function validId(value) {
    if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value) || !ObjectId.isValid(value)) {
        throw new AppError(400, 'Identificador no válido.');
    }
    return value;
}

function dateBound(value, end) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new AppError(400, 'Fecha no válida.');
    }
    const date = DateTime.fromISO(value, { zone: 'America/Santiago' });
    if (!date.isValid || date.toISODate() !== value) {
        throw new AppError(400, 'Fecha no válida.');
    }
    const localDay = date.startOf('day');
    return (end ? localDay.plus({ days: 1 }) : localDay).toJSDate();
}

export const technicianService = {
    branches: () => repo.branches(),
    equipment: (branchId) => repo.equipment(validId(branchId)),
    changeState: (equipmentId, body) => {
        validId(equipmentId);
        if (!['funcionando', 'con falla', 'fuera de servicio'].includes(body?.estado)) {
            throw new AppError(400, 'Debes seleccionar un estado válido.');
        }
        return repo.changeEquipmentState(equipmentId, body.estado);
    },
    incidents: (query) => {
        const filter = {};
        if (query.sucursalId && query.sucursalId !== 'todas') {
            filter.sucursalId = new ObjectId(validId(query.sucursalId));
        }
        if (query.fecha) {
            filter.fechaReporte = { $gte: dateBound(query.fecha, false), $lt: dateBound(query.fecha, true) };
        }
        return repo.incidents(filter);
    },
    resolve: (incidentId) => repo.resolveIncident(validId(incidentId))
};
