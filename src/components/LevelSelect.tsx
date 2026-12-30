import { useState } from 'react';
import { ArrowLeft, Lock, Trophy } from 'lucide-react';
import { BIOME_ORDER, BIOMES } from '../game/constants';
import { formatTimeMs } from '../game/rules';
import type { SaveData } from '../game/types';

interface LevelSelectProps {
  save: SaveData;
  selectedLevel: number;
  onSelectLevel: (level: number) => void;
  onBack: () => void;
}

export function LevelSelect({ save, selectedLevel, onSelectLevel, onBack }: LevelSelectProps) {
  const initialBiome = Math.floor((Math.max(1, Math.min(100, selectedLevel)) - 1) / 20);
  const [biomeIndex, setBiomeIndex] = useState(initialBiome);

  const activeBiome = BIOMES[BIOME_ORDER[biomeIndex]];
  const startLvl = biomeIndex * 20 + 1;
  const levels = Array.from({ length: 20 }, (_, i) => startLvl + i);

  return (
    <div className="relative w-full h-full overflow-y-auto scroll-iron bg-[#090b0f] text-[#ece6d9]">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 py-8 sm:py-10 min-h-full flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="btn-iron inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back
            </button>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide">
                100 Citadel Trials
              </h1>
              <p className="text-xs text-[#9aa5b2] mt-0.5">
                Replay any cleared level to claim the Trophy Cup again
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-sm font-mono-nums text-[#e6dfd1]">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#d99b38]" aria-hidden="true" />
              {save.totalTrophies} Total Cups
            </span>
            <span aria-hidden="true" className="text-[#697482]">
              ·
            </span>
            <span>Unlocked {save.highestUnlocked}/100</span>
          </div>
        </div>

        {/* 5 Biome Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 py-5 border-b border-white/10">
          {BIOME_ORDER.map((id, idx) => {
            const b = BIOMES[id];
            const active = idx === biomeIndex;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setBiomeIndex(idx)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#c98a2c] text-[#100c05]'
                    : 'bg-[#141921] text-[#a7b1be] hover:text-[#ece6d9]'
                }`}
              >
                {b.levelRange[0]}–{b.levelRange[1]} · {b.arabicTitle}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-5 pb-3">
          <h2 className="text-sm font-semibold text-[#d99b38]">{activeBiome.name}</h2>
          <span className="text-xs text-[#9aa5b2]">
            Levels {activeBiome.levelRange[0]} to {activeBiome.levelRange[1]}
          </span>
        </div>

        {/* 20-level Grid for Selected Biome */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3.5 pb-10">
          {levels.map((lvl) => {
            const rec = save.levels[lvl];
            const unlocked = lvl <= save.highestUnlocked;
            const isSelected = lvl === selectedLevel;
            const cleared = rec && rec.trophies > 0;

            return (
              <button
                key={lvl}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectLevel(lvl)}
                className={`p-4 rounded-lg text-left transition-all flex flex-col justify-between min-h-[104px] ${
                  !unlocked
                    ? 'bg-[#0f1318] border border-white/5 text-[#5a6370] cursor-not-allowed'
                    : isSelected
                    ? 'bg-[#1a2029] ring-2 ring-[#d99b38] text-[#ece6d9] cursor-pointer'
                    : 'bg-[#141921] border border-white/10 hover:border-[#d99b38]/55 text-[#ece6d9] cursor-pointer'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="font-mono-nums text-2xl font-semibold leading-none">
                    {lvl}
                  </span>
                  {!unlocked ? (
                    <Lock className="w-4 h-4 text-[#4a5360]" aria-hidden="true" />
                  ) : cleared ? (
                    <Trophy className="w-4 h-4 text-[#d99b38]" aria-hidden="true" />
                  ) : null}
                </div>

                <div className="mt-4 text-xs">
                  {!unlocked ? (
                    <span>Locked</span>
                  ) : cleared ? (
                    <div className="space-y-0.5 font-mono-nums text-[#cfd6de]">
                      <div>
                        {rec.trophies} Cup{rec.trophies > 1 ? 's' : ''} · {formatTimeMs(rec.bestTimeMs)}
                      </div>
                      <div className="text-[11px] text-[#9aa5b2]">
                        {rec.clearedHardcore ? 'Hardcore' : 'Normal'}
                      </div>
                    </div>
                  ) : (
                    <span className="text-[#d99b38] font-medium">Available</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
