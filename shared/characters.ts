import type { CharacterId, CharacterMeta } from './types';

export const CHARACTER_IDS: readonly CharacterId[] = [
  'abu_al_quroon',
  'matariq',
  'al_zaaqi',
  'boughaf',
] as const;

export const CHARACTERS: Record<CharacterId, CharacterMeta> = {
  abu_al_quroon: {
    id: 'abu_al_quroon',
    arabicName: 'أبو القرون',
    transliteration: 'Abu Al-Quroon',
    role: 'Horned Vanguard',
    accentHex: '#c94536',
    cloakHex: '#5e1e1c',
    armorHex: '#2f353d',
    visorGlowHex: '#f5a553',
    speedMult: 1.0,
    jumpMult: 1.04,
    dashMult: 1.08,
    airControlMult: 1.0,
    bonusHealthNormal: 0,
    stompRadiusBonus: 4,
    speedRating: 8,
    jumpRating: 9,
    strikeRating: 9,
    trait: 'Balanced high leap and horned charge impact',
  },
  matariq: {
    id: 'matariq',
    arabicName: 'متارق',
    transliteration: 'Matariq',
    role: 'Forge Breaker',
    accentHex: '#c98a2c',
    cloakHex: '#423528',
    armorHex: '#4a3d31',
    visorGlowHex: '#ffbe61',
    speedMult: 0.94,
    jumpMult: 0.98,
    dashMult: 0.96,
    airControlMult: 0.94,
    bonusHealthNormal: 1,
    stompRadiusBonus: 12,
    speedRating: 7,
    jumpRating: 7,
    strikeRating: 10,
    trait: 'Extra vitality pip in Normal and wider stomp slam',
  },
  al_zaaqi: {
    id: 'al_zaaqi',
    arabicName: 'الزعاقي',
    transliteration: 'Al-Zaaqi',
    role: 'Gale Striker',
    accentHex: '#7da2c8',
    cloakHex: '#1f2d42',
    armorHex: '#252c36',
    visorGlowHex: '#cfe6ff',
    speedMult: 1.09,
    jumpMult: 1.01,
    dashMult: 1.15,
    airControlMult: 1.12,
    bonusHealthNormal: 0,
    stompRadiusBonus: 0,
    speedRating: 10,
    jumpRating: 8,
    strikeRating: 8,
    trait: 'Fastest sprint, crisp air steer, and longest dash',
  },
  boughaf: {
    id: 'boughaf',
    arabicName: 'بوغاف',
    transliteration: 'Boughaf',
    role: 'Iron Nomad',
    accentHex: '#d9a441',
    cloakHex: '#2d2824',
    armorHex: '#353c45',
    visorGlowHex: '#ffd178',
    speedMult: 1.01,
    jumpMult: 1.07,
    dashMult: 1.02,
    airControlMult: 1.07,
    bonusHealthNormal: 0,
    stompRadiusBonus: 6,
    speedRating: 8,
    jumpRating: 10,
    strikeRating: 8,
    trait: 'Highest vertical reach with warm lantern clarity',
  },
};

export const CHARACTER_LIST: readonly CharacterMeta[] = [
  CHARACTERS.abu_al_quroon,
  CHARACTERS.matariq,
  CHARACTERS.al_zaaqi,
  CHARACTERS.boughaf,
];

/**
 * Randomly assigns a unique playable character to each player (up to 4)
 * using Fisher-Yates shuffling so no two players share a character.
 */
export function assignUniqueCharacters(
  playerIds: readonly string[],
  rng: () => number = Math.random
): Record<string, CharacterId> {
  if (playerIds.length > CHARACTER_IDS.length) {
    throw new Error(`Cannot uniquely assign characters to ${playerIds.length} players (max ${CHARACTER_IDS.length}).`);
  }
  const pool: CharacterId[] = [...CHARACTER_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(0.9999999, Math.max(0, raw)) : 0;
    const j = Math.floor(clamped * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  const assigned: Record<string, CharacterId> = {};
  for (let i = 0; i < playerIds.length; i++) {
    assigned[playerIds[i]] = pool[i];
  }
  return assigned;
}
