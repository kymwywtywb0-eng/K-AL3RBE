import { useState } from 'react';
import { ArrowLeft, Copy, Check, Play, Shuffle, Users } from 'lucide-react';
import { CHARACTERS } from '../../shared/characters';
import type { Difficulty, RoomSnapshot } from '../../shared/types';
import { CHARACTER_PORTRAITS } from '../game/constants';

interface CoopLobbyProps {
  connected: boolean;
  playerId: string | null;
  room: RoomSnapshot | null;
  error: string | null;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (code: string, playerName: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onConfigChange: (level: number, difficulty: Difficulty) => void;
  onStartMatch: () => void;
  onBack: () => void;
}

export function CoopLobby({
  connected,
  playerId,
  room,
  error,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onConfigChange,
  onStartMatch,
  onBack,
}: CoopLobbyProps) {
  const [playerName, setPlayerName] = useState('Warrior');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const localPlayer = room?.players.find((p) => p.id === playerId) ?? null;
  const isHost = Boolean(room && playerId && room.hostId === playerId);

  const handleCopy = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  return (
    <div className="relative w-full h-full overflow-y-auto bg-[#090b0f] text-[#ece6d9]">
      <div className="max-w-4xl mx-auto px-6 sm:px-10 py-8 sm:py-10 min-h-full flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                if (room) onLeaveRoom();
                onBack();
              }}
              className="btn-iron inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back
            </button>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide">
                4-Player Online Co-op
              </h1>
              <p className="text-xs text-[#9aa5b2] mt-0.5">
                {connected ? 'Connected to live lobby server' : 'Connecting to lobby server...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#cfd6de]">
            <Shuffle className="w-4 h-4 text-[#d99b38]" aria-hidden="true" />
            <span>Unique random heroes assigned on match start</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 px-4 py-3 rounded-md bg-[#3c1917] border border-[#b3392b]/60 text-sm text-[#ffd8d1]"
          >
            {error}
          </div>
        )}

