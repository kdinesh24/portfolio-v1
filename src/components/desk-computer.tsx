"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Echo } from "./arcade/echo";
import { Noughts } from "./arcade/noughts";
import { Pairs } from "./arcade/pairs";
import { Reflex } from "./arcade/reflex";
import { Sprint } from "./arcade/sprint";
import { ArcadeExit } from "./arcade/tile";
import { Trail } from "./arcade/trail";

/**
 * Fig 1 — an early all-in-one desktop computer, drawn head-on, with a keyboard
 * on a coiled cable. Its screen is a tiny arcade: pick a game with the mouse
 * or the number keys and play it right there. Your own keyboard lights up the
 * drawn one, and anything you type at the menu lands on the prompt line.
 */

const GAMES = [
  { id: "reflex", name: "Reflex", kind: "reaction", Game: Reflex },
  { id: "pairs", name: "Pairs", kind: "memory", Game: Pairs },
  { id: "trail", name: "Trail", kind: "steering", Game: Trail },
  { id: "sprint", name: "Sprint", kind: "typing", Game: Sprint },
  { id: "echo", name: "Echo", kind: "sequence", Game: Echo },
  { id: "noughts", name: "Noughts", kind: "vs cpu", Game: Noughts },
];

// ------------------------------------------------------------------ drawing

const VW = 400;
const VH = 438;
/** The tube, in viewBox units — the HTML screen is laid exactly over it */
const SCREEN = { x: 66, y: 36, w: 268, h: 201 };

const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(3)}%`;

// ---- keyboard: a slab seen from slightly above, so rows narrow towards the back

const ROWS: [string, number, string][][] = [
  [
    ...[
      "Backquote",
      "Digit1",
      "Digit2",
      "Digit3",
      "Digit4",
      "Digit5",
      "Digit6",
      "Digit7",
      "Digit8",
      "Digit9",
      "Digit0",
      "Minus",
      "Equal",
    ].map((c): [string, number, string] => [
      c,
      1,
      c.startsWith("Digit")
        ? c.slice(5)
        : c === "Minus"
          ? "-"
          : c === "Equal"
            ? "="
            : "`",
    ]),
    ["Backspace", 1.5, "del"],
  ],
  [
    ["Tab", 1.5, "tab"],
    ...[..."QWERTYUIOP"].map((c): [string, number, string] => [
      `Key${c}`,
      1,
      c.toLowerCase(),
    ]),
    ["BracketLeft", 1, "["],
    ["BracketRight", 1, "]"],
    ["Backslash", 1, "\\"],
  ],
  [
    ["CapsLock", 1.75, "caps"],
    ...[..."ASDFGHJKL"].map((c): [string, number, string] => [
      `Key${c}`,
      1,
      c.toLowerCase(),
    ]),
    ["Semicolon", 1, ";"],
    ["Quote", 1, "'"],
    ["Enter", 1.75, "return"],
  ],
  [
    ["ShiftLeft", 2.25, "shift"],
    ...[..."ZXCVBNM"].map((c): [string, number, string] => [
      `Key${c}`,
      1,
      c.toLowerCase(),
    ]),
    ["Comma", 1, ","],
    ["Period", 1, "."],
    ["Slash", 1, "/"],
    ["ShiftRight", 2.25, "shift"],
  ],
  [
    ["ControlLeft", 1.25, "ctrl"],
    ["AltLeft", 1.25, "opt"],
    ["MetaLeft", 1.5, "cmd"],
    ["Space", 6.5, "space"],
    ["MetaRight", 1.5, "cmd"],
    ["AltRight", 1.25, "opt"],
    ["ControlRight", 1.25, "ctrl"],
  ],
];

