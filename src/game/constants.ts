import type { CharacterId } from '../../shared/types';
import type { BiomeId, BiomeTheme } from './types';

export const TITLE_BG_PATH = '/src/assets/images/title_bg_1798615594196.jpg';

export const CHARACTER_PORTRAITS: Record<CharacterId, string> = {
  abu_al_quroon: '/src/assets/images/char_abu_al_quroon_1798615595165.jpg',
  matariq: '/src/assets/images/char_matariq_1798615595699.jpg',
  al_zaaqi: '/src/assets/images/char_al_zaaqi_1798615596240.jpg',
  boughaf: '/src/assets/images/char_boughaf_1798615595662.jpg',
};

// Physics constants (source of truth for both engine and level generator)
export const GRAVITY = 1780;
export const MAX_FALL_SPEED = 980;
export const BASE_RUN_SPEED = 330;
export const BASE_GROUND_ACCEL = 2600;
export const BASE_GROUND_DECEL = 2800;
export const BASE_AIR_ACCEL = 1900;
export const BASE_AIR_DECEL = 720;
export const BASE_JUMP_VEL = -715;
export const JUMP_CUT_MULT = 0.46;
export const COYOTE_TIME = 0.11;
export const JUMP_BUFFER_TIME = 0.12;
export const DASH_SPEED = 660;
export const DASH_DURATION = 0.17;
export const DASH_COOLDOWN = 0.85;

// Player bounding box
export const PLAYER_W = 28;
export const PLAYER_H = 48;

// Guaranteed safe conservative reach for weakest jump/speed hero (Matariq)
export const SAFE_MAX_GAP = 190;
export const SAFE_MAX_STEP_UP = 104;
export const WORLD_HEIGHT = 760;
export const PIT_Y = 740;
export const BASE_GROUND_Y = 540;
export const TILE_SIZE = 44;

export const BIOMES: Record<BiomeId, BiomeTheme> = {
  citadel: {
    id: 'citadel',
    name: 'Stormlit Basalt Citadel',
    arabicTitle: 'قلعة البازلت',
    levelRange: [1, 20],
    skyTop: '#0d141d',
    skyBottom: '#233140',
    fogColor: 'rgba(62, 82, 102, 0.28)',
    farRidge: '#141d28',
    midRuins: '#1b2633',
    stoneBase: '#2c343e',
    stoneLight: '#495564',
    stoneDark: '#171c23',
    mossOrRim: '#5c6b77',
    ambientDarkness: 0.34,
    ambientTint: '#111a26',
    torchColor: '#ffaa44',
    accentColor: '#d99b38',
    weather: 'rain',
    godRayColor: 'rgba(225, 205, 165, 0.08)',
  },
  foundry: {
    id: 'foundry',
    name: 'Sunken Sandstone Foundry',
    arabicTitle: 'مسبك الرمال الغارق',
    levelRange: [21, 40],
    skyTop: '#1f1410',
    skyBottom: '#4b2d1d',
    fogColor: 'rgba(138, 79, 44, 0.24)',
    farRidge: '#2a1811',
    midRuins: '#3b2217',
    stoneBase: '#4d3a2c',
    stoneLight: '#735843',
    stoneDark: '#261b14',
    mossOrRim: '#8d6c4d',
    ambientDarkness: 0.31,
    ambientTint: '#24140b',
    torchColor: '#ff8f2e',
    accentColor: '#e89e3c',
    weather: 'dust',
    godRayColor: 'rgba(255, 198, 120, 0.1)',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Ashfall Obsidian Ridge',
    arabicTitle: 'حافة السبج البركانية',
    levelRange: [41, 60],
    skyTop: '#140c10',
    skyBottom: '#3c181a',
    fogColor: 'rgba(145, 42, 34, 0.26)',
    farRidge: '#1d0f12',
    midRuins: '#2a1417',
    stoneBase: '#272427',
    stoneLight: '#463f43',
    stoneDark: '#131113',
    mossOrRim: '#6d3934',
    ambientDarkness: 0.4,
    ambientTint: '#210c0f',
    torchColor: '#ff6433',
    accentColor: '#df5533',
    weather: 'embers',
    godRayColor: 'rgba(255, 118, 82, 0.08)',
  },
  glacier: {
    id: 'glacier',
    name: 'Glacial Iron Viaduct',
    arabicTitle: 'جسر الجليد الحديدي',
    levelRange: [61, 80],
    skyTop: '#0d1722',
    skyBottom: '#2b4358',
    fogColor: 'rgba(130, 168, 198, 0.26)',
    farRidge: '#182838',
    midRuins: '#22374a',
    stoneBase: '#33424f',
    stoneLight: '#60768a',
    stoneDark: '#1a232b',
    mossOrRim: '#99b8cf',
    ambientDarkness: 0.3,
    ambientTint: '#0e1d2c',
    torchColor: '#ffd48a',
    accentColor: '#7eb2d6',
    weather: 'snow',
    godRayColor: 'rgba(195, 224, 250, 0.09)',
  },
  eclipse: {
    id: 'eclipse',
    name: 'The Eclipse Sanctum',
    arabicTitle: 'محراب الكسوف',
    levelRange: [81, 100],
    skyTop: '#09090d',
    skyBottom: '#271e26',
    fogColor: 'rgba(92, 68, 82, 0.28)',
    farRidge: '#121016',
    midRuins: '#1b1620',
    stoneBase: '#27232c',
    stoneLight: '#4c4252',
    stoneDark: '#121015',
    mossOrRim: '#b38945',
    ambientDarkness: 0.44,
    ambientTint: '#140e19',
    torchColor: '#ffba42',
    accentColor: '#e6b24c',
    weather: 'ash',
    godRayColor: 'rgba(235, 186, 102, 0.09)',
  },
};

export const BIOME_ORDER: readonly BiomeId[] = [
  'citadel',
  'foundry',
  'obsidian',
  'glacier',
  'eclipse',
];

export function getBiomeForLevel(level: number): BiomeTheme {
  const clamped = Math.max(1, Math.min(100, Math.floor(level)));
  const idx = Math.floor((clamped - 1) / 20);
  return BIOMES[BIOME_ORDER[idx]];
}
