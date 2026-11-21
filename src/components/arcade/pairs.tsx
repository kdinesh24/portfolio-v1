"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Tile, useBest } from "./tile";

/** Eight 3×3 dot glyphs, as bitmasks read left→right, top→bottom */
const GLYPHS = [
  0b010111010, 0b101010101, 0b111101111, 0b100010001, 0b000111000, 0b101000101,
  0b111010010, 0b100100111,
];

function shuffled() {
  const deck = GLYPHS.flatMap((_, i) => [i, i]);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function Glyph({ mask }: { mask: number }) {
  return (
    <span className="grid grid-cols-3 gap-[2px]">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed 3×3 grid
          key={i}
          className={cn(
            "size-[3px] rounded-full",
            mask & (1 << (8 - i)) ? "bg-current" : "bg-current opacity-15",
          )}
        />
      ))}
    </span>
  );
}

/** Find the matching pairs in as few moves as you can */
export function Pairs({ no }: { no: string }) {
  // start unshuffled so server and client render the same thing
  const [deck, setDeck] = React.useState<number[]>(() =>
    GLYPHS.flatMap((_, i) => [i, i]),
  );
  const [open, setOpen] = React.useState<number[]>([]);
  const [matched, setMatched] = React.useState<Set<number>>(new Set());
  const [moves, setMoves] = React.useState(0);
  const [best, submit] = useBest("pairs", "min");
  const timer = React.useRef<number | null>(null);

  const reset = React.useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setDeck(shuffled());
    setOpen([]);
    setMatched(new Set());
    setMoves(0);
  }, []);

  React.useEffect(() => {
    reset();
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [reset]);

  const done = matched.size === deck.length;

  const flip = (i: number) => {
    if (done) {
      reset();
      return;
    }
    if (open.length === 2 || open.includes(i) || matched.has(i)) return;
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    const n = moves + 1;
    setMoves(n);
    const [a, b] = next;
    if (deck[a] === deck[b]) {
      const m = new Set(matched).add(a).add(b);
      setMatched(m);
      setOpen([]);
      if (m.size === deck.length) submit(n);
    } else {
      timer.current = window.setTimeout(() => setOpen([]), 650);
    }
  };

  return (
    <Tile
      no={no}
      title="Pairs"
      status={
        done
          ? `done in ${moves} · best ${best ?? moves}`
          : `moves ${moves} · best ${best ?? "–"}`
      }
      onReset={reset}
    >
      <div className="absolute inset-0 grid grid-cols-4 grid-rows-4 gap-1 p-2">
        {deck.map((g, i) => {
          const up = open.includes(i) || matched.has(i);
          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: position is the card's identity
              key={i}
              type="button"
              onClick={() => flip(i)}
              aria-label={
                up
                  ? `Card ${i + 1}, glyph ${g + 1}`
                  : `Card ${i + 1}, face down`
              }
              className={cn(
                "flex touch-manipulation items-center justify-center rounded-md border outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring",
                up
                  ? "border-border bg-background text-foreground"
                  : "border-border/60 bg-muted/60 text-transparent hover:border-foreground/30 dark:bg-white/[0.04]",
                matched.has(i) && "text-sky-600 dark:text-sky-300",
              )}
            >
              {up ? (
                <Glyph mask={GLYPHS[g]} />
              ) : (
                <span className="size-1 rounded-full bg-foreground/20" />
              )}
            </button>
          );
        })}
      </div>
    </Tile>
  );
}
