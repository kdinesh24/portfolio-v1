"use client";

import { AnimatePresence, motion } from "framer-motion";
import * as React from "react";
import { cn } from "@/lib/utils";

interface ContributionDay {
  color: string;
  contributionCount: number;
  contributionLevel:
    | "NONE"
    | "FIRST_QUARTILE"
    | "SECOND_QUARTILE"
    | "THIRD_QUARTILE"
    | "FOURTH_QUARTILE";
  date: string;
}

interface GithubContributionData {
  contributions: ContributionDay[][];
  totalContributions: number;
}

/** Shape returned by https://github-contributions-api.jogruber.de/v4/:user?y=last */
interface JogruberResponse {
  total: Record<string, number>;
  contributions: { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }[];
}

const LEVELS: ContributionDay["contributionLevel"][] = [
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
];

/** Group the flat day list into Sunday-first week columns. */
function toContributionData(res: JogruberResponse): GithubContributionData {
  const days = [...res.contributions].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const weeks: ContributionDay[][] = [];
  let week: ContributionDay[] = [];
  for (const d of days) {
    const dow = new Date(`${d.date}T00:00:00Z`).getUTCDay();
    if (dow === 0 && week.length > 0) {
      weeks.push(week);
      week = [];
    }
    // Pad the first partial week so every column lines up Sunday → Saturday.
    if (weeks.length === 0 && week.length === 0) {
      for (let i = 0; i < dow; i++) {
        week.push({
          date: `pad-${i}`,
          contributionCount: -1,
          contributionLevel: "NONE",
          color: "",
        });
      }
    }
    week.push({
      date: d.date,
      contributionCount: d.count,
      contributionLevel: LEVELS[d.level] ?? "NONE",
      color: "",
    });
  }
  if (week.length > 0) weeks.push(week);
  const totalContributions = Object.values(res.total ?? {}).reduce(
    (sum, n) => sum + n,
    0,
  );
  return { contributions: weeks, totalContributions };
}

interface GithubCalendarProps {
  username: string;
  variant?: "default" | "city-lights" | "minimal";
  shape?: "square" | "rounded" | "circle" | "squircle";
  glowIntensity?: number;
  className?: string;
  showTotal?: boolean;
  colorSchema?: "green" | "blue" | "purple" | "orange" | "gray";
  /** Stretch week columns to fill the container width (e.g. match a keyboard track). */
  fullWidth?: boolean;
}

// Color schemas for custom styling
const colorSchemas = {
  /** Dark: mono graph — empty days use a faint tile; peaks read white */
  gray: {
    level0: "bg-zinc-100 dark:bg-white/[0.06]",
    level1: "bg-zinc-300 dark:bg-zinc-800/90",
    level2: "bg-zinc-400 dark:bg-zinc-600",
    level3: "bg-zinc-500 dark:bg-zinc-400",
    level4: "bg-zinc-700 dark:bg-white",
  },
  green: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-emerald-200 dark:bg-emerald-900",
    level2: "bg-emerald-300 dark:bg-emerald-700",
    level3: "bg-emerald-400 dark:bg-emerald-500",
    level4: "bg-emerald-500 dark:bg-emerald-400",
  },
  blue: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-blue-200 dark:bg-blue-900",
    level2: "bg-blue-300 dark:bg-blue-700",
    level3: "bg-blue-400 dark:bg-blue-500",
    level4: "bg-blue-500 dark:bg-blue-400",
  },
  purple: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-purple-200 dark:bg-purple-900",
    level2: "bg-purple-300 dark:bg-purple-700",
    level3: "bg-purple-400 dark:bg-purple-500",
    level4: "bg-purple-500 dark:bg-purple-400",
  },
  orange: {
    level0: "bg-zinc-100 dark:bg-zinc-900",
    level1: "bg-orange-200 dark:bg-orange-900",
    level2: "bg-orange-300 dark:bg-orange-700",
    level3: "bg-orange-400 dark:bg-orange-500",
    level4: "bg-orange-500 dark:bg-orange-400",
  },
};

function getLevelClass(
  level: string,
  schema: keyof typeof colorSchemas = "green",
) {
  const s = colorSchemas[schema];
  switch (level) {
    case "FIRST_QUARTILE":
      return s.level1;
    case "SECOND_QUARTILE":
      return s.level2;
    case "THIRD_QUARTILE":
      return s.level3;
    case "FOURTH_QUARTILE":
      return s.level4;
    default:
      return s.level0;
  }
}

function getShapeClass(shape: string) {
  switch (shape) {
    case "circle":
      return "rounded-full";
    case "square":
      return "rounded-none";
    case "squircle":
      return "rounded-sm"; // Approximation
    default:
      return "rounded-[2px]";
  }
}

