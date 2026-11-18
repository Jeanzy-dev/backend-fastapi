const express = require('express');
const router = express.Router();
const repo = require('../repositories/envio_repo');
const correoRepo = require('../repositories/correo_repo');
const EnvioAlerta = require('../models/envio');

router.get('/', async (req, res) => {
    try {
        const envios = await repo.obtenerTodos();
        res.json(envios);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const envio = await repo.obtenerPorId(req.params.id);
        if (!envio) {
            return res.status(404).json({ detail: 'Envío no encontrado' });
        }
        res.json(envio);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/', async (req, res) => {
    try {
        // Si no se desactiva explícitamente enviar_correo, envía el correo con el template institucional
        if (req.body.enviar_correo !== false && (req.body.correo_destinatario || req.body.correo)) {
            const resultado = await correoRepo.enviarAlertaTardanzas(req.body);
            return res.status(201).json(resultado);
        }

        const envio = new EnvioAlerta(req.body);
        const nuevoId = await repo.crear(envio);
        res.status(201).json({ mensaje: 'Orden de alerta registrada', id_envio: nuevoId, id: nuevoId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.put('/:id', async (req, res) => {
    try {
        const envio = new EnvioAlerta(req.body);
        const actualizado = await repo.actualizar(req.params.id, envio);
        if (!actualizado) {
            return res.status(404).json({ detail: 'Envío no encontrado' });
        }
        res.json({ mensaje: 'Envío actualizado correctamente' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const eliminado = await repo.eliminar(req.params.id);
        if (!eliminado) {
            return res.status(404).json({ detail: 'Envío no encontrado' });
        }
        res.json({ mensaje: 'Envío eliminado correctamente' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
