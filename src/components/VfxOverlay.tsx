import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '../game/store';

export function VfxOverlay() {
  const gameState = useGameStore((s) => s.gameState);
  const popups = useGameStore((s) => s.popups);
  const callouts = useGameStore((s) => s.callouts);
  const impactBursts = useGameStore((s) => s.impactBursts);
  const bombBursts = useGameStore((s) => s.bombBursts);
  const sliceEffects = useGameStore((s) => s.sliceEffects);
  const flashActive = useGameStore((s) => s.flashActive);
  const danger = useGameStore((s) => s.danger);
  const dangerFlash = useGameStore((s) => s.dangerFlash);
  const pruneExpiredVfx = useGameStore((s) => s.pruneExpiredVfx);

  useEffect(() => {
    const id = window.setInterval(() => {
      pruneExpiredVfx(Date.now());
    }, 120);
    return () => window.clearInterval(id);
  }, [pruneExpiredVfx]);

  const inDangerZone = gameState === 'playing' && danger >= 60;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Persistent Red Screen Danger Zone when danger >= 60% */}
      {inDangerZone && (
        <div
          className="absolute inset-0 border-[10px] border-[#ff1620]/80 shadow-[inset_0_0_95px_rgba(255,22,32,0.48)] animate-pulse"
          data-testid="danger-zone-border"
          aria-hidden="true"
        >
          <div className="absolute top-[76px] left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[#ff1620] text-white font-display-heavy text-[11px] uppercase tracking-[0.14em] rounded border border-[#141414]">
            DANGER ZONE · {Math.round(danger)}%
          </div>
        </div>
      )}

      {/* Immediate Crimson Screen Area Flash on Mistake */}
      {dangerFlash && (
        <div
          className="absolute inset-0 bg-[#ff1620]/20 border-[14px] border-[#ff1620] shadow-[inset_0_0_140px_rgba(255,18,28,0.75)]"
          data-testid="danger-flash-overlay"
          aria-hidden="true"
        />
      )}

      {/* Comic Orange Flash Frame Overlay */}
      {flashActive && (
        <div
          className="absolute inset-0 border-[10px] border-white/85 shadow-[inset_0_0_90px_rgba(255,98,20,0.45)]"
          aria-hidden="true"
        />
      )}

      {/* COMBO BOMB: Expanding Shockwave Blast Ring + Fiery Core */}
      <AnimatePresence>
        {bombBursts.map((b) => (
          <motion.div
            key={b.id}
            data-testid="bomb-burst-overlay"
            initial={{ opacity: 0.95, scale: 0.2 }}
            animate={{ opacity: [0.95, 0.85, 0], scale: [0.2, 1.35, 2.3] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.62, ease: 'easeOut' }}
            style={{
              left: `${Math.min(82, Math.max(18, b.x * 100))}%`,
              top: `${Math.min(62, Math.max(24, b.y * 100))}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
            aria-hidden="true"
          >
            <div className="w-60 h-60 rounded-full border-[6px] border-[#ff7a22] shadow-[0_0_48px_#ff4d0a,inset_0_0_32px_rgba(255,190,80,0.75)]" />
            <div className="absolute w-32 h-32 rounded-full bg-radial from-white via-[#ffaa33]/80 to-transparent" />
            <svg viewBox="0 0 200 200" className="absolute w-72 h-72 opacity-80">
              <polygon
                points="100,2 118,64 176,26 142,84 198,100 142,116 176,174 118,136 100,198 82,136 24,174 58,116 2,100 58,84 24,26 82,64"
                fill="none"
                stroke="#ffaa33"
                strokeWidth="4"
              />
            </svg>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* PERFECT: Clean Diagonal Blade Slice Sweep */}
      <AnimatePresence>
        {sliceEffects.map((s) => (
          <motion.div
            key={s.id}
            data-testid="slice-effect-overlay"
            initial={{ opacity: 0, scaleX: 0.08 }}
            animate={{ opacity: [0, 1, 0.9, 0], scaleX: [0.08, 1.08, 1.15, 1.25] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, times: [0, 0.18, 0.55, 1], ease: 'easeOut' }}
            style={{ rotate: `${s.angleDeg}deg` }}
            className="absolute inset-x-[-14%] top-[43%] -translate-y-1/2 flex flex-col items-center gap-1.5"
            aria-hidden="true"
          >
            {/* Upper razor glint */}
            <div className="w-full h-[2px] bg-gradient-to-r from-transparent via-[#ff9d4a] to-transparent opacity-80" />
            {/* Main razor-clean white blade slash */}
            <div className="w-full h-[7px] bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_24px_#ffffff,0_0_40px_#ff6a1f]" />
            {/* Lower razor glint */}
            <div className="w-[82%] h-[2px] bg-gradient-to-r from-transparent via-[#ff5a14] to-transparent opacity-90" />
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Comic Impact Starbursts & Flying Letter Pop */}
      <AnimatePresence>
        {impactBursts.map((b) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 1, scale: 0.45 }}
            animate={{
              opacity: [1, 1, 0],
              scale: b.isWordComplete ? [0.45, 1.35, 1.5] : [0.45, 1.05, 1.15],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, times: [0, 0.55, 1], ease: 'easeOut' }}
            style={{
              left: `${Math.min(88, Math.max(12, b.x * 100))}%`,
              top: `${Math.min(68, Math.max(22, b.y * 100))}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
          >
            <svg
              viewBox="0 0 120 120"
              className={b.isWordComplete ? 'w-32 h-32' : 'w-20 h-20'}
              aria-hidden="true"
            >
              <polygon
                points="60,4 72,38 108,20 84,50 116,64 82,76 102,108 68,86 58,116 46,84 14,104 34,70 4,58 36,44 16,14 48,36"
                fill="#ff4d18"
                stroke="#141414"
                strokeWidth="3"
              />
              <polygon
                points="60,18 68,43 94,30 77,52 100,62 76,71 90,94 65,78 59,100 50,76 26,90 42,67 20,58 43,48 28,26 52,42"
                fill="#ffffff"
              />
            </svg>
            <span className="absolute font-display-heavy text-[26px] text-[#ff4d18] drop-shadow-[0_2px_0_#141414]">
              {b.letter}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Floating Orange Score Notifications */}
      <AnimatePresence>
        {popups.map((p) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 1, y: 8, scale: 0.65 }}
            animate={{ opacity: [1, 1, 0], y: -52, scale: [0.65, 1.12, 0.95] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, times: [0, 0.6, 1], ease: 'easeOut' }}
            style={{
              left: `${Math.min(86, Math.max(14, p.x * 100))}%`,
              top: `${Math.min(62, Math.max(20, p.y * 100 - 4))}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 font-display-heavy text-[26px] sm:text-[32px] tabular-nums arcade-stroke-orange whitespace-nowrap"
          >
            +{p.points}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Action & Danger Callout Stickers */}
      <AnimatePresence>
        {callouts.map((c) => (
          <motion.div
            key={c.id}
            initial={{ opacity: 1, scale: 0.55, rotate: c.tiltDeg - 6 }}
            animate={{
              opacity: [1, 1, 0],
              scale: [0.55, 1.18, 1.0],
              rotate: c.tiltDeg,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, times: [0, 0.62, 1], ease: 'easeOut' }}
            style={{
              left: `${Math.min(84, Math.max(16, c.x * 100))}%`,
              top: `${Math.min(60, Math.max(24, c.y * 100))}%`,
            }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-display-heavy text-[28px] sm:text-[38px] uppercase tracking-wide whitespace-nowrap ${
              c.isDanger
                ? 'text-[#ff1e27] drop-shadow-[0_3px_0_#141414]'
                : c.label === 'BOOM!'
                  ? 'text-[#ffb43b] drop-shadow-[0_3px_0_#141414]'
                  : 'arcade-callout-text'
            }`}
          >
            {c.label}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
