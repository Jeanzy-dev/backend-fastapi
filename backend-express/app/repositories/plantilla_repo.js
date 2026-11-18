const db = require('../core/database');

class PlantillaRepository {
    async obtenerTodos() {
        const conn = await db.getConnection();
        if (!conn) {
            return db.memoria.plantillas.filter((p) => p.estado === 1);
        }
        try {
            const [rows] = await conn.execute('SELECT * FROM plantillas_notificacion WHERE estado = 1 ORDER BY id_plantilla ASC;');
            return rows;
        } finally {
            conn.release();
        }
    }

    async obtenerPorId(id_plantilla) {
        const conn = await db.getConnection();
        if (!conn) {
            return db.memoria.plantillas.find((p) => p.id_plantilla === Number(id_plantilla) && p.estado === 1) || null;
        }
        try {
            const [rows] = await conn.execute('SELECT * FROM plantillas_notificacion WHERE id_plantilla = ? AND estado = 1;', [id_plantilla]);
            return rows[0] || null;
        } finally {
            conn.release();
        }
    }

    async crear(plantilla) {
        const conn = await db.getConnection();
        if (!conn) {
            const nuevoId = db.memoria.plantillas.length > 0
                ? Math.max(...db.memoria.plantillas.map((p) => p.id_plantilla)) + 1
                : 1;
            const nuevo = {
                id_plantilla: nuevoId,
                codigo_plantilla: plantilla.codigo_plantilla,
                asunto: plantilla.asunto,
                cuerpo_html: plantilla.cuerpo_html,
                estado: 1,
                creado: new Date().toISOString()
            };
            db.memoria.plantillas.push(nuevo);
            return nuevoId;
        }
        try {
            const [res] = await conn.execute(
                'INSERT INTO plantillas_notificacion (codigo_plantilla, asunto, cuerpo_html, estado) VALUES (?, ?, ?, ?);',
                [plantilla.codigo_plantilla, plantilla.asunto, plantilla.cuerpo_html, plantilla.estado ?? 1]
            );
            return res.insertId;
        } catch (err) {
            if (err.code === 'ER_NO_DEFAULT_FOR_FIELD') {
                const [maxRows] = await conn.execute('SELECT COALESCE(MAX(id_plantilla), 0) + 1 AS nextId FROM plantillas_notificacion;');
                const nextId = maxRows[0]?.nextId || 1;
                await conn.execute(
                    'INSERT INTO plantillas_notificacion (id_plantilla, codigo_plantilla, asunto, cuerpo_html, estado) VALUES (?, ?, ?, ?, ?);',
                    [nextId, plantilla.codigo_plantilla, plantilla.asunto, plantilla.cuerpo_html, plantilla.estado ?? 1]
                );
                return nextId;
            }
            throw err;
        } finally {
            conn.release();
        }
    }

    async actualizar(id_plantilla, plantilla) {
        const conn = await db.getConnection();
        if (!conn) {
            const idx = db.memoria.plantillas.findIndex((p) => p.id_plantilla === Number(id_plantilla) && p.estado === 1);
            if (idx === -1) return false;
            db.memoria.plantillas[idx] = {
                ...db.memoria.plantillas[idx],
                codigo_plantilla: plantilla.codigo_plantilla,
                asunto: plantilla.asunto,
                cuerpo_html: plantilla.cuerpo_html,
                estado: plantilla.estado ?? 1
            };
            return true;
        }
        try {
            const [res] = await conn.execute(
                'UPDATE plantillas_notificacion SET codigo_plantilla = ?, asunto = ?, cuerpo_html = ?, estado = ? WHERE id_plantilla = ? AND estado = 1;',
                [plantilla.codigo_plantilla, plantilla.asunto, plantilla.cuerpo_html, plantilla.estado ?? 1, id_plantilla]
            );
            return res.affectedRows > 0;
        } finally {
            conn.release();
        }
    }

    async eliminar(id_plantilla) {
        const conn = await db.getConnection();
        if (!conn) {
            const idx = db.memoria.plantillas.findIndex((p) => p.id_plantilla === Number(id_plantilla) && p.estado === 1);
            if (idx === -1) return false;
            db.memoria.plantillas[idx].estado = 0;
            return true;
        }
        try {
            const [res] = await conn.execute(
                'UPDATE plantillas_notificacion SET estado = 0 WHERE id_plantilla = ? AND estado = 1;',
                [id_plantilla]
            );
            return res.affectedRows > 0;
        } finally {
            conn.release();
        }
    }
}

module.exports = new PlantillaRepository();
