export type QuadrantSlotId = 'top-left' | 'bottom-left' | 'top-right' | 'bottom-right';

export interface QuadrantAnchorConfig {
  id: QuadrantSlotId;
  side: 'left' | 'right';
  leftPct?: number;
  rightPct?: number;
  topPct?: number;
  bottomPct?: number;
  widthPct: number;
  cardAnchor: { x: number; y: number };
  tangentDx: number;
  emergeOffset: { x: number; y: number };
}

export interface CampusBuildingSpec {
  id: string;
  /** East-West campus coordinate (+u = East, -u = West, full 360° range [-45, +45]) */
  u: number;
  /** North-South campus coordinate (+v = North, -v = South, pole-to-pole range [-45, +45]) */
  v: number;
  /** Footprint width along East-West axis */
  width: number;
  /** Footprint depth along North-South axis */
  depth: number;
  /** Radial 3D architectural height above sphere surface */
  height: number;
  kind: 'landmark-tower' | 'hall' | 'faculty' | 'context';
}

export interface CampusTreeSpec {
  u: number;
  v: number;
  radius: number;
  shade: 0 | 1;
}

export interface CampusRoadSpec {
  id: string;
  name: string;
  tier: 'ring' | 'arterial';
  points: Array<[number, number]>;
}

export interface CampusTerrainPolygon {
  id: string;
  kind: 'campus-base' | 'parkland' | 'rimba-ilmu' | 'lake' | 'sports-turf' | 'pool';
  points: Array<[number, number]>;
}

export interface CampusMapAnnotation {
  id: string;
  label: string;
  u: number;
  v: number;
  kind: 'precinct' | 'landmark' | 'gate';
}

export interface GlobeCampusNode {
  id: string;
  eventId: string;
  venueCode: string;
  precinctLabel: string;
  u: number;
  v: number;
  latDeg: number;
  lonDeg: number;
  quadrant: QuadrantSlotId;
  badgeType: 'LIVE' | 'AI PICK';
  fallbackTitle: string;
  fallbackMeta: string;
}

export const UM_HUB_COORDINATES = {
  institution: 'UNIVERSITI MALAYA',
  city: 'Pantai Valley, Kuala Lumpur',
  coordinatesLabel: '3°07′N · 101°39′E',
  caption: 'ON-CAMPUS DISCOVERY · KUALA LUMPUR',
  centerLatDeg: 3.1201,
  centerLonDeg: 101.6544,
};

/**
 * Full-globe angular mapping:
 * u in [-45, +45] spans all 360° of longitude (4.0° per unit)
 * v in [-48, +48] spans pole-to-pole latitude (1.88° per unit)
 * so the entire 3D sphere is the Universiti Malaya campus environment.
 */
export const CAMPUS_LAT_SCALE = 1.88;
export const CAMPUS_LON_SCALE = 4.0;

export function campusUVToLatLon(u: number, v: number): { latDeg: number; lonDeg: number } {
  return {
    latDeg: Math.max(-89.5, Math.min(89.5, v * CAMPUS_LAT_SCALE)),
    lonDeg: UM_HUB_COORDINATES.centerLonDeg + u * CAMPUS_LON_SCALE,
  };
}

/**
 * Full-sphere Universiti Malaya terrain layers (North = +v, East = +u):
 * - Western & Eastern Pantai Valley campus ground covering 100% of the 360° sphere
 * - Varsity Lake (Tasek Varsiti) in the central-western valley
 * - Rimba Ilmu Botanical Garden in the central-eastern hillslope
 * - Northern Bukit Cinta ridge, western forested slopes & southern green belts
 * - UM Arena oval athletics field, Sports Centre fields & Olympic Pool in the southeast
 */
