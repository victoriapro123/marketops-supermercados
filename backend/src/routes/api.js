import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { equipmentController } from '../controllers/equipment.controller.js';
import { incidentController } from '../controllers/incident.controller.js';
import { requireSession, requireManager, requireCsrf } from '../middleware/auth.js';
import { database } from '../config/database.js';
import { technicianController } from '../controllers/technician.controller.js';
import { requireTechnician } from '../middleware/technician.js';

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

// Rutas del técnico.
api.get('/tecnico/sucursales', requireSession, requireTechnician, technicianController.branches);
api.get('/tecnico/sucursales/:sucursalId/equipos', requireSession, requireTechnician, technicianController.equipment);
api.patch('/tecnico/equipos/:equipoId/estado', requireSession, requireTechnician, requireCsrf, technicianController.changeState);
api.get('/tecnico/incidencias', requireSession, requireTechnician, technicianController.incidents);
api.patch('/tecnico/incidencias/:incidenciaId/resolver', requireSession, requireTechnician, requireCsrf, technicianController.resolve);

// Rutas del administrador.
import { userController } from '../controllers/user.controller.js';
import { AppError } from '../lib/errors.js';
const admin = Router();
admin.use(requireSession, (req, _res, next) => {
    if (req.auth.user.rol !== 'administrador') throw new AppError(403, 'Acceso exclusivo para administradores.');
    next();
});
admin.get('/usuarios', userController.list);
admin.get('/sucursales', userController.branches);
admin.post('/usuarios', requireCsrf, userController.create);
admin.put('/usuarios/:id', requireCsrf, userController.update);
admin.delete('/usuarios/:id', requireCsrf, userController.remove);
api.use('/admin', admin);
