"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Tile } from "./tile";

type Cell = "x" | "o" | null;
const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function winner(b: Cell[]) {
  for (const l of LINES) {
    const [a, c, d] = l;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a], line: l };
  }
  return null;
}

/** Score a position for "o" (the machine) with plain minimax */
function minimax(b: Cell[], turn: "x" | "o", depth: number): number {
  const w = winner(b);
  if (w) return w.who === "o" ? 10 - depth : depth - 10;
  if (b.every(Boolean)) return 0;
  let bestScore = turn === "o" ? -99 : 99;
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = turn;
    const s = minimax(b, turn === "o" ? "x" : "o", depth + 1);
    b[i] = null;
    bestScore = turn === "o" ? Math.max(bestScore, s) : Math.min(bestScore, s);
  }
  return bestScore;
}

function machineMove(b: Cell[]) {
  const free = b.flatMap((c, i) => (c ? [] : [i]));
  // it slips now and then, otherwise every game would be a draw
  if (Math.random() < 0.28)
    return free[Math.floor(Math.random() * free.length)];
  let best = free[0];
  let bestScore = -99;
  for (const i of free) {
    b[i] = "o";
    const s = minimax(b, "x", 0);
    b[i] = null;
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  }
  return best;
}

/** Three in a row against the machine */
export function Noughts({ no }: { no: string }) {
  const [board, setBoard] = React.useState<Cell[]>(() => Array(9).fill(null));
  const [thinking, setThinking] = React.useState(false);
  const [tally, setTally] = React.useState({ w: 0, d: 0, l: 0 });
  const timer = React.useRef<number | null>(null);

  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const result = winner(board);
  const full = board.every(Boolean);
  const over = !!result || full;

  const clearBoard = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    setThinking(false);
    setBoard(Array(9).fill(null));
  };

  const finish = (b: Cell[]) => {
    const w = winner(b);
    if (w) {
      setTally((t) =>
        w.who === "x" ? { ...t, w: t.w + 1 } : { ...t, l: t.l + 1 },
      );
      return true;
    }
    if (b.every(Boolean)) {
      setTally((t) => ({ ...t, d: t.d + 1 }));
      return true;
    }
    return false;
  };

  const play = (i: number) => {
    if (over) {
      clearBoard();
      return;
    }
    if (thinking || board[i]) return;
    const b = [...board];
    b[i] = "x";
    setBoard(b);
    if (finish(b)) return;
    setThinking(true);
    timer.current = window.setTimeout(() => {
      const c = [...b];
      c[machineMove(c)] = "o";
      setBoard(c);
      setThinking(false);
      finish(c);
    }, 380);
  };

  const status = result
    ? result.who === "x"
      ? "you win · tap for another"
      : "machine wins · tap again"
    : full
      ? "draw · tap for another"
      : `w ${tally.w} · d ${tally.d} · l ${tally.l}`;

  return (
    <Tile
      no={no}
      title="Noughts"
      status={status}
      onReset={() => {
        clearBoard();
        setTally({ w: 0, d: 0, l: 0 });
      }}
    >
      <div className="absolute inset-0 flex items-center justify-center p-3">
        <div className="grid aspect-square h-full grid-cols-3 grid-rows-3">
          {board.map((c, i) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed 3×3 board
              key={i}
              type="button"
              onClick={() => play(i)}
              aria-label={`Square ${i + 1}${c ? `, ${c}` : ", empty"}`}
              className={cn(
                "flex touch-manipulation items-center justify-center border-border outline-none transition-colors focus-visible:bg-foreground/10",
                i % 3 !== 2 && "border-r",
                i < 6 && "border-b",
                !c && !over && "hover:bg-foreground/[0.06]",
                result?.line.includes(i)
                  ? result.who === "x"
                    ? "text-sky-600 dark:text-sky-300"
                    : "text-rose-500"
                  : over
                    ? "text-foreground/35"
                    : "text-foreground",
              )}
            >
              {/* biome-ignore lint/a11y/noSvgWithoutTitle: decorative, the button carries the label */}
              <svg
                viewBox="0 0 24 24"
                className="size-[52%]"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                aria-hidden
              >
                {c === "x" && <path d="M5 5l14 14M19 5L5 19" />}
                {c === "o" && <circle cx={12} cy={12} r={7.5} />}
              </svg>
            </button>
          ))}
        </div>
      </div>
    </Tile>
  );
}
