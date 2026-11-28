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
      <Wordmark className="translate-y-[26%] text-[clamp(7rem,19vw,17rem)] text-foreground/[0.06] dark:text-white/[0.045]" />
    </div>
  );
}
