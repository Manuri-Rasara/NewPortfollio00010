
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

    const [started] = useState(true);
    const [done, setDone] = useState(false);

    const maskId = `iris-mask-${useId().replace(/:/g, "")}`;

    useEffect(() => {
        onCompleteRef.current = onComplete;
    }, [onComplete]);

    // Create or reuse AudioContext
    const getOrCreateAudioCtx = useCallback(() => {
        if (
            audioCtxRef.current &&
            audioCtxRef.current.state !== "closed"
        ) {
            return audioCtxRef.current;
        }

        const AudioCtx =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioCtx) return null;

        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;

        return ctx;
    }, []);

    // Automatic audio autoplay + natural interaction audio unlock
    useEffect(() => {
        const ctx = getOrCreateAudioCtx();

        if (!ctx) return;

        const unlockAudio = () => {
            if (ctx.state === "suspended") {
                ctx.resume().catch(() => {
                    // Browser may still block audio.
                });
            }
        };

        // Try autoplay immediately
        unlockAudio();

        // Unlock audio on first natural user interaction
        const events = [
            "pointerdown",
            "keydown",
            "touchstart",
        ] as const;

        const handleInteraction = () => {
            unlockAudio();
        };

        events.forEach((event) => {
            window.addEventListener(
                event,
                handleInteraction,
                { passive: true }
            );
        });

        return () => {
            events.forEach((event) => {
                window.removeEventListener(
                    event,
                    handleInteraction
                );
            });

            if (ctx.state !== "closed") {
                ctx.close().catch(() => { });
            }

            if (audioCtxRef.current === ctx) {
                audioCtxRef.current = null;
            }
        };
    }, [getOrCreateAudioCtx]);

    // Play greeting notes
    const handleStep = useCallback((index: number) => {
        const ctx = audioCtxRef.current;

        if (!ctx || ctx.state !== "running") return;

        const freq =
            GREETING_NOTES_HZ[index % GREETING_NOTES_HZ.length];

        playTone(ctx, freq, 0.3, 0.18, "sine");
        playTone(ctx, freq * 2, 0.18, 0.055, "triangle", 0.01);
    }, []);

    // Lock page scroll while full-page loader is active
    useEffect(() => {
        if (!fullPage || done) return;

        const html = document.documentElement;
        const body = document.body;
        const prevHtmlOverflow = html.style.overflow;
        const prevBodyOverflow = body.style.overflow;
        const prevHtmlOverscroll = html.style.overscrollBehavior;
        const prevBodyOverscroll = body.style.overscrollBehavior;

        html.style.overflow = "hidden";
        body.style.overflow = "hidden";
        html.style.overscrollBehavior = "none";
        body.style.overscrollBehavior = "none";

        const preventScroll = (e: Event) => {
            e.preventDefault();
        };

        window.addEventListener("wheel", preventScroll, { passive: false });
        window.addEventListener("touchmove", preventScroll, { passive: false });

        return () => {
            html.style.overflow = prevHtmlOverflow;
            body.style.overflow = prevBodyOverflow;
            html.style.overscrollBehavior = prevHtmlOverscroll;
            body.style.overscrollBehavior = prevBodyOverscroll;
            window.removeEventListener("wheel", preventScroll);
            window.removeEventListener("touchmove", preventScroll);
        };
    }, [fullPage, done]);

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

        // Play reveal chord when audio is available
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
            className={
                fullPage
                    ? "fixed inset-0 z-[11000] flex h-[100lvh] w-full items-center justify-center overflow-hidden touch-none overscroll-none"
                    : "absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
            }
        >
            {/* Background and iris mask */}
            <svg
                className="pointer-events-none absolute -inset-[2px] h-[calc(100%+4px)] w-[calc(100%+4px)]"
                aria-hidden="true"
            >
                <defs>
                    <mask
                        id={maskId}
                        maskUnits="userSpaceOnUse"
                        x="-10%"
                        y="-10%"
                        width="120%"
                        height="120%"
                    >
                        <rect
                            x="-10%"
                            y="-10%"
                            width="120%"
                            height="120%"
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
                    x="-10%"
                    y="-10%"
                    width="120%"
                    height="120%"
                    fill="#1A3DE8"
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

            {/* Automatically animated greetings */}
            <div
                ref={textWrapRef}
                className="relative z-10 text-center"
            >
                <DynamicText
                    onComplete={handleComplete}
                    onStep={handleStep}
                    greetingList={greetings}
                    intervalMs={intervalMs}
                    started={started}
                />
            </div>
        </div>
    );
}
