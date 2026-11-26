const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const { formatearFecha, formatearHora } = require('./plantilla_correo');

/**
 * Normaliza los registros para garantizar que NUNCA se expongan IDs internos
 * y que siempre existan códigos de negocio descriptivos.
 */
function normalizarRegistrosSinIds(registros = []) {
    return registros.map((r, idx) => {
        const fechaLimpia = String(r.fecha || '').replace(/-/g, '').slice(0, 8) || '20261104';
        const codigo = r.codigo_registro || `REG-${fechaLimpia}-${String(idx + 1).padStart(3, '0')}`;
        const curso = r.curso || (r.grado ? `${r.grado}°${r.grupo || ''}` : 'Sin curso');
        const jornada = r.jornada || 'Mañana';
        const caracter = r.caracter || (r.es_justificable ? 'Justificada' : 'No justificada');

        return {
            codigo_registro: codigo,
            fecha: formatearFecha(r.fecha),
            hora_llegada: formatearHora(r.hora_llegada),
            hora_timbre: formatearHora(r.hora_timbre || '06:30'),
            documento_estudiante: String(r.documento_estudiante || r.documento || '—'),
            estudiante: String(r.estudiante || 'Estudiante'),
            curso: String(curso),
            jornada: String(jornada),
            motivo: String(r.motivo || 'Sin especificar'),
            caracter: String(caracter),
            minutos_tarde: Number(r.minutos_tarde ?? 0),
            acudiente: String(r.acudiente || 'Registrado en ficha'),
            registrado_por: String(r.registrado_por || 'Coordinación de Convivencia'),
            observaciones: String(r.observaciones || 'Sin observaciones')
        };
    });
}

/**
 * Genera un documento PDF corporativo en servidor con encabezado, logo vectorial,
 * metadatos del solicitante, resumen KPI, tabla sin IDs internos y pie con paginación.
 */
