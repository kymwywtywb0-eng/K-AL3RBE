import { Trophy, RotateCcw, ArrowRight, Layers, Home, Play } from 'lucide-react';
import type { Difficulty } from '../../shared/types';
import { formatTimeMs } from '../game/rules';

interface StatusModalProps {
  mode: 'paused' | 'victory' | 'gameover';
  level: number;
  difficulty: Difficulty;
  elapsedMs: number;
  bestTimeMs?: number;
  totalTrophies: number;
  progress: number;
  deaths: number;
  enemiesDefeated: number;
  totalEnemies: number;
  isCoop: boolean;
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onOpenLevels: () => void;
  onExitTitle: () => void;
}

export function StatusModal({
  mode,
  level,
  difficulty,
  elapsedMs,
  bestTimeMs,
  totalTrophies,
  progress,
  deaths,
  enemiesDefeated,
  totalEnemies,
  isCoop,
  onResume,
  onRestart,
  onNextLevel,
  onOpenLevels,
  onExitTitle,
}: StatusModalProps) {
  const isVictory = mode === 'victory';
  const isGameOver = mode === 'gameover';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Victory' : isGameOver ? 'Game Over' : 'Game Paused'}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/72"
    >
      <div className="modal-frame w-full max-w-md rounded-xl p-7 text-center">
        {isVictory && (
          <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[#d99b38]/18 border border-[#d99b38]/55 flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#ffd36b]" aria-hidden="true" />
          </div>
        )}

        <h2
          className={`font-display text-3xl font-bold tracking-wide ${
            isVictory
              ? 'text-[#f3ca6b]'
              : isGameOver
              ? 'text-[#e86a59]'
              : 'text-[#f4eee2]'
          }`}
        >
          {isVictory ? 'Trophy Claimed' : isGameOver ? 'Trial Failed' : 'Paused'}
        </h2>
        <p className="text-xs text-[#9aa5b2] mt-1.5">
          Level {level} · {difficulty === 'hardcore' ? 'Hardcore' : 'Normal'}
        </p>

        {/* Mastery / Progress Metrics */}
        <div className="grid grid-cols-3 gap-3 my-6 py-4 border-y border-white/10 font-mono-nums">
          <div>
            <div className="text-[11px] text-[#8d96a2]">
              {isGameOver ? 'Progress' : 'Time'}
            </div>
            <div className="text-lg font-semibold text-[#ece6d9] mt-0.5">
              {isGameOver ? `${Math.round(progress * 100)}%` : formatTimeMs(elapsedMs)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8d96a2]">
              {isVictory && bestTimeMs ? 'Best Time' : 'Enemies'}
            </div>
            <div className="text-lg font-semibold text-[#ece6d9] mt-0.5">
              {isVictory && bestTimeMs
                ? formatTimeMs(bestTimeMs)
                : `${enemiesDefeated}/${totalEnemies}`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8d96a2]">
              {isVictory ? 'Trophies' : 'Deaths'}
            </div>
            <div className="text-lg font-semibold text-[#d99b38] mt-0.5">
              {isVictory ? totalTrophies : deaths}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          {mode === 'paused' && (
            <button
              type="button"
              onClick={onResume}
              className="btn-amber w-full inline-flex items-center justify-center gap-2 py-3 rounded-md text-sm font-bold cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              Resume
            </button>
          )}

          {isVictory && level < 100 && !isCoop && (
            <button
              type="button"
              data-start="true"
              onClick={onNextLevel}
              className="btn-amber w-full inline-flex items-center justify-center gap-2 py-3 rounded-md text-sm font-bold cursor-pointer"
            >
              Next Level ({level + 1})
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          {isGameOver && (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="btn-amber w-full inline-flex items-center justify-center gap-2 py-3 rounded-md text-sm font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Try Again
            </button>
          )}

          {(mode === 'paused' || isVictory) && (
            <button
              type="button"
              onClick={onRestart}
              className="btn-iron w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              {isVictory ? 'Replay for Trophy' : 'Restart Level'}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {!isCoop && (
              <button
                type="button"
                onClick={onOpenLevels}
                className="btn-iron inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md text-xs font-semibold cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Levels
              </button>
            )}
            <button
              type="button"
              onClick={onExitTitle}
              className={`btn-iron inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                isCoop ? 'col-span-2' : ''
              }`}
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              {isCoop ? 'Return to Lobby' : 'Main Menu'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
