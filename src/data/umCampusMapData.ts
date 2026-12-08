import { Event, EventCoordinateSource } from '../types/event';

export interface UmCampusLandmark {
  id: string;
  name: string;
  shortName: string;
  category: 'academic' | 'civic' | 'recreation' | 'student-life';
  lat: number;
  lng: number;
  keywords: string[];
  showLabelByDefault: boolean;
}

export interface CampusEventPinGroup {
  id: string;
  landmarkId: string;
  landmarkName: string;
  shortName: string;
  lat: number;
  lng: number;
  coordinateSource: EventCoordinateSource;
  events: Event[];
}

export interface CampusEventCluster {
  id: string;
  lat: number;
  lng: number;
  /** Number of distinct campus buildings/venues merged in this cluster */
  venueCount: number;
  /** Total number of events across all venues in this cluster */
  totalEvents: number;
  /** Primary venue group when venueCount === 1 */
  primaryGroup: CampusEventPinGroup;
  groups: CampusEventPinGroup[];
  events: Event[];
}

const DEFAULT_LIGHT_TILE_URL = 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png';
const DEFAULT_DARK_TILE_URL = 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png';
const DEFAULT_OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/**
 * Configurable OpenStreetMap-based raster tile provider for Universiti Malaya (Kuala Lumpur).
 * Uses key-free CARTO Voyager / Dark Matter CDN tiles by default (never blocked by OSM 403
 * Referer policy) with standard OpenStreetMap as fallback.
 */
export const UM_MAP_TILE_CONFIG = {
  lightUrlTemplate:
    import.meta.env.VITE_MAP_TILE_LIGHT_URL ??
    import.meta.env.VITE_MAP_TILE_URL_TEMPLATE ??
    DEFAULT_LIGHT_TILE_URL,
  darkUrlTemplate:
    import.meta.env.VITE_MAP_TILE_DARK_URL ??
    import.meta.env.VITE_MAP_TILE_URL_TEMPLATE ??
    DEFAULT_DARK_TILE_URL,
  fallbackUrlTemplate: DEFAULT_OSM_TILE_URL,
  attribution: '© OpenStreetMap contributors © CARTO',
  officialReferenceUrl: 'https://www.um.edu.my/campus-map',
  masterplanReferenceUrl: 'https://www.masterplan.um.edu.my/intro.php',
  defaultCenter: {
    lat: 3.1216,
    lng: 101.6544,
  },
  defaultZoom: 16,
  minZoom: 15,
  maxZoom: 18,
  /** Geographical pan bounds keeping the viewport focused on Universiti Malaya, Pantai Valley */
  bounds: {
    minLat: 3.1105,
    maxLat: 3.1335,
    minLng: 101.6445,
    maxLng: 101.6645,
  },
} as const;

/**
 * Verified real-world WGS84 coordinates for key Universiti Malaya landmarks
 * in Pantai Valley, Kuala Lumpur (3.114°N – 3.129°N, 101.650°E – 101.659°E).
 */
