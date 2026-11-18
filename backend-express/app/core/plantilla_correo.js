/**
 * Generador del template HTML institucional para alertas de llegadas tarde
 * I.E. Técnica Comercial de Ponedera
 */

function escaparHtml(texto) {
    if (texto === null || texto === undefined) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatearFecha(fechaStr) {
    if (!fechaStr) return '—';
    const str = String(fechaStr).trim();
    // Si ya viene en DD/MM/YYYY
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return str;
    // Si viene en YYYY-MM-DD
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
        return `${match[3]}/${match[2]}/${match[1]}`;
    }
    const fecha = new Date(str);
    if (!isNaN(fecha.getTime())) {
        const d = String(fecha.getDate()).padStart(2, '0');
        const m = String(fecha.getMonth() + 1).padStart(2, '0');
        const y = fecha.getFullYear();
        return `${d}/${m}/${y}`;
    }
    return str;
}

function formatearHora(horaStr) {
    if (!horaStr) return '—';
    const str = String(horaStr).trim();
    const match = str.match(/^(\d{2}:\d{2})/);
    return match ? match[1] : str;
}

function formatearCursoJornada(datos) {
    let curso = datos.curso || '';
    if (!curso && (datos.grado || datos.grupo)) {
        const grado = String(datos.grado ?? '').trim();
        const grupo = String(datos.grupo ?? '').trim();
        curso = grado ? `${grado}°${grupo}` : grupo;
    }
    if (!curso) curso = 'Sin curso';
    const jornada = datos.jornada ? String(datos.jornada).trim() : 'Mañana';
    return `${curso} - ${jornada}`;
}

function generarFilasRegistros(registros = []) {
    if (!Array.isArray(registros) || registros.length === 0) {
        return `
            <tr>
                <td colspan="4" style="padding: 12px 0; color: #6b7280; border-bottom: 1px solid #f1f5f9;">
                    Sin detalle de registros recientes.
                </td>
            </tr>
        `;
    }

    return registros.slice(0, 5).map((r) => {
        const fecha = escaparHtml(formatearFecha(r.fecha));
        const hora = escaparHtml(formatearHora(r.hora_llegada || r.hora));
        const minutos = r.minutos_tarde !== undefined && r.minutos_tarde !== null
            ? `${Number(r.minutos_tarde)} min`
            : (r.retraso || '0 min');
        const motivo = escaparHtml(r.motivo || r.descripcion_motivo || 'Sin especificar');

        return `
            <tr>
                <td style="padding: 10px 12px 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${fecha}</td>
                <td style="padding: 10px 12px 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${hora}</td>
                <td style="padding: 10px 12px 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${escaparHtml(minutos)}</td>
                <td style="padding: 10px 0 10px 0; border-bottom: 1px solid #f1f5f9; color: #1f2937;">${motivo}</td>
            </tr>
        `;
    }).join('');
}

function generarHtmlAlertaTardanzas(datos = {}) {
    const nombreAcudiente = escaparHtml(datos.nombre_acudiente || 'Padre de Familia / Acudiente');
    const nombreEstudiante = escaparHtml(datos.nombre_estudiante || 'Estudiante');
    const cursoJornada = escaparHtml(formatearCursoJornada(datos));
    const totalTardanzas = Number(datos.total_tardanzas || 3);
    const filasHtml = generarFilasRegistros(datos.ultimos_registros || []);

    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Alerta de llegadas tarde - I.E. Técnica Comercial de Ponedera</title>
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f4f5f7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1f2937;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 14px; overflow: hidden; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);">
                    <!-- Encabezado oscuro institucional -->
                    <tr>
                        <td style="background-color: #121023; padding: 28px 34px;">
                            <div style="margin-bottom: 12px;">
                                <span style="display: inline-block; background-color: #ffdf2d; color: #121023; font-weight: 700; font-size: 13px; padding: 5px 12px; border-radius: 6px;">
                                    Alerta de llegadas tarde
                                </span>
                            </div>
                            <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; line-height: 1.3;">
                                I.E. Técnica Comercial de Ponedera
                            </h1>
                        </td>
                    </tr>

                    <!-- Cuerpo del mensaje -->
                    <tr>
                        <td style="padding: 32px 34px;">
                            <p style="margin: 0 0 18px 0; font-size: 15px; line-height: 1.5; color: #1f2937;">
                                Estimado(a) <strong>${nombreAcudiente}</strong>:
                            </p>

                            <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #1f2937;">
                                Le informamos que el estudiante <strong>${nombreEstudiante}</strong> (${cursoJornada}) completó
                                <span style="background-color: #ffdf2d; color: #121023; font-weight: 700; padding: 2px 8px; border-radius: 5px; display: inline-block;">${totalTardanzas} llegadas tarde</span>
                                a la institución.
                            </p>

                            <p style="margin: 0 0 12px 0; font-size: 15px; font-weight: 700; color: #111827;">
                                Últimos registros:
                            </p>

                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">
                                <thead>
                                    <tr>
                                        <th align="left" style="padding: 8px 12px 8px 0; font-weight: 700; color: #111827;">Fecha</th>
                                        <th align="left" style="padding: 8px 12px 8px 0; font-weight: 700; color: #111827;">Hora</th>
                                        <th align="left" style="padding: 8px 12px 8px 0; font-weight: 700; color: #111827;">Retraso</th>
                                        <th align="left" style="padding: 8px 0 8px 0; font-weight: 700; color: #111827;">Motivo</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${filasHtml}
                                </tbody>
                            </table>

                            <p style="margin: 0 0 22px 0; font-size: 14.5px; line-height: 1.55; color: #1f2937;">
                                Le solicitamos acompañar al estudiante para mejorar su puntualidad. Si tiene alguna inquietud, puede comunicarse con la coordinación.
                            </p>

                            <p style="margin: 0 0 26px 0; font-size: 14.5px; line-height: 1.5; color: #1f2937;">
                                Atentamente,<br>
                                <strong style="color: #111827;">Coordinación de Convivencia</strong><br>
                                I.E. Técnica Comercial de Ponedera
                            </p>

                            <div style="border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; line-height: 1.45; color: #9ca3af;">
                                Este es un mensaje automático del Sistema de Control de Llegadas Tarde. Por favor no responda a este correo.
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}

module.exports = {
    generarHtmlAlertaTardanzas,
    formatearFecha,
    formatearHora,
    formatearCursoJornada
};
