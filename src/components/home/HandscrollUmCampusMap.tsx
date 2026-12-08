import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Filter,
  MapPin,
  Minus,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  CampusEventCluster,
  CampusEventPinGroup,
  clusterCampusPinGroupsByZoom,
  resolveCampusEventPinGroups,
  UM_CAMPUS_LANDMARKS,
  UM_MAP_TILE_CONFIG,
} from '../../data/umCampusMapData';
import { Event } from '../../types/event';

interface HandscrollUmCampusMapProps {
  events: Event[];
  isScrollReady: boolean;
  isAnimating: boolean;
  reducedMotion: boolean;
  onSelectEvent: (eventId: string) => void;
}

const TILE_SIZE = 256;

/**
 * In-memory session state preserving the user's previous map centre, zoom level,
 * and active category filters across scroll close/reopen cycles without touching localStorage.
 */
interface RememberedMapViewState {
  center: { lat: number; lng: number };
  zoom: number;
  selectedCategories: string[];
}

let rememberedMapView: RememberedMapViewState = {
  center: {
    lat: UM_MAP_TILE_CONFIG.defaultCenter.lat,
    lng: UM_MAP_TILE_CONFIG.defaultCenter.lng,
  },
  zoom: UM_MAP_TILE_CONFIG.defaultZoom,
  selectedCategories: [],
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Web Mercator projection: converts WGS84 (lat, lng) to world pixel coordinates at zoom `z`.
 */
function latLngToWorldPixel(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const latRad = (lat * Math.PI) / 180;
  const sinLat = Math.sin(latRad);
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

/**
 * Inverse Web Mercator projection: converts world pixel coordinates back to WGS84 (lat, lng).
 */
function worldPixelToLatLng(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

function formatEventDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Upcoming session';
  const dayPart = date.toLocaleDateString('en-MY', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const timePart = date.toLocaleTimeString('en-MY', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${dayPart} · ${timePart}`;
}

export const HandscrollUmCampusMap: React.FC<HandscrollUmCampusMapProps> = ({
  events,
  isScrollReady,
  isAnimating,
  reducedMotion,
  onSelectEvent,
}) => {
  const { theme } = useTheme();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  // Shared GPU-composited plane holding tiles, landmark labels, and event markers in lockstep
  const synchronizedMapPlaneRef = useRef<HTMLDivElement | null>(null);
  // Direct SVG element refs so the connecting line tracks the active pin at 60-120fps during drag
  const connectorPathRef = useRef<SVGPathElement | null>(null);
  const connectorStartCircleRef = useRef<SVGCircleElement | null>(null);
  const connectorEndCircleRef = useRef<SVGCircleElement | null>(null);
  const hasAutoSelectedRef = useRef<boolean>(false);

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 450,
  });
  const [center, setCenter] = useState<{ lat: number; lng: number }>(
    () => rememberedMapView.center
  );
  const [zoom, setZoom] = useState<number>(() => rememberedMapView.zoom);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    () => rememberedMapView.selectedCategories
  );
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedEventIdx, setSelectedEventIdx] = useState<number>(0);
  const [tileStageByKey, setTileStageByKey] = useState<Record<string, 'fallback' | 'hidden'>>({});

  const panStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startClientX: number;
    startClientY: number;
    startWorldX: number;
    startWorldY: number;
    minDx: number;
    maxDx: number;
    minDy: number;
    maxDy: number;
    currentDx: number;
    currentDy: number;
  }>({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    startWorldX: 0,
    startWorldY: 0,
    minDx: -1000,
    maxDx: 1000,
    minDy: -1000,
    maxDy: 1000,
    currentDx: 0,
    currentDy: 0,
  });

  // Sync map view & filter preferences into in-memory state so closing and reopening the scroll preserves them
  useEffect(() => {
    rememberedMapView = {
      center,
      zoom,
      selectedCategories,
    };
  }, [center, zoom, selectedCategories]);

  // Measure viewport only when settled so ResizeObserver never triggers re-renders mid-animation
  useEffect(() => {
    if (!isScrollReady || isAnimating) return;
    const el = viewportRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.round(rect.width);
      const nextH = Math.round(rect.height);
      if (nextW > 0 && nextH > 0) {
        setViewportSize((prev) =>
          prev.width === nextW && prev.height === nextH
            ? prev
            : { width: nextW, height: nextH }
        );
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isScrollReady, isAnimating]);

  // Derive distinct categories directly from the live/loaded event dataset
  const availableCategories = useMemo(() => {
    const categorySet = new Set<string>();
    for (const evt of events) {
      if (evt.status !== 'CANCELLED' && evt.category && evt.category.trim().length > 0) {
        categorySet.add(evt.category.trim());
      }
    }
    return Array.from(categorySet).sort((a, b) => a.localeCompare(b));
  }, [events]);

  // Filter events by active category selection (empty array = All categories)
  const filteredEvents = useMemo(() => {
    if (selectedCategories.length === 0) return events;
    const activeSet = new Set(selectedCategories);
    return events.filter((evt) => activeSet.has(evt.category));
  }, [events, selectedCategories]);

  // Resolve filtered events into real UM building pin groups, then cluster by real WGS84 coordinates & zoom
  const pinGroups = useMemo(
    () => resolveCampusEventPinGroups(filteredEvents),
    [filteredEvents]
  );

  const clusters = useMemo(
    () => clusterCampusPinGroupsByZoom(pinGroups, zoom),
    [pinGroups, zoom]
  );

  // Pre-select the top featured UM campus event pin ONCE when the scroll first opens
  useEffect(() => {
    if (isScrollReady && !hasAutoSelectedRef.current && pinGroups.length > 0) {
      hasAutoSelectedRef.current = true;
      setSelectedGroupId(pinGroups[0].id);
      setSelectedEventIdx(0);
    }
  }, [isScrollReady, pinGroups]);

  // Keep selected card valid if active category filter removes the currently selected venue
  useEffect(() => {
    if (!selectedGroupId) return;
    const stillExists = pinGroups.some((g) => g.id === selectedGroupId);
    if (!stillExists) {
      setSelectedGroupId(null);
      setSelectedEventIdx(0);
    }
  }, [pinGroups, selectedGroupId]);

  const selectedGroup: CampusEventPinGroup | null = useMemo(() => {
    if (!selectedGroupId) return null;
    return pinGroups.find((g) => g.id === selectedGroupId) ?? null;
  }, [pinGroups, selectedGroupId]);

  const safeEventIdx =
    selectedGroup && selectedGroup.events.length > 0
      ? Math.min(selectedEventIdx, selectedGroup.events.length - 1)
      : 0;
  const activeEvent: Event | null =
    selectedGroup && selectedGroup.events.length > 0
      ? selectedGroup.events[safeEventIdx]
      : null;

  const centerWorld = useMemo(
    () => latLngToWorldPixel(center.lat, center.lng, zoom),
    [center.lat, center.lng, zoom]
  );

  const activeTemplate =
    theme === 'dark'
      ? UM_MAP_TILE_CONFIG.darkUrlTemplate
      : UM_MAP_TILE_CONFIG.lightUrlTemplate;

  // Compute visible OpenStreetMap slippy tiles with a 1-tile perimeter buffer so dragging never exposes blank edges
  const visibleTiles = useMemo(() => {
    const bufferPx = TILE_SIZE;
    const topLeftWorldX = centerWorld.x - viewportSize.width / 2 - bufferPx;
    const topLeftWorldY = centerWorld.y - viewportSize.height / 2 - bufferPx;
    const bottomRightWorldX = centerWorld.x + viewportSize.width / 2 + bufferPx;
    const bottomRightWorldY = centerWorld.y + viewportSize.height / 2 + bufferPx;

    const maxTileIdx = Math.pow(2, zoom) - 1;
    const minTileX = Math.max(0, Math.floor(topLeftWorldX / TILE_SIZE));
    const maxTileX = Math.min(maxTileIdx, Math.floor(bottomRightWorldX / TILE_SIZE));
    const minTileY = Math.max(0, Math.floor(topLeftWorldY / TILE_SIZE));
    const maxTileY = Math.min(maxTileIdx, Math.floor(bottomRightWorldY / TILE_SIZE));

    const viewportOriginWorldX = centerWorld.x - viewportSize.width / 2;
    const viewportOriginWorldY = centerWorld.y - viewportSize.height / 2;

    const tiles: Array<{
      key: string;
      primaryUrl: string;
      fallbackUrl: string;
      x: number;
      y: number;
    }> = [];

    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        const key = `${theme}_${zoom}/${tx}/${ty}`;
        const primaryUrl = activeTemplate
          .replace('{z}', String(zoom))
          .replace('{x}', String(tx))
          .replace('{y}', String(ty));
        const fallbackUrl = UM_MAP_TILE_CONFIG.fallbackUrlTemplate
          .replace('{z}', String(zoom))
          .replace('{x}', String(tx))
          .replace('{y}', String(ty));
        tiles.push({
          key,
          primaryUrl,
          fallbackUrl,
          x: tx * TILE_SIZE - viewportOriginWorldX,
          y: ty * TILE_SIZE - viewportOriginWorldY,
        });
      }
    }

    return tiles;
  }, [
    activeTemplate,
    centerWorld.x,
    centerWorld.y,
    theme,
    viewportSize.height,
    viewportSize.width,
    zoom,
  ]);

  // Exact floating-point Web Mercator projection into the shared synchronized map plane
  const projectToViewport = useCallback(
    (lat: number, lng: number): { x: number; y: number } => {
      const pt = latLngToWorldPixel(lat, lng, zoom);
      return {
        x: pt.x - centerWorld.x + viewportSize.width / 2,
        y: pt.y - centerWorld.y + viewportSize.height / 2,
      };
    },
    [centerWorld.x, centerWorld.y, viewportSize.height, viewportSize.width, zoom]
  );

  // Determine the geographical anchor of the currently selected venue (or its containing cluster)
  const selectedAnchorPos = useMemo(() => {
    if (!selectedGroup || !activeEvent) return null;
    const containingCluster = clusters.find((c) =>
      c.groups.some((g) => g.id === selectedGroup.id)
    );
    const anchorLat = containingCluster ? containingCluster.lat : selectedGroup.lat;
    const anchorLng = containingCluster ? containingCluster.lng : selectedGroup.lng;
    return projectToViewport(anchorLat, anchorLng);
  }, [activeEvent, clusters, projectToViewport, selectedGroup]);

  // Intelligently dock the desktop card on the opposite side of the viewport when the selected marker is near the right edge
  const dockCardLeftOnDesktop = useMemo(() => {
    if (!selectedAnchorPos || viewportSize.width < 768) return false;
    return selectedAnchorPos.x > viewportSize.width * 0.56;
  }, [selectedAnchorPos, viewportSize.width]);

  // Compute SVG connector geometry for a given drag offset (dx, dy)
  const computeConnectorGeometry = useCallback(
    (dx: number, dy: number) => {
      if (!selectedAnchorPos || viewportSize.width < 768) return null;

      const startX = selectedAnchorPos.x + dx;
      const startY = selectedAnchorPos.y + dy;

      if (
        startX < 8 ||
        startX > viewportSize.width - 8 ||
        startY < 8 ||
        startY > viewportSize.height - 8
      ) {
        return null;
      }

      const endX = dockCardLeftOnDesktop ? 332 : viewportSize.width - 332;
      const endY = clamp(startY, 96, Math.max(120, viewportSize.height - 110));
      const midX = (startX + endX) * 0.5;

      return {
        startX,
        startY,
        endX,
        endY,
        d: `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`,
      };
    },
    [dockCardLeftOnDesktop, selectedAnchorPos, viewportSize.height, viewportSize.width]
  );

  const connectorGeometry = useMemo(
    () => computeConnectorGeometry(0, 0),
    [computeConnectorGeometry]
  );

  // Reset plane transform cleanly whenever committed React center/zoom updates
  useEffect(() => {
    if (synchronizedMapPlaneRef.current) {
      synchronizedMapPlaneRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  }, [center.lat, center.lng, zoom]);

  const handleToggleCategory = (category: string) => {
    hasAutoSelectedRef.current = true;
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  };

  const handleClearCategories = () => {
    hasAutoSelectedRef.current = true;
    setSelectedCategories([]);
  };

  const handleCloseCard = (e?: React.MouseEvent | React.PointerEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    hasAutoSelectedRef.current = true;
    setSelectedGroupId(null);
  };

  const handlePanStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrollReady || isAnimating) return;
    if ((e.target as HTMLElement).closest('[data-map-interactive="true"]')) return;

    // Precompute allowed pixel drag delta from UM geographical bounds so panning clamps smoothly
    const topLeftBoundWorld = latLngToWorldPixel(
      UM_MAP_TILE_CONFIG.bounds.maxLat,
      UM_MAP_TILE_CONFIG.bounds.minLng,
      zoom
    );
    const bottomRightBoundWorld = latLngToWorldPixel(
      UM_MAP_TILE_CONFIG.bounds.minLat,
      UM_MAP_TILE_CONFIG.bounds.maxLng,
      zoom
    );

    panStateRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWorldX: centerWorld.x,
      startWorldY: centerWorld.y,
      minDx: centerWorld.x - bottomRightBoundWorld.x,
      maxDx: centerWorld.x - topLeftBoundWorld.x,
      minDy: centerWorld.y - bottomRightBoundWorld.y,
      maxDy: centerWorld.y - topLeftBoundWorld.y,
      currentDx: 0,
      currentDy: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePanMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panStateRef.current.active) return;
    const rawDx = e.clientX - panStateRef.current.startClientX;
    const rawDy = e.clientY - panStateRef.current.startClientY;
    if (Math.hypot(rawDx, rawDy) > 4) {
      panStateRef.current.moved = true;
    }

    const dx = clamp(rawDx, panStateRef.current.minDx, panStateRef.current.maxDx);
    const dy = clamp(rawDy, panStateRef.current.minDy, panStateRef.current.maxDy);
    panStateRef.current.currentDx = dx;
    panStateRef.current.currentDy = dy;

    // Move tiles, landmark labels, and event markers together as one GPU-locked plane (zero drift, zero React lag)
    if (synchronizedMapPlaneRef.current) {
      synchronizedMapPlaneRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0px)`;
    }

    // Keep the SVG connecting line attached to the moving pin in real time during drag
    if (connectorPathRef.current) {
      const liveConn = computeConnectorGeometry(dx, dy);
      if (liveConn) {
        connectorPathRef.current.style.opacity = '1';
        connectorPathRef.current.setAttribute('d', liveConn.d);
        if (connectorStartCircleRef.current) {
          connectorStartCircleRef.current.style.opacity = '1';
          connectorStartCircleRef.current.setAttribute('cx', String(liveConn.startX));
          connectorStartCircleRef.current.setAttribute('cy', String(liveConn.startY));
        }
        if (connectorEndCircleRef.current) {
          connectorEndCircleRef.current.style.opacity = '1';
          connectorEndCircleRef.current.setAttribute('cx', String(liveConn.endX));
          connectorEndCircleRef.current.setAttribute('cy', String(liveConn.endY));
        }
      } else {
        connectorPathRef.current.style.opacity = '0';
        if (connectorStartCircleRef.current) connectorStartCircleRef.current.style.opacity = '0';
        if (connectorEndCircleRef.current) connectorEndCircleRef.current.style.opacity = '0';
      }
    }
  };

  const handlePanEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panStateRef.current.active) return;
    const wasTapOutside = !panStateRef.current.moved;
    const { startWorldX, startWorldY, currentDx, currentDy } = panStateRef.current;
    panStateRef.current.active = false;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (wasTapOutside) {
      if (synchronizedMapPlaneRef.current) {
        synchronizedMapPlaneRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      if (selectedGroupId) {
        setSelectedGroupId(null);
      }
      return;
    }

    // Commit final geographical center once pointer drag finishes
    const nextWorldX = startWorldX - currentDx;
    const nextWorldY = startWorldY - currentDy;
    const nextLatLng = worldPixelToLatLng(nextWorldX, nextWorldY, zoom);

    setCenter({
      lat: clamp(
        nextLatLng.lat,
        UM_MAP_TILE_CONFIG.bounds.minLat,
        UM_MAP_TILE_CONFIG.bounds.maxLat
      ),
      lng: clamp(
        nextLatLng.lng,
        UM_MAP_TILE_CONFIG.bounds.minLng,
        UM_MAP_TILE_CONFIG.bounds.maxLng
      ),
    });
  };

  // Zoom around a specific viewport anchor point so the geographical feature under the cursor stays locked
  const zoomAroundViewportPoint = useCallback(
    (nextZoomRaw: number, anchorX: number, anchorY: number) => {
      const nextZoom = clamp(
        nextZoomRaw,
        UM_MAP_TILE_CONFIG.minZoom,
        UM_MAP_TILE_CONFIG.maxZoom
      );
      if (nextZoom === zoom) return;

      const anchorWorldX = centerWorld.x - viewportSize.width / 2 + anchorX;
      const anchorWorldY = centerWorld.y - viewportSize.height / 2 + anchorY;
      const anchorLatLng = worldPixelToLatLng(anchorWorldX, anchorWorldY, zoom);

      const newAnchorWorld = latLngToWorldPixel(
        anchorLatLng.lat,
        anchorLatLng.lng,
        nextZoom
      );
      const nextCenterWorldX = newAnchorWorld.x - anchorX + viewportSize.width / 2;
      const nextCenterWorldY = newAnchorWorld.y - anchorY + viewportSize.height / 2;
      const nextCenterLatLng = worldPixelToLatLng(
        nextCenterWorldX,
        nextCenterWorldY,
        nextZoom
      );

      setZoom(nextZoom);
      setCenter({
        lat: clamp(
          nextCenterLatLng.lat,
          UM_MAP_TILE_CONFIG.bounds.minLat,
          UM_MAP_TILE_CONFIG.bounds.maxLat
        ),
        lng: clamp(
          nextCenterLatLng.lng,
          UM_MAP_TILE_CONFIG.bounds.minLng,
          UM_MAP_TILE_CONFIG.bounds.maxLng
        ),
      });
    },
    [centerWorld.x, centerWorld.y, viewportSize.height, viewportSize.width, zoom]
  );

  // Attach non-passive wheel zoom listener so mouse wheel / trackpad zooms smoothly around cursor
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !isScrollReady || isAnimating) return;

    let lastWheelAt = 0;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheelAt < 140) return;
      if (Math.abs(e.deltaY) < 4) return;
      lastWheelAt = now;

      const rect = el.getBoundingClientRect();
      const anchorX = e.clientX - rect.left;
      const anchorY = e.clientY - rect.top;
      const delta = e.deltaY < 0 ? 1 : -1;
      zoomAroundViewportPoint(zoom + delta, anchorX, anchorY);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [isAnimating, isScrollReady, zoom, zoomAroundViewportPoint]);

  const handleZoomChange = (delta: number) => {
    zoomAroundViewportPoint(
      zoom + delta,
      viewportSize.width / 2,
      viewportSize.height / 2
    );
  };

  const handleResetView = () => {
    setCenter({
      lat: UM_MAP_TILE_CONFIG.defaultCenter.lat,
      lng: UM_MAP_TILE_CONFIG.defaultCenter.lng,
    });
    setZoom(UM_MAP_TILE_CONFIG.defaultZoom);
  };

  const handleSelectPinGroup = (group: CampusEventPinGroup) => {
    hasAutoSelectedRef.current = true;
    setSelectedGroupId(group.id);
    setSelectedEventIdx(0);
    const isDesktop = viewportSize.width >= 768;
    const offsetLng = isDesktop ? 0.0014 : 0;
    setCenter({
      lat: clamp(
        group.lat,
        UM_MAP_TILE_CONFIG.bounds.minLat,
        UM_MAP_TILE_CONFIG.bounds.maxLat
      ),
      lng: clamp(
        group.lng + offsetLng,
        UM_MAP_TILE_CONFIG.bounds.minLng,
        UM_MAP_TILE_CONFIG.bounds.maxLng
      ),
    });
  };

  const handleClusterClick = (cluster: CampusEventCluster) => {
    hasAutoSelectedRef.current = true;
    if (cluster.venueCount === 1) {
      handleSelectPinGroup(cluster.primaryGroup);
      return;
    }

    if (zoom < UM_MAP_TILE_CONFIG.maxZoom) {
      const nextZoom = clamp(
        zoom + 1,
        UM_MAP_TILE_CONFIG.minZoom,
        UM_MAP_TILE_CONFIG.maxZoom
      );
      setZoom(nextZoom);
      setCenter({
        lat: clamp(
          cluster.lat,
          UM_MAP_TILE_CONFIG.bounds.minLat,
          UM_MAP_TILE_CONFIG.bounds.maxLat
        ),
        lng: clamp(
          cluster.lng,
          UM_MAP_TILE_CONFIG.bounds.minLng,
          UM_MAP_TILE_CONFIG.bounds.maxLng
        ),
      });
      return;
    }

    handleSelectPinGroup(cluster.primaryGroup);
  };

  const strokeColor =
    theme === 'dark' ? 'rgba(16, 185, 129, 0.85)' : 'rgba(21, 128, 61, 0.72)';
  const endpointColor =
    theme === 'dark' ? 'rgba(5, 150, 105, 0.96)' : 'rgba(21, 128, 61, 0.95)';

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePanStart}
      onPointerMove={handlePanMove}
      onPointerUp={handlePanEnd}
      onPointerCancel={handlePanEnd}
      className="relative h-[430px] w-full cursor-grab select-none overflow-hidden rounded-[12px] bg-[#E8ECEF] active:cursor-grabbing dark:bg-[#1A202C] sm:h-[470px]"
      role="region"
      aria-label="Interactive Universiti Malaya Geographical Campus Map"
    >
      {/* Subtle Cartographic Reference Grid (Visible while tiles load or if offline) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(100,116,139,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.14) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Unified GPU-Synchronized World Plane: Tiles + Landmark Labels + Geographical Event Markers */}
      <div
        ref={synchronizedMapPlaneRef}
        className="absolute inset-0 will-change-transform"
        style={{ transform: 'translate3d(0px, 0px, 0px)' }}
      >
        {/* Key-Free OpenStreetMap Slippy Tile Layer */}
        <div className="pointer-events-none absolute inset-0">
          {visibleTiles.map((tile) => {
            const stage = tileStageByKey[tile.key];
            if (stage === 'hidden') return null;
            const src = stage === 'fallback' ? tile.fallbackUrl : tile.primaryUrl;

            return (
              <img
                key={tile.key}
                src={src}
                alt=""
                draggable={false}
                decoding="async"
                onError={() =>
                  setTileStageByKey((prev) => {
                    const current = prev[tile.key];
                    if (!current && tile.primaryUrl !== tile.fallbackUrl) {
                      return { ...prev, [tile.key]: 'fallback' };
                    }
                    if (current === 'hidden') return prev;
                    return { ...prev, [tile.key]: 'hidden' };
                  })
                }
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  transform: `translate3d(${tile.x}px, ${tile.y}px, 0px)`,
                  width: `${TILE_SIZE}px`,
                  height: `${TILE_SIZE}px`,
                  maxWidth: 'none',
                }}
              />
            );
          })}
        </div>

        {/* Lightweight Crisp UM Campus Landmark Pills */}
        <div className="pointer-events-none absolute inset-0">
          {UM_CAMPUS_LANDMARKS.filter(
            (lm) => lm.showLabelByDefault || zoom >= 17
          ).map((landmark) => {
            const pos = projectToViewport(landmark.lat, landmark.lng);
            if (
              pos.x < -TILE_SIZE ||
              pos.x > viewportSize.width + TILE_SIZE ||
              pos.y < -TILE_SIZE ||
              pos.y > viewportSize.height + TILE_SIZE
            ) {
              return null;
            }
            return (
              <div
                key={landmark.id}
                style={{
                  transform: `translate3d(${pos.x}px, ${pos.y + 16}px, 0px) translateX(-50%)`,
                }}
                className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-[#CFD5DF] bg-white/95 px-2 py-0.5 text-[10px] font-medium tracking-tight text-[#1D1D1F] shadow-sm dark:border-[#343C4B] dark:bg-[#181D27]/95 dark:text-[#F3F4F6]"
              >
                {landmark.shortName}
              </div>
            );
          })}
        </div>

        {/* Geographical Event Markers & Zoom-Adaptive Clusters */}
        <div className="absolute inset-0">
          {clusters.map((cluster) => {
            const pos = projectToViewport(cluster.lat, cluster.lng);
            if (
              pos.x < -TILE_SIZE ||
              pos.x > viewportSize.width + TILE_SIZE ||
              pos.y < -TILE_SIZE ||
              pos.y > viewportSize.height + TILE_SIZE
            ) {
              return null;
            }

            const isMultiVenueCluster = cluster.venueCount > 1;
            const isSelected = Boolean(
              selectedGroup && cluster.groups.some((g) => g.id === selectedGroup.id)
            );
            const count = cluster.totalEvents;

            const ariaLabel = isMultiVenueCluster
              ? `${cluster.venueCount} campus venues with ${count} events — click to zoom in`
              : `${cluster.primaryGroup.shortName}: ${count} ${
                  count === 1 ? 'event' : 'events'
                }`;

            return (
              <button
                key={cluster.id}
                type="button"
                tabIndex={isScrollReady ? 0 : -1}
                data-map-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClusterClick(cluster);
                }}
                aria-label={ariaLabel}
                style={{
                  transform: `translate3d(${pos.x}px, ${pos.y}px, 0px) translate(-50%, -50%)`,
                }}
                className={`group absolute left-0 top-0 z-10 flex items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-[#15803D] dark:focus:ring-[#34D399] ${
                  isSelected ? 'z-20' : ''
                }`}
              >
                {/* Inner scale wrapper so hover/selection scaling never alters geographical anchor coordinates */}
                <span
                  className={`relative flex items-center justify-center ${
                    reducedMotion ? '' : 'transition-transform duration-150'
                  } ${isSelected ? 'scale-115' : 'group-hover:scale-110'}`}
                >
                  {/* Subtle outer halo */}
                  <span
                    className={`absolute rounded-full ${
                      isMultiVenueCluster
                        ? 'h-10 w-10 bg-[#15803D]/20 group-hover:bg-[#15803D]/28 dark:bg-[#10B981]/24'
                        : isSelected
                        ? 'h-9 w-9 bg-[#15803D]/25 dark:bg-[#10B981]/30'
                        : 'h-7 w-7 bg-[#15803D]/15 group-hover:bg-[#15803D]/25 dark:bg-[#10B981]/20'
                    }`}
                  />

                  {/* Circular Marker: Multi-Venue Metallic-Rimmed Cluster vs. Single Venue Marker */}
                  {isMultiVenueCluster ? (
                    <span
                      className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#E2E8F0] bg-[#166534] text-[11px] font-bold tracking-tight text-white shadow-md ring-1 ring-black/15 dark:border-[#334155] dark:bg-[#059669] dark:text-[#F8FAFC] dark:ring-white/15 ${
                        isSelected ? 'ring-2 ring-[#15803D] dark:ring-[#34D399]' : ''
                      }`}
                    >
                      {count}
                    </span>
                  ) : (
                    <span
                      className={`relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow-md dark:border-[#11151D] ${
                        isSelected
                          ? 'bg-[#1B4332] ring-2 ring-[#15803D] dark:bg-[#10B981] dark:text-[#051B11] dark:ring-[#34D399]'
                          : 'bg-[#15803D] dark:bg-[#10B981] dark:text-[#051B11]'
                      }`}
                    >
                      {count > 1 ? (
                        count
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-white dark:bg-[#051B11]" />
                      )}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtle Edge Vignette Blending Map Into Scroll Parchment */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_20px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_0_26px_rgba(0,0,0,0.45)]"
      />

      {/* Curved SVG Connector Line From Selected Venue Pin to Liquid Glass Event Card */}
      {selectedGroup && activeEvent && viewportSize.width >= 768 && !isAnimating && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            ref={connectorPathRef}
            d={connectorGeometry?.d ?? ''}
            style={{ opacity: connectorGeometry ? 1 : 0 }}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinecap="round"
          />
          <circle
            ref={connectorStartCircleRef}
            cx={connectorGeometry?.startX ?? 0}
            cy={connectorGeometry?.startY ?? 0}
            style={{ opacity: connectorGeometry ? 1 : 0 }}
            r="3.5"
            fill={endpointColor}
          />
          <circle
            ref={connectorEndCircleRef}
            cx={connectorGeometry?.endX ?? 0}
            cy={connectorGeometry?.endY ?? 0}
            style={{ opacity: connectorGeometry ? 1 : 0 }}
            r="3.5"
            fill={endpointColor}
          />
        </svg>
      )}

      {/* Top-Left Map Compass & Coordinate Readout Pill */}
      <div
        data-map-interactive="true"
        className="surface-titanium absolute left-3 top-3 z-20 flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] text-[#1D1D1F] dark:text-[#F5F5F7]"
      >
        <Compass className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
        <span className="font-medium">Pantai Valley, UM</span>
        <span className="hidden text-[#6E6E73] dark:text-[#9CA3AF] sm:inline tabular-nums">
          · {center.lat.toFixed(4)}°N, {center.lng.toFixed(4)}°E
        </span>
      </div>

      {/* Top-Right Titanium Zoom & Re-Center Controls */}
      <div
        data-map-interactive="true"
        className="surface-titanium absolute right-3 top-3 z-20 flex items-center gap-1 rounded-full p-1"
      >
        <button
          type="button"
          tabIndex={isScrollReady ? 0 : -1}
          onClick={(e) => {
            e.stopPropagation();
            handleZoomChange(1);
          }}
          disabled={zoom >= UM_MAP_TILE_CONFIG.maxZoom}
          aria-label="Zoom in on Universiti Malaya map"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#1D1D1F] transition hover:bg-black/5 disabled:opacity-40 dark:text-[#F5F5F7] dark:hover:bg-white/10"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          tabIndex={isScrollReady ? 0 : -1}
          onClick={(e) => {
            e.stopPropagation();
            handleZoomChange(-1);
          }}
          disabled={zoom <= UM_MAP_TILE_CONFIG.minZoom}
          aria-label="Zoom out on Universiti Malaya map"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#1D1D1F] transition hover:bg-black/5 disabled:opacity-40 dark:text-[#F5F5F7] dark:hover:bg-white/10"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          tabIndex={isScrollReady ? 0 : -1}
          onClick={(e) => {
            e.stopPropagation();
            handleResetView();
          }}
          aria-label="Re-center map on Universiti Malaya"
          className="rounded-full px-2.5 py-1 text-[11px] font-medium text-[#15803D] transition hover:bg-[#15803D]/10 dark:text-[#34D399] dark:hover:bg-[#10B981]/15"
        >
          Center UM
        </button>
      </div>

      {/* Compact Floating Liquid Glass Category Filter Bar */}
      {availableCategories.length > 0 && (
        <div
          data-map-interactive="true"
          onPointerDown={(e) => e.stopPropagation()}
          role="toolbar"
          aria-label="Filter campus map events by category"
          className={`${
            isAnimating
              ? 'border border-[#CFD5DF] bg-white/95 dark:border-[#343C4B] dark:bg-[#181D27]/95'
              : 'liquid-glass'
          } absolute left-3 right-3 top-13 z-20 flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full px-2.5 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:bottom-9 sm:top-auto sm:max-w-[calc(100%-348px)] ${
            dockCardLeftOnDesktop ? 'sm:left-auto sm:right-3' : 'sm:left-3 sm:right-auto'
          }`}
        >
          <span className="inline-flex shrink-0 items-center gap-1 pl-1 pr-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#9CA3AF]">
            <Filter className="h-3 w-3 text-[#15803D] dark:text-[#34D399]" />
            <span className="hidden md:inline">Filter</span>
          </span>

          <button
            type="button"
            tabIndex={isScrollReady ? 0 : -1}
            onClick={handleClearCategories}
            aria-pressed={selectedCategories.length === 0}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              selectedCategories.length === 0
                ? 'bg-[#15803D] text-white shadow-xs dark:bg-[#10B981] dark:text-[#051B11]'
                : 'text-[#1D1D1F] hover:bg-black/5 dark:text-[#E5E7EB] dark:hover:bg-white/10'
            }`}
          >
            All
          </button>

          {availableCategories.map((category) => {
            const isActive = selectedCategories.includes(category);
            return (
              <button
                key={category}
                type="button"
                tabIndex={isScrollReady ? 0 : -1}
                onClick={() => handleToggleCategory(category)}
                aria-pressed={isActive}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  isActive
                    ? 'bg-[#15803D] text-white shadow-xs dark:bg-[#10B981] dark:text-[#051B11]'
                    : 'text-[#1D1D1F] hover:bg-black/5 dark:text-[#E5E7EB] dark:hover:bg-white/10'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      )}

      {/* Empty Filter State Pill when selected categories have 0 matching events */}
      {selectedCategories.length > 0 && pinGroups.length === 0 && (
        <div
          data-map-interactive="true"
          className="surface-titanium absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-[#1D1D1F] dark:text-[#F5F5F7]"
        >
          <span>No campus events match the selected categories</span>
          <button
            type="button"
            tabIndex={isScrollReady ? 0 : -1}
            onClick={handleClearCategories}
            className="font-semibold text-[#15803D] hover:underline dark:text-[#34D399]"
          >
            Show all
          </button>
        </div>
      )}

      {/* Liquid Glass Event Information Flash Card (Automatically docks left or right so it never covers the selected marker) */}
      {selectedGroup && activeEvent && (
        <div
          data-map-interactive="true"
          onPointerDown={(e) => e.stopPropagation()}
          className={`${
            isAnimating
              ? 'border border-[#CFD5DF] bg-white/95 shadow-lg dark:border-[#343C4B] dark:bg-[#181D27]/95'
              : 'liquid-glass-popover'
          } absolute bottom-8 left-3 right-3 z-30 rounded-[20px] p-4 sm:top-14 sm:bottom-auto sm:w-[316px] ${
            dockCardLeftOnDesktop ? 'sm:left-4 sm:right-auto' : 'sm:left-auto sm:right-4'
          }`}
        >
          {/* Card Header: Status + Venue + Close Button */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
              {activeEvent.isRecommended ? (
                <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#34D399]">
                  <Sparkles className="h-3 w-3" />
                  AI PICK
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#15803D] dark:text-[#34D399]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
                  {activeEvent.status === 'FULL' ? 'FULL' : 'LIVE'}
                </span>
              )}
              <span className="truncate text-[#6E6E73] dark:text-[#9CA3AF]">
                · {selectedGroup.shortName}
              </span>
            </div>

            <button
              type="button"
              tabIndex={isScrollReady ? 0 : -1}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleCloseCard}
              aria-label="Close event preview card"
              className="relative z-10 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6E6E73] transition hover:bg-black/10 hover:text-[#1D1D1F] active:scale-95 dark:text-[#9CA3AF] dark:hover:bg-white/15 dark:hover:text-[#F5F5F7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Multi-Event Switcher when multiple events share the same UM venue */}
          {selectedGroup.events.length > 1 && (
            <div className="mt-2 flex items-center justify-between rounded-xl border border-[#D5DAE2]/80 bg-black/[0.03] px-2.5 py-1 text-[11px] dark:border-[#2E3746] dark:bg-white/[0.04]">
              <span className="font-medium text-[#6E6E73] dark:text-[#9CA3AF]">
                Event {safeEventIdx + 1} of {selectedGroup.events.length} at{' '}
                {selectedGroup.shortName}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  tabIndex={isScrollReady ? 0 : -1}
                  onClick={() =>
                    setSelectedEventIdx((prev) =>
                      prev > 0 ? prev - 1 : selectedGroup.events.length - 1
                    )
                  }
                  aria-label="Previous event at this location"
                  className="flex h-5 w-5 items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  tabIndex={isScrollReady ? 0 : -1}
                  onClick={() =>
                    setSelectedEventIdx((prev) =>
                      prev + 1 < selectedGroup.events.length ? prev + 1 : 0
                    )
                  }
                  aria-label="Next event at this location"
                  className="flex h-5 w-5 items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Event Title & Category */}
          <h3 className="mt-2 line-clamp-2 font-display text-[15px] font-semibold leading-snug tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            {activeEvent.title}
          </h3>

          <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF]">
            {activeEvent.shortDescription ?? activeEvent.description}
          </p>

          {/* Schedule, Venue & Capacity Metadata */}
          <div className="mt-3 space-y-1.5 border-t border-[#E5E5EA]/80 pt-2.5 text-[11px] text-[#6E6E73] dark:border-[#272E3B] dark:text-[#9CA3AF]">
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
              <span className="truncate">{formatEventDateTime(activeEvent.startDateTime)}</span>
            </div>

            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
              <span className="truncate">
                {activeEvent.venue} ({selectedGroup.lat.toFixed(4)}°N,{' '}
                {selectedGroup.lng.toFixed(4)}°E)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#34D399]" />
              <span>
                {Math.max(0, activeEvent.capacity - activeEvent.registeredCount)} of{' '}
                {activeEvent.capacity} spots available
              </span>
            </div>
          </div>

          {/* Primary Action: Navigate to Event Details Page */}
          <button
            type="button"
            tabIndex={isScrollReady ? 0 : -1}
            onClick={() => onSelectEvent(activeEvent.id)}
            className="mt-3.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#15803D] px-4 text-xs font-semibold text-white shadow-sm transition duration-200 hover:bg-[#166534] active:scale-[0.99] dark:bg-[#10B981] dark:text-[#051B11] dark:hover:bg-[#34D399]"
          >
            <span>Open Event Details</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Required OpenStreetMap Attribution & Official UM Campus Reference */}
      <div
        data-map-interactive="true"
        className="absolute bottom-2 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#4B5563] dark:text-[#9CA3AF]"
      >
        <span className="rounded-md border border-[#CFD5DF]/80 bg-white/90 px-2 py-0.5 dark:border-[#323947] dark:bg-[#161A22]/90">
          {UM_MAP_TILE_CONFIG.attribution} · Universiti Malaya Pantai Valley
        </span>
        <a
          href={UM_MAP_TILE_CONFIG.officialReferenceUrl}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={isScrollReady ? 0 : -1}
          className="rounded-md border border-[#CFD5DF]/80 bg-white/90 px-2 py-0.5 font-medium text-[#15803D] underline-offset-2 hover:underline dark:border-[#323947] dark:bg-[#161A22]/90 dark:text-[#34D399]"
        >
          Official UM Campus Map ↗
        </a>
      </div>
    </div>
  );
};
