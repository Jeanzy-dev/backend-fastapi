const express = require('express');
const router = express.Router();
const repo = require('../repositories/plantilla_repo');
const PlantillaNotificacion = require('../models/plantilla');

router.get('/', async (req, res) => {
    try {
        const plantillas = await repo.obtenerTodos();
        res.json(plantillas);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const plantilla = await repo.obtenerPorId(req.params.id);
        if (!plantilla) {
            return res.status(404).json({ detail: 'Plantilla no encontrada o inactiva' });
        }
        res.json(plantilla);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const plantilla = new PlantillaNotificacion(req.body);
        const nuevoId = await repo.crear(plantilla);
        res.status(201).json({ mensaje: 'Plantilla creada con éxito', id_plantilla: nuevoId, id: nuevoId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.put('/:id', async (req, res) => {
    try {
        const plantilla = new PlantillaNotificacion(req.body);
        const actualizado = await repo.actualizar(req.params.id, plantilla);
        if (!actualizado) {
            return res.status(404).json({ detail: 'Plantilla no encontrada o inactiva' });
        }
        res.json({ mensaje: 'Plantilla actualizada con éxito' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const eliminado = await repo.eliminar(req.params.id);
        if (!eliminado) {
            return res.status(404).json({ detail: 'Plantilla no encontrada o ya inactiva' });
        }
        res.json({ mensaje: 'Plantilla desactivada exitosamente' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
