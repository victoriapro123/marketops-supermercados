import { equipmentRepository } from '../repositories/equipment.repository.js';

export const equipmentService = {
    async list(user) {
        const equipos = await equipmentRepository.list(user.sucursalId);
        return equipos.map((equipo) => ({
            id: equipo._id.toString(), nombre: equipo.nombre, tipo: equipo.tipo,
            estado: equipo.estado, sucursalId: equipo.sucursalId.toString()
        }));
    }
};