const KB = { top: 360, bottom: 420, tl: 78, tr: 322, bl: 46, br: 354, lip: 8 };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type KeyDef = { code: string; label: string; points: string };
const KEYS: KeyDef[] = [];
ROWS.forEach((row, r) => {
  const v0 = 0.09 + r * 0.168;
  const v1 = v0 + 0.142;
  const at = (u: number, v: number) => {
    const left = lerp(KB.tl, KB.bl, v) + 9;
    const right = lerp(KB.tr, KB.br, v) - 9;
    return [
      left + ((right - left) * u) / 14.5,
      lerp(KB.top, KB.bottom, v),
    ] as const;
  };
  let u = 0;
  for (const [code, w, label] of row) {
    const g = 0.09;
    const p = [
      at(u + g / 2, v0),
      at(u + w - g / 2, v0),
      at(u + w - g / 2, v1),
      at(u + g / 2, v1),
    ];
    KEYS.push({
      code,
      label,
      points: p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "),
    });
    u += w;
  }
});
const KEY_LABEL = new Map(KEYS.map((k) => [k.code, k.label]));

/** A coiled lead from the socket under the case to the back of the keyboard */
const CABLE = (() => {
  const x0 = 236;
  const x1 = 292;
  const y = 336;
  const turns = 11;
  const steps = turns * 16;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const th = t * turns * Math.PI * 2 + Math.PI;
    pts.push(
      `${(lerp(x0, x1, t) + Math.cos(th) * 3.2).toFixed(1)} ${(y + Math.sin(th) * 5.5).toFixed(1)}`,
    );
  }
  return {
    coil: `M${pts.join(" L")}`,
    lead1: `M222 316 C222 328 224 336 ${x0 - 3.2} ${y}`,
    lead2: `M${x1 - 3.2} ${y} C306 336 308 346 308 ${KB.top}`,
  };
})();

const MAX_CHARS = 48;
const VISIBLE_CHARS = 18;

// ------------------------------------------------------------------ component

type Props = {
  /** Typing this word at the menu calls `onSecret` */
  secret?: string;
  onSecret?: () => void;
  /** Stop listening to the keyboard (e.g. while an overlay is running) */
  disabled?: boolean;
  className?: string;
};

