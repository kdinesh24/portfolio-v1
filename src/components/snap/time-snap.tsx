"use client";

import { domToCanvas } from "modern-screenshot";
import * as React from "react";
import { DustEffect } from "./dust-effect";

type TimeSnapProps = {
  /** The page content that turns to dust */
  targetRef: React.RefObject<HTMLElement | null>;
  /** Element the time-stop sphere expands from (the keyboard) */
  originRef?: React.RefObject<HTMLElement | null>;
  dark: boolean;
  onExit: () => void;
};

const SCROLL_KEYS = new Set([
  "Space",
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
]);

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const nextFrame = () =>
  new Promise<void>((r) => requestAnimationFrame(() => r()));

/** CSS `grayscale(1)` — the dust shader uses the same weights, so the hand-off is seamless */
const GRAY_FILTER = "grayscale(1)";
const INVERT_FILTER = "invert(1) hue-rotate(180deg) contrast(1.15)";

/**
 * Snapshot exactly what is on screen right now.
 *
 * Only the sections that intersect the viewport are cloned, one at a time,
 * yielding a frame in between — cloning the whole page (hero, GitHub graph…)
 * blocks the main thread for hundreds of milliseconds.
 */
async function captureViewport(target: HTMLElement, W: number, H: number) {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const out = document.createElement("canvas");
  out.width = Math.round(W * scale);
  out.height = Math.round(H * scale);
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no 2d context");

  const parts = Array.from(target.children)
    .map((el) => ({ el: el as HTMLElement, rect: el.getBoundingClientRect() }))
    .filter(
      ({ rect }) =>
        rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < H,
    );

  for (const { el, rect } of parts) {
    const shot = await domToCanvas(el, {
      scale,
      backgroundColor: null,
      timeout: 4000,
    });
    ctx.drawImage(
      shot,
      Math.round(rect.left * scale),
      Math.round(rect.top * scale),
    );
    await nextFrame();
  }
  return out;
}

/** How long the screen stays empty before the page reassembles */
const EMPTY_HOLD_MS = 1600;

/**
 * Space at the bottom of the page: time stops, the page turns to dust, then
 * the dust blows back and the page reassembles itself.
 */
