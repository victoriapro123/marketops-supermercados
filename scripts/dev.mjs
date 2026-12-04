import 'dotenv/config';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

let mongo;
if (!process.env.MONGODB_URI) {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    await mkdir('data/mongo', { recursive: true });
    mongo = await MongoMemoryReplSet.create({
        binary: { version: process.env.MONGOMS_VERSION || '8.0.17' },
        instanceOpts: [{ dbPath: `${process.cwd()}/data/mongo`, port: 27018 }],
        replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' }
    });
    process.env.MONGODB_URI = mongo.getUri('marketops');
    process.env.MONGODB_DB = 'marketops';
    console.log('MongoDB local iniciado. Los datos se guardan en data/mongo.');
}
await mkdir('tmp', { recursive: true });
let saved = {};
try { saved = JSON.parse(await readFile('tmp/acceso-local.json', 'utf8')); } catch {}
if (!process.env.DEMO_PASSWORD) process.env.DEMO_PASSWORD = saved.contrasena || randomBytes(18).toString('base64url');
await writeFile('tmp/acceso-local.json', JSON.stringify({
    correo: 'admin@marketops.cl', contrasena: process.env.DEMO_PASSWORD,
    mongodbUri: process.env.MONGODB_URI, database: process.env.MONGODB_DB || 'marketops'
}, null, 2));
const { seedDemo } = await import('../backend/scripts/seed-data.js');
const { closeDatabase } = await import('../backend/src/config/database.js');
await seedDemo();
await import('./build.mjs');
const { app } = await import('../backend/src/app.js');
const server = app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
    console.log(`MarketOps: http://localhost:${server.address().port}`);
    console.log('Acceso local guardado en tmp/acceso-local.json (no se publica).');
});
let stopping = false;
function stop() {
    if (stopping) return;
    stopping = true;
    server.close(async () => {
        await closeDatabase();
        if (mongo) await mongo.stop({ doCleanup: false });
        process.exit(0);
    });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
