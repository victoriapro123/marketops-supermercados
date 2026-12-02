import 'dotenv/config';
import { seedDemo } from './seed-data.js';
import { closeDatabase } from '../src/config/database.js';
try {
    await seedDemo();
    console.log('Datos de prueba cargados. Los documentos existentes se conservaron.');
} finally { await closeDatabase(); }
