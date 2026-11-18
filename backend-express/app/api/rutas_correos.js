const express = require('express');
const router = express.Router();
const correoRepo = require('../repositories/correo_repo');

// POST /api/correos/enviar-alerta -> envía el correo de alerta al acudiente con el template institucional
router.post('/enviar-alerta', async (req, res) => {
    try {
        const resultado = await correoRepo.enviarAlertaTardanzas(req.body);
        res.status(resultado.ok ? 200 : 500).json(resultado);
    } catch (error) {
        res.status(400).json({ ok: false, detail: error.message, error: error.message });
    }
});

// POST /api/correos/vista-previa -> devuelve el HTML renderizado con los datos enviados
router.post('/vista-previa', (req, res) => {
    try {
        const vista = correoRepo.generarVistaPrevia(req.body);
        res.json(vista);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// GET /api/correos/vista-previa -> devuelve un ejemplo en HTML directo para visualizar en el navegador
router.get('/vista-previa', (req, res) => {
    const ejemplo = correoRepo.generarVistaPrevia({
        nombre_acudiente: req.query.acudiente || 'Luz Marina Ortiz',
        nombre_estudiante: req.query.estudiante || 'Valentina Pérez Ortiz',
        grado: req.query.grado || '10',
        grupo: req.query.grupo || 'A',
        jornada: req.query.jornada || 'Mañana',
        total_tardanzas: Number(req.query.total || 15),
        correo_destinatario: req.query.correo || 'acudiente@ejemplo.com',
        ultimos_registros: [
            { fecha: '2026-11-04', hora_llegada: '06:52', minutos_tarde: 22, motivo: 'Transporte' },
            { fecha: '2026-11-04', hora_llegada: '06:52', minutos_tarde: 22, motivo: 'Transporte' },
            { fecha: '2026-11-04', hora_llegada: '06:50', minutos_tarde: 20, motivo: 'Transporte' },
            { fecha: '2026-11-04', hora_llegada: '06:45', minutos_tarde: 15, motivo: 'Transporte' },
            { fecha: '2026-11-04', hora_llegada: '06:44', minutos_tarde: 14, motivo: 'Cita médica' }
        ]
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(ejemplo.html);
});

module.exports = router;