function generarBufferPDF(payload = {}) {
    return new Promise((resolve, reject) => {
        try {
            const registros = normalizarRegistrosSinIds(payload.registros || []);
            const criterios = payload.criterios || {};
            const solicitante = payload.solicitante || 'Administrador / Coordinador';
            const rolSolicitante = payload.rol_solicitante || 'COORDINADOR';
            const fechaGeneracion = new Date().toLocaleString('es-CO', {
                dateStyle: 'short',
                timeStyle: 'short'
            });

            const total = registros.length;
            const justificadas = registros.filter((r) => r.caracter === 'Justificada').length;
            const noJustificadas = total - justificadas;
            const promedioMin = total > 0
                ? (registros.reduce((acc, r) => acc + r.minutos_tarde, 0) / total).toFixed(1)
                : '0.0';

            const doc = new PDFDocument({
                size: 'LETTER',
                layout: 'landscape',
                margins: { top: 36, bottom: 42, left: 36, right: 36 },
                bufferPages: true
            });

            const buffers = [];
            doc.on('data', (chunk) => buffers.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(buffers)));
            doc.on('error', reject);

            const pageWidth = doc.page.width;
            const contentWidth = pageWidth - 72;

            function dibujarEncabezadoCorporativo() {
                // Fondo azul oscuro institucional (#121023)
                doc.rect(36, 28, contentWidth, 64).fill('#121023');

                // Franja inferior dorada (#FFDF2D)
                doc.rect(36, 90, contentWidth, 4).fill('#FFDF2D');

                // Escudo / Emblema institucional en dorado (#FFDF2D)
                doc.roundedRect(48, 38, 44, 44, 8).fill('#FFDF2D');
                doc.fillColor('#121023').font('Helvetica-Bold').fontSize(13).text('IETCP', 48, 53, {
                    width: 44,
                    align: 'center'
                });

                // Textos institucionales
                doc.fillColor('#FFDF2D')
                    .font('Helvetica-Bold')
                    .fontSize(8.5)
                    .text('SISTEMA DE CONTROL Y AUDITORÍA DE LLEGADAS TARDE — ASISGEST', 104, 38);

                doc.fillColor('#FFFFFF')
                    .font('Helvetica-Bold')
                    .fontSize(15)
                    .text('INSTITUCIÓN EDUCATIVA TÉCNICA COMERCIAL DE PONEDERA', 104, 51);

                doc.fillColor('#CBD5E1')
                    .font('Helvetica')
                    .fontSize(8.5)
                    .text('Informe Oficial de Auditoría y Convivencia Escolar · Sin exposición de identificadores internos', 104, 71);

                // Bloque derecho en el encabezado
                doc.fillColor('#FFFFFF')
                    .font('Helvetica-Bold')
                    .fontSize(8.5)
                    .text(`Generado: ${fechaGeneracion}`, pageWidth - 240, 42, { width: 192, align: 'right' });
                doc.fillColor('#FFDF2D')
                    .font('Helvetica')
                    .fontSize(8)
                    .text(`Solicitante: ${solicitante} (${rolSolicitante})`, pageWidth - 240, 56, { width: 192, align: 'right' });
                doc.fillColor('#E2E8F0')
                    .fontSize(8)
                    .text(
                        `Periodo: ${formatearFecha(criterios.desde || 'Inicio')} a ${formatearFecha(criterios.hasta || 'Hoy')}`,
                        pageWidth - 240,
                        70,
                        { width: 192, align: 'right' }
                    );
            }

            function dibujarCabeceraTabla(yPos) {
                doc.rect(36, yPos, contentWidth, 22).fill('#1E293B');
                doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.8);

                const cols = [
                    { titulo: 'CÓDIGO NEGOCIO', x: 40, w: 78 },
                    { titulo: 'FECHA / HORA', x: 120, w: 72 },
                    { titulo: 'DOCUMENTO', x: 194, w: 62 },
                    { titulo: 'ESTUDIANTE', x: 258, w: 125 },
                    { titulo: 'CURSO / JORNADA', x: 385, w: 75 },
                    { titulo: 'MOTIVO DE TARDANZA', x: 462, w: 96 },
                    { titulo: 'CARÁCTER', x: 560, w: 62 },
                    { titulo: 'RETRASO', x: 624, w: 46 },
                    { titulo: 'REGISTRADO POR', x: 672, w: 80 }
                ];

                cols.forEach((c) => {
                    doc.text(c.titulo, c.x, yPos + 7, { width: c.w, lineBreak: false });
                });
                return yPos + 22;
            }

            dibujarEncabezadoCorporativo();

            // Banda de criterios y KPIs en la primera página
            let y = 104;
            doc.roundedRect(36, y, contentWidth, 36, 5).fillAndStroke('#F8FAFC', '#E2E8F0');
            doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5);
            doc.text(
                `Criterios aplicados: Jornada: ${criterios.jornada || 'Todas'}  |  Grado/Curso: ${criterios.grado || 'Todos'} ${criterios.grupo && criterios.grupo !== 'Todos' ? criterios.grupo : ''}  |  Motivo: ${criterios.motivo || 'Todos'}  |  Filtro: ${criterios.busqueda || 'Ninguno'}`,
                46,
                y + 7
            );
            doc.fillColor('#1E293B').font('Helvetica').fontSize(8.5);
            doc.text(
                `Resumen estadístico: Total registros: ${total}   •   Justificadas: ${justificadas}   •   No justificadas: ${noJustificadas}   •   Promedio de retraso: ${promedioMin} min`,
                46,
                y + 21
            );

            y += 46;
            y = dibujarCabeceraTabla(y);

            if (registros.length === 0) {
                doc.rect(36, y, contentWidth, 28).fill('#FFFFFF');
                doc.fillColor('#64748B')
                    .font('Helvetica-Oblique')
                    .fontSize(9)
                    .text('No se encontraron registros de llegadas tarde con los criterios seleccionados.', 46, y + 9);
            } else {
                registros.forEach((fila, idx) => {
                    if (y > doc.page.height - 72) {
                        doc.addPage();
                        dibujarEncabezadoCorporativo();
                        y = dibujarCabeceraTabla(104);
                    }

                    const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
                    doc.rect(36, y, contentWidth, 20).fill(bg);
                    doc.moveTo(36, y + 20).lineTo(36 + contentWidth, y + 20).strokeColor('#E2E8F0').lineWidth(0.5).stroke();

                    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5)
                        .text(fila.codigo_registro, 40, y + 6, { width: 78, lineBreak: false });

                    doc.fillColor('#334155').font('Helvetica').fontSize(7.5)
                        .text(`${fila.fecha} ${fila.hora_llegada}`, 120, y + 6, { width: 72, lineBreak: false })
                        .text(fila.documento_estudiante, 194, y + 6, { width: 62, lineBreak: false })
                        .text(fila.estudiante.slice(0, 28), 258, y + 6, { width: 125, lineBreak: false })
                        .text(`${fila.curso} (${fila.jornada})`, 385, y + 6, { width: 75, lineBreak: false })
                        .text(fila.motivo.slice(0, 22), 462, y + 6, { width: 96, lineBreak: false });

                    doc.fillColor(fila.caracter === 'Justificada' ? '#15803D' : '#B45309')
                        .font('Helvetica-Bold')
                        .text(fila.caracter, 560, y + 6, { width: 62, lineBreak: false });

                    doc.fillColor('#991B1B')
                        .font('Helvetica-Bold')
                        .text(`${fila.minutos_tarde} min`, 624, y + 6, { width: 46, lineBreak: false });

                    doc.fillColor('#334155')
                        .font('Helvetica')
                        .text(fila.registrado_por.slice(0, 18), 672, y + 6, { width: 80, lineBreak: false });

                    y += 20;
                });
            }

            // Pie de página corporativo con numeración en todas las páginas
            const range = doc.bufferedPageRange();
            for (let i = range.start; i < range.start + range.count; i++) {
                doc.switchToPage(i);
                const footerY = doc.page.height - 32;
                doc.moveTo(36, footerY - 4).lineTo(36 + contentWidth, footerY - 4).strokeColor('#CBD5E1').lineWidth(0.7).stroke();
                doc.fillColor('#64748B')
                    .font('Helvetica')
                    .fontSize(7.8)
                    .text(
                        'I.E. Técnica Comercial de Ponedera — Coordinación de Convivencia · Reporte oficial auditable generado por ASISGEST',
                        36,
                        footerY,
                        { width: contentWidth - 120, lineBreak: false }
                    );
                doc.fillColor('#121023')
                    .font('Helvetica-Bold')
                    .fontSize(8)
                    .text(`Página ${i + 1} de ${range.count}`, pageWidth - 150, footerY, {
                        width: 114,
                        align: 'right',
                        lineBreak: false
                    });
            }

            doc.end();
        } catch (err) {
            reject(err);
        }
    });
}

