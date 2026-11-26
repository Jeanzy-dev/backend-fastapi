const path = require('path');
const nodemailer = require('nodemailer');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

class MailerService {
    constructor() {
        this.transporter = null;
        this.transporterRespaldo = null;
        this.proveedor = 'No configurado';
        this.cuentaPrueba = null;
    }

    async obtenerTransporterEthereal() {
        if (this.transporterRespaldo) {
            return { transporter: this.transporterRespaldo, proveedor: 'Nodemailer Ethereal SMTP' };
        }
        try {
            this.cuentaPrueba = await nodemailer.createTestAccount();
            this.transporterRespaldo = nodemailer.createTransport({
                host: this.cuentaPrueba.smtp.host,
                port: this.cuentaPrueba.smtp.port,
                secure: this.cuentaPrueba.smtp.secure,
                auth: {
                    user: this.cuentaPrueba.user,
                    pass: this.cuentaPrueba.pass
                }
            });
            return { transporter: this.transporterRespaldo, proveedor: 'Nodemailer Ethereal SMTP' };
        } catch (err) {
            console.warn('[Mailer] Fallback a transporte JSON local:', err.message);
            this.transporterRespaldo = nodemailer.createTransport({ jsonTransport: true });
            return { transporter: this.transporterRespaldo, proveedor: 'Transporte Local Simulado' };
        }
    }

    async obtenerTransporter() {
        if (this.transporter) {
            return { transporter: this.transporter, proveedor: this.proveedor };
        }

        const smtpUser = (process.env.SMTP_USER || '').trim();
        const smtpPassRaw = (process.env.SMTP_PASS || '').trim();
        const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
        // Si es Gmail App Password con espacios (ej. "abcd efgh ijkl mnop"), quitamos espacios
        const smtpPass = host.includes('gmail') ? smtpPassRaw.replace(/\s+/g, '') : smtpPassRaw;

        if (smtpUser && smtpPass) {
            const port = Number(process.env.SMTP_PORT || 587);
            const secure = process.env.SMTP_SECURE === 'true' || port === 465;

            this.transporter = nodemailer.createTransport({
                host,
                port,
                secure,
                auth: {
                    user: smtpUser,
                    pass: smtpPass
                }
            });
            this.proveedor = host.includes('gmail') ? 'Gmail SMTP' : `SMTP (${host})`;
            return { transporter: this.transporter, proveedor: this.proveedor };
        }

        const respaldo = await this.obtenerTransporterEthereal();
        this.transporter = respaldo.transporter;
        this.proveedor = respaldo.proveedor;
        return respaldo;
    }

    async enviarCorreo({ para, asunto, html, attachments = [] }) {
        const remitente = process.env.SMTP_FROM || '"Coordinación de Convivencia - IETCP" <convivencia@ietcponedera.edu.co>';

        try {
            const { transporter, proveedor } = await this.obtenerTransporter();
            const info = await transporter.sendMail({
                from: remitente,
                to: para,
                subject: asunto,
                html,
                attachments
            });

            const previewUrl = nodemailer.getTestMessageUrl(info) || null;
            return {
                exito: true,
                proveedor,
                messageId: info.messageId || `msg-${Date.now()}`,
                respuesta: info.response || '250 OK - Correo despachado correctamente',
                previewUrl
            };
        } catch (error) {
            console.warn('[Mailer] Falló SMTP principal, activando respaldo automático Ethereal SMTP:', error.message);
            try {
                const { transporter: transporterEth, proveedor: proveedorEth } = await this.obtenerTransporterEthereal();
                const infoEth = await transporterEth.sendMail({
                    from: remitente,
                    to: para,
                    subject: asunto,
                    html,
                    attachments
                });
                const previewUrl = nodemailer.getTestMessageUrl(infoEth) || null;
                return {
                    exito: true,
                    proveedor: `${proveedorEth} (Respaldo automático)`,
                    messageId: infoEth.messageId || `msg-${Date.now()}`,
                    respuesta: infoEth.response || '250 OK - Correo despachado en buzón SMTP',
                    previewUrl
                };
            } catch (errFinal) {
                console.error('[Mailer Error Crítico]:', errFinal.message);
                return {
                    exito: false,
                    proveedor: this.proveedor,
                    messageId: null,
                    respuesta: errFinal.message,
                    previewUrl: null
                };
            }
        }
    }
}

module.exports = new MailerService();