export function GithubCalendar({
  username,
  variant = "default",
  shape = "rounded",
  glowIntensity = 5,
  className,
  showTotal = true,
  colorSchema = "green",
  fullWidth = false,
}: GithubCalendarProps) {
  const [data, setData] = React.useState<GithubContributionData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [hoveredDate, setHoveredDate] = React.useState<string | null>(null);
  const [hoveredCount, setHoveredCount] = React.useState<number | null>(null);
  const [mousePos, setMousePos] = React.useState({ x: 0, y: 0 });
  const gridRef = React.useRef<HTMLFieldSetElement>(null);

  React.useEffect(() => {
    const controller = new AbortController();
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(
          `https://github-contributions-api.jogruber.de/v4/${username}?y=last`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error("Failed to fetch GitHub data");
        }
        const jsonData = (await response.json()) as JogruberResponse;
        setData(toContributionData(jsonData));
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    if (username) {
      fetchData();
    }
    return () => controller.abort();
  }, [username]);

  if (error) {
    return (
      <div
        className={cn(
          "w-full rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 text-sm dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-400",
          className,
        )}
      >
        Error: {error}
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={cn(
          "h-24 w-full animate-pulse rounded-xl bg-zinc-100 sm:h-32 dark:bg-zinc-900/80",
          className,
        )}
      />
    );
  }

  const weeks = data?.contributions || [];

  return (
    <div
      className={cn(
        "flex max-w-full flex-col gap-3 sm:gap-4",
        fullWidth ? "w-full" : "w-max",
        className,
      )}
    >
      {showTotal && (
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex items-center gap-2">
            <svg
              height="16"
              aria-hidden="true"
              viewBox="0 0 16 16"
              version="1.1"
              width="16"
              data-view-component="true"
              className="shrink-0 fill-current text-muted-foreground"
            >
              <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"></path>
            </svg>
            <a
              href={`https://github.com/${username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground text-sm tracking-tight transition-colors hover:text-foreground"
            >
              @{username}
            </a>
          </div>
          <span className="text-muted-foreground text-[11px] leading-snug tabular-nums sm:text-sm">
            <span className="text-foreground/80">
              {data?.totalContributions?.toLocaleString()}
            </span>{" "}
            <span className="sm:hidden">contrib. in the last year</span>
            <span className="hidden sm:inline">
              contributions in the last year
            </span>
          </span>
        </div>
      )}

      <fieldset
        ref={gridRef}
        className={cn(
          "relative m-0 flex min-w-0 max-w-full flex-nowrap gap-[2px] border-0 p-0 sm:gap-[3px]",
          fullWidth ? "w-full" : "w-max",
        )}
        onPointerLeave={() => {
          setHoveredDate(null);
          setHoveredCount(null);
        }}
      >
        <legend className="sr-only">
          {username} GitHub contributions in the last year
        </legend>
        {/* Simple Tooltip */}
        <AnimatePresence>
          {hoveredDate && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.9 }}
              transition={{ duration: 0.2 }}
              className="absolute z-50 pointer-events-none px-3 py-1.5 bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 text-xs rounded-md shadow-xl whitespace-nowrap"
              style={{
                left: mousePos.x,
                top: mousePos.y - 40,
                transform: "translateX(-50%)",
              }}
            >
              <span className="font-bold mr-1">{hoveredCount}</span>
              <span className="text-zinc-400 dark:text-zinc-500">
                contributions on {hoveredDate}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {weeks.map((week, weekIndex) => (
          <div
            key={week.map((d) => d.date).join("|")}
            className={cn(
              "flex flex-col gap-[2px] sm:gap-[3px]",
              fullWidth ? "min-w-0 flex-1" : "w-[14px]",
            )}
          >
            {week.map((day, dayIndex) => {
              if (day.contributionCount < 0) {
                return (
                  <div
                    key={day.date}
                    aria-hidden
                    className="aspect-square w-full"
                  />
                );
              }
              const isGlowing =
                variant === "city-lights" && day.contributionCount > 0;
              const isMinimal = variant === "minimal";
              const shapeClass = getShapeClass(shape);

              return (
                <motion.div
                  key={day.date}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    delay: weekIndex * 0.01 + dayIndex * 0.01,
                    type: "spring",
                    stiffness: 260,
                    damping: 20,
                  }}
                  onPointerEnter={(e) => {
                    setHoveredDate(day.date);
                    setHoveredCount(day.contributionCount);
                    const rect = e.currentTarget.getBoundingClientRect();
                    const grid = gridRef.current;
                    const parentRect = grid?.getBoundingClientRect() ?? rect;
                    setMousePos({
                      x: rect.left - parentRect.left + rect.width / 2,
                      y: rect.top - parentRect.top,
                    });
                  }}
                  className={cn(
                    "aspect-square w-full transition-colors duration-200",
                    getLevelClass(day.contributionLevel, colorSchema),
                    isGlowing && "z-10",
                    shapeClass,
                    isMinimal && "rounded-full",
                    isMinimal && !fullWidth && "scale-75",
                  )}
                  style={
                    isGlowing
                      ? {
                          boxShadow:
                            day.contributionLevel !== "NONE"
                              ? `0 0 ${day.contributionCount > 3 ? `${glowIntensity * 1.5}px` : `${glowIntensity}px`} ${
                                  colorSchema === "green"
                                    ? "#10b981"
                                    : colorSchema === "blue"
                                      ? "#3b82f6"
                                      : colorSchema === "purple"
                                        ? "#a855f7"
                                        : "#f97316"
                                }`
                              : "none",
                        }
                      : undefined
                  }
                />
              );
            })}
          </div>
        ))}
      </fieldset>
    </div>
  );
}
