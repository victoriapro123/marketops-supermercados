import { authRepository as repo } from '../repositories/auth.repository.js';
import { AppError } from '../lib/errors.js';
import { checkPassword, hashPassword, randomToken, tokenHash } from '../lib/passwords.js';

const dummyHash = hashPassword(randomToken());

function validateCredentials(body) {
    if (typeof body?.correo !== 'string' || typeof body?.contrasena !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.correo.trim()) ||
        body.correo.length > 254 || body.contrasena.length < 1 || body.contrasena.length > 128) {
        throw new AppError(400, 'Ingresa un correo válido y tu contraseña.');
    }
    return { correo: body.correo.trim().toLowerCase(), contrasena: body.contrasena };
}

export const authService = {
    async profile(user) {
        const branch = user.sucursalId ? await repo.branch(user.sucursalId) : null;
        return {
            id: user._id.toString(), nombre: user.nombre, correo: user.correo, rol: user.rol,
            sucursal: branch ? { id: branch._id.toString(), nombre: branch.nombre } : null
        };
    },
    async login(body, ip, previousToken) {
        const { correo, contrasena } = validateCredentials(body);
        const accountKey = tokenHash(correo);
        const ipKey = tokenHash(`ip:${ip}`);
        const [accountAttempts, ipAttempts] = await Promise.all([repo.attempt(accountKey), repo.attempt(ipKey)]);
        if (accountAttempts?.cantidad >= 10 || ipAttempts?.cantidad >= 50) {
            throw new AppError(429, 'Demasiados intentos. Vuelve a intentarlo en 15 minutos.');
        }
        const user = await repo.userByEmail(correo);
        const valid = await checkPassword(contrasena, user?.passwordHash || await dummyHash);
        if (!user || !valid) {
            await Promise.all([repo.recordFailure(accountKey), repo.recordFailure(ipKey)]);
            throw new AppError(401, 'Correo o contraseña incorrectos.');
        }
        if (user.rol === 'encargado' && (!user.sucursalId || !await repo.branch(user.sucursalId))) {
            throw new AppError(403, 'Tu cuenta no tiene una sucursal asignada. Contacta al administrador.');
        }
        await repo.clearFailures(accountKey);
        if (previousToken) await repo.removeSession(tokenHash(previousToken));
        const token = randomToken();
        const csrfToken = randomToken();
        await repo.createSession({
            _id: tokenHash(token), usuarioId: user._id, csrfToken,
            expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000)
        });
        return { token, csrfToken, usuario: await this.profile(user) };
    },
    async authenticate(token) {
        if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new AppError(401, 'Inicia sesión para continuar.');
        const session = await repo.session(tokenHash(token));
        const user = session ? await repo.userById(session.usuarioId) : null;
        if (!user) throw new AppError(401, 'Tu sesión terminó. Vuelve a ingresar.');
        return { session, user };
    },
    async logout(token) {
        if (token) await repo.removeSession(tokenHash(token));
    }
};
