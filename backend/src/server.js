import { app } from './app.js';
import { database, closeDatabase } from './config/database.js';

await database();
const server = app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
    console.log(`MarketOps disponible en http://localhost:${server.address().port}`);
});
async function stop() {
    server.close(async () => { await closeDatabase(); process.exit(0); });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
