import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { APPROXIMATE_SUNDARBANS_BOUNDARY, STUDY_SITES } from '../data/studySites';
import type { GibsLayerSpec, StudySite } from '../engine/types';

interface SundarbansMapProps {
  activeSite: StudySite;
  onSelectSite?: (siteId: string) => void;
  gibsLayer?: GibsLayerSpec | null;
  gibsDate?: string;
  baseStyle?: 'dark' | 'satellite';
  heightClass?: string;
  userGeoJson?: GeoJSON.GeoJsonObject | null;
}

export function SundarbansMap({
  activeSite,
  onSelectSite,
  gibsLayer = null,
  gibsDate = '2026-01-15',
  baseStyle = 'dark',
  heightClass = 'h-[430px]',
  userGeoJson = null,
}: SundarbansMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const gibsOverlayRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.GeoJSON | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [activeSite.latitude, activeSite.longitude],
      zoom: 9,
      zoomControl: true,
      attributionControl: true,
    });

    // Approximate Sundarbans Research Envelope
    const poly = L.polygon(APPROXIMATE_SUNDARBANS_BOUNDARY.coordinates, {
      color: '#22d3ee',
      weight: 1.5,
      dashArray: '6 4',
      fillColor: '#0e7490',
      fillOpacity: 0.08,
    }).addTo(map);
    poly.bindPopup(
      `<div style="font-size:12px;color:#0f172a;"><strong>${APPROXIMATE_SUNDARBANS_BOUNDARY.label}</strong><br/>${APPROXIMATE_SUNDARBANS_BOUNDARY.disclaimer}</div>`,
    );

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update base map tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }

    const tileUrl =
      baseStyle === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';

    const attr =
      baseStyle === 'satellite'
        ? 'Esri World Imagery'
        : 'Esri Dark Gray Canvas';

    baseLayerRef.current = L.tileLayer(tileUrl, {
      attribution: attr,
      maxZoom: 16,
    }).addTo(map);
    baseLayerRef.current.bringToBack();
  }, [baseStyle]);

  // Update NASA GIBS WMTS overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (gibsOverlayRef.current) {
      map.removeLayer(gibsOverlayRef.current);
      gibsOverlayRef.current = null;
    }

    if (gibsLayer) {
      const safeDate = gibsDate || gibsLayer.endDate;
      const url = `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${gibsLayer.layerId}/default/${safeDate}/${gibsLayer.tileMatrixSet}/{z}/{y}/{x}.${gibsLayer.format}`;
      gibsOverlayRef.current = L.tileLayer(url, {
        attribution: `NASA GIBS (${gibsLayer.satellite}) · ${safeDate}`,
        maxNativeZoom: 9,
        maxZoom: 14,
        opacity: 0.88,
      }).addTo(map);
    }
  }, [gibsLayer, gibsDate]);

  // Render station markers & smooth flyTo on activeSite change
  useEffect(() => {
    const map = mapRef.current;
    const group = markersLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    STUDY_SITES.forEach((site) => {
      const isSelected = site.id === activeSite.id;
      const marker = L.circleMarker([site.latitude, site.longitude], {
        radius: isSelected ? 8 : 5.5,
        color: isSelected ? '#22d3ee' : '#94a3b8',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: isSelected ? '#06b6d4' : '#0f3d34',
        fillOpacity: 0.9,
      });

      marker.bindTooltip(`${site.name} (${site.latitude.toFixed(3)}°N, ${site.longitude.toFixed(3)}°E)`, {
        direction: 'top',
      });

      marker.on('click', () => {
        onSelectSite?.(site.id);
      });

      marker.addTo(group);
    });

    map.flyTo([activeSite.latitude, activeSite.longitude], 10, {
      duration: 0.9,
    });
  }, [activeSite, onSelectSite]);

  // Render user-imported GeoJSON layer if supplied
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userLayerRef.current) {
      map.removeLayer(userLayerRef.current);
      userLayerRef.current = null;
    }
    if (userGeoJson) {
      try {
        userLayerRef.current = L.geoJSON(userGeoJson, {
          style: { color: '#f59e0b', weight: 2, fillOpacity: 0.2 },
        }).addTo(map);
      } catch {
        // ignore invalid user geometry
      }
    }
  }, [userGeoJson]);

  return (
    <div className="relative border border-[#1e2d42] bg-[#060a10]">
      <div
        ref={containerRef}
        data-testid="sundarbans-leaflet-map"
        className={`w-full ${heightClass}`}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1e2d42] bg-[#0b111c] px-3 py-2 text-[11px] text-slate-400">
        <span>
          Active Sector: <strong className="text-slate-200">{activeSite.name}</strong>{' '}
          <span className="font-mono tabular-nums text-cyan-300">
            ({activeSite.latitude.toFixed(4)}°N, {activeSite.longitude.toFixed(4)}°E)
          </span>
        </span>
        <span className="text-amber-300/90">
          Dashed boundary = Approximate research area (non-official)
        </span>
      </div>
    </div>
  );
}
