const db = require('../core/database');

class LogDespachoRepository {
    async obtenerTodos() {
        const conn = await db.getConnection();
        if (!conn) {
            return db.memoria.logs.filter((l) => l.estado === 1).slice().reverse();
        }
        try {
            const [rows] = await conn.execute('SELECT * FROM logs_despacho_correo WHERE estado = 1 ORDER BY id_log DESC;');
            return rows;
        } finally {
            conn.release();
        }
    }

    async obtenerPorId(id_log) {
        const conn = await db.getConnection();
        if (!conn) {
            return db.memoria.logs.find((l) => l.id_log === Number(id_log) && l.estado === 1) || null;
        }
        try {
            const [rows] = await conn.execute('SELECT * FROM logs_despacho_correo WHERE id_log = ? AND estado = 1;', [id_log]);
            return rows[0] || null;
        } finally {
            conn.release();
        }
    }

    async crear(log) {
        const conn = await db.getConnection();
        if (!conn) {
            const nuevoId = db.memoria.logs.length > 0
                ? Math.max(...db.memoria.logs.map((l) => l.id_log)) + 1
                : 1;
            const registro = {
                id_log: nuevoId,
                id_envio: log.id_envio,
                proveedor_smtp: log.proveedor_smtp,
                id_mensaje_servidor: log.id_mensaje_servidor,
                intentos: log.intentos,
                detalle_respuesta: log.detalle_respuesta,
                estado: log.estado ?? 1,
                creado: new Date().toISOString()
            };
            db.memoria.logs.push(registro);
            return nuevoId;
        }
        try {
            const [res] = await conn.execute(
                `INSERT INTO logs_despacho_correo 
                (id_envio, proveedor_smtp, id_mensaje_servidor, intentos, detalle_respuesta, estado) 
                VALUES (?, ?, ?, ?, ?, ?);`,
                [
                    log.id_envio,
                    log.proveedor_smtp,
                    log.id_mensaje_servidor,
                    log.intentos,
                    log.detalle_respuesta,
                    log.estado ?? 1
                ]
            );
            return res.insertId;
        } catch (err) {
            if (err.code === 'ER_NO_DEFAULT_FOR_FIELD') {
                const [maxRows] = await conn.execute('SELECT COALESCE(MAX(id_log), 0) + 1 AS nextId FROM logs_despacho_correo;');
                const nextId = maxRows[0]?.nextId || 1;
                await conn.execute(
                    `INSERT INTO logs_despacho_correo 
                    (id_log, id_envio, proveedor_smtp, id_mensaje_servidor, intentos, detalle_respuesta, estado) 
                    VALUES (?, ?, ?, ?, ?, ?, ?);`,
                    [
                        nextId,
                        log.id_envio,
                        log.proveedor_smtp,
                        log.id_mensaje_servidor,
                        log.intentos,
                        log.detalle_respuesta,
                        log.estado ?? 1
                    ]
                );
                return nextId;
            }
            throw err;
        } finally {
            conn.release();
        }
    }

    async eliminar(id_log) {
        const conn = await db.getConnection();
        if (!conn) {
            const idx = db.memoria.logs.findIndex((l) => l.id_log === Number(id_log) && l.estado === 1);
            if (idx === -1) return false;
            db.memoria.logs[idx].estado = 0;
            return true;
        }
        try {
            const [res] = await conn.execute('UPDATE logs_despacho_correo SET estado = 0 WHERE id_log = ? AND estado = 1;', [id_log]);
            return res.affectedRows > 0;
        } finally {
            conn.release();
        }
    }
}

module.exports = new LogDespachoRepository();
