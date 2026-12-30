import { ArrowLeft, Play } from 'lucide-react';
import { CHARACTER_LIST } from '../../shared/characters';
import type { CharacterId, Difficulty } from '../../shared/types';
import { CHARACTER_PORTRAITS, getBiomeForLevel } from '../game/constants';

interface CharacterSelectProps {
  selectedCharacter: CharacterId;
  selectedDifficulty: Difficulty;
  selectedLevel: number;
  onSelectCharacter: (id: CharacterId) => void;
  onDifficultyChange: (d: Difficulty) => void;
  onOpenLevels: () => void;
  onBack: () => void;
  onLaunch: () => void;
}

export function CharacterSelect({
  selectedCharacter,
  selectedDifficulty,
  selectedLevel,
  onSelectCharacter,
  onDifficultyChange,
  onOpenLevels,
  onBack,
  onLaunch,
}: CharacterSelectProps) {
  const biome = getBiomeForLevel(selectedLevel);

  return (
    <div className="relative w-full h-full overflow-y-auto bg-[#090b0f] text-[#ece6d9]">
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(217,155,56,0.12) 0%, rgba(9,11,15,0) 60%)',
        }}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-6 sm:px-10 py-8 sm:py-10 min-h-full flex flex-col">
        {/* Top Row */}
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
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#f0e9db]">
                Choose Your Warrior
              </h1>
              <p className="text-xs text-[#9aa5b2] mt-0.5">
                Level {selectedLevel} · {biome.name} ({biome.arabicTitle})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#12161d] border border-white/10">
              <button
                type="button"
                onClick={() => onDifficultyChange('normal')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap transition-colors ${
                  selectedDifficulty === 'normal'
                    ? 'bg-[#c98a2c] text-[#100c05]'
                    : 'text-[#9aa5b2] hover:text-[#ece6d9]'
                }`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => onDifficultyChange('hardcore')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap transition-colors ${
                  selectedDifficulty === 'hardcore'
                    ? 'bg-[#b3392b] text-[#fff6f2]'
                    : 'text-[#9aa5b2] hover:text-[#ece6d9]'
                }`}
              >
                Hardcore
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenLevels}
              className="btn-iron px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Change Level
            </button>
          </div>
        </div>

        {/* 4 Distinct Playable Warriors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 my-auto py-8">
          {CHARACTER_LIST.map((hero) => {
            const active = hero.id === selectedCharacter;
            return (
              <button
                key={hero.id}
                type="button"
                onClick={() => onSelectCharacter(hero.id)}
                aria-pressed={active}
                className={`group text-left rounded-lg overflow-hidden transition-all cursor-pointer flex flex-col bg-[#12161d] ${
                  active
                    ? 'ring-2 ring-[#d99b38] shadow-[0_14px_36px_rgba(0,0,0,0.65)]'
                    : 'border border-white/10 hover:border-[#d99b38]/45'
                }`}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-[#181e27]">
                  <img
                    src={CHARACTER_PORTRAITS[hero.id]}
                    alt={`${hero.arabicName} (${hero.transliteration})`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(18,22,29,0.96) 100%)',
                    }}
                  />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                    <div>
                      <div className="font-arabic text-2xl font-bold leading-tight text-[#f7f2e6]">
                        {hero.arabicName}
                      </div>
                      <div className="text-xs font-semibold text-[#d99b38] tracking-wide">
                        {hero.transliteration}
                      </div>
                    </div>
                    {active && (
                      <span className="text-[11px] font-semibold text-[#f7f2e6] pb-0.5">
                        Selected
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#9aa5b2] mb-1.5">{hero.role}</div>
                    <p className="text-xs leading-relaxed text-[#cfd6de]">{hero.trait}</p>
                  </div>

                  {/* Clean unboxed tabular stats */}
                  <div className="pt-3 border-t border-white/10 space-y-2 text-xs">
                    {[
                      { label: 'Speed', value: hero.speedRating },
                      { label: 'Jump', value: hero.jumpRating },
                      { label: 'Strike', value: hero.strikeRating },
                    ].map((stat) => (
                      <div key={stat.label} className="flex items-center gap-3">
                        <span className="w-11 text-[#9aa5b2]">{stat.label}</span>
                        <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${stat.value * 10}%`,
                              backgroundColor: active ? '#d99b38' : '#738294',
                            }}
                          />
                        </div>
                        <span className="font-mono-nums text-[#dce2ea] w-5 text-right">
                          {stat.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Launch Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-white/10">
          <div className="text-sm text-[#9aa5b2]">
            {selectedDifficulty === 'hardcore'
              ? 'Hardcore: 1 hit fatal, no checkpoints.'
              : 'Normal: 3 vitality pips, checkpoint active.'}
          </div>
          <button
            type="button"
            data-start="true"
            onClick={onLaunch}
            className="btn-amber inline-flex items-center gap-2.5 px-8 py-3.5 rounded-md text-sm font-bold tracking-wide cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            Enter Level {selectedLevel}
          </button>
        </div>
      </div>
    </div>
  );
}
