class SolicitudCorreoAlerta {
    constructor(datos = {}) {
        this.id_plantilla = Number(datos.id_plantilla || 1);
        this.correo_destinatario = String(datos.correo_destinatario || datos.correo || '').trim();
        this.nombre_acudiente = String(datos.nombre_acudiente || 'Padre de Familia / Acudiente').trim();
        this.documento_estudiante = String(datos.documento_estudiante || datos.documento || '000000').trim();
        this.nombre_estudiante = String(datos.nombre_estudiante || datos.estudiante || 'Estudiante').trim();
        this.grado = datos.grado ?? '';
        this.grupo = datos.grupo ?? '';
        this.curso = datos.curso ?? '';
        this.jornada = String(datos.jornada || 'Mañana').trim();
        this.total_tardanzas = Number(datos.total_tardanzas || 3);
        this.asunto = String(
            datos.asunto ||
            `Alerta de llegadas tarde (${this.total_tardanzas}) - ${this.nombre_estudiante} | I.E. Técnica Comercial de Ponedera`
        ).trim();
        this.ultimos_registros = Array.isArray(datos.ultimos_registros) ? datos.ultimos_registros : [];
    }

    esValido() {
        return Boolean(this.correo_destinatario && this.correo_destinatario.includes('@'));
    }
}

module.exports = SolicitudCorreoAlerta;
