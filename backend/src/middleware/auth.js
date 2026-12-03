import { authService } from '../services/auth.service.js';
import { AppError } from '../lib/errors.js';

export const cookieName = 'marketops.sid';
export const cookieOptions = () => ({
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict',
    path: '/', maxAge: 8 * 60 * 60 * 1000
});

export function sessionToken(req) {
    const pair = (req.headers.cookie || '').split(';').map((part) => part.trim())
        .find((part) => part.startsWith(`${cookieName}=`));
    return pair?.slice(cookieName.length + 1);
}

export async function requireSession(req, _res, next) {
    const { session, user } = await authService.authenticate(sessionToken(req));
    req.auth = { session, user };
    next();
}

export function requireManager(req, _res, next) {
    if (req.auth.user.rol !== 'encargado' || !req.auth.user.sucursalId) {
        throw new AppError(403, 'No tienes acceso a esta sección.');
    }
    next();
}

export function requireCsrf(req, _res, next) {
    if (req.get('X-CSRF-Token') !== req.auth.session.csrfToken) throw new AppError(403, 'La solicitud no es válida. Recarga la página.');
    next();
}

export function sameOrigin(req, _res, next) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (origin) {
        let host;
        try { host = new URL(origin).host; } catch { throw new AppError(403, 'Origen no permitido.'); }
        if (host !== req.get('host')) throw new AppError(403, 'Origen no permitido.');
    }
    if (!req.is('application/json')) throw new AppError(415, 'El contenido debe enviarse como JSON.');
    next();
}
