import { AppError } from '../lib/errors.js';

export function requireTechnician(req, _res, next) {
    if (req.auth.user.rol !== 'tecnico') {
        throw new AppError(403, 'Esta sección es exclusiva del técnico de soporte.');
    }
    next();
}
