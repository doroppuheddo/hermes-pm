import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bug, Maximize2, Minimize2, Music, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import { soundEngine } from '../game/audio/soundEngine';
import { GameEngine } from '../game/core/gameEngine';
import { MAPS } from '../game/data/maps';
import { CartridgeTheme, GBA_HEIGHT, GBA_WIDTH, renderGameFrame } from '../game/graphics/renderer';
import { Direction, GameButton } from '../game/types';

type DebugSnapshot = ReturnType<GameEngine['getDebugSnapshot']>;

const KEY_TO_DIR: Record<string, Direction> = {
  ArrowUp: 'UP',
  KeyW: 'UP',
  ArrowDown: 'DOWN',
  KeyS: 'DOWN',
  ArrowLeft: 'LEFT',
  KeyA: 'LEFT',
  ArrowRight: 'RIGHT',
  KeyD: 'RIGHT',
};

const KEY_TO_BTN: Record<string, GameButton> = {
  KeyZ: 'A',
  KeyJ: 'A',
  Enter: 'A',
  Space: 'A',
  KeyX: 'B',
  KeyK: 'B',
  Backspace: 'B',
  ShiftLeft: 'B',
  ShiftRight: 'B',
  Escape: 'START',
  KeyM: 'START',
  KeyP: 'START',
  KeyC: 'SHRINK',
  KeyR: 'ROTATE',
  KeyI: 'SELECT',
};

