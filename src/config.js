// Core configuration, constants, Brazilian vehicle catalog, and informal PT-BR copy.

export const WORLD_WIDTH = 450;
export const LANE_COUNT = 5;
export const SHOULDER_WIDTH = 35;
export const LANE_WIDTH = 76;

export function laneCenterX(laneIndex) {
  return SHOULDER_WIDTH + LANE_WIDTH * 0.5 + laneIndex * LANE_WIDTH;
}

// Fixed-step 240 Hz simulation for deterministic, ultra-responsive 120fps+ motion
export const FIXED_DT = 1 / 240;
export const MAX_FRAME_DT = 0.05;

// Underdamped magnetic spring-damper parameters
export const SPRING_OMEGA = 31;
export const SPRING_K = SPRING_OMEGA * SPRING_OMEGA; // 961
export const SPRING_ZETA = 0.56;
export const SPRING_C = 2 * SPRING_ZETA * SPRING_OMEGA; // 34.72
export const SWITCH_IMPULSE = 180;
export const EDGE_BUMP_IMPULSE = 210;
export const MAX_YAW_RAD = 0.34;

// Forgiving arcade hitboxes & near-miss zone
export const PLAYER_HITBOX_W = 33.6;
export const PLAYER_HITBOX_H = 64;
export const HITBOX_INSET_W = 0.80;
export const HITBOX_INSET_H = 0.84;
export const NEAR_MISS_PAD_X = 20;
export const NEAR_MISS_PAD_Y = 18;
export const NEAR_MISS_STREAK_WINDOW = 3.5;
export const NEAR_MISS_BASE_POINTS = 75;

// Player car options (3 iconic Brazilian vehicles)
export const PLAYER_CARS = {
  uno_rebaixado: {
    id: 'uno_rebaixado',
    name: 'Uno Rebaixado',
    tagline: 'Raspando no asfalto, sem escada!',
    bodyColor: '#ffcf24',
    accentColor: '#1f232b',
    trimColor: '#111318',
    width: 40,
    length: 74,
  },
  fusca_velho: {
    id: 'fusca_velho',
    name: 'Fusca Velho',
    tagline: 'Barulho de motor e zero medo!',
    bodyColor: '#5ec4ff',
    accentColor: '#dce8ef',
    trimColor: '#8f6b4e', // subtle patina
    width: 40,
    length: 74,
  },
  caminhonete_80s: {
    id: 'caminhonete_80s',
    name: 'Caminhonete 80s',
    tagline: 'Bruta de ferro, estilo raiz!',
    bodyColor: '#ff8a1f',
    accentColor: '#fff1d6',
    trimColor: '#c9d2dc',
    width: 42,
    length: 78,
  },
};

export const PLAYER_CAR_ORDER = ['uno_rebaixado', 'fusca_velho', 'caminhonete_80s'];

// Highway traffic catalog
export const TRAFFIC_TYPES = {
  uno_rebaixado: {
    id: 'uno_rebaixado',
    width: 39,
    length: 72,
    speedFactor: 0.48,
    preferredLanes: [0, 1, 2, 3],
    weight: 1.15,
    colors: ['#f2f4f7', '#d93829', '#2b6cb0', '#8d99ae', '#ffcf24'],
  },
  fusca_velho: {
    id: 'fusca_velho',
    width: 39,
    length: 72,
    speedFactor: 0.38,
    preferredLanes: [1, 2, 3, 4],
    weight: 0.95,
    colors: ['#5ec4ff', '#f3e5ab', '#e05a47', '#74c69d', '#d8cfc4'],
  },
  caminhonete_80s: {
    id: 'caminhonete_80s',
    width: 42,
    length: 80,
    speedFactor: 0.40,
    preferredLanes: [2, 3, 4],
    weight: 0.95,
    colors: ['#e06d24', '#355c7d', '#4a6b53', '#b83b3b', '#8d7b68'],
  },
  hatch: {
    id: 'hatch',
    width: 40,
    length: 74,
    speedFactor: 0.45,
    preferredLanes: [0, 1, 2, 3],
    weight: 1.4,
    colors: ['#e63946', '#457b9d', '#a8dadc', '#f4a261', '#ced4da'],
  },
  sedan: {
    id: 'sedan',
    width: 42,
    length: 84,
    speedFactor: 0.47,
    preferredLanes: [0, 1, 2, 3],
    weight: 1.35,
    colors: ['#2b2d42', '#6c757d', '#3a86ff', '#e9ecef', '#8d99ae'],
  },
  van: {
    id: 'van',
    width: 46,
    length: 96,
    speedFactor: 0.36,
    preferredLanes: [2, 3, 4],
    weight: 0.9,
    colors: ['#f8f9fa', '#adb5bd', '#264653', '#e76f51'],
  },
  truck: {
    id: 'truck',
    width: 52,
    length: 132,
    speedFactor: 0.28,
    preferredLanes: [3, 4],
    weight: 0.85,
    colors: ['#3d5a80', '#98c1d9', '#bc4749', '#6b705c'],
  },
  bus: {
    id: 'bus',
    width: 52,
    length: 148,
    speedFactor: 0.26,
    preferredLanes: [3, 4],
    weight: 0.65,
    colors: ['#ffb703', '#219ebc', '#d62828', '#588157'],
  },
  moto: {
    id: 'moto',
    width: 22,
    length: 44,
    speedFactor: 0.56,
    preferredLanes: [0, 1, 2, 3],
    weight: 0.9,
    colors: ['#ef233c', '#1d3557', '#ff9f1c', '#2ec4b6'],
  },
};

export const TRAFFIC_TYPE_KEYS = Object.keys(TRAFFIC_TYPES);

// Informal Brazilian Portuguese copy
export const NEAR_MISS_CALLOUTS = [
  'PASSOU RASPANDO!',
  'TROCOU TINTA!',
  'POR UM FIO!',
];

export const CRASH_HEADLINES = [
  'Deu ruim, irmão!',
  'Bateu a nave!',
  'Faltou espaço, parça!',
  'Aí complica, chefe!',
  'Engavetou tudo!',
];

export const PHASES = [
  { minDist: 0, name: 'Pista Livre', banner: '' },
  { minDist: 400, name: 'Movimento Subindo', banner: 'Trânsito esquentando...' },
  { minDist: 1200, name: 'Horário de Pico', banner: 'Horário de pico, irmão!' },
  { minDist: 2500, name: 'Marginal Travada', banner: 'Marginal travou! Costura!' },
  { minDist: 4500, name: 'Modo Foguete', banner: 'SEM TEMPO MESMO!!' },
];
