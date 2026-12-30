import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppScreen,
  CharacterId,
  Difficulty,
  GameMode,
  PlayState,
  RoomSnapshot,
} from '../shared/types';
import { TitleScreen } from './components/TitleScreen';
import { CharacterSelect } from './components/CharacterSelect';
import { LevelSelect } from './components/LevelSelect';
import { CoopLobby } from './components/CoopLobby';
import { GameHud } from './components/GameHud';
import { StatusModal } from './components/StatusModal';
import { soundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import { multiplayerClient } from './game/multiplayer';
import { recordTrophyWin } from './game/rules';
import { loadSave, persistSave } from './game/storage';
import type { HudSnapshot, SaveData } from './game/types';
import { useOnlineStatus } from './hooks/usePWAInstall';

interface EndStats {
  level: number;
  difficulty: Difficulty;
  elapsedMs: number;
  progress: number;
  deaths: number;
  enemiesDefeated: number;
  totalEnemies: number;
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<AppScreen>('title');
  const [playState, setPlayState] = useState<PlayState>('playing');
  const [gameMode, setGameMode] = useState<GameMode>('solo');
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [endStats, setEndStats] = useState<EndStats | null>(null);

  // Co-op multiplayer state
  const [wsConnected, setWsConnected] = useState(false);
  const [wsPlayerId, setWsPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const saveRef = useRef<SaveData>(save);
  const gameModeRef = useRef<GameMode>(gameMode);
  const roomRef = useRef<RoomSnapshot | null>(room);
  const wsPlayerIdRef = useRef<string | null>(wsPlayerId);

  saveRef.current = save;
  gameModeRef.current = gameMode;
  roomRef.current = room;
  wsPlayerIdRef.current = wsPlayerId;

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      return next;
    });
  }, []);

  // Initialize audio mute state
  useEffect(() => {
    soundEngine.setMuted(save.muted);
  }, [save.muted]);

  // Mount Canvas GameEngine cleanly once
  const ensureEngine = useCallback(() => {
    if (engineRef.current || !canvasRef.current) return engineRef.current;
    const engine = new GameEngine(canvasRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onVictory: (stats) => {
        setPlayState('victory');
        setEndStats({ ...stats, progress: 1 });
        updateSave((prev) => {
          const next = recordTrophyWin(prev, stats.level, stats.difficulty, stats.elapsedMs);
          engineRef.current?.setTotalTrophies(next.totalTrophies);
          return next;
        });
        if (gameModeRef.current === 'coop') {
          multiplayerClient.claimTrophy(stats.elapsedMs);
        }
      },
      onGameOver: (stats) => {
        setPlayState('gameover');
        setEndStats(stats);
      },
      onPauseChange: (paused) => {
        setPlayState(paused ? 'paused' : 'playing');
      },
      onSyncLocalPlayer: (payload) => {
        if (gameModeRef.current === 'coop' && roomRef.current?.status === 'playing') {
          multiplayerClient.syncPlayer(payload);
        }
      },
    });
    engineRef.current = engine;
    return engine;
  }, [updateSave]);

  useEffect(() => {
    return () => {
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, []);

  // Launch a Solo or Co-op game level
  const launchLevel = useCallback(
    (opts: {
      level: number;
      difficulty: Difficulty;
      characterId: CharacterId;
      mode: GameMode;
      seed?: number;
      remotePlayers?: RoomSnapshot['players'];
      fromGesture?: boolean;
    }) => {
      if (opts.fromGesture !== false) {
        soundEngine.unlock();
      }
      (document.activeElement as HTMLElement | null)?.blur?.();
      setGameMode(opts.mode);
      setSelectedLevel(opts.level);
      setPlayState('playing');
      setEndStats(null);
      setScreen('playing');
      document.body.dataset.state = 'playing';

      window.requestAnimationFrame(() => {
        const engine = ensureEngine();
        if (!engine) return;
        engine.startLevel({
          level: opts.level,
          difficulty: opts.difficulty,
          characterId: opts.characterId,
          totalTrophies: saveRef.current.totalTrophies,
          seed: opts.seed,
          remotePlayers: opts.remotePlayers,
          localPlayerId: wsPlayerIdRef.current,
        });
      });
    },
    [ensureEngine]
  );

  // Sync document.body.dataset.state for menus
  useEffect(() => {
    if (screen !== 'playing') {
      document.body.dataset.state = 'title';
    }
  }, [screen]);

  // Wire WebSocket multiplayer events once
  useEffect(() => {
    multiplayerClient.setCallbacks({
      onConnectionChange: setWsConnected,
      onWelcome: (id) => setWsPlayerId(id),
      onRoomState: (nextRoom) => {
        setRoom(nextRoom);
        setRoomError(null);
      },
      onRoomLeft: () => {
        setRoom(null);
      },
      onRoomError: (msg) => {
        setRoomError(msg);
      },
      onMatchStarted: (startedRoom) => {
        setRoom(startedRoom);
        setRoomError(null);
        const me = startedRoom.players.find((p) => p.id === wsPlayerIdRef.current);
        const assignedChar: CharacterId = me?.characterId ?? 'abu_al_quroon';
        launchLevel({
          level: startedRoom.level,
          difficulty: startedRoom.difficulty,
          characterId: assignedChar,
          mode: 'coop',
          seed: startedRoom.matchSeed,
          remotePlayers: startedRoom.players,
        });
      },
      onRemotePlayer: (playerId, state) => {
        engineRef.current?.updateRemotePlayer(playerId, state);
      },
      onPlayerClaimedTrophy: (playerId, name) => {
        engineRef.current?.markRemoteTrophy(playerId, name);
      },
    });
  }, [launchLevel]);

  // Global [M] Mute shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && document.activeElement?.tagName !== 'INPUT') {
        updateSave((prev) => ({ ...prev, muted: !prev.muted }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [updateSave]);

  // Support ?autostart=1 to jump directly into active gameplay
  const autostartDoneRef = useRef(false);
  useEffect(() => {
    if (autostartDoneRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      autostartDoneRef.current = true;
      launchLevel({
        level: 1,
        difficulty: saveRef.current.selectedDifficulty,
        characterId: saveRef.current.selectedCharacter,
        mode: 'solo',
        fromGesture: false,
      });
    }
  }, [launchLevel]);

  const handleRestartLevel = useCallback(() => {
    if (!engineRef.current) return;
    const levelToPlay = endStats?.level ?? selectedLevel;
    const diff = gameMode === 'coop' && room ? room.difficulty : save.selectedDifficulty;
    const charId =
      gameMode === 'coop' && room
        ? room.players.find((p) => p.id === wsPlayerId)?.characterId ?? save.selectedCharacter
        : save.selectedCharacter;
    launchLevel({
      level: levelToPlay,
      difficulty: diff,
      characterId: charId,
      mode: gameMode,
      seed: gameMode === 'coop' && room ? room.matchSeed : undefined,
      remotePlayers: gameMode === 'coop' && room ? room.players : undefined,
    });
  }, [endStats, selectedLevel, gameMode, room, save.selectedDifficulty, save.selectedCharacter, wsPlayerId, launchLevel]);

  const handleNextLevel = useCallback(() => {
    const nextLvl = Math.min(100, selectedLevel + 1);
    launchLevel({
      level: nextLvl,
      difficulty: save.selectedDifficulty,
      characterId: save.selectedCharacter,
      mode: 'solo',
    });
  }, [selectedLevel, save.selectedDifficulty, save.selectedCharacter, launchLevel]);

  const handleExitToMenu = useCallback(() => {
    if (gameMode === 'coop' && room) {
      if (room.hostId === wsPlayerId) {
        multiplayerClient.returnToLobby();
      }
      setScreen('coop_lobby');
    } else {
      setScreen('title');
    }
    setPlayState('playing');
    setEndStats(null);
  }, [gameMode, room, wsPlayerId]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090b0f]">
      {/* Isolated Live 60FPS Game Canvas */}
      <div
        className={`absolute inset-0 ${screen === 'playing' ? 'block' : 'hidden'}`}
        aria-hidden={screen !== 'playing'}
      >
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="block w-full h-full outline-none"
        />
      </div>

      {/* Screen 1: Title Screen */}
      {screen === 'title' && (
        <TitleScreen
          difficulty={save.selectedDifficulty}
          totalTrophies={save.totalTrophies}
          highestUnlocked={save.highestUnlocked}
          onDifficultyChange={(d) => updateSave((prev) => ({ ...prev, selectedDifficulty: d }))}
          onStartSolo={() => setScreen('character_select')}
          onOpenLevels={() => setScreen('level_select')}
          onOpenCoop={() => {
            setRoomError(null);
            multiplayerClient.connect();
            setScreen('coop_lobby');
          }}
        />
      )}

      {/* Screen 2: Solo Character Select (4 Arabic Warriors) */}
      {screen === 'character_select' && (
        <CharacterSelect
          selectedCharacter={save.selectedCharacter}
          selectedDifficulty={save.selectedDifficulty}
          selectedLevel={selectedLevel}
          onSelectCharacter={(id) => updateSave((prev) => ({ ...prev, selectedCharacter: id }))}
          onDifficultyChange={(d) => updateSave((prev) => ({ ...prev, selectedDifficulty: d }))}
          onOpenLevels={() => setScreen('level_select')}
          onBack={() => setScreen('title')}
          onLaunch={() =>
            launchLevel({
              level: selectedLevel,
              difficulty: save.selectedDifficulty,
              characterId: save.selectedCharacter,
              mode: 'solo',
            })
          }
        />
      )}

      {/* Screen 3: 100-Level Selector */}
      {screen === 'level_select' && (
        <LevelSelect
          save={save}
          selectedLevel={selectedLevel}
          onSelectLevel={(lvl) => {
            setSelectedLevel(lvl);
            setScreen('character_select');
          }}
          onBack={() => setScreen('title')}
        />
      )}

      {/* Screen 4: 4-Player Online Co-op Lobby */}
      {screen === 'coop_lobby' && (
        <CoopLobby
          connected={wsConnected}
          playerId={wsPlayerId}
          room={room}
          error={roomError}
          onCreateRoom={(name) => multiplayerClient.createRoom(name)}
          onJoinRoom={(code, name) => multiplayerClient.joinRoom(code, name)}
          onLeaveRoom={() => multiplayerClient.leaveRoom()}
          onToggleReady={(ready) => multiplayerClient.setReady(ready)}
          onConfigChange={(lvl, diff) => multiplayerClient.configureRoom(lvl, diff)}
          onStartMatch={() => multiplayerClient.startMatch()}
          onBack={() => setScreen('title')}
        />
      )}

      {/* Screen 5: Playing HUD + Modals */}
      {screen === 'playing' && hud && (
        <GameHud
          hud={hud}
          muted={save.muted}
          onToggleMute={() => updateSave((prev) => ({ ...prev, muted: !prev.muted }))}
          onRestart={handleRestartLevel}
          onPause={() => engineRef.current?.togglePause()}
          onTouchInput={(control, pressed) => engineRef.current?.setTouchInput(control, pressed)}
        />
      )}

      {screen === 'playing' && playState !== 'playing' && hud && (
        <StatusModal
          mode={playState}
          level={endStats?.level ?? hud.level}
          difficulty={endStats?.difficulty ?? hud.difficulty}
          elapsedMs={endStats?.elapsedMs ?? hud.elapsedMs}
          bestTimeMs={save.levels[endStats?.level ?? hud.level]?.bestTimeMs}
          totalTrophies={save.totalTrophies}
          progress={endStats?.progress ?? hud.progress}
          deaths={endStats?.deaths ?? hud.deaths}
          enemiesDefeated={endStats?.enemiesDefeated ?? hud.enemiesDefeated}
          totalEnemies={endStats?.totalEnemies ?? hud.totalEnemies}
          isCoop={gameMode === 'coop'}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={handleRestartLevel}
          onNextLevel={handleNextLevel}
          onOpenLevels={() => {
            setPlayState('playing');
            setScreen('level_select');
          }}
          onExitTitle={handleExitToMenu}
        />
      )}

      {!isOnline && (
        <div
          role="status"
          dir="rtl"
          lang="ar"
          className="fixed bottom-4 left-4 z-50 px-3.5 py-2 rounded-md bg-[#2a1f10]/95 border border-[#d99b38]/55 text-xs text-[#f6e7c8] shadow-lg pointer-events-none"
        >
          وضع بدون إنترنت — اللعب الفردي يعمل من النسخة المحفوظة
        </div>
      )}
    </div>
  );
}
