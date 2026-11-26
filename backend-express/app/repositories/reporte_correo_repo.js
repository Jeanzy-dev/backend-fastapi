const mailer = require('../core/mailer');
const { generarBufferPDF, generarBufferExcel, normalizarRegistrosSinIds } = require('../core/generador_reportes');
const { formatearFecha } = require('../core/plantilla_correo');
const EnvioAlerta = require('../models/envio');
const LogDespachoCorreo = require('../models/log_despacho');
const envioRepo = require('./envio_repo');
const logRepo = require('./log_despacho_repo');

class ReporteCorreoRepository {
    async generarPDF(payload = {}) {
        return await generarBufferPDF(payload);
    }

    async generarExcel(payload = {}) {
        return await generarBufferExcel(payload);
    }

    async enviarReportePorCorreo(payload = {}) {
        const correoDestinatario = String(payload.correo_destinatario || payload.correo || '').trim();
        if (!correoDestinatario || !correoDestinatario.includes('@')) {
            throw new Error('Debe indicar un correo destinatario válido para enviar el reporte');
        }

        const registros = normalizarRegistrosSinIds(payload.registros || []);
        const criterios = payload.criterios || {};
        const solicitante = payload.solicitante || 'Coordinación / Administración';
        const rolSolicitante = payload.rol_solicitante || 'ADMIN';
        const formato = (payload.formato || 'ambos').toLowerCase();

        const adjuntos = [];
        const fechaHoy = new Date().toISOString().slice(0, 10);

        if (formato === 'pdf' || formato === 'ambos') {
            const pdfBuffer = await generarBufferPDF(payload);
            adjuntos.push({
                filename: `Reporte_Llegadas_Tarde_IETCP_${fechaHoy}.pdf`,
                content: pdfBuffer,
                contentType: 'application/pdf'
            });
        }

        if (formato === 'excel' || formato === 'ambos') {
            const excelBuffer = await generarBufferExcel(payload);
            adjuntos.push({
                filename: `Reporte_Llegadas_Tarde_IETCP_${fechaHoy}.xlsx`,
                content: excelBuffer,
                contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            });
        }

        const total = registros.length;
        const justificadas = registros.filter((r) => r.caracter === 'Justificada').length;
        const promedioMin = total > 0
            ? (registros.reduce((acc, r) => acc + r.minutos_tarde, 0) / total).toFixed(1)
            : '0.0';

        const asunto = payload.asunto || `Informe Corporativo de Llegadas Tarde (${formatearFecha(criterios.desde)} a ${formatearFecha(criterios.hasta)}) - IETCP`;

        const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:24px 12px;background:#f4f5f7;font-family:'Segoe UI',Arial,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:600px;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background:#121023;padding:26px 32px;">
              <span style="display:inline-block;background:#ffdf2d;color:#121023;font-weight:700;font-size:12.5px;padding:4px 11px;border-radius:6px;margin-bottom:10px;">
                Informe Corporativo de Auditoría
              </span>
              <h1 style="margin:0;color:#ffffff;font-size:20px;font-weight:700;">
                I.E. Técnica Comercial de Ponedera
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;font-size:14.5px;line-height:1.6;">
              <p style="margin:0 0 14px;">Estimado(a) destinatario(a):</p>
              <p style="margin:0 0 18px;">
                Adjunto a este mensaje encontrará el <strong>Informe Corporativo de Control de Llegadas Tarde</strong> generado desde la plataforma <strong>ASISGEST</strong> por <strong>${solicitante}</strong> (${rolSolicitante}).
              </p>
              <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 18px;margin-bottom:20px;">
                <p style="margin:0 0 6px;"><strong>Periodo consultado:</strong> ${formatearFecha(criterios.desde)} al ${formatearFecha(criterios.hasta)}</p>
                <p style="margin:0 0 6px;"><strong>Filtros aplicados:</strong> Jornada: ${criterios.jornada || 'Todas'} · Grado: ${criterios.grado || 'Todos'} · Motivo: ${criterios.motivo || 'Todos'}</p>
                <p style="margin:0 0 6px;"><strong>Total de registros incluidos:</strong> <span style="background:#ffdf2d;color:#121023;font-weight:700;padding:1px 7px;border-radius:4px;">${total} registros</span> (${justificadas} justificadas)</p>
                <p style="margin:0;"><strong>Promedio de retraso:</strong> ${promedioMin} minutos</p>
              </div>
              <p style="margin:0 0 18px;">
                <strong>Archivos adjuntos:</strong> ${adjuntos.map((a) => a.filename).join(', ')}
              </p>
              <p style="margin:0 0 22px;">
                Atentamente,<br>
                <strong>Coordinación de Convivencia y Auditoría Académica</strong><br>
                I.E. Técnica Comercial de Ponedera
              </p>
              <div style="border-top:1px solid #f1f5f9;padding-top:14px;font-size:12px;color:#9ca3af;">
                Documento oficial auditable generado sin exposición de identificadores internos (ID).
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

        const resultadoMail = await mailer.enviarCorreo({
            para: correoDestinatario,
            asunto,
            html,
            attachments: adjuntos
        });

        const codigoSeguimiento = `REP-${Date.now()}`;
        const envio = new EnvioAlerta({
            id_plantilla: 1,
            documento_estudiante: 'REPORTE',
            nombre_estudiante: `Reporte (${total} registros)`,
            correo_destinatario: correoDestinatario,
            total_tardanzas: total,
            codigo_seguimiento: codigoSeguimiento,
            estado_despacho: resultadoMail.exito ? 'ENVIADO' : 'FALLIDO'
        });
        const idEnvio = await envioRepo.crear(envio);

        const log = new LogDespachoCorreo({
            id_envio: idEnvio,
            proveedor_smtp: resultadoMail.proveedor,
            id_mensaje_servidor: resultadoMail.messageId,
            intentos: 1,
            detalle_respuesta: resultadoMail.respuesta
        });
        const idLog = await logRepo.crear(log);

        return {
            ok: resultadoMail.exito,
            mensaje: resultadoMail.exito
                ? `Reporte enviado con éxito a ${correoDestinatario} (${adjuntos.map((a) => a.filename).join(' y ')})`
                : `No se pudo enviar el reporte: ${resultadoMail.respuesta}`,
            correo_destinatario: correoDestinatario,
            asunto,
            archivos_adjuntos: adjuntos.map((a) => a.filename),
            proveedor: resultadoMail.proveedor,
            message_id: resultadoMail.messageId,
            preview_url: resultadoMail.previewUrl,
            id_envio: idEnvio,
            id_log: idLog
        };
    }
}

module.exports = new ReporteCorreoRepository();
