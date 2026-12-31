
"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import gsap from "gsap";
import { motion, AnimatePresence } from "framer-motion";

const GREETING_NOTES_HZ = [
    523.25, 587.33, 659.25, 783.99,
    880.0, 987.77, 1174.66, 1318.51,
];

const REVEAL_CHORD_HZ = [
    261.63, 329.63, 392.0, 493.88, 587.33,
];

declare global {
    interface Window {
        webkitAudioContext?: typeof AudioContext;
    }
}

// Play individual musical tone
function playTone(
    ctx: AudioContext,
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
    startDelay = 0
) {
    if (ctx.state !== "running") return;

    const now = ctx.currentTime + startDelay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + duration
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.03);
}

// Final Cmaj9 reveal chord
function playRevealChord(ctx: AudioContext) {
    if (ctx.state !== "running") return;

    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";

    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(
        3000,
        now + 0.45
    );
    filter.frequency.exponentialRampToValueAtTime(
        900,
        now + 0.98
    );

    const master = ctx.createGain();

    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(
        0.24,
        now + 0.08
    );
    master.gain.exponentialRampToValueAtTime(
        0.0001,
        now + 0.98
    );

    filter.connect(master);
    master.connect(ctx.destination);

    REVEAL_CHORD_HZ.forEach((freq, i) => {
        const osc = ctx.createOscillator();

        osc.type = i % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((i - 2) * 4, now);

        osc.connect(filter);

        osc.start(now + i * 0.02);
        osc.stop(now + 1.02);
    });
}

interface Greeting {
    text: string;
    language: string;
}

interface DynamicTextProps {
    onComplete?: () => void;
    onStep?: (index: number) => void;
    greetingList?: Greeting[];
    intervalMs?: number;
    started: boolean;
}

const defaultGreetings: Greeting[] = [
    { text: "Hello", language: "English" },
    { text: "Bonjour", language: "French" },
    { text: "안녕하세요", language: "Korean" },
    { text: "Hola", language: "Spanish" },
    { text: "Ciao", language: "Italian" },
    { text: "Hallo", language: "German" },
    { text: "नमस्ते", language: "Hindi" },
    { text: "こんにちは", language: "Japanese" },
];

// Animated greetings
function DynamicText({
    onComplete,
    onStep,
    greetingList,
    intervalMs = 300,
    started,
}: DynamicTextProps) {
    const greetings =
        greetingList && greetingList.length > 0
            ? greetingList
            : defaultGreetings;

    const [currentIndex, setCurrentIndex] = useState(0);
    const [isAnimating, setIsAnimating] = useState(true);

    // Play a note for each greeting
    useEffect(() => {
        if (started) {
            onStep?.(currentIndex);
        }
    }, [currentIndex, started, onStep]);

    // Automatically change greetings
    useEffect(() => {
        if (!started || !isAnimating) return;

        if (currentIndex >= greetings.length - 1) {
            const timer = setTimeout(() => {
                setIsAnimating(false);
                onComplete?.();
            }, intervalMs);

            return () => clearTimeout(timer);
        }

        const timer = setTimeout(() => {
            setCurrentIndex((prev) => prev + 1);
        }, intervalMs);

        return () => clearTimeout(timer);
    }, [
        started,
        isAnimating,
        currentIndex,
        greetings.length,
        onComplete,
        intervalMs,
    ]);

    const textVariants = {
        hidden: { y: 20, opacity: 0 },
        visible: { y: 0, opacity: 1 },
        exit: { y: -100, opacity: 0 },
    };

    return (
        <section
            className="flex min-h-50 items-center justify-center gap-1 p-4"
            aria-label="Greetings in different languages"
        >
            <div className="relative h-16 w-60 flex items-center justify-center overflow-visible">
                {isAnimating ? (
                    <AnimatePresence mode="popLayout">
                        <motion.div
                            key={currentIndex}
                            className="absolute flex items-center gap-2 text-2xl xl:text-3xl font-medium text-white"
                            aria-live="off"
                            initial={textVariants.hidden}
                            animate={textVariants.visible}
                            exit={textVariants.exit}
                            transition={{
                                duration: 0.2,
                                ease: "easeOut",
                            }}
                        >
                            <div
                                className="h-2 w-2 rounded-full bg-white"
                                aria-hidden="true"
                            />

                            {greetings[currentIndex].text}
                        </motion.div>
                    </AnimatePresence>
                ) : (
                    <div className="flex items-center gap-2 text-2xl xl:text-3xl font-medium text-white">
                        <div className="h-2 w-2 rounded-full bg-white" />
                        {greetings[currentIndex].text}
                    </div>
                )}
            </div>
        </section>
    );
}

