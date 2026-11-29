"""
LIMEN Mini v0.1.0 — Standalone Scientific Computation Service (FastAPI + NumPy/Pandas/SciPy/GeoPandas).
Run locally:
  cd backend && pip install -r requirements.txt && uvicorn main:app --host 0.0.0.0 --port 8000
"""

from typing import List, Optional
from fastapi import FastAPI
from pydantic import BaseModel
from temporal_analysis.metrics import analyze_temporal_series
from spatial_analysis.spatial_stats import compute_morans_i
from resilience_engine.composite import compute_experimental_resilience

app = FastAPI(
    title="LIMEN Mini Scientific Computation API",
    version="0.1.0",
    description="Reproducible NumPy/Pandas/SciPy/GeoPandas analytical engine for ecological resilience investigation.",
)


class SeriesPoint(BaseModel):
    date: str
    value: Optional[float]


class TemporalRequest(BaseModel):
    indicator_name: str
    units: str
    period: int = 12
    rolling_window: int = 12
    points: List[SeriesPoint]


class SpatialGridRequest(BaseModel):
    nrows: int
    ncols: int
    values: List[Optional[float]]


class ResilienceRequest(BaseModel):
    ndvi: List[Optional[float]]
    precip: List[Optional[float]]
    temp: List[Optional[float]]
    weights: dict = {"ndvi": 0.25, "precip": 0.25, "temp": 0.25, "ar1": 0.25}


@app.get("/health")
def health():
    return {"status": "ok", "service": "limen-python-engine", "version": "0.1.0"}


@app.post("/api/v1/temporal")
def temporal_endpoint(req: TemporalRequest):
    return analyze_temporal_series(
        dates=[p.date for p in req.points],
        values=[p.value for p in req.points],
        period=req.period,
        rolling_window=req.rolling_window,
    )


@app.post("/api/v1/spatial")
def spatial_endpoint(req: SpatialGridRequest):
    return compute_morans_i(req.nrows, req.ncols, req.values)


@app.post("/api/v1/resilience")
def resilience_endpoint(req: ResilienceRequest):
    return compute_experimental_resilience(req.ndvi, req.precip, req.temp, req.weights)