export const UM_CAMPUS_TERRAIN: CampusTerrainPolygon[] = [
  // 1A. Western Hemisphere Campus Ground Envelope (u: -44.9 to 0)
  {
    id: 'terrain_full_west',
    kind: 'campus-base',
    points: [
      [-44.9, 47.5],
      [0.0, 47.5],
      [0.0, -47.5],
      [-44.9, -47.5],
    ],
  },
  // 1B. Eastern Hemisphere Campus Ground Envelope (u: 0 to +44.9)
  {
    id: 'terrain_full_east',
    kind: 'campus-base',
    points: [
      [0.0, 47.5],
      [44.9, 47.5],
      [44.9, -47.5],
      [0.0, -47.5],
    ],
  },
  // 2. Northern Hillside Parkland (Bukit Cinta / Damansara Ridge)
  {
    id: 'terrain_north_ridge',
    kind: 'parkland',
    points: [
      [-38, 42],
      [-14, 44],
      [8, 42],
      [14, 29],
      [-10, 27],
      [-34, 30],
    ],
  },
  // 3. Western & Outer Forested Campus Slope (West of Engineering & Residential Colleges)
  {
    id: 'terrain_west_woods',
    kind: 'parkland',
    points: [
      [-44.5, 24],
      [-32, 24],
      [-31, -14],
      [-44.5, -18],
    ],
  },
  // 4. Eastern Forested Reserve (East of FSKTM & Sports Complex)
  {
    id: 'terrain_east_woods',
    kind: 'parkland',
    points: [
      [31, 26],
      [44.5, 24],
      [44.5, -24],
      [31, -22],
    ],
  },
  // 5. Rimba Ilmu Botanical Garden (Central-Eastern Campus, west of FSKTM)
  {
    id: 'terrain_rimba_ilmu',
    kind: 'rimba-ilmu',
    points: [
      [8, 30],
      [22, 31],
      [26, 20],
      [23, 10],
      [11, 9],
      [7, 18],
    ],
  },
  // 6. Southern Green Belt (South of Varsity Lake & KL Gate approach)
  {
    id: 'terrain_south_green',
    kind: 'parkland',
    points: [
      [-26, -24],
      [-2, -24],
      [6, -38],
      [-22, -38],
    ],
  },
  // 7. Varsity Lake / Tasek Varsiti (Central-western lake west of Perdanasiswa & DTC)
  {
    id: 'terrain_varsity_lake',
    kind: 'lake',
    points: [
      [-21.5, 5.5],
      [-17.5, 3.5],
      [-17.0, -4.5],
      [-16.2, -12.5],
      [-18.8, -18.0],
      [-23.5, -17.5],
      [-25.8, -11.5],
      [-24.8, -3.5],
      [-23.8, 3.0],
    ],
  },
  // 8. UM Arena Athletics Turf & Oval Track (Southeastern Campus)
  {
    id: 'terrain_um_arena_turf',
    kind: 'sports-turf',
    points: [
      [16.5, -18.0],
      [21.8, -17.0],
      [25.6, -19.0],
      [25.8, -23.5],
      [21.6, -25.2],
      [16.5, -23.8],
      [15.2, -21.0],
    ],
  },
  // 9. Sports Centre Practice Fields (Southeastern Campus)
  {
    id: 'terrain_sports_fields',
    kind: 'sports-turf',
    points: [
      [11.2, -26.0],
      [18.8, -26.5],
      [18.5, -31.8],
      [11.0, -31.2],
    ],
  },
  // 10. UM Olympic Swimming Pool (East of Sports Centre)
  {
    id: 'terrain_swimming_pool',
    kind: 'pool',
    points: [
      [23.5, -26.8],
      [28.5, -26.8],
      [28.5, -30.0],
      [23.5, -30.0],
    ],
  },
];

/**
 * Mapped Universiti Malaya internal road network spanning the full campus sphere.
 */
