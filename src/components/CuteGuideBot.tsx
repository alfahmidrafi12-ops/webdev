import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';

export const GUIDE_STORAGE_KEY = 'crecker_guide_completed_v2';

interface GuideStep {
  id: string;
  targetSelector?: string;
  title: string;
  message: string;
  mood: 'wave' | 'curious' | 'excited' | 'wink';
  durationMs: number;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'welcome',
    title: "Hi! I'm Kiko, your Studio Guide",
    message:
      "First time here? Sit back and relax! I'll glide around the studio automatically and show you how to launch your online store in under a minute.",
    mood: 'wave',
    durationMs: 5200,
  },
  {
    id: 'starter-kits',
    targetSelector: '[data-tour="starter-kits"]',
    title: '1. Choose a Brand Kit or Name It',
    message:
      'Pick a ready-made Brand Kit with one click to get started quickly, or enter your own Brand Name, Category, and Tagline right here.',
    mood: 'curious',
    durationMs: 5400,
  },
  {
    id: 'theme-style',
    targetSelector: '[data-tour="theme-style"]',
    title: '2. Customize Style, Fonts & Hero',
    message:
      "Match your brand's personality with curated design presets, paired Google Fonts, accent colors, and your favorite hero layout.",
    mood: 'excited',
    durationMs: 5400,
  },
  {
    id: 'live-canvas',
    targetSelector: '[data-tour="live-canvas"]',
    title: '3. Interactive Live Preview',
    message:
      'Watch every design change happen in real time! Switch between Desktop and Mobile views, search items, or test adding products to the bag.',
    mood: 'wink',
    durationMs: 5400,
  },
  {
    id: 'publish-btn',
    targetSelector: '[data-tour="publish-btn"]',
    title: '4. Publish Your Storefront Live',
    message:
      'Ready to launch? Generate an entire 8-product AI catalog in seconds or publish instantly with a curated starter collection.',
    mood: 'excited',
    durationMs: 5400,
  },
  {
    id: 'nav-stores',
    targetSelector: '[data-tour="nav-stores"]',
    title: '5. Manage Stores, Orders & Links',
    message:
      'After publishing, visit Storefronts anytime to copy your live store link, manage inventory, track orders, and create promo codes. Happy selling!',
    mood: 'wave',
    durationMs: 4800,
  },
];

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface CuteGuideBotProps {
  open: boolean;
  storageKey?: string;
  onFinish: () => void;
}

function findVisibleTarget(selector?: string): HTMLElement | null {
  if (!selector || typeof document === 'undefined') return null;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 4 && rect.height > 4) {
      return el;
    }
  }
  return null;
}