        {!room ? (
          /* Entry view: Create or Join a Room */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-8">
            <div className="p-6 rounded-lg bg-[#12161d] border border-white/10 flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-lg font-semibold mb-1">Host a Squad Room</h2>
                <p className="text-xs text-[#9aa5b2] leading-relaxed">
                  Create a room for up to 4 warriors. Share the 5-character code so friends can join across browsers or tabs.
                </p>
                <div className="mt-5">
                  <label htmlFor="host-name" className="block text-xs text-[#b5bec9] mb-1.5">
                    Warrior Name
                  </label>
                  <input
                    id="host-name"
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#0b0e13] border border-white/15 text-sm text-[#ece6d9] focus:outline-none focus:border-[#d99b38]"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCreateRoom(playerName.trim() || 'Warrior')}
                className="btn-amber w-full inline-flex items-center justify-center gap-2 py-3 rounded-md text-sm font-bold cursor-pointer"
              >
                <Users className="w-4 h-4" aria-hidden="true" />
                Create Room
              </button>
            </div>

            <div className="p-6 rounded-lg bg-[#12161d] border border-white/10 flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-lg font-semibold mb-1">Join by Room Code</h2>
                <p className="text-xs text-[#9aa5b2] leading-relaxed">
                  Enter the room code shared by your squad host. Up to 4 players can race and survive together.
                </p>
                <div className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="join-code" className="block text-xs text-[#b5bec9] mb-1.5">
                      Room Code
                    </label>
                    <input
                      id="join-code"
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="e.g. K7X4P"
                      className="w-full px-3.5 py-2.5 rounded-md bg-[#0b0e13] border border-white/15 text-sm font-mono-nums tracking-widest uppercase text-[#ece6d9] focus:outline-none focus:border-[#d99b38]"
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={joinCode.trim().length < 4}
                onClick={() => onJoinRoom(joinCode.trim(), playerName.trim() || 'Warrior')}
                className="btn-iron w-full py-3 rounded-md text-sm font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Join Squad
              </button>
            </div>
          </div>
        ) : (
          /* Inside Active Room */
          <div className="my-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-lg bg-[#12161d] border border-[#d99b38]/30">
              <div>
                <div className="text-xs text-[#9aa5b2]">Room Code</div>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="font-mono-nums text-3xl font-bold tracking-[0.22em] text-[#f0be67]">
                    {room.code}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="btn-iron inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#7ed69a]" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <label htmlFor="room-level" className="block text-xs text-[#9aa5b2] mb-1">
                    Level (1–100)
                  </label>
                  <input
                    id="room-level"
                    type="number"
                    min={1}
                    max={100}
                    disabled={!isHost}
                    value={room.level}
                    onChange={(e) =>
                      onConfigChange(
                        Math.max(1, Math.min(100, Number(e.target.value) || 1)),
                        room.difficulty
                      )
                    }
                    className="w-24 px-3 py-1.5 rounded bg-[#0b0e13] border border-white/15 font-mono-nums text-sm text-[#ece6d9] disabled:opacity-60"
                  />
                </div>

                <div>
                  <div className="text-xs text-[#9aa5b2] mb-1">Difficulty</div>
                  <div className="inline-flex p-0.5 rounded bg-[#0b0e13] border border-white/15">
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() => onConfigChange(room.level, 'normal')}
                      className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer disabled:cursor-default ${
                        room.difficulty === 'normal'
                          ? 'bg-[#c98a2c] text-[#100c05]'
                          : 'text-[#9aa5b2]'
                      }`}
                    >
                      Normal
                    </button>
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() => onConfigChange(room.level, 'hardcore')}
                      className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer disabled:cursor-default ${
                        room.difficulty === 'hardcore'
                          ? 'bg-[#b3392b] text-[#fff6f2]'
                          : 'text-[#9aa5b2]'
                      }`}
                    >
                      Hardcore
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 4 Squad Slots */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }, (_, idx) => {
                const player = room.players[idx];
                if (!player) {
                  return (
                    <div
                      key={idx}
                      className="p-5 rounded-lg bg-[#0d1117] border border-dashed border-white/10 flex flex-col items-center justify-center min-h-[156px] text-center"
                    >
                      <span className="text-xs text-[#697482]">Slot {idx + 1}</span>
                      <span className="text-xs text-[#4f5966] mt-1">Open for warrior</span>
                    </div>
                  );
                }

                const assignedMeta = player.characterId ? CHARACTERS[player.characterId] : null;
                return (
                  <div
                    key={player.id}
                    className={`p-4 rounded-lg bg-[#12161d] border flex flex-col justify-between min-h-[156px] ${
                      player.id === playerId ? 'border-[#d99b38]/65' : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold truncate">{player.name}</div>
                        <div className="text-xs text-[#9aa5b2]">
                          {player.isHost ? 'Host' : 'Squad Member'}
                          {player.id === playerId ? ' · You' : ''}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          player.ready ? 'text-[#89d6a0]' : 'text-[#9aa5b2]'
                        }`}
                      >
                        {player.ready ? 'Ready' : 'Waiting'}
                      </span>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-3">
                      {assignedMeta ? (
                        <>
                          <img
                            src={CHARACTER_PORTRAITS[assignedMeta.id]}
                            alt={assignedMeta.transliteration}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded object-cover object-top"
                          />
                          <div>
                            <div className="font-arabic text-base font-bold leading-tight">
                              {assignedMeta.arabicName}
                            </div>
                            <div className="text-[11px] text-[#d99b38]">
                              {assignedMeta.transliteration}
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-[#9aa5b2]">
                          Random unique warrior assigned on start
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="btn-iron px-4 py-2.5 rounded-md text-xs font-semibold cursor-pointer"
              >
                Leave Room
              </button>

              <div className="flex items-center gap-3">
                {localPlayer && !isHost && (
                  <button
                    type="button"
                    onClick={() => onToggleReady(!localPlayer.ready)}
                    className="btn-iron px-5 py-2.5 rounded-md text-sm font-semibold cursor-pointer"
                  >
                    {localPlayer.ready ? 'Cancel Ready' : 'Mark Ready'}
                  </button>
                )}

                {isHost && (
                  <button
                    type="button"
                    data-start="true"
                    onClick={onStartMatch}
                    className="btn-amber inline-flex items-center gap-2 px-7 py-3 rounded-md text-sm font-bold cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    Start Co-op Match
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Roster reference of the 4 possible randomly assigned heroes */}
        <div className="mt-auto pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#8d96a2]">
          <span>Pool: أبو القرون (Abu Al-Quroon) · متارق (Matariq) · الزعاقي (Al-Zaaqi) · بوغاف (Boughaf)</span>
          <span>No duplicate heroes per match</span>
        </div>
      </div>
    </div>
  );
}
