import 'dotenv/config';
import { readFile } from 'node:fs/promises';
if (!process.env.MONGODB_URI) {
    const local = JSON.parse(await readFile('tmp/acceso-local.json', 'utf8'));
    process.env.MONGODB_URI = local.mongodbUri;
    process.env.MONGODB_DB = local.database;
}
const { database, closeDatabase } = await import('../backend/src/config/database.js');
try {
    const { db } = await database();
    const users = await db.collection('usuarios').find({}, { projection: { passwordHash: 0 } }).toArray();
    console.table(users.map(u => ({ id: String(u._id), nombre: u.nombre, correo: u.correo, rol: u.rol, activo: u.activo, sucursal: u.sucursalId?.toString() || '—' })));
} finally { await closeDatabase(); }