/**
 * Genera un libro Excel (.xlsx) con formato corporativo y sin IDs internos.
 */
async function generarBufferExcel(payload = {}) {
    const registros = normalizarRegistrosSinIds(payload.registros || []);
    const criterios = payload.criterios || {};
    const solicitante = payload.solicitante || 'Administrador / Coordinador';
    const rolSolicitante = payload.rol_solicitante || 'COORDINADOR';
    const fechaGeneracion = new Date().toLocaleString('es-CO', {
        dateStyle: 'short',
        timeStyle: 'short'
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'ASISGEST - I.E. Técnica Comercial de Ponedera';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Reporte Llegadas Tarde', {
        views: [{ state: 'frozen', ySplit: 6 }]
    });

    // Encabezado corporativo
    sheet.mergeCells('A1:L1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'INSTITUCIÓN EDUCATIVA TÉCNICA COMERCIAL DE PONEDERA — INFORME CORPORATIVO DE LLEGADAS TARDE';
    titleCell.font = { name: 'Segoe UI', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF121023' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    sheet.getRow(1).height = 28;

    sheet.mergeCells('A2:L2');
    const subCell = sheet.getCell('A2');
    subCell.value = `Generado: ${fechaGeneracion}   |   Solicitante: ${solicitante} (${rolSolicitante})   |   Periodo: ${formatearFecha(criterios.desde || 'Inicio')} a ${formatearFecha(criterios.hasta || 'Hoy')}`;
    subCell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF121023' } };
    subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFDF2D' } };
    subCell.alignment = { vertical: 'middle', horizontal: 'center' };
    sheet.getRow(2).height = 20;

    sheet.mergeCells('A3:L3');
    const critCell = sheet.getCell('A3');
    critCell.value = `Criterios de filtrado: Jornada=${criterios.jornada || 'Todas'} | Grado=${criterios.grado || 'Todos'} | Motivo=${criterios.motivo || 'Todos'} | Búsqueda=${criterios.busqueda || 'Ninguna'} | Total Registros=${registros.length}`;
    critCell.font = { name: 'Segoe UI', size: 9.5, italic: true, color: { argb: 'FF334155' } };
    critCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    critCell.alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(3).height = 18;

    // Fila de separación
    sheet.getRow(5).values = [
        'Código de Negocio',
        'Fecha',
        'Hora Llegada',
        'Hora Timbre',
        'Documento Estudiante',
        'Nombre Completo del Estudiante',
        'Curso',
        'Jornada',
        'Motivo de Tardanza',
        'Carácter',
        'Minutos Retraso',
        'Registrado Por'
    ];

    const headerRow = sheet.getRow(5);
    headerRow.height = 22;
    headerRow.eachCell((cell) => {
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
            top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
        };
    });

    const widths = [20, 14, 14, 14, 18, 32, 12, 14, 24, 16, 16, 26];
    widths.forEach((w, idx) => {
        sheet.getColumn(idx + 1).width = w;
    });

    registros.forEach((r, idx) => {
        const row = sheet.addRow([
            r.codigo_registro,
            r.fecha,
            r.hora_llegada,
            r.hora_timbre,
            r.documento_estudiante,
            r.estudiante,
            r.curso,
            r.jornada,
            r.motivo,
            r.caracter,
            r.minutos_tarde,
            r.registrado_por
        ]);
        const bgColor = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF8FAFC';
        row.eachCell((cell) => {
            cell.font = { name: 'Segoe UI', size: 9.5, color: { argb: 'FF1E293B' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
            cell.border = {
                bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
            };
        });
    });

    // Pie corporativo en Excel
    const footerRow = sheet.addRow([
        `Documento oficial generado por ASISGEST — I.E. Técnica Comercial de Ponedera (${fechaGeneracion}) · Sin exposición de IDs internos de base de datos.`
    ]);
    sheet.mergeCells(`A${footerRow.number}:L${footerRow.number}`);
    footerRow.getCell(1).font = { name: 'Segoe UI', size: 8.5, italic: true, color: { argb: 'FF64748B' } };

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
}

module.exports = {
    generarBufferPDF,
    generarBufferExcel,
    normalizarRegistrosSinIds
};
