import { technicianService as service } from '../services/technician.service.js';

export const technicianController = {
    async branches(_req, res) {
        res.json({ items: await service.branches() });
    },
    async equipment(req, res) {
        res.json(await service.equipment(req.params.sucursalId));
    },
    async changeState(req, res) {
        res.json({ item: await service.changeState(req.params.equipoId, req.body) });
    },
    async incidents(req, res) {
        res.json({ items: await service.incidents(req.query) });
    },
    async resolve(req, res) {
        res.json({ item: await service.resolve(req.params.incidenciaId) });
    }
};