// Main loader component
export default function NewLoader({
    greetings,
    intervalMs = 300,
    fullPage = true,
    onComplete,
}: {
    greetings?: Greeting[];
    intervalMs?: number;
    fullPage?: boolean;
    onComplete?: () => void;
}) {
    const overlayRef = useRef<HTMLDivElement | null>(null);
    const textWrapRef = useRef<HTMLDivElement | null>(null);
    const irisHoleRef = useRef<SVGCircleElement | null>(null);
    const irisRingRef = useRef<SVGCircleElement | null>(null);

    const hasStartedRef = useRef(false);
    const onCompleteRef = useRef(onComplete);
    const audioCtxRef = useRef<AudioContext | null>(null);

    const [started, setStarted] = useState(false);
    const [checkedAutoplay, setCheckedAutoplay] = useState(false);
    const [done, setDone] = useState(false);

    const maskId = `iris-mask-${useId().replace(/:/g, "")}`;

    useEffect(() => {
        onCompleteRef.current = onComplete;
    }, [onComplete]);

    const getOrCreateAudioCtx = useCallback(() => {
        if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
            return audioCtxRef.current;
        }
        const AudioCtx =
            window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        return ctx;
    }, []);

    // Try auto-starting with sound if the browser already allows autoplay;
    // otherwise wait for a single tap/click/key anywhere to unlock audio cleanly.
    useEffect(() => {
        let cancelled = false;
        const ctx = getOrCreateAudioCtx();

        if (!ctx) {
            setCheckedAutoplay(true);
            setStarted(true);
            return;
        }

        const tryAutoplay = async () => {
            try {
                if (ctx.state === "suspended") {
                    // Timeout quickly in browsers that leave resume() pending until gesture
                    await Promise.race([
                        ctx.resume(),
                        new Promise((resolve) => setTimeout(resolve, 120)),
                    ]);
                }
            } catch {
                // Autoplay blocked — wait for user gesture
            }

            if (cancelled) return;
            setCheckedAutoplay(true);
            if (ctx.state === "running") {
                setStarted(true);
            }
        };

        tryAutoplay();

        return () => {
            cancelled = true;
            if (ctx.state !== "closed") {
                ctx.close().catch(() => { });
            }
            audioCtxRef.current = null;
        };
    }, [getOrCreateAudioCtx]);

    // Unlock audio synchronously inside user gesture, then start greetings (note 0 plays cleanly)
    const handleEnter = useCallback(async () => {
        if (started) return;
        const ctx = getOrCreateAudioCtx();
        if (ctx && ctx.state === "suspended") {
            try {
                await ctx.resume();
            } catch {
                // Start loader visually even if audio device is unavailable
            }
        }
        setStarted(true);
    }, [started, getOrCreateAudioCtx]);

    // Allow Enter or Space key to start as well
    useEffect(() => {
        if (started) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleEnter();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [started, handleEnter]);

    // Play greeting notes
    const handleStep = useCallback((index: number) => {
        const ctx = audioCtxRef.current;

        if (!ctx || ctx.state !== "running") return;

        const freq =
            GREETING_NOTES_HZ[index % GREETING_NOTES_HZ.length];

        playTone(ctx, freq, 0.3, 0.18, "sine");
        playTone(ctx, freq * 2, 0.18, 0.055, "triangle", 0.01);
    }, []);

    // Initial page setup
    useEffect(() => {
        const overlay = overlayRef.current;

        if (!overlay || !fullPage) return;

        overlay.style.zIndex = "11000";

        gsap.set(overlay, { zIndex: 11000 });
        gsap.set("#navbar", { autoAlpha: 0, y: -30 });

        gsap.set("#main-content h1, #main-content h2", {
            autoAlpha: 0,
            y: 30,
        });

        gsap.set("#projectHeader", {
            autoAlpha: 0,
            y: 20,
        });

        gsap.set("#hr", {
            autoAlpha: 0,
            scaleX: 0,
            width: "100%",
            transformOrigin: "center center",
        });
    }, [fullPage]);

    // Final iris animation
    const handleComplete = useCallback(() => {
        const overlay = overlayRef.current;
        const hole = irisHoleRef.current;
        const ring = irisRingRef.current;
        const textWrap = textWrapRef.current;

        if (
            !overlay ||
            !hole ||
            !ring ||
            hasStartedRef.current
        ) {
            return;
        }

        hasStartedRef.current = true;

        const rect = overlay.getBoundingClientRect();

        const w = rect.width || window.innerWidth;
        const h = rect.height || window.innerHeight;

        const endRadius =
            Math.ceil(Math.hypot(w, h) / 2) + 24;

        const tl = gsap.timeline({
            defaults: {
                ease: "power2.out",
                duration: 0.8,
            },
            onComplete: () => {
                setDone(true);
                onCompleteRef.current?.();
            },
        });

        // Fade greeting
        if (textWrap) {
            tl.to(textWrap, {
                opacity: 0,
                scale: 0.88,
                duration: 0.28,
                ease: "power2.in",
            });
        }

        // Let clicks pass through
        tl.set(overlay, {
            pointerEvents: "none",
        });

        // Play reveal chord
        tl.call(() => {
            const ctx = audioCtxRef.current;

            if (ctx && ctx.state === "running") {
                playRevealChord(ctx);
            }
        });

        // Expand iris
        tl.to(
            hole,
            {
                attr: { r: endRadius },
                duration: 1.05,
                ease: "power4.inOut",
            },
            "-=0.05"
        );

        // Accent ring
        tl.fromTo(
            ring,
            {
                attr: { r: 0 },
                opacity: 0.95,
                strokeWidth: 10,
            },
            {
                attr: { r: endRadius },
                opacity: 0,
                strokeWidth: 2,
                duration: 1.05,
                ease: "power4.inOut",
            },
            "<"
        );

        if (!fullPage) return;

        // Reveal navbar
        tl.to(
            "#navbar",
            {
                y: 0,
                autoAlpha: 1,
                duration: 0.6,
            },
            "-=0.55"
        );

        // Reveal headings
        tl.to(
            "#main-content h1, #main-content h2",
            {
                y: 0,
                autoAlpha: 1,
                stagger: 0.12,
                duration: 0.8,
            },
            "-=0.4"
        );

        // Reveal project header
        tl.to(
            "#projectHeader",
            {
                y: 0,
                autoAlpha: 1,
                duration: 0.6,
            },
            "-=0.4"
        );

        // Reveal horizontal rule
        tl.to(
            "#hr",
            {
                scaleX: 1,
                autoAlpha: 1,
                duration: 0.8,
                transformOrigin: "center center",
            },
            "-=0.4"
        );
    }, [fullPage]);

    if (done) return null;

    return (
        <div
            ref={overlayRef}
            onClick={!started ? handleEnter : undefined}
            className={
                fullPage
                    ? `fixed inset-0 z-9999 flex items-center justify-center${!started ? " cursor-pointer" : ""}`
                    : `absolute inset-0 z-20 flex items-center justify-center${!started ? " cursor-pointer" : ""}`
            }
        >
            {/* Background and iris mask */}
            <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
            >
                <defs>
                    <mask
                        id={maskId}
                        maskUnits="userSpaceOnUse"
                    >
                        <rect
                            width="100%"
                            height="100%"
                            fill="white"
                        />

                        <circle
                            ref={irisHoleRef}
                            cx="50%"
                            cy="50%"
                            r="0"
                            fill="black"
                        />
                    </mask>
                </defs>

                <rect
                    width="100%"
                    height="100%"
                    fill="#000933ff"
                    mask={`url(#${maskId})`}
                />

                <circle
                    ref={irisRingRef}
                    cx="50%"
                    cy="50%"
                    r="0"
                    fill="none"
                    stroke="#ffffffff"
                    strokeWidth="0"
                    opacity="0"
                />
            </svg>

            {/* Greetings (or minimal tap-to-enter if browser blocked autoplay) */}
            <div
                ref={textWrapRef}
                className="relative z-10 text-center"
            >
                {started ? (
                    <DynamicText
                        onComplete={handleComplete}
                        onStep={handleStep}
                        greetingList={greetings}
                        intervalMs={intervalMs}
                        started={true}
                    />
                ) : checkedAutoplay ? (
                    <motion.button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleEnter();
                        }}
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.4, ease: "easeOut" }}
                        className="flex flex-col items-center gap-4 text-white cursor-pointer focus:outline-none"
                    >
                        <span
                            className="h-3 w-3 rounded-full bg-white animate-pulse"
                            aria-hidden="true"
                        />
                        <span className="text-xs font-medium tracking-[0.35em] uppercase text-white/80">
                            Tap to Enter
                        </span>
                    </motion.button>
                ) : null}
            </div>
        </div>
    );
}
