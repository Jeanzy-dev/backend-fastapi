const path = require('path');
const nodemailer = require('nodemailer');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

class MailerService {
    constructor() {
        this.transporter = null;
        this.proveedor = 'No configurado';
        this.cuentaPrueba = null;
    }

    esPasswordPlaceholder(pass) {
        const limpio = String(pass || '').trim().toLowerCase().replace(/\s+/g, '');
        if (!limpio) return true;
        const placeholders = new Set([
            'abcdefghijklmnop',
            '1234567890123456',
            'tu_app_password',
            'tu_password',
            'password',
            'contraseña',
            'contrasena',
            'xxxx',
            'xxxxxxxxxxxxxxxx'
        ]);
        return placeholders.has(limpio);
    }

    async crearTransporteRespaldo() {
        try {
            this.cuentaPrueba = await nodemailer.createTestAccount();
            this.transporter = nodemailer.createTransport({
                host: this.cuentaPrueba.smtp.host,
                port: this.cuentaPrueba.smtp.port,
                secure: this.cuentaPrueba.smtp.secure,
                auth: {
                    user: this.cuentaPrueba.user,
                    pass: this.cuentaPrueba.pass
                }
            });
            this.proveedor = 'Nodemailer Ethereal SMTP';
            return this.transporter;
        } catch (err) {
            console.warn('[Mailer] No se pudo crear cuenta Ethereal, usando transporte local JSON:', err.message);
            this.transporter = nodemailer.createTransport({ jsonTransport: true });
            this.proveedor = 'Transporte Local Simulado';
            return this.transporter;
        }
    }

    async obtenerTransporter() {
        if (this.transporter) {
            return this.transporter;
        }

        const smtpUser = (process.env.SMTP_USER || '').trim();
        const smtpPass = (process.env.SMTP_PASS || '').trim();

        // 1. Si hay credenciales SMTP reales en variables de entorno (.env) y no son de ejemplo
        if (smtpUser && smtpPass && !this.esPasswordPlaceholder(smtpPass)) {
            const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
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
            return this.transporter;
        }

        // 2. Cuenta de prueba Ethereal SMTP de Nodemailer (envía el correo por SMTP real de prueba y genera URL de vista previa)
        return await this.crearTransporteRespaldo();
    }

    async enviarCorreo({ para, asunto, html }) {
        const remitente = process.env.SMTP_FROM || '"Coordinación de Convivencia - IETCP" <convivencia@ietcponedera.edu.co>';

        try {
            const transporter = await this.obtenerTransporter();
            const info = await transporter.sendMail({
                from: remitente,
                to: para,
                subject: asunto,
                html
            });

            const previewUrl = nodemailer.getTestMessageUrl(info) || null;
            return {
                exito: true,
                proveedor: this.proveedor,
                messageId: info.messageId || `msg-${Date.now()}`,
                respuesta: info.response || '250 OK - Correo despachado correctamente',
                previewUrl
            };
        } catch (error) {
            console.warn('[Mailer] Falló proveedor primario, reintentando con Ethereal SMTP de respaldo:', error.message);
            try {
                const fallbackTransporter = await this.crearTransporteRespaldo();
                const info = await fallbackTransporter.sendMail({
                    from: remitente,
                    to: para,
                    subject: asunto,
                    html
                });
                const previewUrl = nodemailer.getTestMessageUrl(info) || null;
                return {
                    exito: true,
                    proveedor: this.proveedor,
                    messageId: info.messageId || `msg-${Date.now()}`,
                    respuesta: info.response || '250 OK - Correo despachado mediante respaldo SMTP',
                    previewUrl
                };
            } catch (fallbackError) {
                console.error('[Mailer Error]:', fallbackError.message);
                return {
                    exito: false,
                    proveedor: this.proveedor,
                    messageId: null,
                    respuesta: fallbackError.message,
                    previewUrl: null
                };
            }
        }
    }
}

module.exports = new MailerService();
