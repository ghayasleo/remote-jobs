import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

// The home page's icons, drawn with Lucide's geometry (ISC) so they match the
// rest of the site at rest, but split into parts that can move. Every line has
// pathLength 1, so it can draw itself in (`.draw-ready` / `[data-inview]` in
// globals.css), and each icon has one small gesture when its card is hovered.

export type IconName = "globe" | "banknote" | "trending-up" | "code" | "bot" | "file-check" | "kanban" | "hand-coins" | "shield-check" | "lock";

/** A line of the icon: drawn in order `i`, and a moving part when it has a `part` name. */
function L({ i, part, children }: { i: number; part?: string; children: ReactNode }) {
  return (
    <g className={part ? `icon-${part}` : undefined} style={{ "--i": i } as CSSProperties}>
      {children}
    </g>
  );
}

const SHAPES: Record<IconName, ReactNode> = {
  globe: (
    <>
      <L i={0}>
        <circle cx="12" cy="12" r="10" pathLength={1} />
      </L>
      <L i={1} part="globe-meridian">
        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" pathLength={1} />
      </L>
      <L i={2}>
        <path d="M2 12h20" pathLength={1} />
      </L>
    </>
  ),
  banknote: (
    <>
      <L i={0} part="note">
        <rect width="20" height="12" x="2" y="6" rx="2" pathLength={1} />
      </L>
      <L i={1} part="note-coin">
        <circle cx="12" cy="12" r="2" pathLength={1} />
      </L>
      <L i={2} part="note-dots">
        <path d="M6 12h.01M18 12h.01" pathLength={1} />
      </L>
    </>
  ),
  "trending-up": (
    <>
      <L i={0} part="trend-line">
        <path d="m22 7-8.5 8.5-5-5L2 17" pathLength={1} />
      </L>
      <L i={1} part="trend-head">
        <path d="M16 7h6v6" pathLength={1} />
      </L>
    </>
  ),
  code: (
    <>
      <L i={0} part="code-left">
        <path d="m6 8-4 4 4 4" pathLength={1} />
      </L>
      <L i={1} part="code-slash">
        <path d="m14.5 4-5 16" pathLength={1} />
      </L>
      <L i={2} part="code-right">
        <path d="m18 16 4-4-4-4" pathLength={1} />
      </L>
    </>
  ),
  bot: (
    <>
      <L i={0}>
        <rect width="16" height="12" x="4" y="8" rx="2" pathLength={1} />
      </L>
      <L i={1} part="bot-antenna">
        <path d="M12 8V4H8" pathLength={1} />
      </L>
      <L i={2}>
        <path d="M2 14h2" pathLength={1} />
        <path d="M20 14h2" pathLength={1} />
      </L>
      <L i={3} part="bot-eyes">
        <path d="M15 13v2" pathLength={1} />
        <path d="M9 13v2" pathLength={1} />
      </L>
    </>
  ),
  "file-check": (
    <>
      <L i={0}>
        <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" pathLength={1} />
      </L>
      <L i={1}>
        <path d="M14 2v5a1 1 0 0 0 1 1h5" pathLength={1} />
      </L>
      <L i={2} part="tick">
        <path d="m9 15 2 2 4-4" pathLength={1} />
      </L>
    </>
  ),
  kanban: (
    <>
      <L i={0}>
        <rect width="18" height="18" x="3" y="3" rx="2" pathLength={1} />
      </L>
      <L i={1} part="kanban-a">
        <path d="M8 7v7" pathLength={1} />
      </L>
      <L i={2} part="kanban-b">
        <path d="M12 7v4" pathLength={1} />
      </L>
      <L i={3} part="kanban-c">
        <path d="M16 7v9" pathLength={1} />
      </L>
    </>
  ),
  "hand-coins": (
    <>
      <L i={0}>
        <path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17" pathLength={1} />
        <path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" pathLength={1} />
        <path d="m2 16 6 6" pathLength={1} />
      </L>
      <L i={1} part="coin-a">
        <circle cx="16" cy="9" r="2.9" pathLength={1} />
      </L>
      <L i={2} part="coin-b">
        <circle cx="6" cy="5" r="3" pathLength={1} />
      </L>
    </>
  ),
  "shield-check": (
    <>
      <L i={0} part="shield">
        <path
          d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
          pathLength={1}
        />
      </L>
      <L i={1} part="tick">
        <path d="m9 12 2 2 4-4" pathLength={1} />
      </L>
    </>
  ),
  lock: (
    <>
      <L i={0}>
        <rect x="3" y="10" width="18" height="12" rx="2" pathLength={1} />
      </L>
      <L i={1} part="lock-shackle">
        <path d="M7 10V7a5 5 0 0 1 10 0v3" pathLength={1} />
      </L>
      <L i={2} part="lock-hole">
        <circle cx="12" cy="16" r="1" pathLength={1} />
      </L>
    </>
  ),
};

/** One of the home page's moving icons, a 24-unit line drawing like Lucide's. */
export function AnimatedIcon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn("a-icon", className)}
    >
      {SHAPES[name]}
    </svg>
  );
}