function KikoSvgMascot({
  mood,
  facingLeft,
}: {
  mood: GuideStep['mood'];
  facingLeft: boolean;
}) {
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 160);
    }, 3100);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <motion.div
      animate={{ y: [0, -6, 0], rotate: mood === 'wave' ? [0, -3, 3, 0] : [0, 1.5, -1.5, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] select-none shrink-0"
      style={{ transform: facingLeft ? 'scaleX(-1)' : undefined }}
    >
      {/* Floating ground glow shadow */}
      <motion.div
        animate={{ scale: [0.88, 1.04, 0.88], opacity: [0.35, 0.2, 0.35] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-10 h-2 rounded-full bg-black/35 blur-[3px]"
      />

      <svg
        viewBox="0 0 88 88"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_10px_18px_rgba(13,16,22,0.32)]"
        aria-hidden="true"
      >
        {/* Antenna stem & pulsing beacon */}
        <line x1="44" y1="10" x2="44" y2="20" stroke="#F3D382" strokeWidth="3" strokeLinecap="round" />
        <circle cx="44" cy="9" r="4.5" fill="#FBBF24" />
        <circle cx="44" cy="9" r="7" fill="#FBBF24" fillOpacity="0.24" />

        {/* Left & Right Ear Pods */}
        <rect x="11" y="34" width="7" height="16" rx="3.5" fill="#1E2433" stroke="#F3D382" strokeWidth="1.4" />
        <rect x="70" y="34" width="7" height="16" rx="3.5" fill="#1E2433" stroke="#F3D382" strokeWidth="1.4" />

        {/* Main Obsidian Rounded Head */}
        <rect
          x="16"
          y="20"
          width="56"
          height="42"
          rx="18"
          fill="#0D1016"
          stroke="#F3D382"
          strokeWidth="2"
        />

        {/* Glossy Dark Visor Screen */}
        <rect x="22" y="27" width="44" height="26" rx="11" fill="#161C29" />

        {/* Subtle Cheek Blushes */}
        <ellipse cx="27.5" cy="45.5" rx="3.4" ry="1.8" fill="#FB7185" fillOpacity="0.55" />
        <ellipse cx="60.5" cy="45.5" rx="3.4" ry="1.8" fill="#FB7185" fillOpacity="0.55" />

        {/* Expressive Eyes */}
        {blinking ? (
          <>
            <path d="M29 39.5H37" stroke="#FDE68A" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M51 39.5H59" stroke="#FDE68A" strokeWidth="2.6" strokeLinecap="round" />
          </>
        ) : mood === 'excited' ? (
          <>
            <path d="M29.5 41.5C30.8 36.8 35.2 36.8 36.5 41.5" stroke="#FDE68A" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M51.5 41.5C52.8 36.8 57.2 36.8 58.5 41.5" stroke="#FDE68A" strokeWidth="2.8" strokeLinecap="round" />
          </>
        ) : mood === 'wink' ? (
          <>
            <circle cx="33" cy="39" r="3.6" fill="#FDE68A" />
            <circle cx="34.2" cy="37.8" r="1.1" fill="#FFFFFF" />
            <path d="M51 39.5C52.5 36.8 56.5 36.8 58 39.5" stroke="#FDE68A" strokeWidth="2.7" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="33" cy="39" r="3.7" fill="#FDE68A" />
            <circle cx="34.2" cy="37.7" r="1.2" fill="#FFFFFF" />
            <circle cx="55" cy="39" r="3.7" fill="#FDE68A" />
            <circle cx="56.2" cy="37.7" r="1.2" fill="#FFFFFF" />
          </>
        )}

        {/* Cute Tiny Smile */}
        <path
          d={mood === 'curious' ? 'M41 47C42.5 48.2 45.5 48.2 47 47' : 'M39.5 46.5C41.5 49.2 46.5 49.2 48.5 46.5'}
          stroke="#F3D382"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Compact Body / Thruster Capsule */}
        <rect
          x="29"
          y="63"
          width="30"
          height="13"
          rx="6.5"
          fill="#141923"
          stroke="#F3D382"
          strokeWidth="1.6"
        />
        <circle cx="44" cy="69.5" r="2.6" fill="#FBBF24" />

        {/* Waving Cute Arms */}
        <motion.path
          d={mood === 'wave' ? 'M26 66C19 61 15 56 17 51' : 'M26 66C20 66 17 69 18 72'}
          stroke="#F3D382"
          strokeWidth="3.2"
          strokeLinecap="round"
          animate={mood === 'wave' ? { rotate: [0, -14, 10, 0] } : undefined}
          transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '26px 66px' }}
        />
        <path
          d="M62 66C68 66 71 69 70 72"
          stroke="#F3D382"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
    </motion.div>
  );
}

