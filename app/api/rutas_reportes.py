import csv
import io
from datetime import date, timedelta
from typing import Optional
from fastapi import APIRouter
from fastapi.responses import Response
from app.repositories.reporte_repo import ReporteRepository

router = APIRouter(prefix="/api/reportes", tags=["Reportes y Tablero"])
repo = ReporteRepository()


@router.get("/resumen")
def resumen(
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    jornada: Optional[str] = None,
    grado: Optional[str] = None,
    tipo_motivo: Optional[str] = None,
):
    hasta = hasta or date.today()
    desde = desde or (hasta - timedelta(days=30))
    return repo.resumen(desde, hasta, jornada=jornada, grado=grado, tipo_motivo=tipo_motivo)


@router.get("/consulta")
def consultar_reporte(
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    jornada: Optional[str] = None,
    grado: Optional[str] = None,
    grupo: Optional[str] = None,
    motivo: Optional[str] = None,
    tipo_motivo: Optional[str] = None,
    busqueda: Optional[str] = None,
    limite: Optional[int] = 500,
):
    hasta = hasta or date.today()
    desde = desde or (hasta - timedelta(days=30))
    return repo.consultar_reporte_detallado(
        desde=desde,
        hasta=hasta,
        jornada=jornada,
        grado=grado,
        grupo=grupo,
        motivo=motivo,
        tipo_motivo=tipo_motivo,
        busqueda=busqueda,
        limite=limite,
    )


@router.get("/powerbi-dataset")
def dataset_powerbi(
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    formato: Optional[str] = "json",
):
    """
    Fuente de datos anonimizada y sin IDs internos para conexión directa desde Power BI Desktop (Web Data Source).
    """
    hasta = hasta or date.today()
    desde = desde or (hasta - timedelta(days=365))
    resultado = repo.consultar_reporte_detallado(desde=desde, hasta=hasta, limite=5000)
    filas = resultado["registros"]

    if (formato or "").lower() == "csv":
        buffer = io.StringIO()
        campos = [
            "codigo_registro",
            "fecha",
            "hora_llegada",
            "hora_timbre",
            "curso",
            "jornada",
            "motivo",
            "caracter",
            "minutos_tarde",
            "registrado_por",
        ]
        writer = csv.DictWriter(buffer, fieldnames=campos, extrasaction="ignore")
        writer.writeheader()
        for f in filas:
            writer.writerow(f)
        return Response(
            content=buffer.getvalue(),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": "inline; filename=dataset_powerbi_ietcp.csv"},
        )

    return filas