export function DeskComputer({
  secret = "snap",
  onSecret,
  disabled = false,
  className,
}: Props) {
  const rootRef = React.useRef<HTMLElement>(null);
  const [on, setOn] = React.useState(true);
  const [game, setGame] = React.useState<string | null>(null);
  const [sel, setSel] = React.useState(0);
  const [text, setText] = React.useState("");
  const textRef = React.useRef("");
  const [lastKey, setLastKey] = React.useState<string | null>(null);
  const [pressed, setPressed] = React.useState<Set<string>>(new Set());
  const inViewRef = React.useRef(false);
  const armedRef = React.useRef(false);
  const lastTypedRef = React.useRef(-1e9);
  const timers = React.useRef(new Map<string, number>());
  const onSecretRef = React.useRef(onSecret);
  React.useEffect(() => {
    onSecretRef.current = onSecret;
  }, [onSecret]);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        inViewRef.current = e.isIntersecting;
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  React.useEffect(() => {
    const map = timers.current;
    return () => {
      for (const id of map.values()) window.clearTimeout(id);
      map.clear();
    };
  }, []);

  const exit = React.useCallback(() => setGame(null), []);

  /** Feed one key into the menu's prompt line */
  const type = React.useCallback(
    (code: string, char: string | null) => {
      if (!on || game) return;
      if (char && /^[1-6]$/.test(char)) {
        setGame(GAMES[Number(char) - 1].id);
        return;
      }
      const prev = textRef.current;
      let next = prev;
      if (code === "Backspace") next = prev.slice(0, -1);
      else if (code === "Enter") next = "";
      else if (char) next = (prev + char).slice(-MAX_CHARS);
      textRef.current = next;
      setText(next);
      if (char && secret && next.toLowerCase().endsWith(secret.toLowerCase())) {
        // let the last key land on screen before everything falls apart
        window.setTimeout(() => onSecretRef.current?.(), 220);
      }
    },
    [on, game, secret],
  );

  // physical keyboard
  React.useEffect(() => {
    if (disabled) return;
    const down = (e: KeyboardEvent) => {
      if (!inViewRef.current || e.metaKey || e.ctrlKey || e.altKey) return;
      const root = rootRef.current;
      const active = document.activeElement;
      const inside = !!active && !!root && root.contains(active);
      // don't react to keys aimed at a link or field elsewhere on the page
      if (active && active !== document.body && !inside) return;
      if (e.code === "Escape" && game) {
        setGame(null);
        return;
      }
      // the menu works like an old boot list: arrows to move, Enter to open
      if (!game && on && (armedRef.current || inside)) {
        const step = e.code === "ArrowDown" ? 1 : e.code === "ArrowUp" ? -1 : 0;
        if (step) {
          e.preventDefault();
          setSel((v) => (v + step + GAMES.length) % GAMES.length);
          return;
        }
        if (e.code === "Enter" && !textRef.current) {
          e.preventDefault();
          setLastKey("return");
          setGame(GAMES[sel].id);
          return;
        }
      }
      if (!KEY_LABEL.has(e.code)) return;
      // the drawn keyboard always follows along…
      setLastKey(KEY_LABEL.get(e.code) ?? e.key);
      setPressed((p) => new Set(p).add(e.code));
      // …but only the menu's prompt takes the text; games handle their own keys
      if (game) return;
      const armed =
        armedRef.current ||
        inside ||
        performance.now() - lastTypedRef.current < 5000;
      // Space / Backspace only count while pointing at the machine or
      // mid-sentence, so the page still scrolls normally otherwise
      if ((e.code === "Space" || e.code === "Backspace") && !armed) return;
      // let Space / Enter press a focused menu button as usual
      if (
        active instanceof HTMLButtonElement &&
        (e.code === "Space" || e.code === "Enter")
      )
        return;
      if (["Space", "Backspace", "Quote", "Slash"].includes(e.code)) {
        e.preventDefault();
      }
      // a number opens a game — keep that keystroke out of the game itself
      if (/^[1-6]$/.test(e.key)) e.preventDefault();
      lastTypedRef.current = performance.now();
      if (e.repeat && e.code !== "Backspace") return;
      type(e.code, e.key.length === 1 ? e.key : null);
    };
    const up = (e: KeyboardEvent) => {
      setPressed((p) => {
        if (!p.has(e.code)) return p;
        const n = new Set(p);
        n.delete(e.code);
        return n;
      });
    };
    const blur = () => setPressed(new Set());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [disabled, type, game, on, sel]);

  // clicking a drawn keycap
  const tap = (k: KeyDef) => {
    const prev = timers.current.get(k.code);
    if (prev !== undefined) window.clearTimeout(prev);
    setPressed((p) => new Set(p).add(k.code));
    timers.current.set(
      k.code,
      window.setTimeout(() => {
        setPressed((p) => {
          const n = new Set(p);
          n.delete(k.code);
          return n;
        });
        timers.current.delete(k.code);
      }, 130),
    );
    setLastKey(k.label);
    type(
      k.code,
      k.code === "Space" ? " " : k.label.length === 1 ? k.label : null,
    );
  };

  const Active = GAMES.find((g) => g.id === game);
  const shown = text.slice(-VISIBLE_CHARS);

  return (
    <figure
      ref={rootRef}
      aria-label="A desk computer with a small arcade on its screen"
      onPointerEnter={() => {
        armedRef.current = true;
      }}
      onPointerLeave={() => {
        armedRef.current = false;
      }}
      className={cn(
        "w-full select-none",
        // drawing tokens
        "[--ink:rgba(0,0,0,0.42)] [--ink-soft:rgba(0,0,0,0.16)] [--case:#f7f7f7] [--case-2:#ececec] [--recess:#e3e3e3] [--key:#ffffff] [--key-down:#d4d4d4]",
        "dark:[--ink:rgba(255,255,255,0.3)] dark:[--ink-soft:rgba(255,255,255,0.13)] dark:[--case:#151515] dark:[--case-2:#111111] dark:[--recess:#0c0c0c] dark:[--key:#1c1c1c] dark:[--key-down:#3a3a3a]",
        className,
      )}
    >
      <div className="relative" style={{ aspectRatio: `${VW} / ${VH}` }}>
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          className="absolute inset-0 h-full w-full"
          fill="none"
          stroke="var(--ink)"
          strokeWidth={1}
          strokeLinejoin="round"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {/* ---- case: a compact square box, tube up top, slim chin below */}
          <rect
            x={34}
            y={8}
            width={332}
            height={308}
            rx={18}
            fill="var(--case)"
          />
          {/* bezel, stepped in twice like moulded plastic */}
          <rect
            x={50}
            y={18}
            width={300}
            height={238}
            rx={16}
            fill="var(--case-2)"
          />
          <rect
            x={SCREEN.x - 7}
            y={SCREEN.y - 7}
            width={SCREEN.w + 14}
            height={SCREEN.h + 14}
            rx={18}
            fill="var(--recess)"
            stroke="var(--ink-soft)"
          />
          <rect
            x={SCREEN.x - 2}
            y={SCREEN.y - 2}
            width={SCREEN.w + 4}
            height={SCREEN.h + 4}
            rx={14}
            fill="#050505"
          />
          {/* chin: vents, lamp, nameplate, disk slot */}
          <path d="M35 266H365" stroke="var(--ink-soft)" />
          <g stroke="var(--ink-soft)">
            {Array.from({ length: 8 }, (_, i) => (
              <path
                // biome-ignore lint/suspicious/noArrayIndexKey: static decoration
                key={i}
                d={`M${58 + i * 5} 276V295`}
              />
            ))}
          </g>
          <circle
            cx={60}
            cy={304}
            r={2.2}
            stroke="none"
            fill={on ? "#86efac" : "var(--ink-soft)"}
            className="transition-colors duration-300"
          />
          <text
            x={72}
            y={307}
            stroke="none"
            fill="var(--ink)"
            fontSize={8}
            letterSpacing={2}
            style={{ fontFamily: "var(--font-geist-mono), monospace" }}
          >
            DK-128
          </text>
          <rect
            x={176}
            y={280}
            width={124}
            height={10}
            rx={5}
            fill="var(--recess)"
          />
          <path d="M194 296h88" stroke="var(--ink-soft)" />
          <rect
            x={214}
            y={308}
            width={16}
            height={8}
            rx={2}
            fill="var(--recess)"
          />
          {/* feet */}
          <path d="M62 316v4h40v-4M298 316v4h40v-4" />

          {/* ---- cable */}
          <path d={CABLE.lead1} strokeWidth={1.4} />
          <path d={CABLE.coil} strokeWidth={0.9} />
          <path d={CABLE.lead2} strokeWidth={1.4} />

          {/* ---- keyboard */}
          <path
            d={`M${KB.tl} ${KB.top}H${KB.tr}L${KB.br} ${KB.bottom}V${KB.bottom + KB.lip}H${KB.bl}V${KB.bottom}Z`}
            fill="var(--case-2)"
          />
          <path
            d={`M${KB.tl} ${KB.top}H${KB.tr}L${KB.br} ${KB.bottom}H${KB.bl}Z`}
            fill="var(--case)"
          />
          {KEYS.map((k) => (
            <polygon
              key={k.code}
              points={k.points}
              strokeWidth={0.7}
              fill={pressed.has(k.code) ? "var(--key-down)" : "var(--key)"}
              className="cursor-pointer transition-[fill] duration-75"
              style={{ pointerEvents: "all" }}
              onPointerDown={(e) => {
                e.preventDefault();
                tap(k);
              }}
            />
          ))}
        </svg>

        {/* ---- the screen: always a dark tube, whatever the page theme */}
        <div
          data-screen
          className="dark absolute overflow-hidden rounded-[4.2%/5.6%] bg-[#0b0b0b]"
          style={{
            left: pct(SCREEN.x, VW),
            top: pct(SCREEN.y, VH),
            width: pct(SCREEN.w, VW),
            height: pct(SCREEN.h, VH),
          }}
        >
          <div
            className={cn(
              "absolute inset-0 select-none bg-[radial-gradient(120%_100%_at_50%_35%,#262626_0%,#131313_60%,#0a0a0a_100%)] text-foreground transition-opacity duration-300",
              !on && "pointer-events-none opacity-0",
            )}
            inert={!on}
          >
            {Active ? (
              <ArcadeExit.Provider value={exit}>
                <Active.Game key={Active.id} no="" />
              </ArcadeExit.Provider>
            ) : (
              <div className="flex h-full flex-col px-2 pt-1.5 pb-1 font-mono">
                <div className="flex items-baseline justify-between px-1 text-[8px] text-muted-foreground uppercase tracking-[0.3em]">
                  <span>Select a game</span>
                  <span>↑↓ ⏎</span>
                </div>
                <ul className="my-auto flex flex-col">
                  {GAMES.map((g, i) => (
                    <li key={g.id}>
                      <button
                        type="button"
                        onClick={() => setGame(g.id)}
                        onPointerEnter={() => setSel(i)}
                        onFocus={() => setSel(i)}
                        className={cn(
                          "flex w-full items-baseline gap-2 rounded-[3px] px-1.5 py-[2px] text-left text-[9px] leading-[13px] uppercase tracking-widest outline-none",
                          i === sel
                            ? "bg-foreground text-background"
                            : "text-foreground/85",
                        )}
                      >
                        <span className="opacity-60">{i + 1}</span>
                        <span>{g.name}</span>
                        <span
                          aria-hidden="true"
                          className="mb-[3px] flex-1 self-end border-current border-b border-dotted opacity-30"
                        />
                        <span className="text-[8px] opacity-60">{g.kind}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="flex items-center whitespace-pre px-1 text-[8px] tracking-wider">
                  <span
                    className={
                      text ? "text-foreground" : "text-muted-foreground"
                    }
                  >
                    {text ? `> ${shown}` : `> or type ${secret}`}
                  </span>
                  <span className="ml-0.5 inline-block h-2 w-1 animate-pulse bg-foreground/80" />
                </p>
              </div>
            )}
          </div>
          {/* scanlines + glass */}
          <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0_2px,rgba(0,0,0,0.16)_2px_3px)]" />
          <div className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_18px_rgba(0,0,0,0.75)]" />
        </div>

        {/* power button */}
        <button
          type="button"
          onClick={() => setOn((v) => !v)}
          aria-label={on ? "Switch the computer off" : "Switch the computer on"}
          aria-pressed={on}
          className="absolute aspect-square rounded-full border border-[var(--ink)] bg-[var(--recess)] outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
          style={{
            left: pct(324, VW),
            top: pct(282, VH),
            width: pct(20, VW),
          }}
        >
          <span
            className={cn(
              "absolute inset-[32%] rounded-full transition-colors",
              on ? "bg-foreground/70" : "bg-foreground/15",
            )}
          />
        </button>
      </div>

      <figcaption className="mt-3 flex justify-between gap-4 font-mono text-[10px] tracking-widest">
        <span className="text-muted-foreground uppercase">Fig 1</span>
        <span className="whitespace-nowrap text-foreground/70">
          {on ? "on" : "off"} · {Active ? Active.name.toLowerCase() : "menu"} ·
          key {lastKey ?? "–"}
        </span>
      </figcaption>
    </figure>
  );
}
