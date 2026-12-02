import 'dotenv/config';
import { readFile } from 'node:fs/promises';
if (!process.env.MONGODB_URI) {
    const access = JSON.parse(await readFile('tmp/acceso-local.json', 'utf8'));
    process.env.MONGODB_URI = access.mongodbUri;
    process.env.MONGODB_DB = access.database;
}
const { database, closeDatabase } = await import('../backend/src/config/database.js');
try {
    const { db } = await database();
    const [equipos, incidencias] = await Promise.all([
        db.collection('equipos').find({}, { projection: { nombre: 1, estado: 1, sucursalId: 1 } }).sort({ nombre: 1 }).toArray(),
        db.collection('incidencias').find({}, { projection: { equipoNombre: 1, descripcion: 1, fechaReporte: 1, fechaResolucion: 1, estado: 1, sucursalId: 1 } }).sort({ fechaReporte: -1 }).limit(10).toArray()
    ]);
    console.log(JSON.stringify({ database: db.databaseName, equipos, incidencias }, null, 2));
} finally { await closeDatabase(); }
