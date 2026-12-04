import { database } from '../config/database.js';

export const userRepository = {
    async list() {
        const { db } = await database();
        return db.collection('usuarios').find({}, { projection: { passwordHash: 0 } }).sort({ nombre: 1 }).toArray();
    },
    async branches() {
        const { db } = await database();
        return db.collection('sucursales').find({}).sort({ nombre: 1 }).toArray();
    },
    async find(_id) {
        const { db } = await database();
        return db.collection('usuarios').findOne({ _id });
    },
    async save(_id, values) {
        const { db } = await database();
        if (_id) {
            await db.collection('usuarios').updateOne({ _id }, { $set: values });
            // Cerrar las sesiones de la cuenta editada.
            await db.collection('sesiones').deleteMany({ usuarioId: _id });
            return _id;
        }
        return (await db.collection('usuarios').insertOne(values)).insertedId;
    },
    async remove(_id) {
        const { db } = await database();
        await db.collection('usuarios').deleteOne({ _id });
        await db.collection('sesiones').deleteMany({ usuarioId: _id });
    }
};
