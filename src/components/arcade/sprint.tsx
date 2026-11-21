"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Tile, useAutoFocus, useBest } from "./tile";

const LINES = [
  "ship small, ship often",
  "make it work, then make it right",
  "read the error message twice",
  "naming things is the hard part",
  "delete code with confidence",
  "it works on my machine",
  "measure before you optimise",
  "boring code is good code",
];

/** Type the line as fast and as cleanly as you can */
export function Sprint({ no }: { no: string }) {
  const [idx, setIdx] = React.useState(0);
  const [typed, setTyped] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const [result, setResult] = React.useState<{
    wpm: number;
    acc: number;
  } | null>(null);
  const [best, submit] = useBest("sprint", "max");
  const startRef = React.useRef(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  useAutoFocus(inputRef);
  const target = LINES[idx % LINES.length];

  const next = (step = 1) => {
    setIdx((i) => i + step);
    setTyped("");
    setResult(null);
    startRef.current = 0;
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (result) return;
    const v = e.target.value.slice(0, target.length);
    if (!startRef.current && v.length > 0) startRef.current = performance.now();
    setTyped(v);
    if (v.length < target.length) return;
    const minutes = (performance.now() - startRef.current) / 60000;
    let correct = 0;
    for (let i = 0; i < target.length; i++) if (v[i] === target[i]) correct++;
    const acc = Math.round((correct / target.length) * 100);
    const wpm = Math.round(target.length / 5 / Math.max(minutes, 1 / 600));
    setResult({ wpm, acc });
    // sloppy runs don't count towards the best
    if (acc >= 90) submit(wpm);
  };

  return (
    <Tile
      no={no}
      title="Sprint"
      status={
        result
          ? `${result.wpm} wpm · ${result.acc}% · best ${best ?? "–"}`
          : `best ${best === null ? "–" : `${best} wpm`}`
      }
      onReset={() => {
        next(0);
        inputRef.current?.blur();
      }}
    >
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
        <p
          className="font-mono text-[13px] leading-relaxed tracking-wide"
          aria-hidden
        >
          {[...target].map((ch, i) => {
            const done = i < typed.length;
            const ok = done && typed[i] === ch;
            return (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: characters of a fixed string
                key={i}
                className={cn(
                  "whitespace-pre-wrap rounded-[2px]",
                  !done && "text-muted-foreground/60",
                  ok && "text-foreground",
                  done && !ok && "bg-rose-500/25 text-rose-500",
                  focused &&
                    !result &&
                    i === typed.length &&
                    "animate-pulse bg-foreground/25 text-foreground",
                )}
              >
                {ch}
              </span>
            );
          })}
        </p>
        <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.25em]">
          {result
            ? "tap or enter for the next line"
            : focused
              ? typed
                ? "keep going"
                : "start typing"
              : "tap to type"}
        </span>
      </div>
      <input
        ref={inputRef}
        value={typed}
        onChange={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPointerDown={() => {
          if (result) next();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && result) next();
        }}
        aria-label={`Typing sprint. Type: ${target}`}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        // 16px stops iOS zooming the page when the field takes focus
        className="absolute inset-0 h-full w-full cursor-text opacity-0 [font-size:16px]"
      />
    </Tile>
  );
}
