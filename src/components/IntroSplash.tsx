import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface IntroSplashProps {
  visible: boolean;
  onComplete: () => void;
}

const PRIMARY_TEXT = 'Crecker Studio';
const SECONDARY_TEXT = 'by Al Fahmid Rafi';

export function IntroSplash({ visible, onComplete }: IntroSplashProps) {
  const [primaryCount, setPrimaryCount] = useState(0);
  const [secondaryCount, setSecondaryCount] = useState(0);
  const [primaryLocked, setPrimaryLocked] = useState(false);
  const [showCraftLine, setShowCraftLine] = useState(false);
  const [phase, setPhase] = useState<
    'opening' | 'primary' | 'line' | 'secondary' | 'hold' | 'exit'
  >('opening');

  useEffect(() => {
    if (!visible) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPrimaryCount(PRIMARY_TEXT.length);
      setSecondaryCount(SECONDARY_TEXT.length);
      setPrimaryLocked(true);
      setShowCraftLine(true);
      setPhase('hold');
      const t1 = setTimeout(() => setPhase('exit'), 900);
      const t2 = setTimeout(() => onComplete(), 1350);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    timers.push(
      setTimeout(() => {
        if (cancelled) return;
        setPhase('primary');
        let i = 0;

        const stepPrimary = () => {
          if (cancelled) return;
          i += 1;
          setPrimaryCount(i);
          if (i < PRIMARY_TEXT.length) {
            timers.push(setTimeout(stepPrimary, 62));
          } else {
            setPrimaryLocked(true);
            setPhase('line');
            timers.push(
              setTimeout(() => {
                if (cancelled) return;
                setPhase('secondary');
                let j = 0;

                const stepSecondary = () => {
                  if (cancelled) return;
                  j += 1;
                  setSecondaryCount(j);
                  if (j < SECONDARY_TEXT.length) {
                    timers.push(setTimeout(stepSecondary, 46));
                  } else {
                    setPhase('hold');
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) setShowCraftLine(true);
                      }, 160)
                    );
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) setPhase('exit');
                      }, 1450)
                    );
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) onComplete();
                      }, 2150)
                    );
                  }
                };
                stepSecondary();
              }, 380)
            );
          }
        };
        stepPrimary();
      }, 620)
    );

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
  }, [visible, onComplete]);

  const isExiting = phase === 'exit';
  const primaryChars = PRIMARY_TEXT.slice(0, primaryCount).split('');
  const secondaryChars = SECONDARY_TEXT.slice(0, secondaryCount).split('');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="crecker-intro-cinema"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-5 select-none overflow-hidden pointer-events-auto"
        >
          {/* Deep Cinema Curtains */}
          <motion.div
            initial={{ y: '0%' }}
            animate={{ y: isExiting ? '-100%' : '0%' }}
            transition={{ duration: 0.68, ease: [0.76, 0, 0.24, 1] }}
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1/2 bg-[#040507]"
          />
          <motion.div
            initial={{ y: '0%' }}
            animate={{ y: isExiting ? '100%' : '0%' }}
            transition={{ duration: 0.68, ease: [0.76, 0, 0.24, 1] }}
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-1/2 bg-[#040507]"
          />

          {/* Volumetric Warm Champagne & Pearl Spotlight */}
          <motion.div
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{
              opacity: isExiting ? 0 : [0.45, 0.9, 0.75],
              scale: isExiting ? 1.25 : [0.85, 1.05, 1],
            }}
            transition={{ duration: 2.6, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute w-[360px] h-[360px] sm:w-[760px] sm:h-[520px] rounded-full blur-3xl bg-[radial-gradient(ellipse_at_center,rgba(245,208,118,0.16)_0%,rgba(255,255,255,0.05)_38%,rgba(0,0,0,0)_72%)]"
          />

          {/* Subtle Cinema Vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(0,0,0,0.82)_100%)]"
          />

          {/* Exit Seam Flare */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{
              scaleX: isExiting ? 1 : 0,
              opacity: isExiting ? [0, 0.95, 0] : 0,
            }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-transparent via-amber-200 to-transparent z-30 origin-center"
          />

          {/* Main Stage */}
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{
              opacity: isExiting ? 0 : 1,
              y: isExiting ? -18 : 0,
              scale: isExiting ? 1.04 : 1,
            }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center max-w-4xl w-full"
          >
            {/* Floating Emblem with Specular Sheen (Clean — no dotted radar rings) */}
            <div className="relative mb-7 sm:mb-9 flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.65 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-black border border-amber-200/25 shadow-[0_0_55px_rgba(245,208,118,0.22)]"
              >
                <img
                  src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
                  alt="Crecker Studio emblem"
                  className="w-full h-full object-cover"
                />
                <motion.div
                  initial={{ x: '-140%' }}
                  animate={{ x: '170%' }}
                  transition={{ delay: 0.35, duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                />
              </motion.div>
            </div>

            {/* Per-Character Kinetic Bloom Typing: "Crecker Studio" */}
            <div className="relative overflow-hidden py-1.5 px-2">
              <h1 className="font-syne text-[2.2rem] sm:text-6xl lg:text-[4.8rem] font-bold tracking-[-0.03em] text-white leading-none min-h-[1.12em] flex items-center justify-center whitespace-nowrap">
                <span className="inline-flex items-baseline">
                  {primaryChars.map((ch, idx) => (
                    <motion.span
                      key={`p-${idx}`}
                      initial={{ opacity: 0, y: 12, filter: 'blur(7px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      className={idx >= 8 ? 'font-cormorant italic font-semibold text-amber-100/95 tracking-normal pl-[1px]' : ''}
                    >
                      {ch === ' ' ? '\u00A0' : ch}
                    </motion.span>
                  ))}
                </span>

                {(phase === 'opening' || phase === 'primary') && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ opacity: [1, 0.25, 1] }}
                    transition={{ duration: 0.75, repeat: Infinity, ease: 'easeInOut' }}
                    className="inline-block w-[3px] h-[0.86em] rounded-full bg-gradient-to-b from-amber-100 via-amber-400 to-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.9)] ml-2"
                  />
                )}
              </h1>

              {primaryLocked && (
                <motion.div
                  initial={{ x: '-120%', opacity: 0.85 }}
                  animate={{ x: '135%', opacity: 0 }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-amber-200/30 to-transparent"
                />
              )}
            </div>

            {/* Engraved Champagne Horizon Hairline */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{
                scaleX: phase === 'opening' || phase === 'primary' ? 0 : 1,
                opacity: phase === 'opening' || phase === 'primary' ? 0 : 1,
              }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="w-36 sm:w-64 h-px bg-gradient-to-r from-transparent via-amber-300/85 to-transparent mt-4 sm:mt-5 origin-center"
            />

            {/* Per-Character Kinetic Bloom Typing: "by Al Fahmid Rafi" */}
            <p className="mt-4 sm:mt-5 text-xl sm:text-3xl lg:text-[2.15rem] font-cormorant italic font-medium text-[#F3D382] tracking-[0.03em] min-h-[1.4em] flex items-center justify-center drop-shadow-[0_0_24px_rgba(243,211,130,0.22)]">
              <span className="inline-flex items-baseline">
                {secondaryChars.map((ch, idx) => (
                  <motion.span
                    key={`s-${idx}`}
                    initial={{ opacity: 0, y: 8, filter: 'blur(5px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {ch === ' ' ? '\u00A0' : ch}
                  </motion.span>
                ))}
              </span>
              {(phase === 'line' || phase === 'secondary' || phase === 'hold') && (
                <motion.span
                  aria-hidden="true"
                  animate={{ opacity: [1, 0.2, 1] }}
                  transition={{ duration: 0.75, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-block w-[2px] h-[0.82em] rounded-full bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.85)] ml-1.5"
                />
              )}
            </p>

            {/* Minimal Studio Descriptor */}
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{
                opacity: showCraftLine ? 0.62 : 0,
                y: showCraftLine ? 0 : 10,
              }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 text-[10px] sm:text-xs text-slate-300 tracking-[0.26em] uppercase font-medium"
            >
              Crafted Storefronts · Modern Commerce
            </motion.p>
          </motion.div>

          {/* Clean Skip Trigger */}
          <motion.button
            type="button"
            onClick={onComplete}
            animate={{ opacity: isExiting ? 0 : 0.75 }}
            whileHover={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-7 right-6 sm:bottom-10 sm:right-10 z-20 min-h-[44px] px-4 py-2 text-xs font-medium text-white/70 hover:text-white tracking-wide whitespace-nowrap shrink-0 cursor-pointer"
          >
            Skip Intro
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
