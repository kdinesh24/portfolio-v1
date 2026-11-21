"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Prompt, Tile, useAutoFocus, useBest } from "./tile";

const N = 13;
type Pt = { x: number; y: number };
type Phase = "idle" | "run" | "over";

const KEY_DIRS: Record<string, Pt> = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

const START: Pt[] = [
  { x: 6, y: 6 },
  { x: 5, y: 6 },
  { x: 4, y: 6 },
];

/** Keeps the prompt readable over the dots underneath */
const WASH = "bg-background/70 dark:bg-black/60";

function randomFood(snake: Pt[]): Pt {
  for (;;) {
    const p = {
      x: Math.floor(Math.random() * N),
      y: Math.floor(Math.random() * N),
    };
    if (!snake.some((s) => s.x === p.x && s.y === p.y)) return p;
  }
}

/** Steer a growing line of dots around the grid without hitting anything */
export function Trail({ no }: { no: string }) {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [snake, setSnake] = React.useState<Pt[]>(START);
  const [food, setFood] = React.useState<Pt>({ x: 9, y: 6 });
  const [best, submit] = useBest("trail", "max");
  const state = React.useRef({
    snake: START,
    food: { x: 9, y: 6 },
    dir: { x: 1, y: 0 },
    queue: [] as Pt[],
  });
  const timer = React.useRef<number | null>(null);
  const areaRef = React.useRef<HTMLDivElement>(null);
  useAutoFocus(areaRef);

  const stop = React.useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);
  React.useEffect(() => stop, [stop]);

  const tick = React.useCallback(() => {
    const s = state.current;
    const turn = s.queue.shift();
    if (turn && !(turn.x === -s.dir.x && turn.y === -s.dir.y)) s.dir = turn;
    const head = { x: s.snake[0].x + s.dir.x, y: s.snake[0].y + s.dir.y };
    const ate = head.x === s.food.x && head.y === s.food.y;
    const body = ate ? s.snake : s.snake.slice(0, -1);
    const dead =
      head.x < 0 ||
      head.y < 0 ||
      head.x >= N ||
      head.y >= N ||
      body.some((p) => p.x === head.x && p.y === head.y);
    if (dead) {
      submit(s.snake.length - START.length);
      setPhase("over");
      return;
    }
    s.snake = [head, ...body];
    if (ate) {
      s.food = randomFood(s.snake);
      setFood(s.food);
    }
    setSnake(s.snake);
    timer.current = window.setTimeout(
      tick,
      Math.max(70, 150 - (s.snake.length - START.length) * 4),
    );
  }, [submit]);

  const start = React.useCallback(
    (dir?: Pt) => {
      stop();
      const food0 = randomFood(START);
      state.current = {
        snake: START,
        food: food0,
        dir: dir && dir.x !== -1 ? dir : { x: 1, y: 0 },
        queue: [],
      };
      setSnake(START);
      setFood(food0);
      setPhase("run");
      timer.current = window.setTimeout(tick, 220);
    },
    [stop, tick],
  );

  const reset = () => {
    stop();
    state.current.snake = START;
    setSnake(START);
    setPhase("idle");
  };

  const steer = (dir: Pt) => {
    if (phase !== "run") {
      start(dir);
      return;
    }
    const q = state.current.queue;
    if (q.length < 2) q.push(dir);
  };

  const score = snake.length - START.length;
  const cells = new Map<number, "head" | "body">();
  snake.forEach((p, i) => {
    cells.set(p.y * N + p.x, i === 0 ? "head" : "body");
  });
  const foodIdx = food.y * N + food.x;

  return (
    <Tile
      no={no}
      title="Trail"
      status={`${phase === "over" ? "ended at" : "length"} ${score} · best ${best ?? "–"}`}
      onReset={reset}
    >
      <div
        ref={areaRef}
        role="application"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a game surface that has to take arrow keys
        tabIndex={0}
        aria-label="Trail. Arrow keys or WASD to steer, or tap where you want to go."
        onKeyDown={(e) => {
          const dir = KEY_DIRS[e.code];
          if (dir) {
            e.preventDefault();
            steer(dir);
          } else if (
            (e.code === "Enter" || e.code === "Space") &&
            phase !== "run"
          ) {
            e.preventDefault();
            start();
          }
        }}
        onPointerDown={(e) => {
          const el = areaRef.current;
          if (!el) return;
          el.focus({ preventScroll: true });
          if (phase !== "run") {
            start();
            return;
          }
          // steer towards where you tapped, relative to the head
          const grid = el.firstElementChild?.getBoundingClientRect();
          if (!grid) return;
          const cx = ((e.clientX - grid.left) / grid.width) * N;
          const cy = ((e.clientY - grid.top) / grid.height) * N;
          const head = state.current.snake[0];
          const dx = cx - (head.x + 0.5);
          const dy = cy - (head.y + 0.5);
          const d = state.current.dir;
          // prefer a turn (the axis we're not already moving along)
          if (d.x !== 0) steer({ x: 0, y: dy < 0 ? -1 : 1 });
          else steer({ x: dx < 0 ? -1 : 1, y: 0 });
        }}
        className="absolute inset-0 flex touch-none select-none items-center justify-center p-2 outline-none"
      >
        <div
          className={cn(
            "grid aspect-square h-full transition-opacity",
            phase !== "run" && "opacity-25",
          )}
          style={{ gridTemplateColumns: `repeat(${N}, 1fr)` }}
        >
          {Array.from({ length: N * N }, (_, i) => {
            const kind = cells.get(i);
            return (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed grid
                key={i}
                className="flex items-center justify-center"
              >
                <span
                  className={cn(
                    "rounded-full",
                    kind === "head"
                      ? "size-[72%] bg-sky-500 dark:bg-sky-300"
                      : kind === "body"
                        ? "size-[62%] bg-foreground"
                        : i === foodIdx
                          ? "size-[62%] bg-rose-500"
                          : "size-[22%] bg-foreground/20",
                  )}
                />
              </span>
            );
          })}
        </div>
        {phase === "idle" && (
          <Prompt className={WASH} sub="arrows / WASD, or tap to turn">
            Tap to play
          </Prompt>
        )}
        {phase === "over" && (
          <Prompt className={WASH} sub="tap to go again">
            Length {score}
          </Prompt>
        )}
      </div>
    </Tile>
  );
}