export const ConsoleShell: React.FC<{ active: boolean }> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const dpadRef = useRef<HTMLDivElement | null>(null);
  const activeDpadDirRef = useRef<Direction | null>(null);
  const prevGamepadBtnsRef = useRef<boolean[]>([]);

  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [lcdFilter, setLcdFilter] = useState<boolean>(true);
  const [sfxMuted, setSfxMuted] = useState<boolean>(false);
  const [musicMuted, setMusicMuted] = useState<boolean>(false);
  const [zenScreen, setZenScreen] = useState<boolean>(false);
  const [theme, setTheme] = useState<CartridgeTheme>('LEAFGREEN');
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [debugOpen, setDebugOpen] = useState<boolean>(false);
  const [debugSnap, setDebugSnap] = useState<DebugSnapshot | null>(null);
  const [warpTarget, setWarpTarget] = useState<string>('ashenvale');
  const resetTimeoutRef = useRef<number | null>(null);

  const speedRef = useRef<1 | 2>(1);
  speedRef.current = speedMultiplier;
  const themeRef = useRef<CartridgeTheme>('LEAFGREEN');
  themeRef.current = theme;

  if (!engineRef.current) {
    engineRef.current = new GameEngine();
  }

  const refreshDebugSnap = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setDebugSnap(engine.getDebugSnapshot());
  }, []);

  const toggleDebugMode = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = engine.toggleDebugMode();
    setDebugOpen(next);
    if (next) {
      setWarpTarget(engine.save.mapId);
      setDebugSnap(engine.getDebugSnapshot());
    } else {
      setDebugSnap(null);
    }
  }, []);

  const pressDir = useCallback((dir: Direction, down: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setDirectionHeld(dir, down);
    if (down) {
      engine.pressButton(dir);
    }
  }, []);

  const pressAction = useCallback((btn: GameButton, down: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (btn === 'B') {
      engine.setRunHeld(down);
    }
    if (down) {
      engine.pressButton(btn);
    }
  }, []);

  // Main 60fps Game Loop + Gamepad Polling
  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    let lastTime = performance.now();

    const pollGamepad = () => {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const gp = pads[0];
      if (!gp) return;

      const prev = prevGamepadBtnsRef.current;
      const cur: boolean[] = gp.buttons.map((b) => b.pressed);
      const justPressed = (idx: number) => cur[idx] && !prev[idx];

      const axX = gp.axes[0] ?? 0;
      const axY = gp.axes[1] ?? 0;
      const up = Boolean(cur[12]) || axY < -0.5;
      const down = Boolean(cur[13]) || axY > 0.5;
      const left = Boolean(cur[14]) || axX < -0.5;
      const right = Boolean(cur[15]) || axX > 0.5;

      const prevUp = Boolean(prev[12]);
      const prevDown = Boolean(prev[13]);
      const prevLeft = Boolean(prev[14]);
      const prevRight = Boolean(prev[15]);

      const engine = engineRef.current;
      if (!engine) return;
      if (justPressed(0) || justPressed(2)) engine.pressButton('A');
      if (justPressed(1) || justPressed(3)) engine.pressButton('B');
      if (justPressed(4)) engine.pressButton('SHRINK');
      if (justPressed(5)) engine.pressButton('ROTATE');
      if (justPressed(9)) engine.pressButton('START');
      if (justPressed(8)) engine.pressButton('SELECT');

      engine.setRunHeld(Boolean(cur[1] || cur[3]));

      engine.setDirectionHeld('UP', up);
      engine.setDirectionHeld('DOWN', down);
      engine.setDirectionHeld('LEFT', left);
      engine.setDirectionHeld('RIGHT', right);

      if (up && !prevUp) engine.pressButton('UP');
      if (down && !prevDown) engine.pressButton('DOWN');
      if (left && !prevLeft) engine.pressButton('LEFT');
      if (right && !prevRight) engine.pressButton('RIGHT');

      prevGamepadBtnsRef.current = cur;
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      pollGamepad();
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const engine = engineRef.current;
          if (engine) {
            engine.update(rawDt * speedRef.current);
            renderGameFrame(ctx, engine, themeRef.current);
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      soundEngine.setMusicTheme('NONE');
      engineRef.current?.heldDirections.clear();
      engineRef.current?.setRunHeld(false);
      activeDpadDirRef.current = null;
      prevGamepadBtnsRef.current = [];
    };
  }, [active]);

  // Poll live debug state only while Debug Workbench is open
  useEffect(() => {
    if (!active || !debugOpen) return;
    refreshDebugSnap();
    const id = window.setInterval(refreshDebugSnap, 120);
    return () => clearInterval(id);
  }, [active, debugOpen, refreshDebugSnap]);

  // Keyboard Listeners
  useEffect(() => {
    if (!active) return;
    const isFormTarget = (target: EventTarget | null): boolean =>
      target instanceof HTMLButtonElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isFormTarget(e.target)) return;
      if (e.code === 'F9' || e.code === 'Backquote') {
        e.preventDefault();
        if (!e.repeat) toggleDebugMode();
        return;
      }
      const dir = KEY_TO_DIR[e.code];
      const btn = KEY_TO_BTN[e.code];
      if (!dir && !btn) return;
      e.preventDefault();
      if (e.repeat) return;

      if (dir) pressDir(dir, true);
      if (btn) pressAction(btn, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isFormTarget(e.target)) return;
      const dir = KEY_TO_DIR[e.code];
      const btn = KEY_TO_BTN[e.code];
      if (dir) pressDir(dir, false);
      if (btn) pressAction(btn, false);
    };

    const onBlur = () => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.heldDirections.clear();
      engine.setRunHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [active, pressAction, pressDir, toggleDebugMode]);

  useEffect(() => () => {
    if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current);
  }, []);

  // Ergonomic Touch/Pointer D-Pad with thumb-slide support
  const resolveDpadDirection = (clientX: number, clientY: number): Direction | null => {
    const el = dpadRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < 10) return null;
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? 'RIGHT' : 'LEFT';
    }
    return dy > 0 ? 'DOWN' : 'UP';
  };

  const handleDpadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const nextDir = resolveDpadDirection(e.clientX, e.clientY);
    const prevDir = activeDpadDirRef.current;
    if (prevDir && prevDir !== nextDir) {
      pressDir(prevDir, false);
    }
    if (nextDir && nextDir !== prevDir) {
      pressDir(nextDir, true);
    }
    activeDpadDirRef.current = nextDir;
  };

  const releaseDpad = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const prevDir = activeDpadDirRef.current;
    if (prevDir) {
      pressDir(prevDir, false);
      activeDpadDirRef.current = null;
    }
  };

  return (
    <div className="game-console w-full bg-[#121318] text-slate-100 flex flex-col items-center justify-between px-3 py-3 sm:px-6 sm:py-4 select-none overflow-x-hidden overflow-y-auto">
      {/* Minimal Single-Row Top Bar */}
      <header className="w-full max-w-5xl flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1
            className={`font-arcade text-base sm:text-lg tracking-wide whitespace-nowrap ${
              theme === 'LEAFGREEN' ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {theme === 'LEAFGREEN' ? 'TIMBER & THUMB' : 'TOADSTOOL TALE'}
          </h1>
          <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap">
            Storybook GBA Adventure · Crestwood Manor &amp; 6 Archive Wings
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setTheme((t) => (t === 'LEAFGREEN' ? 'FIRERED' : 'LEAFGREEN'));
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              theme === 'LEAFGREEN'
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-red-600 text-white hover:bg-red-500'
            }`}
            title="Switch between Emerald and Toadstool theme"
          >
            {theme === 'LEAFGREEN' ? 'Emerald' : 'Toadstool'}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setSpeedMultiplier((s) => (s === 1 ? 2 : 1));
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              speedMultiplier === 2
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title="Toggle 2x game speed"
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="font-mono-num">{speedMultiplier}x</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setLcdFilter((v) => !v);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              lcdFilter
                ? 'bg-slate-700 text-white'
                : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle retro LCD pixel grid"
          >
            LCD
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              soundEngine.unlock();
              setMusicMuted(soundEngine.toggleMusic());
            }}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              !musicMuted && !sfxMuted
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'bg-slate-800/50 text-slate-500 hover:text-slate-300'
            }`}
            aria-label="Toggle music"
            title="Toggle chiptune music"
          >
            <Music className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              soundEngine.unlock();
              setSfxMuted(soundEngine.toggleMute());
            }}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              !sfxMuted
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'bg-red-950/60 text-red-400 hover:text-red-300'
            }`}
            aria-label="Toggle sound"
            title="Mute or unmute all audio"
          >
            {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              soundEngine.unlock();
              if (!confirmReset) {
                setConfirmReset(true);
                if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current);
                resetTimeoutRef.current = window.setTimeout(() => setConfirmReset(false), 3000);
              } else {
                if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current);
                setConfirmReset(false);
                engineRef.current?.resetGame();
              }
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              confirmReset
                ? 'bg-red-600 text-white hover:bg-red-500'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title="Reset game and clear saved progress"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'Confirm?' : 'Reset'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              toggleDebugMode();
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              debugOpen
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title="Toggle Debug Workbench (F9 or `)"
          >
            <Bug className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Debug</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setZenScreen((v) => !v);
            }}
            className="hidden md:inline-flex p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
            aria-label="Toggle focus viewport"
            title="Expand screen"
          >
            {zenScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Handheld / Arcade Viewport */}
      <div className="flex-1 w-full max-w-5xl flex flex-col lg:flex-row items-center justify-center gap-4 lg:gap-8 my-2 min-h-0">
        {/* Arcade Frame + 4:3 Pixel Screen (320x240) */}
        <div
          className={`relative flex flex-col items-center justify-center rounded-2xl border shadow-2xl transition-all duration-200 ${
            theme === 'LEAFGREEN'
              ? 'bg-[#172821] border-emerald-400/20'
              : 'bg-[#2B1B1D] border-red-400/20'
          } ${zenScreen ? 'w-full max-w-[960px] p-3 sm:p-5' : 'w-full max-w-[640px] p-2.5 sm:p-4'}`}
        >
          {/* Inner dark bezel */}
          <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden bg-[#0B0C10] border-2 border-[#0F1015] shadow-inner">
            <canvas
              ref={canvasRef}
              tabIndex={0}
              aria-label="Game screen. Arrow keys or WASD to move, Z to interact, Escape for menu."
              width={GBA_WIDTH}
              height={GBA_HEIGHT}
              className="w-full h-full block pixel-canvas"
            />
            {lcdFilter && <div className="absolute inset-0 lcd-grid-overlay" />}
          </div>

          {/* Bezel Footer Label */}
          <div className="w-full flex items-center justify-between pt-2 px-1 text-[11px] text-slate-400">
            <span className="font-arcade tracking-wider text-slate-500">PIXEL ARCADE 320x240</span>
            <span className="hidden sm:inline font-mono-num">
              WASD Move · Z A · X B · C Shrink/Shift · R Turn/Bell · Esc Menu
            </span>
          </div>
        </div>

        {/* Ergonomic Tactile Controls */}
        {!zenScreen && (
          <div className="w-full max-w-[440px] lg:w-64 shrink-0 flex flex-col items-center justify-center gap-4 py-1">
            <div className="w-full flex items-center justify-between px-2 lg:flex-col lg:gap-6">
              {/* Classic Cross D-Pad with thumb-slide tracking */}
              <div
                ref={dpadRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleDpadPointer(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons > 0 || e.pressure > 0) handleDpadPointer(e);
                }}
                onPointerUp={releaseDpad}
                onPointerCancel={releaseDpad}
                className="relative w-32 h-32 touch-none flex items-center justify-center"
                aria-label="Directional Pad"
              >
                <div className="w-11 h-32 bg-[#2B2F3A] rounded-md border border-white/10 shadow-md" />
                <div className="absolute w-32 h-11 bg-[#2B2F3A] rounded-md border border-white/10 shadow-md" />
                <div className="absolute w-7 h-7 rounded-full bg-[#1F222B] border border-white/5" />
                <span className="absolute top-2 text-[10px] text-slate-400 pointer-events-none">▲</span>
                <span className="absolute bottom-2 text-[10px] text-slate-400 pointer-events-none">▼</span>
                <span className="absolute left-2.5 text-[10px] text-slate-400 pointer-events-none">◀</span>
                <span className="absolute right-2.5 text-[10px] text-slate-400 pointer-events-none">▶</span>
              </div>

              {/* A & B Action Buttons */}
              <div className="flex items-center gap-4 -rotate-12">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    pressAction('B', true);
                  }}
                  onPointerUp={(e) => {
                    e.preventDefault();
                    pressAction('B', false);
                  }}
                  onPointerLeave={() => pressAction('B', false)}
                  onPointerCancel={() => pressAction('B', false)}
                  className="w-14 h-14 rounded-full bg-[#B91C1C] active:translate-y-0.5 hover:bg-[#DC2626] border-b-4 border-[#7F1D1D] text-white font-arcade text-base shadow-lg flex items-center justify-center touch-none cursor-pointer transition-transform"
                  onClick={e => { if (e.detail === 0) { pressAction('B', true); pressAction('B', false); } }}
                  aria-label="B Button (Back or Run)"
                >
                  B
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    pressAction('A', true);
                  }}
                  onPointerUp={(e) => {
                    e.preventDefault();
                    pressAction('A', false);
                  }}
                  onPointerLeave={() => pressAction('A', false)}
                  onPointerCancel={() => pressAction('A', false)}
                  className="-translate-y-4 w-14 h-14 rounded-full bg-[#DC2626] active:translate-y-0 hover:bg-[#EF4444] border-b-4 border-[#991B1B] text-white font-arcade text-base shadow-lg flex items-center justify-center touch-none cursor-pointer transition-transform"
                  onClick={e => { if (e.detail === 0) pressAction('A', true); }}
                  aria-label="A Button (Confirm or Interact)"
                >
                  A
                </button>
              </div>
            </div>

            {/* SHRINK, TURN, SELECT & START Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  pressAction('SHRINK', true);
                }}
                className="px-3 py-2 rounded-md bg-emerald-700 hover:bg-emerald-600 active:translate-y-0.5 border border-emerald-400/25 text-[10px] font-arcade text-white tracking-wider cursor-pointer transition-transform"
                title="Shrink to thumb size outdoors or shift Sun/Echo in Archive Wing VI (C key)"
              >
                SHRINK
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  pressAction('ROTATE', true);
                }}
                className="px-3 py-2 rounded-md bg-amber-700 hover:bg-amber-600 active:translate-y-0.5 border border-amber-400/25 text-[10px] font-arcade text-white tracking-wider cursor-pointer transition-transform"
                title="Rotate prop/NPC, ring Bell in Patrol, or shift Mirror Layer (R key)"
              >
                TURN
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  pressAction('SELECT', true);
                }}
                className="px-2.5 py-2 rounded-md bg-[#2A2D37] hover:bg-[#363A47] active:translate-y-0.5 border border-white/10 text-[10px] font-arcade text-slate-300 tracking-wider cursor-pointer transition-transform"
              >
                SELECT
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  pressAction('START', true);
                }}
                className="px-2.5 py-2 rounded-md bg-[#2A2D37] hover:bg-[#363A47] active:translate-y-0.5 border border-white/10 text-[10px] font-arcade text-slate-200 tracking-wider cursor-pointer transition-transform"
              >
                START
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Toggleable Debug Workbench */}
      {debugOpen && debugSnap && (
        <section
          aria-label="Debug Workbench"
          className="w-full max-w-5xl mt-2 mb-2 rounded-xl border border-amber-400/25 bg-[#181A22] px-3 py-2.5 text-xs text-slate-200 shadow-lg shrink-0 select-text"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num">
              <span>
                <span className="text-slate-400">Map:</span>{' '}
                <strong className="text-amber-300">{debugSnap.mapId}</strong>
              </span>
              <span>
                <span className="text-slate-400">Pos:</span>{' '}
                <strong>
                  ({debugSnap.x},{debugSnap.y}) {debugSnap.dir}
                </strong>
              </span>
              <span>
                <span className="text-slate-400">Facing:</span>{' '}
                <strong>
                  {debugSnap.facingTile} @ {debugSnap.facingCoords}
                </strong>
              </span>
              <span>
                <span className="text-slate-400">Mode:</span>{' '}
                <strong className="text-emerald-300">{debugSnap.mode}</strong>
              </span>
              <span>
                <span className="text-slate-400">Gold:</span> <strong>{debugSnap.gold}G</strong>
              </span>
              <span>
                <span className="text-slate-400">Keys/Hall:</span>{' '}
                <strong>
                  {debugSnap.manorKeys.length}/4 · {debugSnap.hallCleared.length}/6
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Warp destination map"
                value={warpTarget}
                onChange={(e) => {
                  setWarpTarget(e.target.value);
                  e.currentTarget.blur();
                }}
                className="bg-slate-900 border border-white/15 rounded-md px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
              >
                <optgroup label="Overworld & Towns">
                  {Object.values(MAPS)
                    .filter((m) => !m.id.startsWith('manor_') && !m.id.startsWith('hall_'))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.id})
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Crestwood Manor">
                  {Object.values(MAPS)
                    .filter((m) => m.id.startsWith('manor_'))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.id})
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Archive Hall">
                  {Object.values(MAPS)
                    .filter((m) => m.id.startsWith('hall_'))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.id})
                      </option>
                    ))}
                </optgroup>
              </select>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.debugWarpToMap(warpTarget);
                  refreshDebugSnap();
                }}
                className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold cursor-pointer"
              >
                Warp
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const engine = engineRef.current;
                  if (!engine) return;
                  engine.debugShowGrid = !engine.debugShowGrid;
                  refreshDebugSnap();
                }}
                className={`px-2 py-1 rounded-md border text-xs cursor-pointer ${
                  debugSnap.debugShowGrid
                    ? 'bg-sky-600/30 border-sky-400/50 text-sky-200'
                    : 'bg-slate-800 border-white/10 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Grid: {debugSnap.debugShowGrid ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const engine = engineRef.current;
                  if (!engine) return;
                  engine.debugNoclip = !engine.debugNoclip;
                  refreshDebugSnap();
                }}
                className={`px-2 py-1 rounded-md border text-xs cursor-pointer ${
                  debugSnap.debugNoclip
                    ? 'bg-amber-500/30 border-amber-400/60 text-amber-200'
                    : 'bg-slate-800 border-white/10 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Noclip: {debugSnap.debugNoclip ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const engine = engineRef.current;
                  if (!engine) return;
                  engine.debugNoEncounters = !engine.debugNoEncounters;
                  refreshDebugSnap();
                }}
                className={`px-2 py-1 rounded-md border text-xs cursor-pointer ${
                  debugSnap.debugNoEncounters
                    ? 'bg-emerald-500/30 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-800 border-white/10 text-slate-300 hover:bg-slate-700'
                }`}
              >
                No Encounters: {debugSnap.debugNoEncounters ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const engine = engineRef.current;
                  if (!engine) return;
                  engine.autoRun = !engine.autoRun;
                  refreshDebugSnap();
                }}
                className={`px-2 py-1 rounded-md border text-xs cursor-pointer ${
                  debugSnap.autoRun
                    ? 'bg-indigo-500/30 border-indigo-400/60 text-indigo-200'
                    : 'bg-slate-800 border-white/10 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Auto-Run: {debugSnap.autoRun ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.healWholeParty();
                  refreshDebugSnap();
                }}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10 cursor-pointer"
              >
                Heal Team
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.debugBoostLeadLevel(2);
                  refreshDebugSnap();
                }}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10 cursor-pointer"
              >
                +2 Lv
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.debugGiveAllKeysAndTools();
                  refreshDebugSnap();
                }}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10 cursor-pointer"
              >
                All Keys/Tools
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.debugSolveCurrentWingDoor();
                  refreshDebugSnap();
                }}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10 cursor-pointer"
              >
                Unlock Doors
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.debugTriggerWildBattle();
                  refreshDebugSnap();
                }}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10 cursor-pointer"
              >
                Wild Battle
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.debugToggleSizeOrLayer();
                  refreshDebugSnap();
                }}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10 cursor-pointer"
              >
                Shrink / Layer
              </button>
            </div>
          </div>

          {debugSnap.party.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 mt-2 border-t border-white/5 text-[11px] font-mono-num text-slate-300">
              <span className="text-slate-400">Party:</span>
              {debugSnap.party.map((mon, idx) => (
                <span key={`${mon.name}-${idx}`} className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-white/10">
                  {mon.name} Lv{mon.level} ({mon.hp}/{mon.maxHp})
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quiet Footer Hint */}
      <footer className="w-full max-w-5xl flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <span>Auto-saves to browser storage · Gamepad supported</span>
        <span className="hidden sm:inline">
          From Timberbrook: west to Crossroads · East to Crestwood Manor · C to shrink outdoors
        </span>
      </footer>
    </div>
  );
};
