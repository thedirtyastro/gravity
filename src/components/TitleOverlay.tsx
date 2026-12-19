import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Crosshair,
  EyeOff,
  Flame,
  Gamepad2,
  Keyboard,
  ListChecks,
  Maximize2,
  Minimize2,
  Music,
  Play,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Type,
  Vibrate,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  Difficulty,
  DIFFICULTY_CONFIG,
  GameMode,
} from '../game/levels';
import { formatScore } from '../game/rules';
import { useGameStore } from '../game/store';

const DIFFICULTIES: Difficulty[] = ['small', 'medium', 'hard'];

function OrangeToggleSwitch({
  checked,
  onChange,
  label,
  testId,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      onClick={onChange}
      className={`relative inline-flex items-center w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer border ${
        checked
          ? 'bg-[#ff5a14] border-[#ff894a]'
          : 'bg-[#2a2a33] border-[#484856]'
      }`}
    >
      <span
        className={`w-4.5 h-4.5 rounded-full bg-white shadow transition-transform duration-150 ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function StudioCornerTicks() {
  return (
    <>
      <span className="pointer-events-none fixed top-3.5 left-3.5 w-6 h-6 border-t-2 border-l-2 border-[#1b1a1f]/35" />
      <span className="pointer-events-none fixed top-3.5 right-3.5 w-6 h-6 border-t-2 border-r-2 border-[#1b1a1f]/35" />
      <span className="pointer-events-none fixed bottom-3.5 left-3.5 w-6 h-6 border-b-2 border-l-2 border-[#1b1a1f]/35" />
      <span className="pointer-events-none fixed bottom-3.5 right-3.5 w-6 h-6 border-b-2 border-r-2 border-[#1b1a1f]/35" />
    </>
  );
}

export function TitleOverlay() {
  const gameState = useGameStore((s) => s.gameState);
  const menuScreen = useGameStore((s) => s.menuScreen);
  const gameMode = useGameStore((s) => s.gameMode);
  const difficulty = useGameStore((s) => s.difficulty);
  const showKeyboard = useGameStore((s) => s.showKeyboard);
  const minimalHud = useGameStore((s) => s.minimalHud);
  const particlesEnabled = useGameStore((s) => s.particlesEnabled);
  const screenShakeEnabled = useGameStore((s) => s.screenShakeEnabled);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const sfxEnabled = useGameStore((s) => s.sfxEnabled);
  const musicEnabled = useGameStore((s) => s.musicEnabled);
  const muted = useGameStore((s) => s.muted);
  const levelIndex = useGameStore((s) => s.levelIndex);
  const bestRecords = useGameStore((s) => s.bestRecords);

  const setMenuScreen = useGameStore((s) => s.setMenuScreen);
  const setGameMode = useGameStore((s) => s.setGameMode);
  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const toggleKeyboard = useGameStore((s) => s.toggleKeyboard);
  const toggleMinimalHud = useGameStore((s) => s.toggleMinimalHud);
  const toggleParticles = useGameStore((s) => s.toggleParticles);
  const toggleScreenShake = useGameStore((s) => s.toggleScreenShake);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);
  const toggleSfx = useGameStore((s) => s.toggleSfx);
  const toggleMusic = useGameStore((s) => s.toggleMusic);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const startGame = useGameStore((s) => s.startGame);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const peakBest = useMemo(() => {
    const vals = Object.values(bestRecords);
    if (vals.length === 0) return { score: 0, wpm: 0 };
    return vals.reduce(
      (acc, cur) => ({
        score: Math.max(acc.score, cur.score),
        wpm: Math.max(acc.wpm, cur.wpm),
      }),
      { score: 0, wpm: 0 },
    );
  }, [bestRecords]);

  if (gameState !== 'title') return null;

  const isHome = menuScreen === 'home';

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      className={`fixed inset-0 z-30 overflow-hidden flex flex-col justify-between transition-colors duration-200 ${
        isHome ? 'home-studio-frame pointer-events-none' : 'menu-ivory-veil'
      }`}
      data-testid="dedicated-menu-shell"
    >
      <StudioCornerTicks />

      {/* Top Studio Console Bar — matches gameplay HUD palette (charcoal badges + orange accents on warm ivory) */}
      <header className="relative z-10 px-7 sm:px-9 pt-6 sm:pt-6 flex items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-3">
          {isHome ? (
            <div className="chamfer-clip-sm dark-cta-surface border border-[#42424f] px-3.5 py-1.5 inline-flex items-center gap-2.5 text-white">
              <span className="hazard-stripes w-7 h-3 rounded-[2px]" aria-hidden="true" />
              <span className="font-display-heavy text-[11px] sm:text-[12px] tracking-[0.14em] uppercase">
                LV. 01
              </span>
              <span className="hidden sm:inline text-white/40">|</span>
              <span className="hidden sm:inline text-[10px] font-extrabold tracking-[0.14em] uppercase text-[#ff8942]">
                TYPING ARCADE
              </span>
            </div>
          ) : (
            <button
              type="button"
              data-testid="menu-back-btn"
              onClick={() => setMenuScreen('home')}
              className="chamfer-clip-sm dark-cta-surface border border-[#444450] px-4 py-1.5 inline-flex items-center gap-1.5 text-white font-display-heavy text-[11px] uppercase tracking-[0.1em] cursor-pointer hover:-translate-x-0.5 transition-transform"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#ff6f28]" />
              HOME
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isHome && (
            <div className="hidden sm:inline-flex items-center gap-2 chamfer-clip-sm dark-cta-surface border border-[#42424f] px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white/90">
              {peakBest.score > 0 ? (
                <Trophy className="w-3.5 h-3.5 text-[#ff7a22]" />
              ) : (
                <Gamepad2 className="w-3.5 h-3.5 text-[#ff7a22]" />
              )}
              <span className="tabular-nums">
                {peakBest.score > 0
                  ? `BEST ${formatScore(peakBest.score)} · ${peakBest.wpm} WPM`
                  : `${gameMode.toUpperCase()} · ${DIFFICULTY_CONFIG[difficulty].label}`}
              </span>
            </div>
          )}

          <button
            type="button"
            data-testid="toggle-fullscreen-btn"
            onClick={handleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title="Fullscreen"
            className="p-2 rounded-md dark-cta-surface border border-[#444450] text-white cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            data-testid="toggle-sound-btn"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            className="p-2 rounded-md dark-cta-surface border border-[#444450] text-white cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#ff4d18]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#ff7a22]" />
            )}
          </button>
        </div>
      </header>

      {/* Center Stage: Dedicated 3D Hero visible cleanly on Home, warm ivory veil behind sub-menus */}
      <main
        className={`relative z-10 flex-1 flex flex-col items-center px-4 sm:px-8 ${
          isHome ? 'justify-end pb-7 sm:pb-10' : 'justify-center pb-6'
        }`}
      >
        <AnimatePresence initial={false}>
          {/* SCREEN 1: DEDICATED HOME PAGE (3D GRAVITY Hero + Floating Keycaps sit cleanly above!) */}
          {isHome && (
            <motion.section
              key="home"
              initial={{ opacity: 0.92, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pointer-events-auto flex flex-col items-center text-center max-w-[680px] w-full"
            >
              <h1 className="sr-only">GRAVITY — The Typing Game</h1>

              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 chamfer-clip-sm dark-cta-surface border border-[#ff6a1f]/45 text-white shadow-[0_6px_20px_rgba(20,16,14,0.2)]">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-[3px] bg-[#ff5a14] text-white">
                  <Zap className="w-3 h-3 fill-current" />
                </span>
                <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#ffe2cb]">
                  THE TYPING GAME
                </span>
                <span className="text-[#ff6a1f] font-black text-[10px] tracking-[-0.08em]">
                  ///
                </span>
              </div>

              {/* Primary Action Cluster */}
              <div className="mt-4 flex flex-col items-center gap-3 w-full">
                <button
                  type="button"
                  data-start="true"
                  data-testid="home-play-btn"
                  onClick={() => startGame(levelIndex, { skipCountdown: true })}
                  className="group relative chamfer-clip orange-cta-surface px-14 sm:px-20 py-3.5 sm:py-4 inline-flex items-center justify-center gap-3.5 text-white font-display-heavy text-[22px] sm:text-[26px] italic uppercase tracking-[0.08em] cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-transform"
                >
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] bg-white/20 border border-white/35">
                    <Play className="w-5 h-5 fill-current transition-transform group-hover:translate-x-0.5" />
                  </span>
                  PLAY
                </button>

                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    data-testid="home-modes-btn"
                    onClick={() => setMenuScreen('mode')}
                    className="group chamfer-clip-sm dark-cta-surface border border-[#42424f] hover:border-[#ff6a1f] pl-2 pr-4 py-1.5 inline-flex items-center gap-2 text-white font-display-heavy text-[11px] uppercase tracking-[0.1em] cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-[4px] bg-[#ff5a14]/18 border border-[#ff6a1f]/45 text-[#ff7a22] group-hover:bg-[#ff5a14] group-hover:text-white transition-colors">
                      <Crosshair className="w-3.5 h-3.5" />
                    </span>
                    MODES
                  </button>

                  <button
                    type="button"
                    data-testid="home-howto-btn"
                    onClick={() => setMenuScreen('howto')}
                    className="group chamfer-clip-sm dark-cta-surface border border-[#42424f] hover:border-[#ff6a1f] pl-2 pr-4 py-1.5 inline-flex items-center gap-2 text-white font-display-heavy text-[11px] uppercase tracking-[0.1em] cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-[4px] bg-[#ff5a14]/18 border border-[#ff6a1f]/45 text-[#ff7a22] group-hover:bg-[#ff5a14] group-hover:text-white transition-colors">
                      <BookOpen className="w-3.5 h-3.5" />
                    </span>
                    HOW TO PLAY
                  </button>

                  <button
                    type="button"
                    data-testid="home-settings-btn"
                    onClick={() => setMenuScreen('settings')}
                    className="group chamfer-clip-sm dark-cta-surface border border-[#42424f] hover:border-[#ff6a1f] pl-2 pr-4 py-1.5 inline-flex items-center gap-2 text-white font-display-heavy text-[11px] uppercase tracking-[0.1em] cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-[4px] bg-[#ff5a14]/18 border border-[#ff6a1f]/45 text-[#ff7a22] group-hover:bg-[#ff5a14] group-hover:text-white transition-colors">
                      <Settings className="w-3.5 h-3.5" />
                    </span>
                    SETTINGS
                  </button>
                </div>
              </div>

              {/* Signature Gameplay Mechanics Strip */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#221d18]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#222126] text-[#ff7a22]">
                    <Flame className="w-3 h-3" />
                  </span>
                  COMBO BOMBS
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#222126] text-[#ff7a22]">
                    <Sparkles className="w-3 h-3" />
                  </span>
                  PERFECT SLICES
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#222126] text-[#ff7a22]">
                    <Keyboard className="w-3 h-3" />
                  </span>
                  WORDS &amp; SENTENCES
                </span>
              </div>
            </motion.section>
          )}

          {/* SCREEN 2: MODE SELECTION (Warm Ivory Studio + Matte Charcoal Console Cards, NO Themes) */}
          {menuScreen === 'mode' && (
            <motion.section
              key="mode"
              initial={{ opacity: 0.92, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="flex flex-col items-center gap-5 max-w-[740px] w-full"
            >
              <div className="text-center">
                <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#d94608]">
                  <span>///</span>
                  <span>LOADOUT</span>
                  <span>///</span>
                </div>
                <h1 className="mt-1 studio-heading-ink font-display-heavy text-[32px] sm:text-[42px] italic uppercase tracking-[0.03em] leading-none">
                  SELECT MODE
                </h1>
              </div>

              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    {
                      id: 'words' as GameMode,
                      tag: '01 · BLITZ',
                      label: 'WORDS',
                      desc: 'Rapid-fire shuffled 3D words. Stack combos for massive Bomb explosions and Clean Slices.',
                      meta: 'FAST CADENCE · NO SPACEBAR',
                      Icon: Type,
                    },
                    {
                      id: 'sentences' as GameMode,
                      tag: '02 · FLOW',
                      label: 'SENTENCES',
                      desc: 'Type complete phrases with Spacebar advances and bold Sentence Clear transitions between lines.',
                      meta: 'FULL PHRASES · SENTENCE ALERTS',
                      Icon: ListChecks,
                    },
                  ] as const
                ).map(({ id, tag, label, desc, meta, Icon }) => {
                  const active = gameMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-testid={`mode-${id}`}
                      onClick={() => setGameMode(id)}
                      className={`group relative text-left p-[2px] cursor-pointer transition-all duration-150 ${
                        active
                          ? 'scale-[1.02] shadow-[0_14px_34px_rgba(255,82,16,0.3)]'
                          : 'hover:scale-[1.01] opacity-90 hover:opacity-100 shadow-[0_10px_24px_rgba(24,18,14,0.22)]'
                      }`}
                      style={{
                        clipPath:
                          'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)',
                        background: active
                          ? 'linear-gradient(145deg, #ff8533, #ff4500 60%, #b82f00)'
                          : 'linear-gradient(145deg, #525260, #2a2a33)',
                      }}
                    >
                      <div className="arcade-console-card h-full p-5 sm:p-6 flex flex-col justify-between gap-4 text-white">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff7a22]">
                              {tag}
                            </span>
                            {active && (
                              <span className="w-6 h-6 rounded-full bg-[#ff5a14] text-white inline-flex items-center justify-center shadow-[0_0_12px_#ff5a14]">
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex items-center gap-3">
                            <span
                              className={`w-11 h-11 rounded-lg flex items-center justify-center border ${
                                active
                                  ? 'bg-[#ff5a14]/20 border-[#ff7a22] text-[#ff8942]'
                                  : 'bg-white/5 border-white/10 text-white/75'
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                            </span>
                            <span className="font-display-heavy text-[24px] sm:text-[26px] italic uppercase tracking-[0.04em] text-white">
                              {label}
                            </span>
                          </div>

                          <p className="mt-3 text-[12px] text-white/78 leading-relaxed">
                            {desc}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-white/10 text-[9px] font-extrabold uppercase tracking-[0.16em] text-white/58">
                          {meta}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Intensity Selector */}
              <div className="flex flex-col items-center gap-2">
                <span className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-[#2a2520]/75">
                  INTENSITY
                </span>
                <div className="inline-flex items-center gap-1.5 bg-[#1b1a20] border border-[#3e3e4d] p-1 rounded-lg shadow-[0_8px_20px_rgba(24,18,14,0.22)]">
                  {DIFFICULTIES.map((diff) => {
                    const active = difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        data-testid={`difficulty-${diff}`}
                        onClick={() => setDifficulty(diff)}
                        className={`px-5 py-2 text-[11px] font-display-heavy uppercase tracking-[0.09em] rounded-md cursor-pointer transition-all ${
                          active
                            ? 'orange-cta-surface text-white'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {DIFFICULTY_CONFIG[diff].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-start="true"
                data-testid="mode-start-btn"
                onClick={() => startGame(levelIndex, { skipCountdown: true })}
                className="mt-1 chamfer-clip orange-cta-surface px-14 py-3.5 inline-flex items-center justify-center gap-2.5 text-white font-display-heavy text-[20px] italic uppercase tracking-[0.08em] cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-transform"
              >
                <Play className="w-5 h-5 fill-current" />
                PLAY
              </button>
            </motion.section>
          )}

          {/* SCREEN 3: SETTINGS (NO THEME OPTIONS) */}
          {menuScreen === 'settings' && (
            <motion.section
              key="settings"
              initial={{ opacity: 0.92, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="flex flex-col items-center gap-4 max-w-[560px] w-full"
            >
              <div className="text-center">
                <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#d94608]">
                  <span>///</span>
                  <span>SYSTEM</span>
                  <span>///</span>
                </div>
                <h1 className="mt-1 studio-heading-ink font-display-heavy text-[30px] sm:text-[36px] italic uppercase tracking-[0.04em] leading-none">
                  SETTINGS
                </h1>
              </div>

              <div className="w-full arcade-panel-dark rounded-xl px-5 py-2.5 flex flex-col divide-y divide-white/10 text-white">
                <div className="py-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <Volume2 className="w-4 h-4 text-[#ff7a22]" />
                    MASTER SOUND
                  </span>
                  <OrangeToggleSwitch
                    checked={!muted}
                    onChange={toggleMute}
                    label="Master sound"
                    testId="setting-sound"
                  />
                </div>

                <div className="py-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <Music className="w-4 h-4 text-[#ff7a22]" />
                    MUSIC
                  </span>
                  <OrangeToggleSwitch
                    checked={musicEnabled}
                    onChange={toggleMusic}
                    label="Background music"
                    testId="setting-music"
                  />
                </div>

                <div className="py-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <SlidersHorizontal className="w-4 h-4 text-[#ff7a22]" />
                    SFX
                  </span>
                  <OrangeToggleSwitch
                    checked={sfxEnabled}
                    onChange={toggleSfx}
                    label="Mechanical SFX"
                    testId="setting-sfx"
                  />
                </div>

                <div className="py-1.5 flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <SlidersHorizontal className="w-4 h-4 text-[#ff7a22]" />
                    VOLUME
                  </span>
                  <div className="flex items-center gap-2.5 w-44 sm:w-52">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(sfxVolume * 100)}
                      onChange={(e) => setSfxVolume(Number(e.target.value) / 100)}
                      aria-label="Volume"
                      data-testid="setting-volume"
                      className="w-full accent-[#ff5a14] cursor-pointer"
                    />
                    <span className="w-9 text-right text-[11px] font-extrabold tabular-nums text-white/90">
                      {Math.round(sfxVolume * 100)}%
                    </span>
                  </div>
                </div>

                <div className="py-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <Keyboard className="w-4 h-4 text-[#ff7a22]" />
                    SHOW 3D KEYBOARD
                  </span>
                  <OrangeToggleSwitch
                    checked={showKeyboard}
                    onChange={toggleKeyboard}
                    label="Show 3D keyboard"
                    testId="setting-keyboard"
                  />
                </div>

                <div className="py-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <EyeOff className="w-4 h-4 text-[#ff7a22]" />
                    MINIMAL HUD
                  </span>
                  <OrangeToggleSwitch
                    checked={minimalHud}
                    onChange={toggleMinimalHud}
                    label="Minimal HUD"
                    testId="setting-minimal-hud"
                  />
                </div>

                <div className="py-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <Sparkles className="w-4 h-4 text-[#ff7a22]" />
                    PARTICLES
                  </span>
                  <OrangeToggleSwitch
                    checked={particlesEnabled}
                    onChange={toggleParticles}
                    label="Particles"
                    testId="setting-particles"
                  />
                </div>

                <div className="py-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <Vibrate className="w-4 h-4 text-[#ff7a22]" />
                    SCREEN SHAKE
                  </span>
                  <OrangeToggleSwitch
                    checked={screenShakeEnabled}
                    onChange={toggleScreenShake}
                    label="Screen shake"
                    testId="setting-shake"
                  />
                </div>

                <div className="py-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <Gamepad2 className="w-4 h-4 text-[#ff7a22]" />
                    DIFFICULTY
                  </span>
                  <div className="inline-flex rounded-md overflow-hidden border border-[#3f3f4b] bg-[#121216]">
                    {DIFFICULTIES.map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setDifficulty(diff)}
                        className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.07em] cursor-pointer transition-colors ${
                          difficulty === diff
                            ? 'bg-[#ff5a14] text-white'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {DIFFICULTY_CONFIG[diff].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 pb-1 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em]">
                    <Sparkles className="w-4 h-4 text-[#ff7a22]" />
                    GRAPHICS
                  </span>
                  <div className="inline-flex rounded-md overflow-hidden border border-[#3f3f4b] bg-[#121216]">
                    {(['balanced', 'high'] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        data-testid={`setting-graphics-${q}`}
                        onClick={() => setGraphicsQuality(q)}
                        className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.07em] cursor-pointer transition-colors ${
                          graphicsQuality === q
                            ? 'bg-[#ff5a14] text-white'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {q === 'balanced' ? 'BALANCED' : 'HIGH'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="settings-done-btn"
                onClick={() => setMenuScreen('home')}
                className="chamfer-clip orange-cta-surface px-10 py-2.5 inline-flex items-center justify-center gap-2 text-white font-display-heavy text-[15px] italic uppercase tracking-[0.08em] cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                DONE
              </button>
            </motion.section>
          )}

          {/* SCREEN 4: HOW TO PLAY */}
          {menuScreen === 'howto' && (
            <motion.section
              key="howto"
              initial={{ opacity: 0.92, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="flex flex-col items-center gap-4 max-w-[600px] w-full"
            >
              <div className="text-center">
                <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#d94608]">
                  <span>///</span>
                  <span>BRIEFING</span>
                  <span>///</span>
                </div>
                <h1 className="mt-1 studio-heading-ink font-display-heavy text-[30px] sm:text-[36px] italic uppercase tracking-[0.04em] leading-none">
                  HOW TO PLAY
                </h1>
              </div>

              <div className="w-full arcade-panel-dark rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-white">
                <div className="rounded-lg bg-[#121218] border border-white/10 p-3.5">
                  <div className="text-[11px] font-display-heavy uppercase tracking-[0.07em] text-[#ff7a22]">
                    01 · SHATTER LETTERS
                  </div>
                  <p className="mt-1.5 text-[11px] text-white/75 leading-relaxed">
                    Strike the highlighted key on your keyboard or tap the 3D deck to blast each letter apart.
                  </p>
                </div>
                <div className="rounded-lg bg-[#121218] border border-white/10 p-3.5">
                  <div className="text-[11px] font-display-heavy uppercase tracking-[0.07em] text-[#ff7a22]">
                    02 · COMBO BOMBS
                  </div>
                  <p className="mt-1.5 text-[11px] text-white/75 leading-relaxed">
                    Keep your streak climbing to detonate shockwave Bomb blasts on combo milestones and clears.
                  </p>
                </div>
                <div className="rounded-lg bg-[#121218] border border-white/10 p-3.5">
                  <div className="text-[11px] font-display-heavy uppercase tracking-[0.07em] text-[#ff7a22]">
                    03 · PERFECT SLICES
                  </div>
                  <p className="mt-1.5 text-[11px] text-white/75 leading-relaxed">
                    Clear a word with zero mistakes to unleash a razor-clean blade Slice across the stage.
                  </p>
                </div>
                <div className="rounded-lg bg-[#121218] border border-white/10 p-3.5">
                  <div className="text-[11px] font-display-heavy uppercase tracking-[0.07em] text-[#ff7a22]">
                    04 · DANGER &amp; SENTENCES
                  </div>
                  <p className="mt-1.5 text-[11px] text-white/75 leading-relaxed">
                    Wrong keys spike Danger toward 100%. In Sentences mode, press SPACE between words and watch for the Sentence Clear banner.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMenuScreen('home')}
                className="chamfer-clip orange-cta-surface px-10 py-2.5 inline-flex items-center justify-center gap-2 text-white font-display-heavy text-[15px] italic uppercase tracking-[0.08em] cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                GOT IT
              </button>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Minimal Studio Status Strip */}
      <footer className="relative z-10 px-9 pb-5 flex items-center justify-between text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#2a2520]/65 pointer-events-none">
        <span>ENTER TO START · ESC TO PAUSE</span>
        <span className="hidden sm:inline">SHUFFLED RUNS · PATTERN ANALYSIS</span>
      </footer>
    </div>
  );
}