export const UM_CAMPUS_LANDMARKS: UmCampusLandmark[] = [
  {
    id: 'lm_dtc',
    name: 'Dewan Tunku Canselor (DTC)',
    shortName: 'Dewan Tunku Canselor',
    category: 'civic',
    lat: 3.1213,
    lng: 101.6562,
    keywords: ['dewan tunku canselor', 'dtc', 'tunku canselor'],
    showLabelByDefault: true,
  },
  {
    id: 'lm_chancellery',
    name: 'Bangunan Canseleri (Chancellery)',
    shortName: 'Chancellery',
    category: 'civic',
    lat: 3.1205,
    lng: 101.6566,
    keywords: ['chancellery', 'canseleri', 'bangunan canseleri'],
    showLabelByDefault: true,
  },
  {
    id: 'lm_fsktm',
    name: 'Faculty of Computer Science & IT (FSKTM)',
    shortName: 'FSKTM',
    category: 'academic',
    lat: 3.1282,
    lng: 101.6505,
    keywords: ['fsktm', 'computer science', 'pekom', 'the cube'],
    showLabelByDefault: true,
  },
  {
    id: 'lm_perdanasiswa',
    name: 'Kompleks Perdanasiswa (KPS)',
    shortName: 'Perdanasiswa',
    category: 'student-life',
    lat: 3.1219,
    lng: 101.6552,
    keywords: ['perdanasiswa', 'kps', 'kompleks perdanasiswa', 'hep'],
    showLabelByDefault: true,
  },
  {
    id: 'lm_library',
    name: 'UM Main Library (Perpustakaan Utama)',
    shortName: 'UM Main Library',
    category: 'academic',
    lat: 3.1228,
    lng: 101.6538,
    keywords: ['library', 'perpustakaan', 'main library'],
    showLabelByDefault: true,
  },
  {
    id: 'lm_dka',
    name: 'Dewan Kuliah A, Faculty of Science',
    shortName: 'Dewan Kuliah A',
    category: 'academic',
    lat: 3.1243,
    lng: 101.6548,
    keywords: ['dewan kuliah a', 'dka', 'faculty of science', 'science'],
    showLabelByDefault: true,
  },
  {
    id: 'lm_arena',
    name: 'UM Arena & Sports Complex',
    shortName: 'UM Arena',
    category: 'recreation',
    lat: 3.1147,
    lng: 101.6584,
    keywords: ['um arena', 'arena', 'sports', 'stadium', 'sukmum'],
    showLabelByDefault: true,
  },
  {
    id: 'lm_varsity_lake',
    name: 'Varsity Lake (Tasek Varsiti)',
    shortName: 'Varsity Lake',
    category: 'recreation',
    lat: 3.1196,
    lng: 101.6552,
    keywords: ['varsity lake', 'tasek varsiti', 'lake'],
    showLabelByDefault: true,
  },
  {
    id: 'lm_engineering',
    name: 'Faculty of Engineering',
    shortName: 'Engineering',
    category: 'academic',
    lat: 3.1186,
    lng: 101.6512,
    keywords: ['engineering', 'kejuruteraan', 'ieee'],
    showLabelByDefault: false,
  },
];

function isWithinUmCampusBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= UM_MAP_TILE_CONFIG.bounds.minLat &&
    lat <= UM_MAP_TILE_CONFIG.bounds.maxLat &&
    lng >= UM_MAP_TILE_CONFIG.bounds.minLng &&
    lng <= UM_MAP_TILE_CONFIG.bounds.maxLng
  );
}

function matchLandmarkForEvent(event: Event): UmCampusLandmark | null {
  const haystack = `${event.venue} ${event.venueLocationDetail ?? ''}`.toLowerCase();
  for (const landmark of UM_CAMPUS_LANDMARKS) {
    if (landmark.keywords.some((kw) => haystack.includes(kw))) {
      return landmark;
    }
  }
  return null;
}

/**
 * Great-circle Haversine distance in meters between two WGS84 coordinates.
 */
function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Geographical merge radius in meters by map zoom level.
 * Zooming out groups nearby campus venues; zooming in progressively separates them.
 */
function getClusterRadiusMetersForZoom(zoom: number): number {
  if (zoom <= 15) return 360;
  if (zoom === 16) return 165;
  if (zoom === 17) return 70;
  return 0; // Zoom 18: every distinct building coordinate stands on its own
}

/**
 * Resolves live or mock HappenU events to real Universiti Malaya coordinates
 * and groups co-located events at the exact same campus building.
 */
