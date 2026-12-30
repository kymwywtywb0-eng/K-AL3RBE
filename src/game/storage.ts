import type { CharacterId, Difficulty } from '../../shared/types';
import type { SaveData } from './types';

const STORAGE_KEY = 'al_qurun_100_trials_save_v1';

export const DEFAULT_SAVE: SaveData = {
  totalTrophies: 0,
  highestUnlocked: 1,
  selectedCharacter: 'abu_al_quroon',
  selectedDifficulty: 'normal',
  muted: false,
  levels: {},
};

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, levels: {} };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const validChars: CharacterId[] = ['abu_al_quroon', 'matariq', 'al_zaaqi', 'boughaf'];
    const selectedCharacter: CharacterId = validChars.includes(parsed.selectedCharacter as CharacterId)
      ? (parsed.selectedCharacter as CharacterId)
      : 'abu_al_quroon';
    const selectedDifficulty: Difficulty =
      parsed.selectedDifficulty === 'hardcore' ? 'hardcore' : 'normal';
    return {
      totalTrophies: Number.isFinite(parsed.totalTrophies) ? Math.max(0, Math.floor(parsed.totalTrophies!)) : 0,
      highestUnlocked: Number.isFinite(parsed.highestUnlocked)
        ? Math.max(1, Math.min(100, Math.floor(parsed.highestUnlocked!)))
        : 1,
      selectedCharacter,
      selectedDifficulty,
      muted: Boolean(parsed.muted),
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
    };
  } catch {
    return { ...DEFAULT_SAVE, levels: {} };
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}
