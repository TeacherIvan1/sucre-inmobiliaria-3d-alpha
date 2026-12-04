export type ViewMode = 'map' | 'building' | 'interior';

export type LightingMood = 'morning' | 'golden';

export type RoomId = 'patio' | 'sala' | 'cocina' | 'dormitorio' | 'terraza';

export type PropertyCategory = 'piloto' | 'patrimonial' | 'residencial';

export type Vec3Tuple = [number, number, number];

export interface CameraPreset {
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov?: number;
}

export interface RoomHotspot {
  id: string;
  label: string;
  detail: string;
  materialTag: string;
  position: Vec3Tuple; // Three.js Y-up coordinates inside propiedad_piloto.glb
}

export interface BuildingRoom {
  id: RoomId;
  name: string;
  shortName: string;
  levelLabel: string;
  areaSqm: number;
  cameraNode: string;
  targetNode: string;
  fallbackCamera: CameraPreset;
  naturalLight: string;
  materials: string[];
  architecturalNote: string;
  referenceImage: string;
  hotspots: RoomHotspot[];
}

export interface SucreProperty {
  id: string;
  name: string;
  subtitle: string;
  district: string;
  addressSummary: string;
  category: PropertyCategory;
  isPilot: boolean;
  badge: string;
  priceUsd: string;
  totalAreaSqm: number;
  builtAreaSqm: number;
  bedrooms: number;
  bathrooms: number;
  pinNode: string;
  fallbackPinPosition: Vec3Tuple;
  summary: string;
  highlights: string[];
  heroImage: string;
  galleryImages: { src: string; title: string; materialNote: string }[];
  rooms: BuildingRoom[];
}

export interface LeadFormPayload {
  agencyName: string;
  contactName: string;
  contactRole: string;
  whatsappOrEmail: string;
  portfolioSize: string;
  planInterest: 'piloto-3d' | 'catalogo-ciudad' | 'desarrollo-medida';
  notes: string;
}