export const UM_ROAD_NETWORK: CampusRoadSpec[] = [
  // Lingkaran Budi: Primary central ring road from KL Gate around Chancellery, Library, Science & Varsity Lake
  {
    id: 'road_lingkaran_budi',
    name: 'Lingkaran Budi',
    tier: 'ring',
    points: [
      [5.5, -34.0], // KL Gate entrance
      [1.8, -24.5],
      [-3.0, -16.5], // Cultural Centre / Security Office
      [-4.6, -9.0], // DTC & Chancellery
      [-6.5, 0.8], // Between Perdanasiswa & Main Library
      [-5.8, 8.5], // Main Library
      [-1.5, 16.5], // Faculty of Science / Dewan Kuliah A
      [1.8, 21.5],
      [-7.5, 24.0], // Northern academic arc
      [-18.0, 22.5],
      [-25.5, 15.5], // Northwest bend above Varsity Lake
      [-28.5, 4.5], // West bank of Varsity Lake
      [-29.2, -8.0],
      [-28.0, -16.8], // Southwest corner near Engineering
      [-20.5, -21.5], // South of Varsity Lake
      [-10.0, -22.5],
      [-1.5, -24.2],
    ],
  },
  // Persiaran Ilmu: East-west arterial branching from Main Library/Perdanasiswa south of Rimba Ilmu to FSKTM
  {
    id: 'road_persiaran_ilmu',
    name: 'Persiaran Ilmu',
    tier: 'arterial',
    points: [
      [-6.5, 3.2], // Junction at Main Library / Perdanasiswa
      [2.0, 4.2],
      [11.5, 5.4], // Museum of Zoology / South edge of Rimba Ilmu
      [20.5, 7.2],
      [28.5, 9.2], // FSKTM eastern campus
    ],
  },
  // Persiaran Akal: Central-eastern connector from DKA / Faculty of Science around Rimba Ilmu to FSKTM
  {
    id: 'road_persiaran_akal',
    name: 'Persiaran Akal',
    tier: 'arterial',
    points: [
      [1.8, 20.0], // DKA / Faculty of Science junction
      [11.5, 21.0],
      [21.8, 18.0], // East flank of Rimba Ilmu
      [28.0, 12.0], // Connects into FSKTM
    ],
  },
  // Persiaran Gagasan: Southeastern avenue from Lingkaran Budi / KL Gate to UM Arena, Sports Centre & Pool
  {
    id: 'road_persiaran_gagasan',
    name: 'Persiaran Gagasan',
    tier: 'arterial',
    points: [
      [1.8, -23.5], // Branches east from Lingkaran Budi north of KL Gate
      [9.0, -22.8],
      [14.8, -22.4], // UM Arena entrance
      [20.5, -26.5], // Sports Centre & Swimming Pool
      [29.5, -27.2],
    ],
  },
  // Lingkaran Wawasan: Southwestern loop serving Engineering, Law & PJ Gate
  {
    id: 'road_lingkaran_wawasan',
    name: 'Lingkaran Wawasan',
    tier: 'ring',
    points: [
      [-28.8, -12.5], // Branches west from Lingkaran Budi
      [-35.0, -16.8], // Faculty of Engineering / Law
      [-37.5, -24.0],
      [-40.5, -31.5], // PJ Gate entrance
      [-32.5, -28.5],
      [-23.5, -25.5],
      [-20.5, -21.5],
    ],
  },
  // Lingkaran Insan: Northwestern loop serving KK9–KK12, PASUM & Damansara Gate
  {
    id: 'road_lingkaran_insan',
    name: 'Lingkaran Insan',
    tier: 'ring',
    points: [
      [-18.0, 22.5], // Branches north from Lingkaran Budi
      [-20.5, 30.0], // KK9 / KK10
      [-27.5, 34.0], // KK11 / KK12 / PASUM
      [-36.5, 38.0], // Damansara Gate entrance
      [-32.0, 26.5],
      [-25.5, 15.5],
    ],
  },
  // Outer Campus Perimeter Road wrapping around the far side of the globe
  {
    id: 'road_outer_perimeter',
    name: 'Outer Campus Loop',
    tier: 'arterial',
    points: [
      [28.5, 9.2], // Continues east from FSKTM
      [37.0, 6.0],
      [43.5, -4.0],
      [43.5, -18.0],
      [36.0, -25.5],
      [29.5, -27.2], // Joins Persiaran Gagasan near Sports Complex
    ],
  },
];

/**
 * Unified 3D campus buildings across the 6 primary precincts + surrounding academic,
 * residential, and sports facilities distributed across the entire campus sphere.
 */
