import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { attachDatabasePool } from '@vercel/functions';

let connection;

export async function database() {
    if (!process.env.MONGODB_URI) {
        const error = new Error('La conexión a la base de datos no está configurada.');
        error.status = 503;
        throw error;
    }
    if (!connection) {
        const client = new MongoClient(process.env.MONGODB_URI, {
            maxPoolSize: 5,
            maxIdleTimeMS: 5000,
            serverSelectionTimeoutMS: 8000
        });
        if (process.env.VERCEL) attachDatabasePool(client);
        connection = client.connect().then(async () => {
            const db = client.db(process.env.MONGODB_DB || 'marketops');
            await Promise.all([
                db.collection('usuarios').createIndex({ correo: 1 }, { unique: true }),
                db.collection('sesiones').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
                db.collection('intentosLogin').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
                db.collection('equipos').createIndex({ sucursalId: 1, nombre: 1 }),
                db.collection('incidencias').createIndex({ sucursalId: 1, fechaReporte: -1 }),
                db.collection('incidencias').createIndex(
                    { creadoPor: 1, claveSolicitud: 1 }, { unique: true }
                )
            ]);
            return { db, client };
        }).catch(async (error) => {
            connection = undefined;
            await client.close();
            throw error;
        });
    }
    return connection;
}

export async function closeDatabase() {
    if (connection) {
        const { client } = await connection;
        await client.close();
        connection = undefined;
    }
}
