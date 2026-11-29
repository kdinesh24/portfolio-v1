"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Fig 1 — an early all-in-one desktop computer, drawn head-on, with a keyboard
 * on a coiled cable. It boots when the page loads (and whenever you switch it
 * back on) into a small desktop with a handful of wallpapers to pick from.
 * Your own keyboard lights up the drawn one, and what you type shows on screen.
 */

const WALLPAPERS = [
  { id: "helmet", name: "Helmet", src: "/wallpapers/wallpaper-1.jpg" },
  { id: "imperator", name: "Imperator", src: "/wallpapers/wallpaper-2.jpg" },
  { id: "harbour", name: "Harbour", src: "/wallpapers/wallpaper-3.jpg" },
  { id: "olympus", name: "Olympus", src: "/wallpapers/wallpaper-4.jpg" },
];
const WALLPAPER_KEY = "desk:wallpaper";
/** How long the boot sequence runs before the desktop appears */
const BOOT_MS = 2100;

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
  const [booting, setBooting] = React.useState(true);
  /** Bumped on every power-on so the boot animation replays */
  const [bootId, setBootId] = React.useState(0);
  const [wall, setWall] = React.useState(0);
  const [clock, setClock] = React.useState("");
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

  // boot → desktop
  React.useEffect(() => {
    if (!on) return;
    void bootId;
    setBooting(true);
    const id = window.setTimeout(() => setBooting(false), BOOT_MS);
    return () => window.clearTimeout(id);
  }, [on, bootId]);

  // remember the chosen wallpaper
  React.useEffect(() => {
    try {
      const i = WALLPAPERS.findIndex(
        (w) => w.id === localStorage.getItem(WALLPAPER_KEY),
      );
      if (i >= 0) setWall(i);
    } catch {
      /* private mode */
    }
  }, []);
  const pickWall = React.useCallback(
    (next: number | ((v: number) => number)) => {
      setWall((prev) => {
        const raw = typeof next === "function" ? next(prev) : next;
        const i = (raw + WALLPAPERS.length) % WALLPAPERS.length;
        try {
          localStorage.setItem(WALLPAPER_KEY, WALLPAPERS[i].id);
        } catch {
          /* ignore */
        }
        return i;
      });
    },
    [],
  );

  // menu-bar clock
  React.useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }),
      );
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  const ready = on && !booting;

  /** Feed one key into the desktop's prompt */
  const type = React.useCallback(
    (code: string, char: string | null) => {
      if (!ready) return;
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
    [ready, secret],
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
      // ← / → flip through the wallpapers while pointing at the machine
      if (ready && (armedRef.current || inside)) {
        const step =
          e.code === "ArrowRight" ? 1 : e.code === "ArrowLeft" ? -1 : 0;
        if (step) {
          e.preventDefault();
          pickWall((v) => v + step);
          return;
        }
      }
      if (!KEY_LABEL.has(e.code)) return;
      // the drawn keyboard always follows along
      setLastKey(KEY_LABEL.get(e.code) ?? e.key);
      setPressed((p) => new Set(p).add(e.code));
      const armed =
        armedRef.current ||
        inside ||
        performance.now() - lastTypedRef.current < 5000;
      // Space / Backspace only count while pointing at the machine or
      // mid-sentence, so the page still scrolls normally otherwise
      if ((e.code === "Space" || e.code === "Backspace") && !armed) return;
      // let Space / Enter press a focused button as usual
      if (
        active instanceof HTMLButtonElement &&
        (e.code === "Space" || e.code === "Enter")
      )
        return;
      if (["Space", "Backspace", "Quote", "Slash"].includes(e.code)) {
        e.preventDefault();
      }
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
  }, [disabled, type, ready, pickWall]);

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

  const shown = text.slice(-VISIBLE_CHARS);

  return (
    <figure
      ref={rootRef}
      aria-label="A desk computer with a small desktop on its screen"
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
          {/* everything lit lives in here; switching off collapses it like a real tube */}
          <div
            key={bootId}
            className={cn(
              "absolute inset-0 select-none text-foreground",
              on
                ? "animate-[crt-on_520ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
                : "pointer-events-none animate-[crt-off_320ms_ease-in_both]",
            )}
            inert={!on}
          >
            {/* wallpapers, stacked so changing one is a cross-fade */}
            {WALLPAPERS.map((w, i) => (
              <div
                key={w.id}
                aria-hidden="true"
                className={cn(
                  "absolute inset-0 bg-center bg-cover transition-[opacity,transform] duration-700 ease-out",
                  i === wall ? "scale-100 opacity-100" : "scale-110 opacity-0",
                )}
                style={{ backgroundImage: `url(${w.src})` }}
              />
            ))}

            {/* desktop chrome */}
            <div
              className={cn(
                "absolute inset-0 flex flex-col font-mono transition-opacity duration-700",
                booting ? "opacity-0" : "opacity-100",
              )}
              inert={booting}
            >
              <div className="flex items-center justify-between bg-black/45 px-2 py-[3px] text-[8px] text-white/90 tracking-[0.2em] backdrop-blur-[2px]">
                <span>DK-128</span>
                <span className="text-white/60 uppercase">
                  {WALLPAPERS[wall].name}
                </span>
                <span className="tabular-nums">{clock}</span>
              </div>

              {text && (
                <p className="mx-auto mt-auto mb-1 flex max-w-[90%] items-center whitespace-pre rounded bg-black/55 px-1.5 py-0.5 text-[8px] text-white tracking-wider backdrop-blur-[2px]">
                  {`> ${shown}`}
                  <span className="ml-0.5 inline-block h-2 w-1 animate-pulse bg-white/80" />
                </p>
              )}

              {/* wallpaper switcher: two arrows and a row of position dots */}
              <div
                className={cn(
                  "mx-auto mb-1.5 flex items-center gap-1.5 rounded-full bg-black/50 px-1 py-0.5 text-white backdrop-blur-[2px]",
                  !text && "mt-auto",
                )}
              >
                <button
                  type="button"
                  onClick={() => pickWall((v) => v - 1)}
                  aria-label="Previous wallpaper"
                  className="flex size-4 items-center justify-center rounded-full text-[10px] leading-none opacity-70 outline-none transition hover:bg-white/15 hover:opacity-100 focus-visible:bg-white/20"
                >
                  ‹
                </button>
                <span className="flex items-center gap-1" aria-hidden="true">
                  {WALLPAPERS.map((w, i) => (
                    <span
                      key={w.id}
                      className={cn(
                        "h-1 rounded-full bg-white transition-all duration-300",
                        i === wall ? "w-2.5" : "w-1 opacity-40",
                      )}
                    />
                  ))}
                </span>
                <button
                  type="button"
                  onClick={() => pickWall((v) => v + 1)}
                  aria-label="Next wallpaper"
                  className="flex size-4 items-center justify-center rounded-full text-[10px] leading-none opacity-70 outline-none transition hover:bg-white/15 hover:opacity-100 focus-visible:bg-white/20"
                >
                  ›
                </button>
              </div>
            </div>

            {/* boot sequence, on top until the desktop is ready */}
            <div
              aria-hidden={!booting}
              className={cn(
                "absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#070707] font-mono transition-opacity duration-700",
                booting ? "opacity-100" : "pointer-events-none opacity-0",
              )}
            >
              <span className="animate-[boot-fade_500ms_ease-out_350ms_both] text-[11px] text-white tracking-[0.45em]">
                DK-128
              </span>
              <span className="h-px w-16 overflow-hidden bg-white/15">
                <span className="block h-full origin-left animate-[boot-bar_1300ms_cubic-bezier(0.65,0,0.35,1)_600ms_both] bg-white" />
              </span>
              <span className="animate-[boot-fade_400ms_ease-out_700ms_both] text-[7px] text-white/45 tracking-[0.3em]">
                STARTING UP
              </span>
            </div>
          </div>
          {/* scanlines + glass */}
          <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0_2px,rgba(0,0,0,0.16)_2px_3px)]" />
          <div className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_18px_rgba(0,0,0,0.75)]" />
        </div>

        {/* power button */}
        <button
          type="button"
          onClick={() => {
            if (!on) setBootId((v) => v + 1);
            setOn((v) => !v);
          }}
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
          {on ? (booting ? "booting" : "on") : "off"} · {WALLPAPERS[wall].id} ·
          key {lastKey ?? "–"}
        </span>
      </figcaption>
    </figure>
  );
}