export const UM_CAMPUS_BUILDINGS: CampusBuildingSpec[] = [
  // --- 1. DTC & Chancellery Precinct (Central-West, East of Varsity Lake) ---
  {
    id: 'bldg_chancellery_tower',
    u: -6.4,
    v: -9.0,
    width: 2.4,
    depth: 2.4,
    height: 11.8,
    kind: 'landmark-tower',
  },
  {
    id: 'bldg_dtc_hall',
    u: -10.5,
    v: -8.0,
    width: 4.8,
    depth: 3.4,
    height: 5.8,
    kind: 'hall',
  },
  {
    id: 'bldg_cultural_security',
    u: -9.2,
    v: -14.2,
    width: 3.8,
    depth: 2.4,
    height: 4.2,
    kind: 'context',
  },

  // --- 2. UM Main Library Precinct (Central Academic Core) ---
  {
    id: 'bldg_main_library',
    u: -10.2,
    v: 7.2,
    width: 4.8,
    depth: 3.2,
    height: 6.0,
    kind: 'hall',
  },
  {
    id: 'bldg_library_annex',
    u: -15.0,
    v: 9.5,
    width: 3.4,
    depth: 2.3,
    height: 4.4,
    kind: 'faculty',
  },

  // --- 3. Kompleks Perdanasiswa Precinct (East Bank of Varsity Lake) ---
  {
    id: 'bldg_perdanasiswa_main',
    u: -15.2,
    v: -2.0,
    width: 4.4,
    depth: 3.0,
    height: 5.1,
    kind: 'hall',
  },
  {
    id: 'bldg_perdanasiswa_wing',
    u: -12.2,
    v: 1.5,
    width: 3.2,
    depth: 2.2,
    height: 4.0,
    kind: 'faculty',
  },

  // --- 4. Dewan Kuliah A & Faculty of Science Precinct (Northern Lingkaran Budi) ---
  {
    id: 'bldg_dka_hall',
    u: 2.2,
    v: 19.2,
    width: 4.5,
    depth: 2.9,
    height: 5.3,
    kind: 'hall',
  },
  {
    id: 'bldg_science_block',
    u: 5.2,
    v: 14.5,
    width: 3.8,
    depth: 2.4,
    height: 4.5,
    kind: 'faculty',
  },

  // --- 5. FSKTM Precinct (Eastern Campus, Terminus of Persiaran Ilmu & Akal) ---
  {
    id: 'bldg_fsktm_block_a',
    u: 28.5,
    v: 11.2,
    width: 4.6,
    depth: 2.5,
    height: 5.6,
    kind: 'faculty',
  },
  {
    id: 'bldg_fsktm_block_b',
    u: 29.2,
    v: 6.8,
    width: 4.2,
    depth: 2.4,
    height: 4.9,
    kind: 'hall',
  },
  {
    id: 'bldg_fsktm_lab',
    u: 25.0,
    v: 9.0,
    width: 2.8,
    depth: 2.3,
    height: 4.1,
    kind: 'faculty',
  },

  // --- 6. UM Arena & Sports Centre Precinct (Southeastern Campus) ---
  {
    id: 'bldg_um_arena_stand',
    u: 20.2,
    v: -16.2,
    width: 5.0,
    depth: 2.4,
    height: 5.0,
    kind: 'hall',
  },
  {
    id: 'bldg_sports_centre',
    u: 15.0,
    v: -24.8,
    width: 3.8,
    depth: 2.4,
    height: 4.2,
    kind: 'faculty',
  },
  {
    id: 'bldg_aquatic_pavilion',
    u: 26.0,
    v: -24.5,
    width: 3.2,
    depth: 2.1,
    height: 3.7,
    kind: 'context',
  },

  // --- Supporting Contextual Campus Buildings (Full-Sphere University Landscape) ---
  {
    id: 'bldg_zoology_museum',
    u: 13.8,
    v: 8.0,
    width: 3.4,
    depth: 2.2,
    height: 3.9,
    kind: 'context',
  },
  {
    id: 'bldg_built_env',
    u: 3.5,
    v: -18.0,
    width: 3.6,
    depth: 2.4,
    height: 4.3,
    kind: 'context',
  },
  {
    id: 'bldg_engineering_west',
    u: -33.0,
    v: -12.5,
    width: 4.4,
    depth: 2.8,
    height: 4.7,
    kind: 'context',
  },
  {
    id: 'bldg_law_southwest',
    u: -34.0,
    v: -20.5,
    width: 3.8,
    depth: 2.5,
    height: 4.2,
    kind: 'context',
  },
  {
    id: 'bldg_kk1_kk2',
    u: -11.0,
    v: -26.5,
    width: 4.0,
    depth: 2.5,
    height: 3.8,
    kind: 'context',
  },
  {
    id: 'bldg_kk11_kk12',
    u: -25.0,
    v: 30.0,
    width: 4.2,
    depth: 2.6,
    height: 4.0,
    kind: 'context',
  },
  {
    id: 'bldg_pasum_north',
    u: -17.5,
    v: 31.5,
    width: 3.8,
    depth: 2.4,
    height: 3.9,
    kind: 'context',
  },
  {
    id: 'bldg_kk7_kk8_east',
    u: 36.5,
    v: 16.0,
    width: 4.0,
    depth: 2.5,
    height: 3.9,
    kind: 'context',
  },
  {
    id: 'bldg_kk3_kk4_south',
    u: 37.5,
    v: -12.0,
    width: 4.0,
    depth: 2.5,
    height: 3.9,
    kind: 'context',
  },
  {
    id: 'bldg_academy_islamic_studies',
    u: -38.5,
    v: 6.5,
    width: 4.2,
    depth: 2.6,
    height: 4.4,
    kind: 'context',
  },
];

