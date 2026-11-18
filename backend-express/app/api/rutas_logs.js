const express = require('express');
const router = express.Router();
const repo = require('../repositories/log_despacho_repo');
const LogDespachoCorreo = require('../models/log_despacho');

router.get('/', async (req, res) => {
    try {
        const logs = await repo.obtenerTodos();
        res.json(logs);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const log = await repo.obtenerPorId(req.params.id);
        if (!log) {
            return res.status(404).json({ detail: 'Log no encontrado' });
        }
        res.json(log);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const log = new LogDespachoCorreo(req.body);
        const nuevoId = await repo.crear(log);
        res.status(201).json({ mensaje: 'Log de despacho registrado exitosamente', id_log: nuevoId, id: nuevoId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const eliminado = await repo.eliminar(req.params.id);
        if (!eliminado) {
            return res.status(404).json({ detail: 'Log no encontrado' });
        }
        res.json({ mensaje: 'Log eliminado correctamente' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
