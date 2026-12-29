import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, Fuel, Wrench } from 'lucide-react';

// Inline crisp SVG snippets for Leaflet divIcons
const FUEL_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 22h12"/><path d="M4 9h10"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg>`;
const WRENCH_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
const PIN_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>`;

function buildCurvePoints(startLat, startLng, endLat, endLng, segments = 24) {
  const midLat = (startLat + endLat) / 2 + (endLng - startLng) * 0.14;
  const midLng = (startLng + endLng) / 2 - (endLat - startLat) * 0.14;
  const pts = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const lat = (1 - t) ** 2 * startLat + 2 * (1 - t) * t * midLat + t ** 2 * endLat;
    const lng = (1 - t) ** 2 * startLng + 2 * (1 - t) * t * midLng + t ** 2 * endLng;
    pts.push([lat, lng]);
  }
  return pts;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function MapView({
  center = { lat: 12.9716, lng: 77.6245 },
  providers = [],
  eligibleProviderIds = null,
  customerLocation = null,
  draggableCustomer = false,
  onCustomerLocationChange = null,
  activeRequest = null,
  liveProviderPos = null,
  incomingRequests = [],
  highlightedProviderId = null,
  onProviderClick = null,
  onIncomingClick = null,
  heightClass = 'h-full min-h-[380px]',
  showLegend = true,
  mode = 'customer',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const providerMarkersRef = useRef(new Map());
  const customerMarkerRef = useRef(null);
  const incomingLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const responderMarkerRef = useRef(null);
  const lastFitKeyRef = useRef('');
  const lastCenterRef = useRef(customerLocation ? `${customerLocation.lat.toFixed(3)},${customerLocation.lng.toFixed(3)}` : '');

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 13.5,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control
      .attribution({ position: 'bottomright', prefix: false })
      .addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>')
      .addTo(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      className: 'resq-osm-tiles',
    }).addTo(map);

    incomingLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    // Resize observer so split-pane / responsive switches re-measure Leaflet cleanly
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      providerMarkersRef.current.clear();
      customerMarkerRef.current = null;
      responderMarkerRef.current = null;
    };
  }, []);

  // Click-to-place breakdown spot when draggableCustomer is enabled
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !draggableCustomer || !onCustomerLocationChange) return;

    const handleClick = (e) => {
      onCustomerLocationChange({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
        fromMapClick: true,
      });
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [draggableCustomer, onCustomerLocationChange]);

  // Customer stranded location pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const loc =
      activeRequest && mode === 'customer'
        ? { lat: activeRequest.customerLat, lng: activeRequest.customerLng }
        : customerLocation;

    if (!loc) {
      if (customerMarkerRef.current) {
        customerMarkerRef.current.remove();
        customerMarkerRef.current = null;
      }
      return;
    }

    const pulseColor = activeRequest?.status === 'searching' ? 'rgba(249, 115, 22, 0.5)' : 'rgba(225, 29, 72, 0.42)';
    const icon = L.divIcon({
      className: '',
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      html: `
        <div class="resq-marker-root" style="width:36px;height:36px;">
          <div class="resq-pulse-ring" style="background:${pulseColor};"></div>
          <div style="
            position:relative;z-index:2;
            width:32px;height:32px;border-radius:9999px;
            background:#0F172A;color:#F97316;
            border:3px solid #FFFFFF;
            box-shadow:0 6px 16px rgba(15,23,42,0.35);
            display:flex;align-items:center;justify-content:center;
          ">${PIN_SVG}</div>
        </div>
      `,
    });

    if (customerMarkerRef.current) {
      customerMarkerRef.current.setLatLng([loc.lat, loc.lng]);
      customerMarkerRef.current.setIcon(icon);
      if (draggableCustomer) {
        customerMarkerRef.current.dragging?.enable();
      } else {
        customerMarkerRef.current.dragging?.disable();
      }
    } else {
      const marker = L.marker([loc.lat, loc.lng], {
        icon,
        draggable: draggableCustomer,
        zIndexOffset: 900,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onCustomerLocationChange?.({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
          fromMapClick: true,
        });
      });

      marker.bindTooltip(
        draggableCustomer ? 'Your vehicle (drag or tap map)' : 'Stranded vehicle location',
        { direction: 'top', offset: [0, -18] }
      );
      customerMarkerRef.current = marker;
    }

    // Smoothly re-center map when user picks a far preset or clicks "Use My GPS"
    if (!activeRequest && draggableCustomer) {
      const nextKey = `${loc.lat.toFixed(3)},${loc.lng.toFixed(3)}`;
      if (lastCenterRef.current !== nextKey) {
        lastCenterRef.current = nextKey;
        const curr = map.getCenter();
        const distDeg = Math.hypot(curr.lat - loc.lat, curr.lng - loc.lng);
        if (distDeg > 0.015) {
          map.flyTo([loc.lat, loc.lng], 13.5, { duration: 0.9 });
        }
      }
    }
  }, [customerLocation, activeRequest, draggableCustomer, onCustomerLocationChange, mode]);

  // Render seeded provider station / mechanic pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const currentIds = new Set(providers.map((p) => p.id));
    for (const [id, marker] of providerMarkersRef.current.entries()) {
      if (!currentIds.has(id)) {
        marker.remove();
        providerMarkersRef.current.delete(id);
      }
    }

    const assignedId = activeRequest?.assignedProviderId;

    providers.forEach((p) => {
      // Skip static base pin for currently assigned moving responder if route is active
      if (
        assignedId === p.id &&
        activeRequest &&
        ['accepted', 'en_route', 'arrived', 'in_service'].includes(activeRequest.status)
      ) {
        const existing = providerMarkersRef.current.get(p.id);
        if (existing) {
          existing.remove();
          providerMarkersRef.current.delete(p.id);
        }
        return;
      }

      const isFuel = p.category === 'fuel';
      const isEligible = eligibleProviderIds ? eligibleProviderIds.has(p.id) : true;
      const isHighlighted = highlightedProviderId === p.id;
      const bg = !p.isOnline
        ? '#94A3B8'
        : isFuel
          ? '#EA580C'
          : '#2563EB';
      const opacity = !p.isOnline ? 0.55 : isEligible || isHighlighted ? 1 : 0.42;
      const size = isHighlighted ? 34 : 28;
      const ring = isHighlighted
        ? '0 0 0 4px rgba(15,23,42,0.22), 0 8px 18px rgba(15,23,42,0.28)'
        : isEligible && p.isOnline && eligibleProviderIds
          ? `0 0 0 3px ${isFuel ? 'rgba(234,88,12,0.28)' : 'rgba(37,99,235,0.28)'}, 0 4px 12px rgba(15,23,42,0.22)`
          : '0 3px 8px rgba(15,23,42,0.22)';

      const icon = L.divIcon({
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
          <div style="
            width:${size}px;height:${size}px;border-radius:10px;
            background:${bg};color:#FFFFFF;opacity:${opacity};
            border:2.5px solid #FFFFFF;box-shadow:${ring};
            display:flex;align-items:center;justify-content:center;
            transition:transform 0.15s ease;
          ">${isFuel ? FUEL_SVG : WRENCH_SVG}</div>
        `,
      });

      const popupHtml = `
        <div style="padding:10px 12px;min-width:190px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:${
              isFuel ? '#C2410C' : '#1D4ED8'
            };">${isFuel ? 'Fuel Station' : 'Mechanic'}${p.source === 'osm' ? ' · LIVE OSM' : ''}</span>
            <span style="font-size:10px;font-weight:700;color:${
              p.isOnline ? '#059669' : '#64748B'
            };">${p.isOnline ? '● Online' : '○ Offline'}</span>
          </div>
          <div style="font-size:13px;font-weight:800;color:#0F172A;margin-top:3px;">${escapeHtml(
            p.name
          )}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px;">★ ${p.rating.toFixed(1)} · ${
            p.completedJobs
          } rescues</div>
          <div style="font-size:11px;color:#64748B;margin-top:4px;">${escapeHtml(
            p.vehicleTypes.map((v) => (v === 'two_wheeler' ? '2W' : '4W')).join(' & ')
          )} · ${
            isFuel
              ? `₹${p.petrolPrice}/L Petrol`
              : `₹${p.calloutFee} callout`
          }</div>
        </div>
      `;

      const existing = providerMarkersRef.current.get(p.id);
      if (existing) {
        existing.setLatLng([p.baseLat ?? p.lat, p.baseLng ?? p.lng]);
        existing.setIcon(icon);
        existing.setPopupContent(popupHtml);
      } else {
        const marker = L.marker([p.baseLat ?? p.lat, p.baseLng ?? p.lng], {
          icon,
          zIndexOffset: isHighlighted ? 700 : p.isOnline ? 400 : 100,
        })
          .bindPopup(popupHtml)
          .addTo(map);
        marker.on('click', () => {
          onProviderClick?.(p);
        });
        providerMarkersRef.current.set(p.id, marker);
      }
    });
  }, [providers, eligibleProviderIds, highlightedProviderId, activeRequest, onProviderClick]);

  // Incoming searching requests pins (for Provider view)
  useEffect(() => {
    const layer = incomingLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (mode !== 'provider') return;

    incomingRequests.forEach((req) => {
      const isFuel = req.serviceType === 'fuel';
      const color = isFuel ? '#EA580C' : '#2563EB';
      const icon = L.divIcon({
        className: '',
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        html: `
          <div class="resq-marker-root" style="width:40px;height:40px;">
            <div class="resq-pulse-ring" style="background:${
              isFuel ? 'rgba(234,88,12,0.55)' : 'rgba(37,99,235,0.55)'
            };"></div>
            <div style="
              position:relative;z-index:2;
              padding:3px 7px;border-radius:9999px;
              background:${color};color:#fff;font-size:10px;font-weight:800;
              border:2px solid #fff;box-shadow:0 6px 14px rgba(15,23,42,0.3);
              white-space:nowrap;
            ">${isFuel ? `${req.fuelLiters}L` : 'SOS'}</div>
          </div>
        `,
      });
      const marker = L.marker([req.customerLat, req.customerLng], {
        icon,
        zIndexOffset: 950,
      }).addTo(layer);
      marker.bindTooltip(`${req.code} · ${req.landmark}`, { direction: 'top', offset: [0, -16] });
      marker.on('click', () => onIncomingClick?.(req));
    });
  }, [incomingRequests, mode, onIncomingClick]);

  // Active assigned responder + curved route polyline
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    routeLayer.clearLayers();

    const showActive =
      activeRequest &&
      activeRequest.assignedProviderId &&
      ['accepted', 'en_route', 'arrived', 'in_service'].includes(activeRequest.status);

    if (!showActive) {
      if (responderMarkerRef.current) {
        responderMarkerRef.current.remove();
        responderMarkerRef.current = null;
      }
      return;
    }

    const pLat = liveProviderPos?.lat ?? activeRequest.providerLat ?? activeRequest.assignedProvider?.lat;
    const pLng = liveProviderPos?.lng ?? activeRequest.providerLng ?? activeRequest.assignedProvider?.lng;
    const cLat = activeRequest.customerLat;
    const cLng = activeRequest.customerLng;

    if (pLat == null || pLng == null) return;

    const isFuel = activeRequest.serviceType === 'fuel';
    const routeColor = isFuel ? '#EA580C' : '#2563EB';

    // Route curve (subtle shadow + dashed animated foreground)
    if (['accepted', 'en_route'].includes(activeRequest.status)) {
      const points = buildCurvePoints(pLat, pLng, cLat, cLng, 22);
      L.polyline(points, {
        color: '#FFFFFF',
        weight: 7,
        opacity: 0.9,
        lineCap: 'round',
      }).addTo(routeLayer);
      L.polyline(points, {
        color: routeColor,
        weight: 4,
        opacity: 0.95,
        lineCap: 'round',
        className: activeRequest.status === 'en_route' ? 'resq-route-animated' : '',
      }).addTo(routeLayer);
    }

    const icon = L.divIcon({
      className: '',
      iconSize: [42, 42],
      iconAnchor: [21, 21],
      html: `
        <div class="resq-marker-root" style="width:42px;height:42px;">
          ${
            activeRequest.status === 'en_route'
              ? `<div class="resq-pulse-ring" style="background:${
                  isFuel ? 'rgba(234,88,12,0.45)' : 'rgba(37,99,235,0.45)'
                };"></div>`
              : ''
          }
          <div style="
            position:relative;z-index:3;
            width:36px;height:36px;border-radius:12px;
            background:${routeColor};color:#FFFFFF;
            border:3px solid #FFFFFF;
            box-shadow:0 8px 20px rgba(15,23,42,0.35);
            display:flex;align-items:center;justify-content:center;
          ">${isFuel ? FUEL_SVG : WRENCH_SVG}</div>
        </div>
      `,
    });

    if (responderMarkerRef.current) {
      responderMarkerRef.current.setLatLng([pLat, pLng]);
      responderMarkerRef.current.setIcon(icon);
    } else {
      responderMarkerRef.current = L.marker([pLat, pLng], {
        icon,
        zIndexOffset: 1000,
      })
        .bindTooltip(activeRequest.assignedProvider?.shortName || 'Responder', {
          direction: 'top',
          offset: [0, -20],
        })
        .addTo(map);
    }

    // Auto-fit bounds when request changes status to accepted/en_route
    const fitKey = `${activeRequest.id}:${activeRequest.status}`;
    if (lastFitKeyRef.current !== fitKey && ['accepted', 'en_route'].includes(activeRequest.status)) {
      lastFitKeyRef.current = fitKey;
      const bounds = L.latLngBounds([
        [pLat, pLng],
        [cLat, cLng],
      ]);
      map.fitBounds(bounds.pad(0.32), { maxZoom: 15, animate: true });
    }
  }, [activeRequest, liveProviderPos]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (activeRequest && activeRequest.providerLat != null && ['accepted', 'en_route'].includes(activeRequest.status)) {
      const bounds = L.latLngBounds([
        [liveProviderPos?.lat ?? activeRequest.providerLat, liveProviderPos?.lng ?? activeRequest.providerLng],
        [activeRequest.customerLat, activeRequest.customerLng],
      ]);
      map.fitBounds(bounds.pad(0.32), { maxZoom: 15, animate: true });
    } else if (customerLocation) {
      map.setView([customerLocation.lat, customerLocation.lng], 14, { animate: true });
    } else {
      map.setView([center.lat, center.lng], 13.5, { animate: true });
    }
  };

  return (
    <div className={`relative w-full ${heightClass} overflow-hidden bg-slate-200`}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Recenter button */}
      <button
        type="button"
        onClick={handleRecenter}
        title="Recenter map"
        className="absolute top-[78px] right-[10px] z-[400] flex h-8 w-8 items-center justify-center rounded-md border border-slate-300/90 bg-white text-slate-700 shadow-sm hover:bg-slate-50 cursor-pointer"
      >
        <Crosshair className="h-4 w-4" />
      </button>

      {/* Map legend */}
      {showLegend && (
        <div className="absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-200/80 bg-white/92 px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-md backdrop-blur-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded bg-orange-600 text-white">
              <Fuel className="h-2.5 w-2.5" />
            </span>
            Petrol Station
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded bg-blue-600 text-white">
              <Wrench className="h-2.5 w-2.5" />
            </span>
            Mechanic
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
            Offline
          </span>
        </div>
      )}
    </div>
  );
}
