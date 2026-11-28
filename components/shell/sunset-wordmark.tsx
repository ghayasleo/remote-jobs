"use client";

import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/brand/logo";

/**
 * The footer's last word: the wordmark set huge and faint, cut off by the
 * footer's bottom edge, which is its horizon. When the reader reaches the end
 * of the page the sun sets behind that edge, stripes first, until half of it
 * is left; scrolling back up, it rises into the "o" again (.footer-sunset in
 * globals.css). Without JavaScript or with reduced motion it simply stands.
 */
export function SunsetWordmark() {
  const strip = useRef<HTMLDivElement>(null);
  const [set, setSet] = useState(false);

  useEffect(() => {
    const element = strip.current;
    if (!element || !("IntersectionObserver" in window)) return;
    // It sets once the strip is all but fully in view (the page's end) and rises once it's half gone,
    // so a little scrolling at the bottom doesn't bob it up and down.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.88) setSet(true);
        else if (entry.intersectionRatio < 0.5) setSet(false);
      },
      { threshold: [0, 0.5, 0.88, 1] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={strip}
      aria-hidden
      data-set={set || undefined}
      className="footer-sunset pointer-events-none -mt-[clamp(2.5rem,6vw,6rem)] flex justify-center select-none"
    >
      {/* The letters fill with a gradient that darkens towards the bottom edge, across the part of the
          line box the glyphs show in (the edge cuts it at about three quarters down). */}
      <Wordmark className="translate-y-[26%] bg-linear-to-b from-foreground/[0.035] from-25% to-foreground/[0.11] to-75% bg-clip-text text-[clamp(7rem,19vw,17rem)] text-transparent dark:from-white/[0.075] dark:to-white/[0.012]" />
    </div>
  );
}
