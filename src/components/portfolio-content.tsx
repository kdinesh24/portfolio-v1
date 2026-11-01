"use client";

import { GithubLogo } from "@phosphor-icons/react";
import Image from "next/image";
import { useTheme } from "next-themes";
import * as React from "react";
import { DotmSquare3 } from "@/components/ui/dotm-square-3";
import { DotmSquare4 } from "@/components/ui/dotm-square-4";
import { DotmSquare5 } from "@/components/ui/dotm-square-5";
import { DotmSquare11 } from "@/components/ui/dotm-square-11";
import { DotmSquare12 } from "@/components/ui/dotm-square-12";
import { GithubCalendar } from "@/components/ui/github-calendar";
import { MacKeyboard } from "@/components/ui/mac-keyboard";
import { useThemeToggle } from "@/components/ui/skiper-ui/skiper26";
import { cn } from "@/lib/utils";

const DOT_COLORS = ["currentColor", "#7dd3fc", "#f43f5e", "#d9f99d"];

const MATRIX_COMPONENTS = [
  DotmSquare12,
  DotmSquare3,
  DotmSquare4,
  DotmSquare5,
  DotmSquare11,
];

function InteractiveDotMatrix() {
  const [colorIndex, setColorIndex] = React.useState(0);
  const [matrixIndex, setMatrixIndex] = React.useState(0);

  const handleClick = () => {
    setColorIndex((i) => (i + 1) % DOT_COLORS.length);
    setMatrixIndex(Math.floor(Math.random() * MATRIX_COMPONENTS.length));
  };

  const ActiveMatrix = MATRIX_COMPONENTS[matrixIndex];

  return (
    <div className="mt-8 flex items-center gap-4">
      <button
        type="button"
        onClick={handleClick}
        className="group relative flex items-center gap-4 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        title="Tap to change matrix & color"
      >
        <ActiveMatrix
          color={DOT_COLORS[colorIndex]}
          size={56}
          dotSize={6}
          speed={1.2}
          animated={true}
          hoverAnimated={false}
          className="transition-colors duration-500"
        />
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            Click to shift matrix & colors
          </span>
        </div>
      </button>
    </div>
  );
}

type Work = {
  title: string;
  description: string;
  /** Optional—cards without a public repo only link to the live app. */
  githubHref?: string;
  demoHref?: string;
  /** Preview image path under `public`, e.g. `works/plink.png`. Falls back to a shared placeholder. */
  imageSrc?: string;
};

const works: Work[] = [
  {
    title: "Plink",
    description:
      "Pay-as-you-go access to any AI model. Lock PLINK, call the model, and watch unused credit drop back to you.",
    demoHref: "https://pulse-five-woad.vercel.app/",
    imageSrc: "/works/plink.png",
  },
  {
    title: "Facet",
    description:
      "A review workspace that routes your code, docs, or plans to a panel of five specialist agents—logic, risk, security, edge cases, clarity.",
    demoHref: "https://facet-ivory.vercel.app/app",
    imageSrc: "/works/facet.png",
  },
  {
    title: "Tailor",
    description:
      "Vanity-address token launcher on Solana. Pick an ending, grind the mint address in the browser, and launch in three steps.",
    demoHref: "https://tailor-black-delta.vercel.app/",
    imageSrc: "/works/tailor.png",
  },
  {
    title: "Tessera",
    description:
      "Dividend protocol dashboard—hold TSR, pick the assets you want paid in, and follow every draw as it settles.",
    demoHref: "https://tessera-mainnet.vercel.app/",
    imageSrc: "/works/tessera.png",
  },
  {
    title: "Port Killer",
    description:
      "Collaboration on the open-source CLI that frees stuck dev ports. I built and shipped the Windows version.",
    githubHref: "https://github.com/productdevbook/port-killer",
    imageSrc: "/works/port-killer.png",
  },
];

const linkClass =
  "text-muted-foreground text-sm transition-colors hover:text-foreground";

const sectionShell = "mx-auto w-full max-w-5xl";
const textColumn = "w-full max-w-lg";

const workCardShell =
  "group/card bg-muted/80 dark:bg-[#1a1a1a] border-border/80 hover:bg-muted dark:hover:bg-[#222222] relative flex h-[280px] cursor-pointer flex-col overflow-hidden rounded-[20px] border p-3 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.04)] transition-[background-color,box-shadow] duration-300 hover:shadow-[0_12px_48px_-12px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)] dark:shadow-[0_8px_40px_-12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.06)]";

const workThumbWrap =
  "border-border/70 bg-muted/40 dark:bg-black/30 relative min-h-0 w-full flex-1 overflow-hidden rounded-2xl border";

