const mailer = require('../core/mailer');
const { generarHtmlAlertaTardanzas } = require('../core/plantilla_correo');
const EnvioAlerta = require('../models/envio');
const LogDespachoCorreo = require('../models/log_despacho');
const SolicitudCorreoAlerta = require('../models/correo');
const envioRepo = require('./envio_repo');
const logRepo = require('./log_despacho_repo');
const plantillaRepo = require('./plantilla_repo');

class CorreoRepository {
    generarVistaPrevia(datos = {}) {
        const solicitud = new SolicitudCorreoAlerta(datos);
        const html = generarHtmlAlertaTardanzas(solicitud);
        return {
            asunto: solicitud.asunto,
            correo_destinatario: solicitud.correo_destinatario,
            nombre_acudiente: solicitud.nombre_acudiente,
            nombre_estudiante: solicitud.nombre_estudiante,
            total_tardanzas: solicitud.total_tardanzas,
            html
        };
    }

    async enviarAlertaTardanzas(datos = {}) {
        const solicitud = new SolicitudCorreoAlerta(datos);
        if (!solicitud.esValido()) {
            throw new Error('El correo del destinatario (acudiente) es obligatorio y debe tener formato válido');
        }

        // Consultar plantilla activa en la base de datos de backend-express (plantillas_notificacion)
        let plantillaActiva = null;
        try {
            plantillaActiva = await plantillaRepo.obtenerPorId(solicitud.id_plantilla);
            if (!plantillaActiva) {
                const todas = await plantillaRepo.obtenerTodos();
                plantillaActiva = todas[0] || null;
            }
        } catch {}

        const idPlantillaFinal = plantillaActiva?.id_plantilla || solicitud.id_plantilla || 1;
        if (!datos.asunto && plantillaActiva?.asunto) {
            solicitud.asunto = `${plantillaActiva.asunto} - ${solicitud.nombre_estudiante} (${solicitud.total_tardanzas} tardanzas)`;
        }

        // 1. Generar el HTML con el diseño institucional de la I.E. Técnica Comercial de Ponedera
        const html = generarHtmlAlertaTardanzas(solicitud);

        // 2. Despachar el correo mediante Nodemailer
        const resultadoMail = await mailer.enviarCorreo({
            para: solicitud.correo_destinatario,
            asunto: solicitud.asunto,
            html
        });

        const codigoSeguimiento = datos.codigo_seguimiento || `ALT-${Date.now()}`;
        const estadoDespacho = resultadoMail.exito ? 'ENVIADO' : 'FALLIDO';

        // 3. Registrar el envío en envios_alerta (Base de datos MySQL de backend-express)
        const envio = new EnvioAlerta({
            id_plantilla: idPlantillaFinal,
            documento_estudiante: solicitud.documento_estudiante,
            nombre_estudiante: solicitud.nombre_estudiante,
            correo_destinatario: solicitud.correo_destinatario,
            total_tardanzas: solicitud.total_tardanzas,
            codigo_seguimiento: codigoSeguimiento,
            estado_despacho: estadoDespacho
        });
        const idEnvio = await envioRepo.crear(envio);

        // 4. Registrar el log técnico en logs_despacho_correo (Base de datos MySQL de backend-express)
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
            estado_envio: estadoDespacho,
            mensaje: resultadoMail.exito
                ? `Correo de alerta enviado exitosamente a ${solicitud.correo_destinatario}`
                : `No se pudo enviar el correo: ${resultadoMail.respuesta}`,
            id_envio: idEnvio,
            id_log: idLog,
            id_plantilla: idPlantillaFinal,
            codigo_seguimiento: codigoSeguimiento,
            proveedor: resultadoMail.proveedor,
            message_id: resultadoMail.messageId,
            preview_url: resultadoMail.previewUrl,
            asunto: solicitud.asunto,
            correo_destinatario: solicitud.correo_destinatario,
            html
        };
    }
}

module.exports = new CorreoRepository();