export default function TimeSnap({
  targetRef,
  originRef,
  dark,
  onExit,
}: TimeSnapProps) {
  const sphereRef = React.useRef<HTMLDivElement>(null);
  const grayRef = React.useRef<HTMLDivElement>(null);
  const dustHostRef = React.useRef<HTMLDivElement>(null);
  const onExitRef = React.useRef(onExit);
  React.useEffect(() => {
    onExitRef.current = onExit;
  }, [onExit]);

  // ---- block page scrolling for the whole session
  React.useEffect(() => {
    const block = (e: Event) => e.preventDefault();
    const blockKeys = (e: KeyboardEvent) => {
      if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    };
    window.addEventListener("wheel", block, { passive: false });
    window.addEventListener("touchmove", block, { passive: false });
    window.addEventListener("keydown", blockKeys, { capture: true });
    return () => {
      window.removeEventListener("wheel", block);
      window.removeEventListener("touchmove", block);
      window.removeEventListener("keydown", blockKeys, { capture: true });
    };
  }, []);

  React.useEffect(() => {
    const target = targetRef.current;
    if (!target) return;
    let cancelled = false;
    let dust: DustEffect | null = null;

    const W = document.documentElement.clientWidth;
    const H = window.innerHeight;

    // The inverted "time stop" sphere. Only transform / opacity are animated so
    // the compositor keeps it smooth while the main thread takes the snapshot.
    const origin = originRef?.current?.getBoundingClientRect();
    const ox = origin ? origin.left + origin.width / 2 : W / 2;
    const oy = origin
      ? Math.min(H - 40, origin.bottom - Math.min(90, origin.height * 0.2))
      : H / 2;
    const far = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) + 40;
    const sphere = sphereRef.current;
    const gray = grayRef.current;
    let sphereAnim: Animation | undefined;
    if (sphere) {
      Object.assign(sphere.style, {
        left: `${ox - far}px`,
        top: `${oy - far}px`,
        width: `${far * 2}px`,
        height: `${far * 2}px`,
        display: "block",
      });
      sphereAnim = sphere.animate(
        [
          { transform: "scale(0)", easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
          { transform: "scale(1)", offset: 0.4 },
          {
            transform: "scale(1)",
            offset: 0.52,
            easing: "cubic-bezier(0.7, 0, 0.84, 0)",
          },
          { transform: "scale(0)" },
        ],
        { duration: 1150, fill: "forwards" },
      );
    }
    if (gray) {
      gray.style.display = "block";
      // the world loses its colour while time is stopped
      gray.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 520,
        delay: 380,
        easing: "ease-out",
        fill: "forwards",
      });
    }

    /** Resolves after `ms`, or earlier on any key press / click */
    const holdOrSkip = (ms: number) =>
      new Promise<void>((resolve) => {
        const done = () => {
          window.clearTimeout(id);
          window.removeEventListener("keydown", done, true);
          window.removeEventListener("pointerdown", done, true);
          resolve();
        };
        const id = window.setTimeout(done, ms);
        window.addEventListener("keydown", done, true);
        window.addEventListener("pointerdown", done, true);
      });

    const run = async () => {
      // make sure the animations are running on the compositor before the
      // (main-thread heavy) snapshot starts
      await sphereAnim?.ready;
      await nextFrame();
      await nextFrame();
      if (cancelled) return;
      const capture = captureViewport(target, W, H).catch((err) => {
        console.warn("[time-snap] capture failed, falling back", err);
        return null;
      });
      const [shot] = await Promise.all([capture, sleep(1150)]);
      if (cancelled) return;
      if (sphere) sphere.style.display = "none";

      if (shot && dustHostRef.current) {
        try {
          dust = new DustEffect(dustHostRef.current, shot, {
            width: W,
            height: H,
            dark,
            saturation: 0,
          });
          dust.render();
        } catch (err) {
          console.warn("[time-snap] webgl dust failed, falling back", err);
          dust = null;
        }
      }

      // ---- vanish
      if (dust) {
        // swap the grey page for its (grey) snapshot in the same frame
        target.style.visibility = "hidden";
        if (gray) gray.style.display = "none";
        await sleep(180);
        if (cancelled) return;
        await dust.dissolve(3400);
      } else {
        if (gray) gray.style.display = "none";
        target.style.transition = "opacity 1.4s ease, filter 1.4s ease";
        target.style.opacity = "0";
        target.style.filter = "grayscale(1) blur(14px)";
        await sleep(1400);
      }
      if (cancelled) return;

      await holdOrSkip(EMPTY_HOLD_MS);
      if (cancelled) return;

      // ---- come back
      try {
        const a = new Audio("/thehand.mp3");
        a.volume = 0.4;
        void a.play().catch(() => {});
      } catch {
        /* ignore */
      }

      const sameSize =
        dust &&
        dust.width === document.documentElement.clientWidth &&
        dust.height === window.innerHeight;
      if (dust && sameSize) {
        await dust.restore(2300);
        if (cancelled) return;
        // swap the snapshot for the real (greyed) page in one frame,
        // then fade the colour back in on the compositor
        if (gray) {
          for (const a of gray.getAnimations()) a.cancel();
          gray.style.opacity = "1";
          gray.style.display = "block";
        }
        target.style.visibility = "";
        dust.dispose();
        dust = null;
        await nextFrame();
        await nextFrame();
        if (gray) {
          await gray.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 750,
            easing: "ease-in-out",
            fill: "forwards",
          }).finished;
          gray.style.display = "none";
        }
      } else {
        dust?.dispose();
        dust = null;
        target.style.visibility = "";
        target.style.transition = "opacity 900ms ease, filter 900ms ease";
        target.style.opacity = "";
        target.style.filter = "";
        await sleep(900);
      }
      if (cancelled) return;
      target.style.transition = "";
      onExitRef.current();
    };
    void run();

    return () => {
      cancelled = true;
      dust?.dispose();
      dust = null;
      target.style.visibility = "";
      target.style.filter = "";
      target.style.opacity = "";
      target.style.transition = "";
      for (const el of [sphere, gray]) {
        if (!el) continue;
        for (const a of el.getAnimations()) a.cancel();
        el.style.display = "none";
      }
    };
  }, [targetRef, originRef, dark]);

  return (
    <div
      className="fixed inset-0 z-[100] overflow-hidden"
      style={{ touchAction: "none", overscrollBehavior: "none" }}
      aria-hidden="true"
    >
      <div ref={dustHostRef} className="pointer-events-none absolute inset-0" />

      <div
        ref={grayRef}
        className="pointer-events-none absolute inset-0"
        style={{
          display: "none",
          opacity: 0,
          willChange: "opacity",
          backdropFilter: GRAY_FILTER,
          WebkitBackdropFilter: GRAY_FILTER,
        }}
      />

      <div
        ref={sphereRef}
        className="pointer-events-none absolute rounded-full"
        style={{
          display: "none",
          transform: "scale(0)",
          willChange: "transform",
          backdropFilter: INVERT_FILTER,
          WebkitBackdropFilter: INVERT_FILTER,
        }}
      />
    </div>
  );
}
