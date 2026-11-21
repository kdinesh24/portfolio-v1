"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Prompt, Tile, useBest } from "./tile";

type Phase = "idle" | "show" | "input" | "over";

const PADS = [
  { tone: 262, on: "bg-foreground", dot: "bg-foreground" },
  {
    tone: 330,
    on: "bg-sky-500 dark:bg-sky-300",
    dot: "bg-sky-500 dark:bg-sky-300",
  },
  { tone: 392, on: "bg-rose-500", dot: "bg-rose-500" },
  {
    tone: 523,
    on: "bg-lime-500 dark:bg-lime-200",
    dot: "bg-lime-500 dark:bg-lime-200",
  },
];

/** Watch the pads light up, then repeat the sequence. It grows every round. */
export function Echo({ no }: { no: string }) {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [lit, setLit] = React.useState<number | null>(null);
  const [round, setRound] = React.useState(0);
  const [best, submit] = useBest("echo", "max");
  const seq = React.useRef<number[]>([]);
  const pos = React.useRef(0);
  const timers = React.useRef<number[]>([]);
  const audio = React.useRef<AudioContext | null>(null);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const clear = React.useCallback(() => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }, []);
  React.useEffect(
    () => () => {
      clear();
      void audio.current?.close();
    },
    [clear],
  );

  const tone = (freq: number, dur = 0.22) => {
    try {
      audio.current ??= new AudioContext();
      const ctx = audio.current;
      if (ctx.state === "suspended") void ctx.resume();
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      /* no audio — the game still works */
    }
  };

  const show = (s: number[]) => {
    clear();
    seq.current = s;
    pos.current = 0;
    setRound(s.length);
    setPhase("show");
    const step = Math.max(300, 520 - s.length * 18);
    s.forEach((p, i) => {
      later(
        () => {
          setLit(p);
          tone(PADS[p].tone);
        },
        450 + i * step,
      );
      later(() => setLit(null), 450 + i * step + step * 0.6);
    });
    later(() => setPhase("input"), 450 + s.length * step);
  };

  const press = (p: number) => {
    if (phase === "show") return;
    if (phase === "idle" || phase === "over") {
      show([Math.floor(Math.random() * 4)]);
      return;
    }
    setLit(p);
    later(() => setLit((v) => (v === p ? null : v)), 170);
    if (p !== seq.current[pos.current]) {
      tone(110, 0.45);
      submit(seq.current.length - 1);
      setPhase("over");
      return;
    }
    tone(PADS[p].tone);
    pos.current++;
    if (pos.current === seq.current.length) {
      submit(seq.current.length);
      const grown = [...seq.current, Math.floor(Math.random() * 4)];
      setPhase("show");
      later(() => show(grown), 550);
    }
  };

  const reset = () => {
    clear();
    setLit(null);
    setRound(0);
    setPhase("idle");
  };

  return (
    <Tile
      no={no}
      title="Echo"
      status={
        phase === "over"
          ? `reached ${round - 1} · best ${best ?? "–"}`
          : `round ${round || "–"} · best ${best ?? "–"}`
      }
      onReset={reset}
    >
      <div
        className={cn(
          "absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1.5 p-2 transition-opacity",
          (phase === "idle" || phase === "over") && "opacity-30",
        )}
      >
        {PADS.map((pad, i) => (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: four fixed pads
            key={i}
            type="button"
            onPointerDown={() => press(i)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                press(i);
              }
            }}
            aria-label={`Pad ${i + 1}`}
            className={cn(
              "flex touch-manipulation items-center justify-center rounded-xl border border-border/70 outline-none transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-ring",
              lit === i ? pad.on : "bg-muted/40 dark:bg-white/[0.03]",
              phase === "input" && "hover:border-foreground/40",
            )}
          >
            <span
              className={cn(
                "size-2 rounded-full transition-opacity",
                pad.dot,
                lit === i ? "opacity-0" : "opacity-60",
              )}
            />
          </button>
        ))}
      </div>
      {phase === "idle" && (
        <Prompt sub="watch the pads, then repeat them">Tap to play</Prompt>
      )}
      {phase === "over" && (
        <Prompt sub="tap to go again">Reached {round - 1}</Prompt>
      )}
      {phase === "show" && (
        <span className="pointer-events-none absolute inset-x-0 bottom-1 text-center font-mono text-[9px] text-muted-foreground uppercase tracking-[0.3em]">
          watch
        </span>
      )}
    </Tile>
  );
}
