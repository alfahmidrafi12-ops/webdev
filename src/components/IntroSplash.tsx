import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface IntroSplashProps {
  visible: boolean;
  onComplete: () => void;
}

const PRIMARY_TEXT = 'Crecker Studio';
const SECONDARY_TEXT = 'by Al Fahmid Rafi';

const AMBIENT_SPECS = [
  { left: '14%', delay: 0.2, duration: 5.2, size: 2 },
  { left: '27%', delay: 1.1, duration: 4.8, size: 1.5 },
  { left: '41%', delay: 0.6, duration: 5.6, size: 2 },
  { left: '58%', delay: 1.4, duration: 4.6, size: 1.5 },
  { left: '72%', delay: 0.4, duration: 5.4, size: 2 },
  { left: '86%', delay: 0.9, duration: 5.0, size: 1.5 },
];

export function IntroSplash({ visible, onComplete }: IntroSplashProps) {
  const [typedPrimary, setTypedPrimary] = useState('');
  const [typedSecondary, setTypedSecondary] = useState('');
  const [primaryLocked, setPrimaryLocked] = useState(false);
  const [showDescriptor, setShowDescriptor] = useState(false);
  const [phase, setPhase] = useState<'emblem' | 'primary' | 'divider' | 'secondary' | 'hold' | 'exit'>('emblem');

  useEffect(() => {
    if (!visible) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setTypedPrimary(PRIMARY_TEXT);
      setTypedSecondary(SECONDARY_TEXT);
      setPrimaryLocked(true);
      setShowDescriptor(true);
      setPhase('hold');
      const exitTimer = setTimeout(() => setPhase('exit'), 1100);
      const doneTimer = setTimeout(() => onComplete(), 1550);
      return () => {
        clearTimeout(exitTimer);
        clearTimeout(doneTimer);
      };
    }

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    // Beat 1 -> Beat 2: Camera settles & emblem rings engage, then kinetic typing begins
    timers.push(
      setTimeout(() => {
        if (cancelled) return;
        setPhase('primary');
        let i = 0;

        const typePrimary = () => {
          if (cancelled) return;
          i += 1;
          setTypedPrimary(PRIMARY_TEXT.slice(0, i));
          if (i < PRIMARY_TEXT.length) {
            timers.push(setTimeout(typePrimary, 84));
          } else {
            setPrimaryLocked(true);
            setPhase('divider');
            timers.push(
              setTimeout(() => {
                if (cancelled) return;
                setPhase('secondary');
                let j = 0;

                const typeSecondary = () => {
                  if (cancelled) return;
                  j += 1;
                  setTypedSecondary(SECONDARY_TEXT.slice(0, j));
                  if (j < SECONDARY_TEXT.length) {
                    timers.push(setTimeout(typeSecondary, 62));
                  } else {
                    setPhase('hold');
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) setShowDescriptor(true);
                      }, 180)
                    );
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) setPhase('exit');
                      }, 1650)
                    );
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) onComplete();
                      }, 2400)
                    );
                  }
                };
                typeSecondary();
              }, 480)
            );
          }
        };
        typePrimary();
      }, 950)
    );

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
  }, [visible, onComplete]);

  const isExiting = phase === 'exit';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="crecker-intro-splash"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-5 select-none overflow-hidden pointer-events-auto"
          style={{ perspective: '1200px' }}
        >
          {/* Split Cinema Shutter Curtains */}
          <motion.div
            initial={{ y: '0%' }}
            animate={{ y: isExiting ? '-100%' : '0%' }}
            transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1/2 bg-black"
          />
          <motion.div
            initial={{ y: '0%' }}
            animate={{ y: isExiting ? '100%' : '0%' }}
            transition={{ duration: 0.72, ease: [0.76, 0, 0.24, 1] }}
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-1/2 bg-black"
          />

          {/* Center Seam Light Flare on Shutter Split */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{
              scaleX: isExiting ? 1 : 0,
              opacity: isExiting ? [0, 0.9, 0] : 0,
            }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-transparent via-amber-200 to-transparent z-30 origin-center"
          />

          {/* Fine Perspective Grid Backdrop */}
          <motion.div
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: isExiting ? 0 : 0.16, scale: 1 }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
              backgroundSize: '44px 44px',
            }}
          />

          {/* Dual Layered Spotlight Aura */}
          <motion.div
            initial={{ opacity: 0, scale: 0.65 }}
            animate={{ opacity: isExiting ? 0 : 1, scale: isExiting ? 1.25 : 1 }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute w-[320px] h-[320px] sm:w-[680px] sm:h-[680px] rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.19)_0%,rgba(255,255,255,0.06)_34%,rgba(0,0,0,0)_72%)]"
          />

          {/* Subtle Rising Dust Specs */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {AMBIENT_SPECS.map((spec, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 0, y: 120 }}
                animate={{
                  opacity: isExiting ? 0 : [0, 0.55, 0],
                  y: -180,
                }}
                transition={{
                  delay: spec.delay,
                  duration: spec.duration,
                  ease: 'easeOut',
                }}
                style={{
                  left: spec.left,
                  top: '68%',
                  width: spec.size,
                  height: spec.size,
                }}
                className="absolute rounded-full bg-amber-200/80"
              />
            ))}
          </div>

          {/* Architectural Viewfinder Corner Brackets */}
          <motion.div
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: isExiting ? 0 : 0.4, scale: 1 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-5 sm:inset-10 z-10"
          >
            <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-amber-300/70" />
            <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-amber-300/70" />
            <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-amber-300/70" />
            <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-amber-300/70" />
          </motion.div>

          {/* Center 3D Camera Stage */}
          <motion.div
            initial={{ opacity: 0, y: 24, rotateX: 10, scale: 0.94 }}
            animate={{
              opacity: isExiting ? 0 : 1,
              y: isExiting ? -20 : 0,
              rotateX: 0,
              scale: isExiting ? 1.06 : 1,
            }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center max-w-4xl w-full"
          >
            {/* Precision Orbit Halo + Metallic Emblem */}
            <div className="relative mb-8 sm:mb-9 flex items-center justify-center">
              {/* Outer Rotating Arc */}
              <motion.svg
                initial={{ opacity: 0, scale: 0.75, rotate: -45 }}
                animate={{ opacity: 0.75, scale: 1, rotate: 180 }}
                transition={{ duration: 5.5, ease: 'linear' }}
                viewBox="0 0 120 120"
                aria-hidden="true"
                className="absolute w-28 h-28 sm:w-34 sm:h-34 pointer-events-none"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="56"
                  fill="none"
                  stroke="rgba(251,191,36,0.35)"
                  strokeWidth="1"
                  strokeDasharray="48 18 14 26"
                />
              </motion.svg>

              {/* Inner Counter-Rotating Arc */}
              <motion.svg
                initial={{ opacity: 0, scale: 0.8, rotate: 45 }}
                animate={{ opacity: 0.55, scale: 1, rotate: -140 }}
                transition={{ duration: 5.5, ease: 'linear' }}
                viewBox="0 0 120 120"
                aria-hidden="true"
                className="absolute w-24 h-24 sm:w-28 sm:h-28 pointer-events-none"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="0.9"
                  strokeDasharray="24 22 68 24"
                />
              </motion.svg>

              {/* Metallic Emblem Frame with Specular Sweep */}
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-18 h-18 sm:w-22 sm:h-22 rounded-2xl overflow-hidden bg-black border border-white/25 shadow-[0_0_60px_rgba(251,191,36,0.28)]"
              >
                <img
                  src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
                  alt="Crecker Studio emblem"
                  className="w-full h-full object-cover"
                />
                <motion.div
                  initial={{ x: '-140%' }}
                  animate={{ x: '160%' }}
                  transition={{ delay: 0.4, duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                />
              </motion.div>
            </div>

            {/* Primary Kinetic Typed Wordmark with Specular Sheen Overlay */}
            <div className="relative overflow-hidden py-1">
              <h1 className="text-[2.35rem] sm:text-6xl lg:text-[4.85rem] font-bold tracking-[-0.03em] text-white leading-none min-h-[1.12em] flex items-center justify-center whitespace-nowrap">
                <span>{typedPrimary}</span>
                {(phase === 'emblem' || phase === 'primary') && (
                  <span
                    aria-hidden="true"
                    className="inline-block w-[3px] sm:w-[4px] h-[0.92em] bg-amber-300 ml-2 animate-pulse"
                  />
                )}
              </h1>

              {primaryLocked && (
                <motion.div
                  initial={{ x: '-120%', opacity: 0.7 }}
                  animate={{ x: '130%', opacity: 0 }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-amber-200/35 to-transparent"
                />
              )}
            </div>

            {/* Expanding Horizon Beam */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{
                scaleX: phase === 'emblem' || phase === 'primary' ? 0 : 1,
                opacity: phase === 'emblem' || phase === 'primary' ? 0 : 1,
              }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="w-40 sm:w-64 h-[1.5px] bg-gradient-to-r from-transparent via-amber-400 to-transparent mt-4 sm:mt-5 origin-center shadow-[0_0_16px_rgba(251,191,36,0.65)]"
            />

            {/* Secondary Typed Attribution */}
            <p className="mt-4 sm:mt-5 text-xl sm:text-3xl lg:text-[2.1rem] font-serif-editorial italic text-amber-300 tracking-wide min-h-[1.45em] flex items-center justify-center drop-shadow-[0_0_24px_rgba(251,191,36,0.22)]">
              <span>{typedSecondary}</span>
              {(phase === 'divider' || phase === 'secondary' || phase === 'hold') && (
                <span
                  aria-hidden="true"
                  className="inline-block w-[2px] sm:w-[3px] h-[0.92em] bg-amber-300 ml-1.5 animate-pulse"
                />
              )}
            </p>

            {/* Studio Craft Descriptor */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{
                opacity: showDescriptor ? 0.82 : 0,
                y: showDescriptor ? 0 : 12,
              }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] sm:text-xs text-slate-300 tracking-[0.22em] uppercase font-medium"
            >
              <span>Design</span>
              <span aria-hidden="true" className="text-amber-400">·</span>
              <span>Storefront</span>
              <span aria-hidden="true" className="text-amber-400">·</span>
              <span>Commerce</span>
            </motion.div>
          </motion.div>

          {/* Bottom Progress Hairline */}
          <motion.div
            animate={{ opacity: isExiting ? 0 : 1 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-0 left-0 right-0 h-[2px] bg-white/10 overflow-hidden z-20"
          >
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 5.5, ease: 'linear' }}
              className="h-full w-full bg-gradient-to-r from-amber-500/80 via-amber-300 to-white origin-left"
            />
          </motion.div>

          {/* Skip Button */}
          <motion.button
            type="button"
            onClick={onComplete}
            animate={{ opacity: isExiting ? 0 : 1 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-7 right-6 sm:bottom-11 sm:right-11 z-20 min-h-[44px] px-4 py-2 text-xs font-medium text-white/60 hover:text-white transition-colors cursor-pointer"
          >
            Skip Intro
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