export function resolveCampusEventPinGroups(events: Event[]): CampusEventPinGroup[] {
  const activeEvents = events.filter((evt) => evt.status !== 'CANCELLED');
  const groupsByKey = new Map<string, CampusEventPinGroup>();

  for (const event of activeEvents) {
    // 1. Prefer explicit latitude/longitude if supplied by the event record or Java backend
    if (
      typeof event.latitude === 'number' &&
      typeof event.longitude === 'number' &&
      isWithinUmCampusBounds(event.latitude, event.longitude)
    ) {
      const key = `coord_${event.latitude.toFixed(4)}_${event.longitude.toFixed(4)}`;
      const existing = groupsByKey.get(key);
      if (existing) {
        existing.events.push(event);
      } else {
        groupsByKey.set(key, {
          id: key,
          landmarkId: key,
          landmarkName: event.venue,
          shortName: event.venue,
          lat: event.latitude,
          lng: event.longitude,
          coordinateSource: event.coordinateSource ?? 'EVENT_EXPLICIT',
          events: [event],
        });
      }
      continue;
    }

    // 2. Otherwise match against verified Universiti Malaya campus building centroids
    const matchedLandmark = matchLandmarkForEvent(event);
    if (matchedLandmark) {
      const existing = groupsByKey.get(matchedLandmark.id);
      if (existing) {
        existing.events.push(event);
      } else {
        groupsByKey.set(matchedLandmark.id, {
          id: `pin_${matchedLandmark.id}`,
          landmarkId: matchedLandmark.id,
          landmarkName: matchedLandmark.name,
          shortName: matchedLandmark.shortName,
          lat: matchedLandmark.lat,
          lng: matchedLandmark.lng,
          coordinateSource: 'VERIFIED_CAMPUS_LANDMARK',
          events: [event],
        });
      }
      continue;
    }

    // 3. Fallback to central campus valley (Perdanasiswa hub) clearly tagged as demo approximate
    const fallbackHub = UM_CAMPUS_LANDMARKS.find((lm) => lm.id === 'lm_perdanasiswa')!;
    const fallbackKey = 'pin_campus_central_demo';
    const existingFallback = groupsByKey.get(fallbackKey);
    if (existingFallback) {
      existingFallback.events.push(event);
    } else {
      groupsByKey.set(fallbackKey, {
        id: fallbackKey,
        landmarkId: fallbackHub.id,
        landmarkName: `${event.venue} (UM Campus)`,
        shortName: event.venue,
        lat: fallbackHub.lat,
        lng: fallbackHub.lng,
        coordinateSource: 'DEMO_CAMPUS_APPROXIMATE',
        events: [event],
      });
    }
  }

  return Array.from(groupsByKey.values()).map((group) => ({
    ...group,
    events: [...group.events].sort((a, b) => b.popularityScore - a.popularityScore),
  }));
}

/**
 * Clusters nearby geographical venue pin groups using real WGS84 Haversine distance
 * so clusters depend purely on real coordinates and zoom level (never arbitrary screen pixels).
 */
export function clusterCampusPinGroupsByZoom(
  pinGroups: CampusEventPinGroup[],
  zoom: number
): CampusEventCluster[] {
  if (pinGroups.length === 0) return [];

  const radiusMeters = getClusterRadiusMetersForZoom(zoom);
  const visited = new Set<string>();
  const clusters: CampusEventCluster[] = [];

  for (let i = 0; i < pinGroups.length; i++) {
    const seed = pinGroups[i];
    if (visited.has(seed.id)) continue;

    visited.add(seed.id);
    const members: CampusEventPinGroup[] = [seed];

    if (radiusMeters > 0) {
      for (let j = i + 1; j < pinGroups.length; j++) {
        const candidate = pinGroups[j];
        if (visited.has(candidate.id)) continue;

        const dist = haversineMeters(seed.lat, seed.lng, candidate.lat, candidate.lng);
        if (dist <= radiusMeters) {
          visited.add(candidate.id);
          members.push(candidate);
        }
      }
    }

    // Compute event-weighted geographical centroid so markers stay anchored on real campus coordinates
    let weightedLatSum = 0;
    let weightedLngSum = 0;
    let totalEvents = 0;
    const mergedEvents: Event[] = [];

    for (const member of members) {
      const weight = Math.max(1, member.events.length);
      weightedLatSum += member.lat * weight;
      weightedLngSum += member.lng * weight;
      totalEvents += member.events.length;
      mergedEvents.push(...member.events);
    }

    mergedEvents.sort((a, b) => b.popularityScore - a.popularityScore);

    clusters.push({
      id:
        members.length === 1
          ? seed.id
          : `cluster_z${zoom}_${members.map((m) => m.landmarkId).join('_')}`,
      lat: weightedLatSum / Math.max(1, totalEvents),
      lng: weightedLngSum / Math.max(1, totalEvents),
      venueCount: members.length,
      totalEvents,
      primaryGroup: seed,
      groups: members,
      events: mergedEvents,
    });
  }

  return clusters;
}