/**
 * Botanical tree canopies integrated across Rimba Ilmu, Varsity Lake banks,
 * and academic courtyards around the entire sphere.
 */
export const UM_CAMPUS_TREES: CampusTreeSpec[] = [
  // Rimba Ilmu Botanical Garden canopy cluster
  { u: 12.2, v: 24.0, radius: 1.85, shade: 0 },
  { u: 17.5, v: 26.5, radius: 1.95, shade: 1 },
  { u: 22.0, v: 23.0, radius: 1.8, shade: 0 },
  { u: 16.0, v: 18.0, radius: 1.9, shade: 1 },
  { u: 20.5, v: 15.0, radius: 1.75, shade: 0 },
  { u: 11.5, v: 13.5, radius: 1.7, shade: 1 },
  // Varsity Lake shoreline trees
  { u: -16.2, v: -8.0, radius: 1.55, shade: 0 },
  { u: -17.0, v: 1.8, radius: 1.5, shade: 1 },
  { u: -27.0, v: -2.5, radius: 1.6, shade: 0 },
  { u: -22.5, v: -19.5, radius: 1.55, shade: 1 },
  // Precinct & outer campus greenery
  { u: -3.2, v: -4.2, radius: 1.5, shade: 0 },
  { u: -13.0, v: 12.5, radius: 1.55, shade: 1 },
  { u: -3.8, v: 20.5, radius: 1.6, shade: 0 },
  { u: 32.5, v: 14.0, radius: 1.55, shade: 1 },
  { u: 32.0, v: 3.5, radius: 1.5, shade: 0 },
  { u: 9.8, v: -19.0, radius: 1.55, shade: 1 },
  { u: 29.0, v: -20.5, radius: 1.5, shade: 0 },
  { u: -30.0, v: 22.5, radius: 1.6, shade: 1 },
  { u: -40.5, v: -4.0, radius: 1.65, shade: 0 },
  { u: 41.0, v: -2.0, radius: 1.65, shade: 1 },
];

/**
 * Subtle map labels anchored to real UM geographical coordinates across the sphere.
 */
export const UM_MAP_ANNOTATIONS: CampusMapAnnotation[] = [
  { id: 'lbl_dtc', label: 'DTC & Chancellery', u: -5.6, v: -12.0, kind: 'precinct' },
  { id: 'lbl_library', label: 'Main Library', u: -10.2, v: 10.8, kind: 'precinct' },
  { id: 'lbl_kps', label: 'Perdanasiswa', u: -15.0, v: -5.2, kind: 'precinct' },
  { id: 'lbl_dka', label: 'Dewan Kuliah A', u: 2.2, v: 22.8, kind: 'precinct' },
  { id: 'lbl_fsktm', label: 'FSKTM', u: 28.5, v: 14.2, kind: 'precinct' },
  { id: 'lbl_arena', label: 'UM Arena', u: 20.2, v: -13.5, kind: 'precinct' },
  { id: 'lbl_lake', label: 'Varsity Lake', u: -21.8, v: -8.0, kind: 'landmark' },
  { id: 'lbl_rimba', label: 'Rimba Ilmu', u: 17.0, v: 21.0, kind: 'landmark' },
  { id: 'lbl_eng', label: 'Engineering & Law', u: -33.5, v: -16.5, kind: 'landmark' },
  { id: 'lbl_colleges', label: 'Residential Colleges', u: -21.5, v: 34.5, kind: 'landmark' },
  { id: 'lbl_kl_gate', label: 'KL Gate', u: 6.5, v: -34.5, kind: 'gate' },
  { id: 'lbl_pj_gate', label: 'PJ Gate', u: -40.5, v: -33.0, kind: 'gate' },
  { id: 'lbl_damansara_gate', label: 'Damansara Gate', u: -36.5, v: 40.0, kind: 'gate' },
];

