import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { equipmentController } from '../controllers/equipment.controller.js';
import { incidentController } from '../controllers/incident.controller.js';
import { requireSession, requireManager, requireCsrf } from '../middleware/auth.js';
import { database } from '../config/database.js';

export const api = Router();
api.get('/health', async (_req, res) => {
    const { db } = await database();
    await db.command({ ping: 1 });
    res.json({ estado: 'ok' });
});
api.post('/auth/login', authController.login);
api.get('/auth/me', requireSession, authController.me);
api.post('/auth/logout', requireSession, requireCsrf, authController.logout);
api.get('/equipos', requireSession, requireManager, equipmentController.list);
api.get('/incidencias', requireSession, requireManager, incidentController.list);
api.post('/incidencias', requireSession, requireManager, requireCsrf, incidentController.create);
