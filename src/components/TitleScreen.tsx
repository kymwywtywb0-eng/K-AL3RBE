import { useEffect } from 'react';
import { Trophy, Users, Layers, Play } from 'lucide-react';
import type { Difficulty } from '../../shared/types';
import { TITLE_BG_PATH } from '../game/constants';
import { InstallGameButton } from './InstallGameButton';

interface TitleScreenProps {
  difficulty: Difficulty;
  totalTrophies: number;
  highestUnlocked: number;
  onDifficultyChange: (d: Difficulty) => void;
  onStartSolo: () => void;
  onOpenLevels: () => void;
  onOpenCoop: () => void;
}

export function TitleScreen({
  difficulty,
  totalTrophies,
  highestUnlocked,
  onDifficultyChange,
  onStartSolo,
  onOpenLevels,
  onOpenCoop,
}: TitleScreenProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStartSolo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartSolo]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090b0f]">
      {/* Illustrated Key-Art Backdrop */}
      <img
        src={TITLE_BG_PATH}
        alt="Stormlit basalt citadel rising over a deep mist-filled chasm with a golden chalice beacon"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
      />

      {/* Measured contrast scrim concentrated on calm left negative space */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(96deg, rgba(7,9,13,0.92) 0%, rgba(7,9,13,0.72) 38%, rgba(7,9,13,0.22) 68%, rgba(7,9,13,0.46) 100%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,9,13,0.38) 0%, rgba(7,9,13,0) 28%, rgba(7,9,13,0) 74%, rgba(7,9,13,0.88) 100%)',
        }}
      />

      {/* Main Content anchored in left calm negative space */}
      <main className="relative z-10 w-full h-full flex flex-col justify-between px-6 sm:px-12 lg:px-16 py-8 sm:py-10">
        {/* Minimal Trophy tally + Install button */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-sm text-[#e6dfd1]/85">
            <span className="inline-flex items-center gap-1.5 font-mono-nums">
              <Trophy className="w-4 h-4 text-[#d99b38]" aria-hidden="true" />
              {totalTrophies} Trophies
            </span>
            <span aria-hidden="true" className="text-[#8d96a2]/60">
              ·
            </span>
            <span className="font-mono-nums">Level {highestUnlocked} / 100</span>
          </div>
          <InstallGameButton />
        </div>

        {/* Focal Title Lockup + Actions */}
        <div className="max-w-xl my-auto">
          {/* Bespoke inline SVG Title Emblem */}
          <div className="mb-6">
            <svg
              viewBox="0 0 540 112"
              className="w-full max-w-[460px] h-auto"
              role="img"
              aria-label="AL-QURUN: 100 Trials"
            >
              <defs>
                <linearGradient id="goldEmblem" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fff1c4" />
                  <stop offset="52%" stopColor="#d99b38" />
                  <stop offset="100%" stopColor="#9c6618" />
                </linearGradient>
              </defs>
              {/* Horned Iron Crest Divider */}
              <path
                d="M12 24 C28 6, 48 6, 58 22 L66 34 L74 22 C84 6, 104 6, 120 24"
                fill="none"
                stroke="url(#goldEmblem)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <line x1="132" y1="24" x2="310" y2="24" stroke="rgba(217,155,56,0.42)" strokeWidth="1.2" />
              <text
                x="8"
                y="96"
                fill="url(#goldEmblem)"
                fontFamily="Cinzel, Georgia, serif"
                fontWeight="800"
                fontSize="68"
                letterSpacing="5"
              >
                AL-QURUN
              </text>
            </svg>
            <div className="flex items-center gap-3 mt-1 pl-2">
              <span dir="rtl" lang="ar" className="font-arabic text-2xl font-bold text-[#f3ece0] tracking-normal">
                كأس التحدي
              </span>
              <span aria-hidden="true" className="text-[#d99b38]/75 text-lg">
                ·
              </span>
              <span className="font-display text-lg font-semibold tracking-[0.14em] text-[#e8decb]">
                100 Trials
              </span>
            </div>
          </div>

          <p className="text-[15px] leading-relaxed text-[#cfd6de]/90 max-w-md mb-7 text-shadow-hard">
            Survive timed laser beams, iron spikes, and relentless guardians across 100 citadel trials to claim the Trophy Cup.
          </p>

          {/* Strict 2-Mode Difficulty Selector (No Easy Mode) */}
          <div className="mb-6">
            <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#0e1218]/90 border border-[#d99b38]/25">
              <button
                type="button"
                onClick={() => onDifficultyChange('normal')}
                className={`px-4 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  difficulty === 'normal'
                    ? 'bg-[#c98a2c] text-[#100c05]'
                    : 'text-[#b7c0cb] hover:text-[#ece6d9]'
                }`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => onDifficultyChange('hardcore')}
                className={`px-4 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  difficulty === 'hardcore'
                    ? 'bg-[#b3392b] text-[#fff6f2]'
                    : 'text-[#b7c0cb] hover:text-[#ece6d9]'
                }`}
              >
                Hardcore
              </button>
            </div>
            <p className="mt-2 text-xs text-[#9ca6b2]">
              {difficulty === 'hardcore'
                ? 'One hit kills · No checkpoints · Faster traps & enemies'
                : '3 vitality pips · Mid-level checkpoint · Lethal spikes, lasers & voids'}
            </p>
          </div>

          {/* Primary Menu Actions (<= 3) */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStartSolo}
              className="btn-amber inline-flex items-center gap-2.5 px-7 py-3.5 rounded-md text-sm font-bold tracking-wide cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              Play Solo
            </button>
            <button
              type="button"
              onClick={onOpenCoop}
              className="btn-iron inline-flex items-center gap-2 px-5 py-3.5 rounded-md text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Users className="w-4 h-4 text-[#d99b38]" aria-hidden="true" />
              Co-op Lobby
            </button>
            <button
              type="button"
              onClick={onOpenLevels}
              className="btn-iron inline-flex items-center gap-2 px-5 py-3.5 rounded-md text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Layers className="w-4 h-4 text-[#d99b38]" aria-hidden="true" />
              Levels (1–100)
            </button>
          </div>
        </div>

        {/* Clean flat inline control hint */}
        <footer className="flex items-center justify-between text-xs text-[#9aa5b2]/90">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>A/D or Arrows Move</span>
            <span aria-hidden="true">·</span>
            <span>Space / W Jump</span>
            <span aria-hidden="true">·</span>
            <span>Shift / J Strike Dash</span>
            <span aria-hidden="true">·</span>
            <span>Esc / P Pause</span>
            <span aria-hidden="true">·</span>
            <span>R Restart</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
