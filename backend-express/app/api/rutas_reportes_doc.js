const express = require('express');
const router = express.Router();
const reporteCorreoRepo = require('../repositories/reporte_correo_repo');

// POST /api/reportes-doc/pdf -> Genera y descarga el PDF corporativo sin IDs internos
router.post('/pdf', async (req, res) => {
    try {
        const buffer = await reporteCorreoRepo.generarPDF(req.body);
        const nombreArchivo = `Reporte_Llegadas_Tarde_IETCP_${new Date().toISOString().slice(0, 10)}.pdf`;

        if (req.query.base64 === '1' || req.body?.base64 === true) {
            return res.json({
                ok: true,
                filename: nombreArchivo,
                mimeType: 'application/pdf',
                base64: buffer.toString('base64')
            });
        }

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo}"`);
        res.send(buffer);
    } catch (error) {
        res.status(500).json({ ok: false, error: error.message });
    }
});

// POST /api/reportes-doc/excel -> Genera y descarga el archivo Excel (.xlsx) corporativo sin IDs internos
router.post('/excel', async (req, res) => {
    try {
        const buffer = await reporteCorreoRepo.generarExcel(req.body);
        const nombreArchivo = `Reporte_Llegadas_Tarde_IETCP_${new Date().toISOString().slice(0, 10)}.xlsx`;

        if (req.query.base64 === '1' || req.body?.base64 === true) {
            return res.json({
                ok: true,
                filename: nombreArchivo,
                mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                base64: buffer.toString('base64')
            });
        }

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo}"`);
        res.send(buffer);
    } catch (error) {
        res.status(500).json({ ok: false, error: error.message });
    }
});

// POST /api/reportes-doc/enviar-correo -> Genera PDF y Excel en el servidor y los envía adjuntos por correo SMTP
router.post('/enviar-correo', async (req, res) => {
    try {
        const resultado = await reporteCorreoRepo.enviarReportePorCorreo(req.body);
        res.status(resultado.ok ? 200 : 502).json(resultado);
    } catch (error) {
        res.status(400).json({ ok: false, detail: error.message, error: error.message });
    }
});

module.exports = router;
