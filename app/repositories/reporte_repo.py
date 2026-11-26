import time
from app.core.database import Database


class ReporteRepository:
    """Consultas analíticas y de reportería multicriterio (mínimo 5 tablas con JOIN, sin exponer IDs internos)."""

    def __init__(self):
        self.db = Database()

    def resumen(self, desde, hasta, jornada=None, grado=None, tipo_motivo=None):
        inicio = time.perf_counter()
        conn = self.db.get_connection()
        cursor = conn.cursor()

        jornada_norm = jornada.strip().upper() if jornada and jornada.strip() and jornada.strip().upper() != "TODAS" else None
        grado_int = int(grado) if grado not in (None, "", "TODOS", "Todos") else None
        justificable_bool = None
        if tipo_motivo == "JUSTIFICABLE":
            justificable_bool = True
        elif tipo_motivo == "NO_JUSTIFICABLE":
            justificable_bool = False

        params_base = (
            desde,
            hasta,
            jornada_norm,
            jornada_norm,
            grado_int,
            grado_int,
            justificable_bool,
            justificable_bool,
        )

        filtro_sql = """
            WHERE a.estado = true
              AND a.fecha BETWEEN %s AND %s
              AND (%s::text IS NULL OR UPPER(e.jornada) = %s::text)
              AND (%s::int IS NULL OR e.grado = %s::int)
              AND (%s::boolean IS NULL OR m.es_justificable = %s::boolean)
        """

        # 1. KPIs principales (3 tablas en JOIN: asistenciaxestudiante, estudiantexcurso, motivo_tardanza)
        cursor.execute(
            f"""
            SELECT COUNT(*) AS total_tardanzas,
                   COUNT(DISTINCT a.id_estudiante) AS estudiantes_distintos,
                   COALESCE(ROUND(AVG(a.minutos_tarde), 1), 0) AS promedio_minutos,
                   COALESCE(SUM(a.minutos_tarde), 0) AS total_minutos,
                   COUNT(*) FILTER (WHERE m.es_justificable = true) AS justificadas,
                   COUNT(*) FILTER (WHERE m.es_justificable = false) AS no_justificadas,
                   CASE WHEN COUNT(*) > 0
                        THEN ROUND((COUNT(*) FILTER (WHERE m.es_justificable = true)::numeric / COUNT(*)::numeric) * 100, 1)
                        ELSE 0
                   END AS tasa_justificadas
            FROM asistenciaxestudiante a
            JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
            JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
            {filtro_sql};
            """,
            params_base,
        )
        totales = cursor.fetchone()

        # KPI 4: Estudiantes reincidentes (>= 3 llegadas tarde en el rango filtrado)
        cursor.execute(
            f"""
            SELECT COUNT(*) AS reincidentes FROM (
                SELECT a.id_estudiante
                FROM asistenciaxestudiante a
                JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
                JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
                {filtro_sql}
                GROUP BY a.id_estudiante
                HAVING COUNT(*) >= 3
            ) sub;
            """,
            params_base,
        )
        reincidentes = cursor.fetchone()["reincidentes"]
        totales["estudiantes_reincidentes"] = reincidentes

        # Gráfico 1 (Barras): Llegadas tarde por Curso y Jornada
        cursor.execute(
            f"""
            SELECT e.grado || '°' || e.grupo || ' ' || INITCAP(e.jornada) AS curso,
                   COUNT(*) AS total,
                   ROUND(AVG(a.minutos_tarde), 1) AS promedio_min
            FROM asistenciaxestudiante a
            JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
            JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
            {filtro_sql}
            GROUP BY e.grado, e.grupo, INITCAP(e.jornada)
            ORDER BY total DESC, curso ASC;
            """,
            params_base,
        )
        por_curso = cursor.fetchall()

        # Gráfico 2 (Circular / Dona): Distribución por Motivo de Tardanza
        cursor.execute(
            f"""
            SELECT m.descripcion AS motivo,
                   COUNT(*) AS total
            FROM asistenciaxestudiante a
            JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
            JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
            {filtro_sql}
            GROUP BY m.descripcion
            ORDER BY total DESC;
            """,
            params_base,
        )
        por_motivo = cursor.fetchall()

        # Gráfico 3 (Circular / Pastel): Proporción Justificadas vs. No Justificadas
        por_justificacion = [
            {"categoria": "Justificadas", "total": totales["justificadas"]},
            {"categoria": "No justificadas", "total": totales["no_justificadas"]},
        ]

        # Gráfico 4 (Barras): Comparativa por Jornada Escolar
        cursor.execute(
            f"""
            SELECT INITCAP(e.jornada) AS jornada,
                   COUNT(*) AS total
            FROM asistenciaxestudiante a
            JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
            JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
            {filtro_sql}
            GROUP BY INITCAP(e.jornada)
            ORDER BY total DESC;
            """,
            params_base,
        )
        por_jornada = cursor.fetchall()

        # Gráfico 5 (Barras): Top Estudiantes con más llegadas tarde (sin exponer IDs internos)
        cursor.execute(
            f"""
            SELECT e.nombres || ' ' || e.apellidos AS estudiante,
                   e.grado || '°' || e.grupo AS curso,
                   INITCAP(e.jornada) AS jornada,
                   COUNT(*) AS total,
                   COALESCE(SUM(a.minutos_tarde), 0) AS minutos_acumulados
            FROM asistenciaxestudiante a
            JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
            JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
            {filtro_sql}
            GROUP BY e.id_estudiante, e.nombres, e.apellidos, e.grado, e.grupo, INITCAP(e.jornada)
            ORDER BY total DESC, minutos_acumulados DESC
            LIMIT 10;
            """,
            params_base,
        )
        top_estudiantes = cursor.fetchall()

        # Gráfico 6 (Barras): Llegadas tarde por Grado Académico
        cursor.execute(
            f"""
            SELECT 'Grado ' || e.grado || '°' AS grado,
                   COUNT(*) AS total
            FROM asistenciaxestudiante a
            JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
            JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
            {filtro_sql}
            GROUP BY e.grado
            ORDER BY e.grado ASC;
            """,
            params_base,
        )
        por_grado = cursor.fetchall()

        # Serie por día (para tendencia temporal y gráfico de barras diario)
        cursor.execute(
            f"""
            SELECT a.fecha, COUNT(*) AS total
            FROM asistenciaxestudiante a
            JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
            JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
            {filtro_sql}
            GROUP BY a.fecha
            ORDER BY a.fecha ASC;
            """,
            params_base,
        )
        por_dia = cursor.fetchall()

        cursor.execute(
            "SELECT COUNT(*) AS pendientes FROM registro_notificaciones WHERE estado = true AND estado_envio = 'PENDIENTE';"
        )
        pendientes = cursor.fetchone()["pendientes"]

        cursor.execute(
            "SELECT COUNT(*) AS enviadas FROM registro_notificaciones WHERE estado = true AND estado_envio = 'ENVIADO';"
        )
        enviadas = cursor.fetchone()["enviadas"]

        conn.close()
        tiempo_ms = round((time.perf_counter() - inicio) * 1000, 2)

        return {
            "desde": desde,
            "hasta": hasta,
            "filtros_aplicados": {
                "jornada": jornada_norm or "TODAS",
                "grado": grado_int or "TODOS",
                "tipo_motivo": tipo_motivo or "TODOS",
            },
            "totales": totales,
            "notificaciones_pendientes": pendientes,
            "notificaciones_enviadas": enviadas,
            "por_dia": por_dia,
            "por_curso": por_curso,
            "por_motivo": por_motivo,
            "por_justificacion": por_justificacion,
            "por_jornada": por_jornada,
            "por_grado": por_grado,
            "top_estudiantes": top_estudiantes,
            "tiempo_ejecucion_ms": tiempo_ms,
        }

    def consultar_reporte_detallado(
        self,
        desde,
        hasta,
        jornada=None,
        grado=None,
        grupo=None,
        motivo=None,
        tipo_motivo=None,
        busqueda=None,
        limite=500,
    ):
        """
        Consulta multicriterio sobre 6 tablas relacionadas mediante JOIN:
        1. asistenciaxestudiante (a)
        2. estudiantexcurso (e)
        3. motivo_tardanza (m)
        4. usuario (u)
        5. primeraclasexgrupo (p)
        6. estudxacudiente (ea) + acudiente (ac)
        No expone ningún ID interno (id, id_estudiante, id_usuario, id_motivo).
        """
        inicio = time.perf_counter()
        conn = self.db.get_connection()
        cursor = conn.cursor()

        jornada_norm = jornada.strip().upper() if jornada and jornada.strip() and jornada.strip().upper() != "TODAS" else None
        grado_int = int(grado) if grado not in (None, "", "TODOS", "Todos") else None
        grupo_norm = grupo.strip().upper() if grupo and grupo.strip() and grupo.strip().upper() != "TODOS" else None
        motivo_norm = motivo.strip() if motivo and motivo.strip() and motivo.strip().upper() != "TODOS" else None
        justificable_bool = None
        if tipo_motivo == "JUSTIFICABLE":
            justificable_bool = True
        elif tipo_motivo == "NO_JUSTIFICABLE":
            justificable_bool = False
        patron_busqueda = f"%{busqueda.strip()}%" if busqueda and busqueda.strip() else None
        limite_seguro = max(1, min(int(limite or 500), 5000))

        query = """
            SELECT
                'REG-' || TO_CHAR(a.fecha, 'YYYYMMDD') || '-' || LPAD((ROW_NUMBER() OVER (ORDER BY a.fecha DESC, a.hora_llegada DESC))::text, 3, '0') AS codigo_registro,
                TO_CHAR(a.fecha, 'YYYY-MM-DD') AS fecha,
                TO_CHAR(a.hora_llegada, 'HH24:MI') AS hora_llegada,
                COALESCE(TO_CHAR(p.hora_inicio_timbre, 'HH24:MI'), '06:30') AS hora_timbre,
                e.documento AS documento_estudiante,
                e.nombres || ' ' || e.apellidos AS estudiante,
                e.grado || '°' || e.grupo AS curso,
                INITCAP(e.jornada) AS jornada,
                m.descripcion AS motivo,
                CASE WHEN m.es_justificable THEN 'Justificada' ELSE 'No justificada' END AS caracter,
                a.minutos_tarde,
                COALESCE(acud.nombre_acudiente, 'Sin acudiente registrado') AS acudiente,
                COALESCE(acud.telefono_acudiente, '—') AS telefono_acudiente,
                COALESCE(u.nombre_completo, 'Coordinación de Convivencia') AS registrado_por,
                COALESCE(NULLIF(TRIM(a.observaciones), ''), 'Sin observaciones') AS observaciones
            FROM asistenciaxestudiante a
            JOIN estudiantexcurso e ON e.id_estudiante = a.id_estudiante
            JOIN motivo_tardanza m ON m.id_motivo = a.id_motivo
            LEFT JOIN usuario u ON u.id_usuario = a.id_usuario
            LEFT JOIN primeraclasexgrupo p
              ON p.grado = e.grado AND p.grupo = e.grupo AND UPPER(p.jornada) = UPPER(e.jornada) AND p.estado = true
            LEFT JOIN LATERAL (
                SELECT ac.nombres || ' ' || ac.apellidos AS nombre_acudiente,
                       ac.telefono AS telefono_acudiente
                FROM estudxacudiente ea
                JOIN acudiente ac ON ac.id_acudiente = ea.id_acudiente
                WHERE ea.id_estudiante = e.id_estudiante AND ea.estado = true AND ac.estado = true
                ORDER BY ea.es_principal DESC NULLS LAST, ea.id ASC
                LIMIT 1
            ) acud ON true
            WHERE a.estado = true
              AND a.fecha BETWEEN %s AND %s
              AND (%s::text IS NULL OR UPPER(e.jornada) = %s::text)
              AND (%s::int IS NULL OR e.grado = %s::int)
              AND (%s::text IS NULL OR UPPER(e.grupo) = %s::text)
              AND (%s::text IS NULL OR LOWER(m.descripcion) = LOWER(%s::text))
              AND (%s::boolean IS NULL OR m.es_justificable = %s::boolean)
              AND (
                  %s::text IS NULL
                  OR LOWER(e.nombres || ' ' || e.apellidos) LIKE LOWER(%s::text)
                  OR e.documento LIKE %s::text
              )
            ORDER BY a.fecha DESC, a.hora_llegada DESC
            LIMIT %s;
        """

        params = (
            desde,
            hasta,
            jornada_norm,
            jornada_norm,
            grado_int,
            grado_int,
            grupo_norm,
            grupo_norm,
            motivo_norm,
            motivo_norm,
            justificable_bool,
            justificable_bool,
            patron_busqueda,
            patron_busqueda,
            patron_busqueda,
            limite_seguro,
        )

        cursor.execute(query, params)
        registros = cursor.fetchall()
        conn.close()

        tiempo_ms = round((time.perf_counter() - inicio) * 1000, 2)
        total_filas = len(registros)
        promedio_min = (
            round(sum((r["minutos_tarde"] or 0) for r in registros) / total_filas, 1)
            if total_filas > 0
            else 0
        )
        justificadas = sum(1 for r in registros if r["caracter"] == "Justificada")

        return {
            "criterios": {
                "desde": str(desde),
                "hasta": str(hasta),
                "jornada": jornada_norm or "Todas",
                "grado": grado_int or "Todos",
                "grupo": grupo_norm or "Todos",
                "motivo": motivo_norm or "Todos",
                "tipo_motivo": tipo_motivo or "Todos",
                "busqueda": busqueda or "",
            },
            "metricas": {
                "total_registros": total_filas,
                "justificadas": justificadas,
                "no_justificadas": total_filas - justificadas,
                "promedio_minutos": promedio_min,
                "tiempo_consulta_ms": tiempo_ms,
                "tamano_estimado_kb": round((total_filas * 0.38) + 4.2, 2),
            },
            "registros": registros,
        }
