import { Pause, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { CHARACTERS } from '../../shared/characters';
import { CHARACTER_PORTRAITS } from '../game/constants';
import { formatTimeMs } from '../game/rules';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onRestart: () => void;
  onPause: () => void;
  onTouchInput: (control: 'left' | 'right' | 'jump' | 'dash', pressed: boolean) => void;
}

export function GameHud({
  hud,
  muted,
  onToggleMute,
  onRestart,
  onPause,
  onTouchInput,
}: GameHudProps) {
  const hero = CHARACTERS[hud.characterId];
  const progressPct = Math.round(hud.progress * 100);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-left: Warrior Portrait + Vitality Sockets + Level & Trophies */}
        <div className="hud-frame rounded-lg px-3 py-2 flex items-center gap-3">
          <img
            src={CHARACTER_PORTRAITS[hud.characterId]}
            alt={hero.transliteration}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded object-cover object-top border border-[#d99b38]/40 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 leading-none">
              <span className="font-arabic text-base font-bold text-[#f4eee2] whitespace-nowrap">
                {hero.arabicName}
              </span>
              <span className="text-[11px] text-[#9aa5b2] font-mono-nums whitespace-nowrap">
                L{hud.level}/100
              </span>
            </div>

            {/* Vitality Pips (3-state SVG sockets) */}
            <div className="flex items-center gap-2 mt-1.5">
              <div className="flex items-center gap-1" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
                {Array.from({ length: hud.maxHp }, (_, idx) => {
                  const full = idx < hud.hp;
                  return (
                    <svg key={idx} viewBox="0 0 18 18" className="w-3.5 h-3.5" aria-hidden="true">
                      <path
                        d="M9 15.5 L2.5 9.2 A3.8 3.8 0 0 1 7.8 3.8 L9 5 L10.2 3.8 A3.8 3.8 0 0 1 15.5 9.2 Z"
                        fill={full ? (hud.difficulty === 'hardcore' ? '#e34b39' : '#d99b38') : 'rgba(255,255,255,0.08)'}
                        stroke={full ? '#fff1c9' : 'rgba(255,255,255,0.25)'}
                        strokeWidth="1.2"
                      />
                    </svg>
                  );
                })}
              </div>

              <span aria-hidden="true" className="text-[#697482] text-[10px]">
                ·
              </span>

              <span className="inline-flex items-center gap-1 text-[11px] font-mono-nums text-[#e6dfd1]">
                <Trophy className="w-3 h-3 text-[#d99b38]" aria-hidden="true" />
                {hud.totalTrophies}
              </span>

              {hud.difficulty === 'normal' && (
                <>
                  <span aria-hidden="true" className="text-[#697482] text-[10px]">
                    ·
                  </span>
                  <span className="text-[11px] font-mono-nums text-[#b5bec9]">
                    Lives {hud.lives}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top-center slender level progress track (desktop) */}
        <div className="hidden md:flex flex-col items-center flex-1 max-w-xs pt-2">
          <div className="w-full relative h-1.5 rounded-full bg-[#0c1016]/85 border border-white/15">
            <div
              className="h-full rounded-full bg-[#d99b38] transition-[width] duration-100"
              style={{ width: `${progressPct}%` }}
            />
            {hud.remoteProgress.map((rp) => (
              <div
                key={rp.id}
                title={rp.name}
                className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full border border-black"
                style={{
                  left: `calc(${Math.round(rp.progress * 100)}% - 4px)`,
                  backgroundColor: CHARACTERS[rp.characterId].visorGlowHex,
                }}
              />
            ))}
            <Trophy
              className="w-3.5 h-3.5 text-[#ffd978] absolute -right-5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>
          <div className="flex items-center gap-2 mt-1.5 text-[11px] text-[#cfd6de] font-mono-nums text-shadow-hard">
            <span>{progressPct}%</span>
            {hud.checkpointActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#ffd36b]">Checkpoint</span>
              </>
            )}
          </div>
        </div>

        {/* Top-right: Timer + Difficulty + Square Icon Buttons */}
        <div className="flex items-center gap-2">
          <div className="hud-frame rounded-lg px-3 py-2 text-right hidden sm:block">
            <div className="font-mono-nums text-sm font-semibold leading-none text-[#f4eee2]">
              {formatTimeMs(hud.elapsedMs)}
            </div>
            <div
              className={`text-[11px] mt-1 font-medium ${
                hud.difficulty === 'hardcore' ? 'text-[#f07667]' : 'text-[#d99b38]'
              }`}
            >
              {hud.difficulty === 'hardcore' ? 'Hardcore' : 'Normal'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hud-frame w-9 h-9 rounded-md flex items-center justify-center text-[#dce2ea] hover:text-[#f7f2e6] hover:border-[#d99b38]/60 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart level"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="hud-frame w-9 h-9 rounded-md flex items-center justify-center text-[#dce2ea] hover:text-[#f7f2e6] hover:border-[#d99b38]/60 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="hud-frame w-9 h-9 rounded-md flex items-center justify-center text-[#dce2ea] hover:text-[#f7f2e6] hover:border-[#d99b38]/60 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Transient center banner (Biome name / Checkpoint / Death reason) */}
      {hud.bannerText && (
        <div className="mx-auto mt-3 px-4 py-1.5 rounded text-xs sm:text-sm font-display tracking-wider text-[#f4eee2] text-shadow-hard">
          {hud.bannerText}
        </div>
      )}

      {/* Touch Controls for mobile / small viewports */}
      <div className="mt-auto flex items-end justify-between sm:hidden pointer-events-auto pb-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Move left"
            onPointerDown={() => onTouchInput('left', true)}
            onPointerUp={() => onTouchInput('left', false)}
            onPointerCancel={() => onTouchInput('left', false)}
            onPointerLeave={() => onTouchInput('left', false)}
            className="hud-frame w-14 h-14 rounded-lg flex items-center justify-center text-xl font-bold text-[#ece6d9] active:bg-[#d99b38]/30"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={() => onTouchInput('right', true)}
            onPointerUp={() => onTouchInput('right', false)}
            onPointerCancel={() => onTouchInput('right', false)}
            onPointerLeave={() => onTouchInput('right', false)}
            className="hud-frame w-14 h-14 rounded-lg flex items-center justify-center text-xl font-bold text-[#ece6d9] active:bg-[#d99b38]/30"
          >
            ›
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Dash strike"
            onPointerDown={() => onTouchInput('dash', true)}
            onPointerUp={() => onTouchInput('dash', false)}
            onPointerCancel={() => onTouchInput('dash', false)}
            className="hud-frame w-14 h-14 rounded-lg flex items-center justify-center text-xs font-bold text-[#d99b38] active:bg-[#d99b38]/30"
          >
            Dash
          </button>
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={() => onTouchInput('jump', true)}
            onPointerUp={() => onTouchInput('jump', false)}
            onPointerCancel={() => onTouchInput('jump', false)}
            onPointerLeave={() => onTouchInput('jump', false)}
            className="hud-frame w-16 h-16 rounded-lg flex items-center justify-center text-xs font-bold text-[#f4eee2] active:bg-[#d99b38]/30"
          >
            Jump
          </button>
        </div>
      </div>

      {/* Desktop Dash readiness sliver */}
      <div className="hidden sm:flex items-center justify-between text-[11px] text-[#9aa5b2]">
        <div className="flex items-center gap-2">
          <span>Dash</span>
          <div className="w-20 h-1 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#d99b38]"
              style={{ width: `${Math.round((1 - hud.dashCooldownRatio) * 100)}%` }}
            />
          </div>
          <span className="text-[#cfd6de]">
            {hud.dashCooldownRatio <= 0.01 ? 'Ready' : 'Charging'}
          </span>
        </div>
      </div>
    </div>
  );
}
