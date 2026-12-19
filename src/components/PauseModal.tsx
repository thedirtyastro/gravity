import { useGameStore } from '../game/store';

export function PauseModal() {
  const gameState = useGameStore((s) => s.gameState);
  const showLevelsModal = useGameStore((s) => s.showLevelsModal);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const restartLevel = useGameStore((s) => s.restartLevel);
  const openLevelsModal = useGameStore((s) => s.openLevelsModal);
  const returnToTitle = useGameStore((s) => s.returnToTitle);

  if (gameState !== 'paused' || showLevelsModal) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game paused"
    >
      <div className="w-full max-w-sm arcade-panel-dark rounded-xl p-6 text-white">
        <h2 className="font-display-heavy text-[26px] italic uppercase tracking-tight text-white leading-none">
          PAUSED
        </h2>
        <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#ff7a22]">
          /// PRESS ESC TO RESUME ///
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={resumeGame}
            className="chamfer-clip orange-cta-surface w-full py-2.5 text-white font-display-heavy text-[14px] italic uppercase tracking-[0.08em] cursor-pointer"
          >
            RESUME
          </button>
          <button
            type="button"
            onClick={restartLevel}
            className="chamfer-clip-sm dark-cta-surface border border-[#444450] w-full py-2 text-white font-display-heavy text-[11px] uppercase tracking-[0.08em] cursor-pointer"
          >
            RESTART LEVEL
          </button>
          <button
            type="button"
            onClick={openLevelsModal}
            className="chamfer-clip-sm dark-cta-surface border border-[#444450] w-full py-2 text-white/85 font-display-heavy text-[11px] uppercase tracking-[0.08em] cursor-pointer"
          >
            SELECT LEVEL
          </button>
          <button
            type="button"
            onClick={returnToTitle}
            className="chamfer-clip-sm dark-cta-surface border border-[#444450] w-full py-2 text-[#ff7a22] font-display-heavy text-[11px] uppercase tracking-[0.08em] cursor-pointer"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