export function CuteGuideBot({
  open,
  storageKey = GUIDE_STORAGE_KEY,
  onFinish,
}: CuteGuideBotProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [autoPlaying, setAutoPlaying] = useState(true);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState({ w: 1200, h: 800 });

  const step = GUIDE_STEPS[stepIdx] || GUIDE_STEPS[0];

  const completeGuide = useCallback(() => {
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage failure
    }
    onFinish();
  }, [onFinish, storageKey]);

  const syncMeasurements = useCallback(() => {
    if (typeof window === 'undefined') return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const el = findVisibleTarget(step.targetSelector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setTargetRect({
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    });
  }, [step.targetSelector]);

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      setAutoPlaying(true);
      return;
    }

    const el = findVisibleTarget(step.targetSelector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }

    const t1 = window.setTimeout(syncMeasurements, 60);
    const t2 = window.setTimeout(syncMeasurements, 380);

    window.addEventListener('resize', syncMeasurements);
    window.addEventListener('scroll', syncMeasurements, true);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', syncMeasurements);
      window.removeEventListener('scroll', syncMeasurements, true);
    };
  }, [open, stepIdx, step.targetSelector, syncMeasurements]);

  useLayoutEffect(() => {
    if (open) syncMeasurements();
  }, [open, stepIdx, syncMeasurements]);

  // Hands-free autonomous auto-roam progression
  useEffect(() => {
    if (!open || !autoPlaying) return;

    const timer = window.setTimeout(() => {
      if (stepIdx < GUIDE_STEPS.length - 1) {
        setStepIdx((i) => i + 1);
      } else {
        completeGuide();
      }
    }, step.durationMs);

    return () => window.clearTimeout(timer);
  }, [open, autoPlaying, stepIdx, step.durationMs, completeGuide]);

  // Escape key dismisses cleanly
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        completeGuide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, completeGuide]);

  if (!open) return null;

  const isMobile = viewport.w < 640;
  const bubbleWidth = isMobile ? Math.min(viewport.w - 24, 348) : 352;
  const totalUnitWidth = isMobile ? bubbleWidth : bubbleWidth + 84;
  const unitHeightEstimate = 225;

  let unitX = Math.max(12, Math.round((viewport.w - totalUnitWidth) / 2));
  let unitY = Math.max(20, Math.round((viewport.h - unitHeightEstimate) / 2));
  let botOnRight = false;

  if (targetRect) {
    const padding = 16;
    if (isMobile) {
      unitX = Math.max(12, Math.round((viewport.w - totalUnitWidth) / 2));
      const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
      if (spaceBelow > 240) {
        unitY = Math.min(
          viewport.h - unitHeightEstimate - 72,
          Math.round(targetRect.top + targetRect.height + 12)
        );
      } else {
        unitY = Math.max(16, Math.round(targetRect.top - unitHeightEstimate - 12));
      }
    } else {
      const spaceRight = viewport.w - (targetRect.left + targetRect.width);
      const spaceLeft = targetRect.left;

      if (spaceRight >= totalUnitWidth + 24) {
        unitX = Math.round(targetRect.left + targetRect.width + padding);
        unitY = Math.round(
          Math.max(16, Math.min(viewport.h - unitHeightEstimate - 16, targetRect.top + 12))
        );
        botOnRight = false;
      } else if (spaceLeft >= totalUnitWidth + 24) {
        unitX = Math.round(targetRect.left - totalUnitWidth - padding);
        unitY = Math.round(
          Math.max(16, Math.min(viewport.h - unitHeightEstimate - 16, targetRect.top + 12))
        );
        botOnRight = true;
      } else {
        unitX = Math.round(
          Math.max(16, Math.min(viewport.w - totalUnitWidth - 16, targetRect.left + 12))
        );
        const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
        unitY =
          spaceBelow >= 230
            ? Math.round(targetRect.top + targetRect.height + padding)
            : Math.max(16, Math.round(targetRect.top - unitHeightEstimate - padding));
        botOnRight = false;
      }
    }
  }

  const isLastStep = stepIdx === GUIDE_STEPS.length - 1;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[90] pointer-events-none"
          role="dialog"
          aria-modal="false"
          aria-label="Kiko Autonomous Studio Guide"
        >
          {/* Gentle Backdrop Tint */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/25 backdrop-blur-[1px]"
          />

          {/* Spotlight Halo around Active Target */}
          {targetRect && (
            <motion.div
              animate={{
                left: targetRect.left - 6,
                top: targetRect.top - 6,
                width: targetRect.width + 12,
                height: targetRect.height + 12,
              }}
              transition={{ type: 'spring', stiffness: 200, damping: 24 }}
              className="fixed rounded-2xl border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(13,16,22,0.22),0_0_28px_rgba(251,191,36,0.45)] pointer-events-none"
            />
          )}

          {/* Roaming Bot + Speech Bubble Unit */}
          <motion.div
            initial={{ opacity: 0, scale: 0.88, x: unitX, y: unitY + 18 }}
            animate={{ opacity: 1, scale: 1, x: unitX, y: unitY }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 155, damping: 20 }}
            className={`fixed top-0 left-0 pointer-events-auto flex ${
              isMobile
                ? 'flex-col items-start gap-2'
                : botOnRight
                  ? 'flex-row-reverse items-start gap-3'
                  : 'flex-row items-start gap-3'
            }`}
          >
            <KikoSvgMascot mood={step.mood} facingLeft={botOnRight} />

            {/* Speech Bubble */}
            <motion.div
              key={step.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              style={{ width: bubbleWidth }}
              className="bg-[#0D1016] text-white border border-amber-300/35 rounded-2xl p-4 shadow-2xl space-y-3 overflow-hidden relative"
            >
              {/* Autonomous step progress bar */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-white/10">
                {autoPlaying && (
                  <motion.div
                    key={`progress-${step.id}-${autoPlaying}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: step.durationMs / 1000, ease: 'linear' }}
                    className="h-full origin-left bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-200"
                  />
                )}
              </div>

              <div className="flex items-start justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Kiko Auto-Tour · {stepIdx + 1}/{GUIDE_STEPS.length}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAutoPlaying((p) => !p)}
                    aria-label={autoPlaying ? 'Pause auto tour' : 'Resume auto tour'}
                    title={autoPlaying ? 'Pause auto tour' : 'Resume auto tour'}
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-amber-300 hover:text-amber-200 hover:bg-white/10 cursor-pointer"
                  >
                    {autoPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={completeGuide}
                    aria-label="Skip guide"
                    title="Skip guide"
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white leading-snug">{step.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{step.message}</p>
              </div>

              {/* Progress Dots & Optional Quick Controls */}
              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {GUIDE_STEPS.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStepIdx(idx)}
                      aria-label={`Go to step ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === stepIdx ? 'w-4 bg-amber-400' : 'w-1.5 bg-white/25 hover:bg-white/45'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {stepIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                      className="min-h-[30px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-medium text-white inline-flex items-center gap-1 cursor-pointer"
                      aria-label="Previous step"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                  )}

                  {isLastStep ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setStepIdx(0);
                          setAutoPlaying(true);
                        }}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        title="Replay tour"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={completeGuide}
                        className="min-h-[30px] px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0D1016] text-[11px] font-bold cursor-pointer"
                      >
                        Done
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStepIdx((i) => Math.min(GUIDE_STEPS.length - 1, i + 1))}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Skip</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
