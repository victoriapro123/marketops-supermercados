import { authService } from '../services/auth.service.js';
import { cookieName, cookieOptions, sessionToken } from '../middleware/auth.js';

export const authController = {
    async login(req, res) {
        const { token, ...result } = await authService.login(req.body, req.ip, sessionToken(req));
        res.cookie(cookieName, token, cookieOptions()).json(result);
    },
    async me(req, res) {
        res.json({ usuario: await authService.profile(req.auth.user), csrfToken: req.auth.session.csrfToken });
    },
    async logout(req, res) {
        await authService.logout(sessionToken(req));
        const { maxAge, ...options } = cookieOptions();
        res.clearCookie(cookieName, options).status(204).end();
    }
};
