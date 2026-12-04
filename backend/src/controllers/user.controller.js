import { userService } from '../services/user.service.js';
export const userController = {
    async list(_req, res) { res.json({ items: await userService.list() }); },
    async branches(_req, res) { res.json({ items: await userService.branches() }); },
    async create(req, res) { res.status(201).json({ item: await userService.save(null, req.body, req.auth.user) }); },
    async update(req, res) { res.json({ item: await userService.save(req.params.id, req.body, req.auth.user) }); },
    async remove(req, res) { await userService.remove(req.params.id, req.auth.user); res.status(204).end(); }
};
