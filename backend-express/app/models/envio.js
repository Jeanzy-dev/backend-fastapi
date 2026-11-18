class EnvioAlerta {
    constructor({
        id_envio = null,
        id_plantilla = 1,
        documento_estudiante = '',
        nombre_estudiante = '',
        correo_destinatario = '',
        total_tardanzas = 3,
        codigo_seguimiento = null,
        estado_despacho = 'ENVIADO',
        estado = 1
    }) {
        this.id_envio = id_envio;
        this.id_plantilla = id_plantilla || 1;
        this.documento_estudiante = String(documento_estudiante || '000000');
        this.nombre_estudiante = String(nombre_estudiante || 'Estudiante');
        this.correo_destinatario = String(correo_destinatario || '').trim();
        this.total_tardanzas = Number(total_tardanzas || 3);
        this.codigo_seguimiento = codigo_seguimiento || `ALT-${Date.now()}`;
        this.estado_despacho = estado_despacho;
        this.estado = estado;
    }
}

module.exports = EnvioAlerta;
