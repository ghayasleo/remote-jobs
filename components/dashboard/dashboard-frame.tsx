"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3Icon,
  BellIcon,
  BookmarkCheckIcon,
  BriefcaseIcon,
  FileTextIcon,
  Building2Icon,
  KanbanSquareIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  UserRoundIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { notifyAuthChanged, openSignIn, useProfile } from "@/lib/auth/client";
import { useSavedSlugs } from "@/lib/saved";
import { useTrackedJobs } from "@/lib/tracker";
import { CV_MAKER_ENABLED } from "@/lib/features";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

const PERKS = [
  { icon: KanbanSquareIcon, title: "Track every application", text: "Move roles from Saved to Applied, Interviewing and Offer, with notes." },
  { icon: BookmarkCheckIcon, title: "Save jobs and companies", text: "Keep a shortlist that follows you to every device." },
  { icon: BellIcon, title: "Get alerts", text: "Hear about new roles that match your searches." },
];

function SignedOut() {
  return (
    <div className="mx-auto max-w-2xl py-6">
      <h1 className="text-[clamp(1.875rem,4vw,2.5rem)] leading-tight font-extrabold tracking-[-0.03em] text-balance">
        Your job search, in one place
      </h1>
      <p className="mt-3 max-w-[34rem] text-lg leading-relaxed text-pretty text-muted-foreground">
        Every job and company stays free to browse. Sign in to save them, track your applications and get alerts.
      </p>
      <ul className="mt-8 grid gap-5">
        {PERKS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4">
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-muted-foreground">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <Button className="mt-8 h-12 rounded-full px-6 text-base" onClick={() => openSignIn()}>
        Sign in with Google
      </Button>
    </div>
  );
}

const TABS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/dashboard/jobs", label: "Saved jobs", icon: BriefcaseIcon },
  { href: "/dashboard/companies", label: "Saved companies", icon: Building2Icon },
  // The CV maker is development only for now (see lib/features.ts).
  ...(CV_MAKER_ENABLED ? [{ href: "/dashboard/cv", label: "CVs", icon: FileTextIcon } as const] : []),
  ...(CV_MAKER_ENABLED ? [{ href: "/dashboard/matches", label: "Matches", icon: ListChecksIcon } as const] : []),
  { href: "/dashboard/alerts", label: "Job alerts", icon: BellIcon },
  { href: "/dashboard/account", label: "Account", icon: UserRoundIcon },
] as const;

/** Only the site's admins see this tab; the page itself checks the session too. */
const ADMIN_TAB = { href: "/dashboard/analytics", label: "Site analytics", icon: BarChart3Icon } as const;

/** How long the line and the strip take to reach a tab, in milliseconds. */
const SLIDE_MS = 300;

function DashboardTabs({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const list = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLLIElement>(null);
  const tabs = admin ? [...TABS, ADMIN_TAB] : TABS;
  const counts: Partial<Record<(typeof tabs)[number]["href"], number>> = {
    "/dashboard/jobs": useTrackedJobs().length,
    "/dashboard/companies": useSavedSlugs().length,
  };

  // The line under the current tab and the strip move as one: a single
  // animation, started on the tap rather than when the next screen arrives,
  // slides the line to the tab and scrolls the strip so the tab sits in its
  // middle, frame by frame with the same timing and easing. On a phone the
  // line glides straight to where its tab ends up. The first placement and a
  // resize jump; back and forward slide. The first and last tabs stop at the
  // strip's ends. Only the strip scrolls (scrollIntoView could move the page).
  const target = useRef<HTMLElement | null>(null);
  const drawn = useRef({ x: 0, width: 0, shown: false });
  const frame = useRef(0);

  const moveTo = (tab: HTMLElement | null, slide: boolean) => {
    const tabs = list.current;
    const line = bar.current;
    if (!tabs || !line) return;
    cancelAnimationFrame(frame.current);
    target.current = tab;
    if (!tab) {
      line.style.opacity = "0";
      drawn.current.shown = false;
      return;
    }
    const to = {
      x: tab.offsetLeft + 12,
      width: tab.offsetWidth - 24,
      scroll: Math.min(
        Math.max(0, tab.offsetLeft + tab.offsetWidth / 2 - tabs.clientWidth / 2),
        tabs.scrollWidth - tabs.clientWidth,
      ),
    };
    const from = { ...drawn.current, scroll: tabs.scrollLeft };
    const draw = (x: number, width: number, scroll: number) => {
      line.style.transform = `translateX(${x}px)`;
      line.style.width = `${width}px`;
      line.style.opacity = "1";
      tabs.scrollLeft = scroll;
      drawn.current = { x, width, shown: true };
    };
    if (!slide || !from.shown || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(to.x, to.width, to.scroll);
      return;
    }
    // Timed from the first frame: a frame's timestamp can be a moment older than the tap.
    let start = -1;
    const step = (now: number) => {
      if (start < 0) start = now;
      const t = Math.min(1, (now - start) / SLIDE_MS);
      const eased = 1 - (1 - t) ** 4; // ease-out-quart
      const at = (a: number, b: number) => a + (b - a) * eased;
      draw(at(from.x, to.x), at(from.width, to.width), at(from.scroll, to.scroll));
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  // A new screen: the line is usually on its way already (the tap started
  // it); otherwise (the first screen, back and forward) it goes there now,
  // before the first paint.
  useLayoutEffect(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? null;
    if (current !== target.current || !current) moveTo(current, drawn.current.shown);
  }, [pathname, admin]);

  useEffect(() => {
    const tabs = list.current;
    if (!tabs) return;
    const observer = new ResizeObserver(() => moveTo(target.current, false));
    observer.observe(tabs);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  return (
    <nav
      aria-label="Dashboard"
      className="relative -mx-4 px-1 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border after:content-[''] sm:mx-0 sm:px-0"
    >
      <ul
        ref={list}
        className="relative z-10 flex scroll-px-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] sm:-mx-3 [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
          const count = counts[href];
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                // Switching tabs keeps your place on the page.
                scroll={false}
                onClick={(event) => {
                  // Opening it in a new tab or window leaves this strip as it is.
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                  moveTo(event.currentTarget, true);
                }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-12 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors duration-200 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  active && "text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
                {count !== undefined && count > 0 && (
                  <span className="rounded-full bg-muted px-1.5 py-px text-xs font-semibold text-muted-foreground tabular-nums">
                    {count}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
        <li
          ref={bar}
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-primary opacity-0"
        />
      </ul>
    </nav>
  );
}

/**
 * What every dashboard screen shares: a sign-in prompt when signed out, and
 * the tabs between screens when signed in. It sits inside the site's own
 * header and footer.
 */
export function DashboardFrame({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const profile = useProfile();
  const unknownRole = profile !== null && profile.admin === undefined;

  // A cookie from before admins were marked in it: asking who's signed in
  // rewrites it, once, with the flag.
  useEffect(() => {
    if (!unknownRole) return;
    fetch("/api/auth/session", { cache: "no-store" })
      .then(() => notifyAuthChanged())
      .catch(() => {});
  }, [unknownRole]);

  if (!hydrated) return <div className="h-96" />;
  if (!profile) return <SignedOut />;

  return (
    // Everything on the dashboard is someone's own (saved jobs, CVs, their
    // account), so Clarity's recordings show it masked.
    <div data-clarity-mask="True">
      <DashboardTabs admin={profile.admin === true} />
      {/* At least a screen tall, so the page keeps its scrollbar and the footer
          stays put whichever tab is open: switching tabs never shifts the layout. */}
      <div className="min-h-[calc(100dvh-7.5rem)] pt-8">{children}</div>
    </div>
  );
}
