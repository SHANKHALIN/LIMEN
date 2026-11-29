# LIMEN Mini (v0.1.0)

**Ecological Resilience Intelligence and Multidimensional Environmental Analysis Platform**  
*Observe. Analyse. Understand. Anticipate.*

**Repository:** `limen-mini`  
**Primary Study Area:** Indian Sundarbans, West Bengal, India  
**SDG Alignment:** SDG 13 (Climate Action) · SDG 14 (Life Below Water) · SDG 15 (Life on Land)  
**Project Status:** Experimental research prototype

---

## Central Research Question

> *Can integrating spatial, temporal, and cross-indicator environmental observations improve the identification of potential changes in ecological resilience compared with conventional single-indicator monitoring?*

---

## Architecture Overview

- **Frontend (`/src/`):** React 19, TypeScript, Tailwind CSS, Leaflet geospatial mapping, custom progressive SVG scientific charts (`motion/react`).
- **Analytical Engine (`/src/engine/`):** Pure, unit-tested TypeScript statistical engine (`qualityFilter.ts`, `statistics.ts`, `spatialAnalysis.ts`, `crossIndicator.ts`, `resilienceEngine.ts`, `uncertainty.ts`, `validation.ts`).
- **Node/Express Data Gateway (`/server.ts`):** Live server-side retrieval and disk caching (`/datasets/processed/`) for MODIS MOD13Q1 v6.1, CHIRPS v3.0 COGs, Copernicus ERA5-Land, Global Mangrove Watch v4.1.12, and Element84 EarthSearch STAC (Sentinel-2 L2A & Landsat C2 L2).
- **Standalone Python Service (`/backend/`):** Reproducible FastAPI + NumPy/Pandas/SciPy/GeoPandas implementation for local scientific execution.

---

## Real Environmental Data Attribution

1. **MODIS MOD13Q1 v6.1 (250 m, 16-day NDVI/EVI/VI_Quality):** NASA LP DAAC & ORNL DAAC REST API (`10.5067/MODIS/MOD13Q1.061`).
2. **CHIRPS v3.0 (0.05° monthly precipitation):** UCSB Climate Hazards Center (`data.chc.ucsb.edu`), fallback documentation for v2.0 via NOAA CoastWatch ERDDAP (`10.1038/sdata.2015.66`).
3. **ERA5-Land (~9 km reanalysis):** Copernicus Climate Change Service / ECMWF via Open-Meteo Archive (`10.5194/essd-13-4349-2021`). Reanalysis model output, not local ground-station measurements.
4. **Global Mangrove Watch v4.1.12 (1985–2025):** JAXA & GMW Collaborators via Zenodo (`10.5281/zenodo.21346456`; v3.0 fallback `10.5281/zenodo.6894273`). National India extent workbook retrieved automatically; Sundarbans-specific 30 m GeoTIFF/GeoJSON supported via local import.
5. **Satellite Browse & Scene Metadata:** NASA GIBS WMTS + Copernicus Sentinel-2 L2A & USGS Landsat C2 L2 via Element84 EarthSearch STAC.

---

## Running Locally

### Web Observatory (Node.js + Vite + Express)
```bash
npm install
npm run dev
# Runs on http://localhost:3000
```

### Unit Tests (Pure Analytical Engine)
```bash
npx --yes tsx --test src/engine/engine.test.ts
```

### Standalone Python FastAPI Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
pytest validation/test_suite.py
```

---

## Known Limitations

- **Spatial Resolution Mismatch:** Combines 250 m optical reflectance, ~5.5 km precipitation, ~9 km atmospheric reanalysis, and national-level GMW extent unless local 30 m Sundarbans tiles are imported.
- **Monsoon Optical Cloud Gaps:** June–September monsoon cloud cover reduces usable MODIS MOD13Q1 observations.
- **Reanalysis vs. In-Situ:** ERA5-Land does not resolve localized tidal salinity or micro-estuarine temperature gradients.
- **No Collapse Prediction:** Statistical variance, AR(1), and experimental composite scores are exploratory indicators only and must never be interpreted as deterministic predictions of ecosystem collapse.
