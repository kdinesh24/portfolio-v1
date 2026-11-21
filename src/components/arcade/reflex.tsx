"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Prompt, Tile, useBest } from "./tile";

type Phase = "idle" | "wait" | "go" | "done" | "early";

/** Wait for the panel to light up, then hit it as fast as you can */
export function Reflex({ no }: { no: string }) {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [ms, setMs] = React.useState(0);
  const [best, submit] = useBest("reflex", "min");
  const timer = React.useRef<number | null>(null);
  const t0 = React.useRef(0);

  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const press = () => {
    if (phase === "wait") {
      clear();
      setPhase("early");
      return;
    }
    if (phase === "go") {
      const v = Math.round(performance.now() - t0.current);
      setMs(v);
      submit(v);
      setPhase("done");
      return;
    }
    setPhase("wait");
    timer.current = window.setTimeout(
      () => {
        t0.current = performance.now();
        setPhase("go");
      },
      1100 + Math.random() * 2600,
    );
  };

  const reset = () => {
    clear();
    setPhase("idle");
  };

  return (
    <Tile
      no={no}
      title="Reflex"
      status={`best ${best === null ? "–" : `${best} ms`}`}
      onReset={reset}
    >
      <button
        type="button"
        onPointerDown={press}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            press();
          }
        }}
        aria-label="Reflex test"
        className={cn(
          "absolute inset-0 touch-manipulation select-none outline-none transition-colors duration-75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          phase === "go" && "bg-foreground",
        )}
      >
        {phase === "idle" && (
          <Prompt sub="hit it the moment it lights up">Tap to play</Prompt>
        )}
        {phase === "wait" && (
          <Prompt className="animate-pulse" sub="…">
            Wait for it
          </Prompt>
        )}
        {phase === "go" && (
          <span className="font-medium font-mono text-3xl text-background tracking-widest">
            NOW
          </span>
        )}
        {phase === "early" && <Prompt sub="tap to try again">Too soon</Prompt>}
        {phase === "done" && (
          <span className="flex flex-col items-center gap-2 font-mono">
            <span className="font-medium text-3xl text-foreground tabular-nums">
              {ms}
              <span className="ml-1 text-base text-muted-foreground">ms</span>
            </span>
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest">
              {best === ms ? "new best · " : ""}tap to go again
            </span>
          </span>
        )}
      </button>
    </Tile>
  );
}
