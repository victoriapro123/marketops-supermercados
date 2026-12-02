import { database } from '../config/database.js';

export const equipmentRepository = {
    async list(sucursalId) {
        const { db } = await database();
        return db.collection('equipos').find({ sucursalId })
            .sort({ nombre: 1 }).toArray();
    }
};
