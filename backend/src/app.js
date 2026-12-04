import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { api } from './routes/api.js';
import { sameOrigin } from './middleware/auth.js';

export const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
app.use(helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null } },
    strictTransportSecurity: process.env.NODE_ENV === 'production' ? undefined : false
}));
app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api', sameOrigin, express.json({ limit: '16kb' }));
app.use('/api', async (_req, _res, next) => {
    if (process.env.SEED_DEMO === 'true') {
        const { ensureDemoSeed } = await import('../scripts/seed-data.js');
        await ensureDemoSeed();
    }
    next();
}, api);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));
const publicDir = fileURLToPath(new URL('../../', import.meta.url));
for (const name of ['encargado', 'reporte-falla', 'historial-local', 'tecnico', 'detalle-sucursal', 'historial-incidencias', 'admin', 'administrador']) {
    app.get(`/${name}.html`, (req, res) => {
        const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
        res.redirect(302, `/pages/${name === 'administrador' ? 'admin' : name}.html${query}`);
    });
}
app.use(express.static(path.join(publicDir, 'public'), { index: 'index.html', etag: false, maxAge: 0 }));
app.use((_req, res) => res.status(404).send('Página no encontrada.'));
app.use((error, _req, res, _next) => {
    const status = error.status || (error.name?.startsWith('Mongo') ? 503 : 500);
    if (status >= 500) console.error(`[${error.name || 'Error'}] No se pudo completar la operación.`);
    const message = status === 503 ? 'No se pudo conectar con el servicio. Inténtalo de nuevo.' :
        status >= 500 ? 'No se pudo completar la operación. Inténtalo de nuevo.' :
        error.type === 'entity.parse.failed' ? 'El contenido de la solicitud no es válido.' : error.message;
    res.status(status).json({ error: message, ...(error.fields ? { campos: error.fields } : {}) });
});

export default app;
