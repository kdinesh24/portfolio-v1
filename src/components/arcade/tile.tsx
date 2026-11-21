"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Leaves the current game and goes back to the menu */
export const ArcadeExit = React.createContext<() => void>(() => {});

/** The frame around a game: play area on top, one status bar underneath */
export function Tile({
  title,
  status,
  onReset,
  children,
}: {
  no?: string;
  title: string;
  status: React.ReactNode;
  onReset: () => void;
  children: React.ReactNode;
}) {
  const exit = React.useContext(ArcadeExit);
  const btn =
    "rounded uppercase text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground";
  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">{children}</div>
      <div className="flex items-center justify-between gap-2 border-border/60 border-t px-2.5 py-[3px] font-mono text-[8px] tracking-widest">
        <span data-status className="truncate text-muted-foreground">
          <span className="text-foreground/90 uppercase">{title}</span> ·{" "}
          {status}
        </span>
        <span className="flex shrink-0 gap-2.5">
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset"
            title="Reset"
            className={btn}
          >
            ↺
          </button>
          <button
            type="button"
            onClick={exit}
            aria-label="Menu"
            title="Back to the menu"
            className={btn}
          >
            Esc
          </button>
        </span>
      </div>
    </div>
  );
}

/** Centered prompt shown over an idle game */
export function Prompt({
  children,
  sub,
  className,
}: {
  children: React.ReactNode;
  sub?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center font-mono",
        className,
      )}
    >
      <span className="text-[11px] text-foreground uppercase tracking-[0.3em]">
        {children}
      </span>
      {sub && (
        <span className="px-4 text-[9px] text-muted-foreground tracking-widest">
          {sub}
        </span>
      )}
    </div>
  );
}

/** A personal best kept in localStorage */
export function useBest(key: string, better: "min" | "max") {
  const storageKey = `arcade:${key}`;
  const [best, setBest] = React.useState<number | null>(null);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const v = raw === null ? Number.NaN : Number(raw);
      if (Number.isFinite(v)) setBest(v);
    } catch {
      /* private mode */
    }
  }, [storageKey]);

  const submit = React.useCallback(
    (value: number) => {
      setBest((prev) => {
        const wins =
          prev === null || (better === "min" ? value < prev : value > prev);
        if (!wins) return prev;
        try {
          localStorage.setItem(storageKey, String(value));
        } catch {
          /* ignore */
        }
        return value;
      });
    },
    [better, storageKey],
  );

  return [best, submit] as const;
}

/** Give a game the keyboard as soon as it opens (desktop only, so phones don't pop a keyboard) */
export function useAutoFocus<T extends HTMLElement>(
  ref: React.RefObject<T | null>,
) {
  React.useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) {
      ref.current?.focus({ preventScroll: true });
    }
  }, [ref]);
}