export const QUADRANT_ANCHORS: Record<QuadrantSlotId, QuadrantAnchorConfig> = {
  'top-left': {
    id: 'top-left',
    side: 'left',
    leftPct: 1.8,
    topPct: 9.5,
    widthPct: 26.2,
    cardAnchor: { x: 241, y: 88 },
    tangentDx: 48,
    emergeOffset: { x: -10, y: 6 },
  },
  'bottom-left': {
    id: 'bottom-left',
    side: 'left',
    leftPct: 1.8,
    bottomPct: 9.5,
    widthPct: 26.2,
    cardAnchor: { x: 241, y: 372 },
    tangentDx: 48,
    emergeOffset: { x: -10, y: -6 },
  },
  'top-right': {
    id: 'top-right',
    side: 'right',
    rightPct: 1.8,
    topPct: 9.5,
    widthPct: 26.2,
    cardAnchor: { x: 619, y: 88 },
    tangentDx: -48,
    emergeOffset: { x: 10, y: 6 },
  },
  'bottom-right': {
    id: 'bottom-right',
    side: 'right',
    rightPct: 1.8,
    bottomPct: 9.5,
    widthPct: 26.2,
    cardAnchor: { x: 619, y: 372 },
    tangentDx: -48,
    emergeOffset: { x: 10, y: -6 },
  },
};

const RAW_CAMPUS_NODES: Array<Omit<GlobeCampusNode, 'latDeg' | 'lonDeg'>> = [
  {
    id: 'node_library',
    eventId: 'evt_04',
    venueCode: 'UM LIBRARY',
    precinctLabel: 'Main Library',
    u: -10.2,
    v: 7.2,
    quadrant: 'top-left',
    badgeType: 'AI PICK',
    fallbackTitle: 'AI & Data Bootcamp',
    fallbackMeta: 'Sat, 9:30 AM • 14 spots left',
  },
  {
    id: 'node_perdanasiswa',
    eventId: 'evt_03',
    venueCode: 'PERDANASISWA',
    precinctLabel: 'Perdanasiswa',
    u: -15.2,
    v: -2.0,
    quadrant: 'bottom-left',
    badgeType: 'LIVE',
    fallbackTitle: 'Tech Career Clinic',
    fallbackMeta: 'Tue, 10:00 AM • 24 spots left',
  },
  {
    id: 'node_dtc',
    eventId: 'evt_02',
    venueCode: 'DTC',
    precinctLabel: 'DTC & Chancellery',
    u: -8.6,
    v: -8.5,
    quadrant: 'bottom-left',
    badgeType: 'AI PICK',
    fallbackTitle: 'UM Cultural Night',
    fallbackMeta: 'Fri, 8:00 PM • Match your interests',
  },
  {
    id: 'node_fsktm',
    eventId: 'evt_01',
    venueCode: 'FSKTM',
    precinctLabel: 'FSKTM',
    u: 28.5,
    v: 9.2,
    quadrant: 'top-right',
    badgeType: 'LIVE',
    fallbackTitle: 'UM Hackathon 2026',
    fallbackMeta: 'Sat, 2:00 PM • 12 spots left',
  },
  {
    id: 'node_dka',
    eventId: 'evt_05',
    venueCode: 'DEWAN KULIAH A',
    precinctLabel: 'Dewan Kuliah A',
    u: 2.2,
    v: 19.2,
    quadrant: 'top-right',
    badgeType: 'LIVE',
    fallbackTitle: 'Green Campus Forum',
    fallbackMeta: 'Mon, 10:00 AM • 32 spots left',
  },
  {
    id: 'node_arena',
    eventId: 'evt_06',
    venueCode: 'UM ARENA',
    precinctLabel: 'UM Arena',
    u: 20.2,
    v: -21.2,
    quadrant: 'bottom-right',
    badgeType: 'LIVE',
    fallbackTitle: 'UM Inter-College Sports',
    fallbackMeta: 'Sun, 8:00 AM • 40 spots left',
  },
];

export const GLOBE_CAMPUS_NODES: GlobeCampusNode[] = RAW_CAMPUS_NODES.map((node) => {
  const { latDeg, lonDeg } = campusUVToLatLon(node.u, node.v);
  return {
    ...node,
    latDeg,
    lonDeg,
  };
});
