const db = require('../core/database');

class EnvioRepository {
    async obtenerTodos() {
        const conn = await db.getConnection();
        if (!conn) {
            return db.memoria.envios.filter((e) => e.estado === 1).slice().reverse();
        }
        try {
            const [rows] = await conn.execute('SELECT * FROM envios_alerta WHERE estado = 1 ORDER BY id_envio DESC;');
            return rows;
        } finally {
            conn.release();
        }
    }

    async obtenerPorId(id_envio) {
        const conn = await db.getConnection();
        if (!conn) {
            return db.memoria.envios.find((e) => e.id_envio === Number(id_envio) && e.estado === 1) || null;
        }
        try {
            const [rows] = await conn.execute('SELECT * FROM envios_alerta WHERE id_envio = ? AND estado = 1;', [id_envio]);
            return rows[0] || null;
        } finally {
            conn.release();
        }
    }

    async crear(envio) {
        const conn = await db.getConnection();
        if (!conn) {
            const nuevoId = db.memoria.envios.length > 0
                ? Math.max(...db.memoria.envios.map((e) => e.id_envio)) + 1
                : 1;
            const registro = {
                id_envio: nuevoId,
                id_plantilla: envio.id_plantilla,
                documento_estudiante: envio.documento_estudiante,
                nombre_estudiante: envio.nombre_estudiante,
                correo_destinatario: envio.correo_destinatario,
                total_tardanzas: envio.total_tardanzas,
                codigo_seguimiento: envio.codigo_seguimiento,
                estado_despacho: envio.estado_despacho,
                estado: envio.estado ?? 1,
                creado: new Date().toISOString()
            };
            db.memoria.envios.push(registro);
            return nuevoId;
        }
        try {
            const [res] = await conn.execute(
                `INSERT INTO envios_alerta 
                (id_plantilla, documento_estudiante, nombre_estudiante, correo_destinatario, total_tardanzas, codigo_seguimiento, estado_despacho, estado) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
                [
                    envio.id_plantilla,
                    envio.documento_estudiante,
                    envio.nombre_estudiante,
                    envio.correo_destinatario,
                    envio.total_tardanzas,
                    envio.codigo_seguimiento,
                    envio.estado_despacho,
                    envio.estado ?? 1
                ]
            );
            return res.insertId;
        } catch (err) {
            if (err.code === 'ER_NO_DEFAULT_FOR_FIELD') {
                const [maxRows] = await conn.execute('SELECT COALESCE(MAX(id_envio), 0) + 1 AS nextId FROM envios_alerta;');
                const nextId = maxRows[0]?.nextId || 1;
                await conn.execute(
                    `INSERT INTO envios_alerta 
                    (id_envio, id_plantilla, documento_estudiante, nombre_estudiante, correo_destinatario, total_tardanzas, codigo_seguimiento, estado_despacho, estado) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
                    [
                        nextId,
                        envio.id_plantilla,
                        envio.documento_estudiante,
                        envio.nombre_estudiante,
                        envio.correo_destinatario,
                        envio.total_tardanzas,
                        envio.codigo_seguimiento,
                        envio.estado_despacho,
                        envio.estado ?? 1
                    ]
                );
                return nextId;
            }
            throw err;
        } finally {
            conn.release();
        }
    }

    async actualizar(id_envio, envio) {
        const conn = await db.getConnection();
        if (!conn) {
            const idx = db.memoria.envios.findIndex((e) => e.id_envio === Number(id_envio) && e.estado === 1);
            if (idx === -1) return false;
            db.memoria.envios[idx] = {
                ...db.memoria.envios[idx],
                id_plantilla: envio.id_plantilla,
                documento_estudiante: envio.documento_estudiante,
                nombre_estudiante: envio.nombre_estudiante,
                correo_destinatario: envio.correo_destinatario,
                total_tardanzas: envio.total_tardanzas,
                codigo_seguimiento: envio.codigo_seguimiento,
                estado_despacho: envio.estado_despacho,
                estado: envio.estado ?? 1
            };
            return true;
        }
        try {
            const [res] = await conn.execute(
                `UPDATE envios_alerta 
                SET id_plantilla = ?, documento_estudiante = ?, nombre_estudiante = ?, correo_destinatario = ?, total_tardanzas = ?, codigo_seguimiento = ?, estado_despacho = ?, estado = ? 
                WHERE id_envio = ? AND estado = 1;`,
                [
                    envio.id_plantilla,
                    envio.documento_estudiante,
                    envio.nombre_estudiante,
                    envio.correo_destinatario,
                    envio.total_tardanzas,
                    envio.codigo_seguimiento,
                    envio.estado_despacho,
                    envio.estado ?? 1,
                    id_envio
                ]
            );
            return res.affectedRows > 0;
        } finally {
            conn.release();
        }
    }

    async eliminar(id_envio) {
        const conn = await db.getConnection();
        if (!conn) {
            const idx = db.memoria.envios.findIndex((e) => e.id_envio === Number(id_envio) && e.estado === 1);
            if (idx === -1) return false;
            db.memoria.envios[idx].estado = 0;
            return true;
        }
        try {
            const [res] = await conn.execute('UPDATE envios_alerta SET estado = 0 WHERE id_envio = ? AND estado = 1;', [id_envio]);
            return res.affectedRows > 0;
        } finally {
            conn.release();
        }
    }
}

module.exports = new EnvioRepository();
