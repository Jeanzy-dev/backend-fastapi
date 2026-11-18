const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

class Database {
    constructor() {
        this.pool = null;
        this.usarMemoria = false;

        // Almacenamiento en memoria de respaldo por si MySQL/TiDB no está disponible localmente
        this.memoria = {
            plantillas: [
                {
                    id_plantilla: 1,
                    codigo_plantilla: 'ALERTA_TARDANZA_3',
                    asunto: 'Alerta de llegadas tarde - I.E. Técnica Comercial de Ponedera',
                    cuerpo_html: 'TEMPLATE_INSTITUCIONAL_IETCP',
                    estado: 1,
                    creado: new Date().toISOString()
                }
            ],
            envios: [],
            logs: []
        };

        const dbHost = (process.env.DB_HOST || '').trim();
        const dbUser = (process.env.DB_USER || '').trim();
        const dbPort = Number(process.env.DB_PORT || 3306);
        const esPostgres = dbHost.includes('neon.tech') || dbPort === 5432;

        if (dbHost && dbUser && !esPostgres) {
            const esLocal = dbHost === 'localhost' || dbHost === '127.0.0.1';
            const configPool = {
                host: dbHost,
                port: Number(process.env.DB_PORT || (esLocal ? 3306 : 4000)),
                user: dbUser,
                password: process.env.DB_PASSWORD || '',
                database: process.env.DB_NAME || 'servicio_notificaciones',
                waitForConnections: true,
                connectionLimit: 10,
                queueLimit: 0,
                connectTimeout: 4000
            };

            if (!esLocal || process.env.DB_SSL === 'true') {
                configPool.ssl = { rejectUnauthorized: false };
            }

            this.pool = mysql.createPool(configPool);
        } else {
            this.usarMemoria = true;
        }
    }

    async getConnection() {
        if (!this.pool || this.usarMemoria) {
            return null;
        }
        try {
            const conn = await this.pool.getConnection();
            if (!this.esquemaVerificado) {
                this.esquemaVerificado = true;
                try {
                    await conn.execute('ALTER TABLE plantillas_notificacion MODIFY COLUMN id_plantilla INT NOT NULL AUTO_INCREMENT');
                } catch {}
                try {
                    await conn.execute('ALTER TABLE envios_alerta MODIFY COLUMN id_envio INT NOT NULL AUTO_INCREMENT');
                } catch {}
                try {
                    await conn.execute('ALTER TABLE logs_despacho_correo MODIFY COLUMN id_log INT NOT NULL AUTO_INCREMENT');
                } catch {}
            }
            return conn;
        } catch (error) {
            console.warn('[Database Express] Conexión MySQL no disponible, usando almacenamiento en memoria:', error.message);
            this.usarMemoria = true;
            return null;
        }
    }
}

module.exports = new Database();