function WorkCard({ work }: { work: Work }) {
  const primaryHref = work.demoHref ?? work.githubHref ?? "#";
  const thumb = work.imageSrc ?? "/works/placeholder.svg";

  return (
    <li className="flex justify-center">
      <article className={cn(workCardShell, "w-full max-w-[26rem]")}>
        {work.githubHref && (
          <a
            href={work.githubHref}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "absolute top-4 right-4 z-20 flex size-8 items-center justify-center",
              "text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-transform duration-300",
              "hover:scale-105 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            )}
            aria-label={`${work.title} on GitHub`}
            onClick={(e) => e.stopPropagation()}
          >
            <GithubLogo className="size-[18px]" weight="fill" aria-hidden />
            <span className="sr-only">GitHub</span>
          </a>
        )}

        <a
          href={primaryHref}
          target="_blank"
          rel="noopener noreferrer"
          title={work.description}
          className="relative flex min-h-0 min-w-0 flex-1 flex-col rounded-[20px] outline-offset-2 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className={workThumbWrap}>
            <Image
              src={thumb}
              alt={`${work.title} preview`}
              fill
              className="object-cover transition-transform duration-500 ease-out group-hover/card:scale-[1.02]"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            />
          </div>

          <div className="mt-2 flex shrink-0 items-center justify-between gap-3 px-0.5 pt-1">
            <p className="truncate font-medium text-foreground">{work.title}</p>
            <div className="flex shrink-0 items-center gap-2">
              {work.demoHref ? (
                <span className="text-foreground/50 text-sm font-medium">
                  Live
                </span>
              ) : (
                <span className="text-muted-foreground text-sm font-medium">
                  Repo
                </span>
              )}
            </div>
          </div>
        </a>
      </article>
    </li>
  );
}

/** Sounds for the on-screen Space / Caps Lock keys (files in `/public`) */
const INTERACTIVE_KEY_SOUNDS: Partial<Record<string, string>> = {
  Space: "/star-platinum-part-6-time-stop-sound-effect.mp3",
  CapsLock: "/thehand.mp3",
};

export function PortfolioContent() {
  const { resolvedTheme } = useTheme();
  const { setCrazyLightTheme, setCrazyDarkTheme } = useThemeToggle({
    variant: "circle",
    start: "bottom-center",
  });

  const keyboardSectionRef = React.useRef<HTMLElement>(null);
  const [keyboardInView, setKeyboardInView] = React.useState(false);

  React.useEffect(() => {
    const el = keyboardSectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setKeyboardInView(entry.isIntersecting);
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const onSpaceSecret = React.useCallback(() => {
    if (!keyboardInView) return;
    if (resolvedTheme !== "light") {
      setCrazyLightTheme();
    } else {
      setCrazyDarkTheme();
    }
  }, [keyboardInView, resolvedTheme, setCrazyLightTheme, setCrazyDarkTheme]);

  return (
    <div className="relative isolate min-h-dvh text-foreground">
      <div className="relative z-10">
        <section
          className="px-4 pt-20 pb-16 sm:px-8 md:px-12"
          aria-labelledby="hero-heading"
        >
          <div className={sectionShell}>
            <div className={textColumn}>
              <h1
                id="hero-heading"
                className="font-medium text-3xl tracking-tight sm:text-4xl"
              >
                Dinesh
              </h1>
              <p className="mt-3 text-muted-foreground text-sm leading-relaxed sm:text-base">
                Software engineer. Interfaces, tools, and the space between.
              </p>
              <p className="mt-6 text-muted-foreground text-sm leading-relaxed sm:text-base">
                Currently a software engineer at A.P. Moller - Maersk, where
                I&apos;ve spent the past year building web products with React
                and Next.js—with attention to interaction, performance, and
                maintainable UI. I also ship cross platform tooling when the
                problem calls for it.
              </p>
              <nav
                className="mt-10 flex flex-wrap gap-x-6 gap-y-2"
                aria-label="Social links"
              >
                <a
                  className={linkClass}
                  href="https://github.com/kdinesh24"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub
                </a>
                <a
                  className={linkClass}
                  href="https://www.linkedin.com/in/kdinesh24/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  LinkedIn
                </a>
                <a
                  className={linkClass}
                  href="mailto:dinesh.1124k@gmail.com"
                  title="dinesh.1124k@gmail.com"
                  aria-label="Send email to dinesh.1124k@gmail.com"
                >
                  Email
                </a>
                <a
                  className={linkClass}
                  href="/Dinesh-Kondapalli-CV.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  CV
                </a>
              </nav>
              <InteractiveDotMatrix />
            </div>
            <div className="mt-10 w-full min-w-0 pb-1">
              <GithubCalendar
                username="kdinesh24"
                colorSchema="gray"
                fullWidth
                className="w-full min-w-0 max-w-full bg-transparent p-0"
              />
            </div>
          </div>
        </section>

        <section
          className="px-4 py-20 sm:px-8 md:px-12"
          aria-labelledby="works-heading"
        >
          <div className={`${sectionShell} flex flex-col gap-10`}>
            <div className="max-w-lg">
              <h2
                id="works-heading"
                className="font-medium text-lg tracking-tight"
              >
                Works
              </h2>
              <p className="mt-2 text-muted-foreground text-xs sm:text-sm">
                Selected projects—open a card for the live app. Where a public
                repo exists, GitHub is one click on the badge.
              </p>
            </div>
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {works.map((w) => (
                <WorkCard key={w.title} work={w} />
              ))}
            </ul>
          </div>
        </section>

        <section
          ref={keyboardSectionRef}
          className="px-4 py-20 sm:px-8 md:px-12"
          aria-labelledby="interactive-keys-heading"
        >
          <div className={`${sectionShell} flex flex-col gap-8`}>
            <div className={textColumn}>
              <h2
                id="interactive-keys-heading"
                className="font-medium text-lg tracking-tight"
              >
                Interactive keys
              </h2>
              <p className="mt-2 text-muted-foreground text-xs sm:text-sm">
                Press keys or click Space and Caps Lock—the layout lights up and
                plays sound.
              </p>
            </div>
            <div className="w-full min-w-0 pb-2">
              <MacKeyboard
                soundSrc=""
                keySoundMap={INTERACTIVE_KEY_SOUNDS}
                onSpacePress={onSpaceSecret}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
