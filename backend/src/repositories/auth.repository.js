import { database } from '../config/database.js';

export const authRepository = {
    async userByEmail(correo) {
        const { db } = await database();
        return db.collection('usuarios').findOne({ correo, activo: true });
    },
    async userById(_id) {
        const { db } = await database();
        return db.collection('usuarios').findOne({ _id, activo: true });
    },
    async branch(_id) {
        const { db } = await database();
        return db.collection('sucursales').findOne({ _id });
    },
    async createSession(session) {
        const { db } = await database();
        await db.collection('sesiones').insertOne(session);
    },
    async session(_id) {
        const { db } = await database();
        return db.collection('sesiones').findOne({ _id, expiresAt: { $gt: new Date() } });
    },
    async removeSession(_id) {
        const { db } = await database();
        await db.collection('sesiones').deleteOne({ _id });
    },
    async attempt(_id) {
        const { db } = await database();
        return db.collection('intentosLogin').findOne({ _id, expiresAt: { $gt: new Date() } });
    },
    async recordFailure(_id) {
        const { db } = await database();
        const now = new Date();
        await db.collection('intentosLogin').deleteOne({ _id, expiresAt: { $lte: now } });
        await db.collection('intentosLogin').updateOne({ _id }, {
            $inc: { cantidad: 1 },
            $setOnInsert: { expiresAt: new Date(now.getTime() + 15 * 60 * 1000) }
        }, { upsert: true });
    },
    async clearFailures(_id) {
        const { db } = await database();
        await db.collection('intentosLogin').deleteOne({ _id });
    }
};
