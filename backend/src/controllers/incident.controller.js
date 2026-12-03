import { incidentService } from '../services/incident.service.js';

export const incidentController = {
    async list(req, res) {
        res.json(await incidentService.list(req.auth.user, req.query));
    },
    async create(req, res) {
        const result = await incidentService.create(req.auth.user, req.body, req.get('Idempotency-Key'));
        res.status(result.created ? 201 : 200).json({ item: result.item });
    }
};
