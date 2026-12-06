import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';

interface IntroSplashProps {
  visible: boolean;
  onComplete: () => void;
}

const PRIMARY_TEXT = 'Crecker Studio';
const SECONDARY_TEXT = 'by Al Fahmid Rafi';

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export function IntroSplash({ visible, onComplete }: IntroSplashProps) {
  const [primaryCount, setPrimaryCount] = useState(0);
  const [secondaryCount, setSecondaryCount] = useState(0);
  const [primaryLocked, setPrimaryLocked] = useState(false);
  const [showCraftLine, setShowCraftLine] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [phase, setPhase] = useState<
    'opening' | 'primary' | 'line' | 'secondary' | 'hold' | 'exit'
  >('opening');

  const soundEnabledRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseBufferRef = useRef<AudioBuffer | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined' || !soundEnabledRef.current) return null;
    try {
      const AudioCtor =
        window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
      if (!AudioCtor) return null;

      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtor();
        noiseBufferRef.current = null;
      }

      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      if (!noiseBufferRef.current) {
        const length = Math.floor(ctx.sampleRate * 0.12);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
        }
        noiseBufferRef.current = buffer;
      }

      return ctx;
    } catch {
      return null;
    }
  }, []);

  // Crisp gasket-mounted mechanical keyboard sound synthesizer
  const playKeyStroke = useCallback(
    (char: string, mode: 'primary' | 'secondary' | 'return') => {
      if (!soundEnabledRef.current) return;
      const ctx = ensureAudioContext();
      if (!ctx || ctx.state !== 'running') return;

      try {
        const now = ctx.currentTime;
        const jitter = (Math.random() - 0.5) * 0.14;
        const isSpace = char === ' ';
        const isReturn = mode === 'return';
        const levelScale = mode === 'secondary' ? 0.62 : 1;

        // 1. Tactile keycap click transient (bandpass-filtered micro-noise)
        if (noiseBufferRef.current) {
          const noiseSrc = ctx.createBufferSource();
          noiseSrc.buffer = noiseBufferRef.current;

          const bandpass = ctx.createBiquadFilter();
          bandpass.type = 'bandpass';
          bandpass.frequency.setValueAtTime(
            isReturn ? 1850 : isSpace ? 1500 : 3050 * (1 + jitter * 0.5),
            now
          );
          bandpass.Q.setValueAtTime(isReturn ? 1.8 : 2.6, now);

          const clickGain = ctx.createGain();
          const peak = (isReturn ? 0.22 : isSpace ? 0.14 : 0.18) * levelScale;
          clickGain.gain.setValueAtTime(0.0001, now);
          clickGain.gain.exponentialRampToValueAtTime(peak, now + 0.0022);
          clickGain.gain.exponentialRampToValueAtTime(
            0.0001,
            now + (isReturn ? 0.042 : 0.022)
          );

          noiseSrc.connect(bandpass);
          bandpass.connect(clickGain);
          clickGain.connect(ctx.destination);
          noiseSrc.start(now, Math.random() * 0.03, 0.05);
        }

        // 2. Warm aluminum-chassis gasket "thock" resonance
        const osc = ctx.createOscillator();
        const thockGain = ctx.createGain();
        osc.type = isReturn ? 'sine' : 'triangle';

        const startFreq = isReturn
          ? 162
          : isSpace
            ? 142
            : 215 * (1 + jitter * 0.35);
        const endFreq = isReturn ? 54 : isSpace ? 48 : 74;
        const dur = isReturn ? 0.085 : isSpace ? 0.062 : 0.044;

        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

        thockGain.gain.setValueAtTime(0.0001, now);
        thockGain.gain.exponentialRampToValueAtTime(
          (isReturn ? 0.16 : isSpace ? 0.13 : 0.11) * levelScale,
          now + 0.003
        );
        thockGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(thockGain);
        thockGain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      } catch {
        // Ignore audio scheduling errors in restricted contexts
      }
    },
    [ensureAudioContext]
  );

  // Subtle corporate-grade warm harmonic studio chime when the brand lockup settles
  const playBrandResolveChime = useCallback(() => {
    if (!soundEnabledRef.current) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const freqs = [261.63, 392.0, 587.33]; // C4 - G4 - D5 open fifth resonance
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.045);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.032 / (idx + 1), now + idx * 0.045 + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 1.15);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.045);
        osc.stop(now + idx * 0.045 + 1.2);
      });
    } catch {
      // Ignore audio errors
    }
  }, [ensureAudioContext]);

  // Soft airy aperture open sweep on curtain exit
  const playCurtainOpen = useCallback(() => {
    if (!soundEnabledRef.current) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running' || !noiseBufferRef.current) return;

    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBufferRef.current;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, now);
      filter.frequency.exponentialRampToValueAtTime(680, now + 0.32);
      filter.frequency.exponentialRampToValueAtTime(120, now + 0.78);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.82);
    } catch {
      // Ignore audio errors
    }
  }, [ensureAudioContext]);

  // Unlock AudioContext as soon as possible on mount or any first gesture
  useEffect(() => {
    if (!visible) return;
    void ensureAudioContext();

    const unlock = () => {
      void ensureAudioContext();
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, [visible, ensureAudioContext]);

  // Clean up audio engine when splash hides or unmounts
  useEffect(() => {
    if (!visible && audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [visible]);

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
      const t1 = setTimeout(() => setPhase('exit'), 1100);
      const t2 = setTimeout(() => onComplete(), 1600);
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
          const typedChar = PRIMARY_TEXT[i - 1] || '';
          playKeyStroke(typedChar, 'primary');

          if (i < PRIMARY_TEXT.length) {
            const nextDelay = typedChar === ' ' ? 115 : 74;
            timers.push(setTimeout(stepPrimary, nextDelay));
          } else {
            setPrimaryLocked(true);
            setPhase('line');
            timers.push(
              setTimeout(() => {
                if (!cancelled) {
                  playKeyStroke('\n', 'return');
                  playBrandResolveChime();
                }
              }, 90)
            );
            timers.push(
              setTimeout(() => {
                if (cancelled) return;
                setPhase('secondary');
                let j = 0;

                const stepSecondary = () => {
                  if (cancelled) return;
                  j += 1;
                  setSecondaryCount(j);
                  const secChar = SECONDARY_TEXT[j - 1] || '';
                  playKeyStroke(secChar, 'secondary');

                  if (j < SECONDARY_TEXT.length) {
                    const nextDelay = secChar === ' ' ? 85 : 52;
                    timers.push(setTimeout(stepSecondary, nextDelay));
                  } else {
                    setPhase('hold');
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) {
                          setShowCraftLine(true);
                          playKeyStroke('\n', 'return');
                        }
                      }, 220)
                    );
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) {
                          setPhase('exit');
                          playCurtainOpen();
                        }
                      }, 2250)
                    );
                    timers.push(
                      setTimeout(() => {
                        if (!cancelled) onComplete();
                      }, 3120)
                    );
                  }
                };
                stepSecondary();
              }, 520)
            );
          }
        };
        stepPrimary();
      }, 860)
    );

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
  }, [visible, onComplete, playKeyStroke, playBrandResolveChime, playCurtainOpen]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEnabledRef.current = next;
    if (next) {
      const ctx = ensureAudioContext();
      if (ctx) {
        setTimeout(() => playKeyStroke('a', 'primary'), 20);
      }
    }
  };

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
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => void ensureAudioContext()}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-5 select-none overflow-hidden pointer-events-auto"
        >
          {/* Deep Obsidian Cinema Split Curtains */}
          <motion.div
            initial={{ y: '0%' }}
            animate={{ y: isExiting ? '-100%' : '0%' }}
            transition={{ duration: 0.88, ease: [0.76, 0, 0.24, 1] }}
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1/2 bg-[#030406]"
          />
          <motion.div
            initial={{ y: '0%' }}
            animate={{ y: isExiting ? '100%' : '0%' }}
            transition={{ duration: 0.88, ease: [0.76, 0, 0.24, 1] }}
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-1/2 bg-[#030406]"
          />

          {/* Subtle Precision Architectural Studio Grid (masked softly from center) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: isExiting ? 0 : 0.32 }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              maskImage: 'radial-gradient(ellipse 68% 58% at 50% 50%, black 15%, transparent 80%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 58% at 50% 50%, black 15%, transparent 80%)',
            }}
          />

          {/* Architectural Keynote Framing Hairlines (Top & Bottom) */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: isExiting ? 0 : 1, opacity: isExiting ? 0 : 0.25 }}
            transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute top-8 sm:top-12 inset-x-8 sm:inset-x-20 h-px bg-gradient-to-r from-transparent via-amber-200/45 to-transparent origin-center"
          />
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: isExiting ? 0 : 1, opacity: isExiting ? 0 : 0.25 }}
            transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute bottom-16 sm:bottom-20 inset-x-8 sm:inset-x-20 h-px bg-gradient-to-r from-transparent via-amber-200/45 to-transparent origin-center"
          />

          {/* Layered Volumetric Champagne + Platinum Optical Blur Atmosphere */}
          <motion.div
            initial={{ opacity: 0, scale: 0.65 }}
            animate={{
              opacity: isExiting ? 0 : [0.3, 0.92, 0.76],
              scale: isExiting ? 1.38 : [0.84, 1.08, 1],
            }}
            transition={{ duration: 3.8, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute w-[400px] h-[400px] sm:w-[900px] sm:h-[580px] rounded-full blur-[84px] bg-[radial-gradient(ellipse_at_center,rgba(245,208,118,0.18)_0%,rgba(226,232,240,0.06)_44%,rgba(0,0,0,0)_76%)]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{
              opacity: isExiting ? 0 : [0.18, 0.52, 0.38],
              scale: isExiting ? 1.24 : [0.95, 1.12, 1.02],
            }}
            transition={{ duration: 4.4, ease: 'easeInOut' }}
            aria-hidden="true"
            className="pointer-events-none absolute w-[260px] h-[260px] sm:w-[560px] sm:h-[340px] rounded-full blur-3xl bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.13)_0%,transparent_70%)]"
          />

          {/* Anamorphic Horizontal Lens Streak */}
          <motion.div
            initial={{ scaleX: 0.15, opacity: 0 }}
            animate={{
              scaleX: isExiting ? 1.4 : [0.2, 1.05, 0.88],
              opacity: isExiting ? 0 : [0, 0.6, 0.32],
            }}
            transition={{ duration: 2.6, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute w-[78vw] max-w-4xl h-[1.5px] blur-[1px] bg-gradient-to-r from-transparent via-amber-200/45 to-transparent"
          />

          {/* Subtle Cinema Vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_38%,rgba(0,0,0,0.9)_100%)]"
          />

          {/* Exit Horizon Seam Flare */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{
              scaleX: isExiting ? 1 : 0,
              opacity: isExiting ? [0, 0.95, 0] : 0,
            }}
            transition={{ duration: 0.78, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-transparent via-amber-200 to-transparent z-30 origin-center blur-[0.5px]"
          />

          {/* Main Stage with Cinematic Optical Focus (Blur-in -> Focus -> Blur-out) */}
          <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.93, filter: 'blur(20px)' }}
            animate={{
              opacity: isExiting ? 0 : 1,
              y: isExiting ? -24 : 0,
              scale: isExiting ? 1.05 : 1,
              filter: isExiting ? 'blur(16px)' : 'blur(0px)',
            }}
            transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center max-w-4xl w-full"
          >
            {/* Clean Logo Reveal: Center-Iris Unmask, 3D Settle & Tactile Lock Pulse */}
            <div
              className="relative mb-8 sm:mb-10 flex items-center justify-center"
              style={{ perspective: '800px' }}
            >
              <motion.div
                initial={{
                  opacity: 0,
                  scale: 0.82,
                  rotateY: -24,
                  clipPath: 'inset(46% 46% 46% 46% round 16px)',
                  filter: 'blur(8px) brightness(0.9)',
                }}
                animate={{
                  opacity: isExiting ? 0 : 1,
                  scale: isExiting ? 0.94 : primaryLocked ? [1, 1.08, 1] : 1,
                  rotateY: 0,
                  y: isExiting ? -6 : [0, -3, 0],
                  clipPath: 'inset(0% 0% 0% 0% round 16px)',
                  filter: isExiting
                    ? 'blur(10px) brightness(0.9)'
                    : primaryLocked
                      ? ['blur(0px) brightness(1)', 'blur(0px) brightness(1.18)', 'blur(0px) brightness(1)']
                      : 'blur(0px) brightness(1)',
                }}
                transition={{
                  opacity: { duration: 0.65, ease: [0.16, 1, 0.3, 1] },
                  clipPath: { duration: 0.95, ease: [0.16, 1, 0.3, 1] },
                  rotateY: { duration: 1.05, ease: [0.16, 1, 0.3, 1] },
                  scale: primaryLocked
                    ? { duration: 0.52, ease: [0.16, 1, 0.3, 1] }
                    : { duration: 0.95, ease: [0.16, 1, 0.3, 1] },
                  filter: primaryLocked
                    ? { duration: 0.55, ease: [0.16, 1, 0.3, 1] }
                    : { duration: 0.85, ease: [0.16, 1, 0.3, 1] },
                  y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut', delay: 1.0 },
                }}
                className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-black border border-amber-200/25 shadow-[0_18px_50px_rgba(0,0,0,0.85)]"
              >
                <img
                  src="/assets/aistudio/Metallic_C_and_S_Emblem_88927f2e.png"
                  alt="Crecker Studio emblem"
                  className="w-full h-full object-cover"
                />
              </motion.div>
            </div>

            {/* Per-Character Kinetic Blur-Bloom Typing: "Crecker Studio" */}
            <div className="relative overflow-hidden py-1.5 px-2">
              <h1 className="font-syne text-[2.2rem] sm:text-6xl lg:text-[4.9rem] font-bold tracking-[-0.03em] text-white leading-none min-h-[1.12em] flex items-center justify-center whitespace-nowrap">
                <span className="inline-flex items-baseline">
                  {primaryChars.map((ch, idx) => (
                    <motion.span
                      key={`p-${idx}`}
                      initial={{ opacity: 0, y: 14, filter: 'blur(12px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                      className={
                        idx >= 8
                          ? 'font-cormorant italic font-semibold text-amber-100/95 tracking-normal pl-[1px]'
                          : ''
                      }
                    >
                      {ch === ' ' ? '\u00A0' : ch}
                    </motion.span>
                  ))}
                </span>

                {(phase === 'opening' || phase === 'primary') && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ opacity: [1, 0.25, 1] }}
                    transition={{ duration: 0.72, repeat: Infinity, ease: 'easeInOut' }}
                    className="inline-block w-[3px] h-[0.86em] rounded-full bg-gradient-to-b from-amber-100 via-amber-400 to-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.9)] ml-2"
                  />
                )}
              </h1>

              {primaryLocked && (
                <motion.div
                  initial={{ x: '-120%', opacity: 0.9 }}
                  animate={{ x: '135%', opacity: 0 }}
                  transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-amber-200/35 to-transparent"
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
              transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
              className="w-40 sm:w-72 h-px bg-gradient-to-r from-transparent via-amber-300/85 to-transparent mt-4 sm:mt-5 origin-center"
            />

            {/* Per-Character Kinetic Blur-Bloom Typing: "by Al Fahmid Rafi" */}
            <p className="mt-4 sm:mt-5 text-xl sm:text-3xl lg:text-[2.15rem] font-cormorant italic font-medium text-[#F3D382] tracking-[0.03em] min-h-[1.4em] flex items-center justify-center drop-shadow-[0_0_26px_rgba(243,211,130,0.28)]">
              <span className="inline-flex items-baseline">
                {secondaryChars.map((ch, idx) => (
                  <motion.span
                    key={`s-${idx}`}
                    initial={{ opacity: 0, y: 10, filter: 'blur(9px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {ch === ' ' ? '\u00A0' : ch}
                  </motion.span>
                ))}
              </span>
              {(phase === 'line' || phase === 'secondary' || phase === 'hold') && (
                <motion.span
                  aria-hidden="true"
                  animate={{ opacity: [1, 0.2, 1] }}
                  transition={{ duration: 0.72, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-block w-[2px] h-[0.82em] rounded-full bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.85)] ml-1.5"
                />
              )}
            </p>

            {/* Studio Proposition Descriptor with Blur-to-Focus Reveal */}
            <motion.p
              initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }}
              animate={{
                opacity: showCraftLine ? 0.72 : 0,
                y: showCraftLine ? 0 : 12,
                filter: showCraftLine ? 'blur(0px)' : 'blur(8px)',
              }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 text-xs sm:text-sm text-slate-300 tracking-[0.18em] font-medium"
            >
              Crafted Storefronts · Commerce Architecture
            </motion.p>
          </motion.div>

          {/* Clean Sound & Skip Controls */}
          <div className="fixed bottom-6 right-5 sm:bottom-9 sm:right-10 z-20 flex items-center gap-3">
            <motion.button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleSound();
              }}
              animate={{ opacity: isExiting ? 0 : 0.78 }}
              whileHover={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              aria-label={soundEnabled ? 'Mute keyboard audio' : 'Enable keyboard audio'}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-white/75 hover:text-white tracking-wide whitespace-nowrap shrink-0 cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-amber-200/90" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </motion.button>

            <span className="h-3 w-px bg-white/15" aria-hidden="true" />

            <motion.button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onComplete();
              }}
              animate={{ opacity: isExiting ? 0 : 0.78 }}
              whileHover={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="min-h-[44px] px-3 py-2 text-xs font-medium text-white/75 hover:text-white tracking-wide whitespace-nowrap shrink-0 cursor-pointer"
            >
              Skip Intro
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
