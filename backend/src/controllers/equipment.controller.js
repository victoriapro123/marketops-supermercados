import { equipmentService } from '../services/equipment.service.js';

export const equipmentController = {
    async list(req, res) {
        res.json({ items: await equipmentService.list(req.auth.user) });
    }
};
