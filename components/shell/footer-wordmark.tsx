"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { Sun } from "@/components/brand/logo";

// The logo's letters, with the sun as the "o".
const LETTERS = ["r", "e", "m", "sun", "t", "e", "j", "o", "b", "s"];
// Measured from the font at this weight and tracking: how far the "r" sits in from the line's start, and
// how wide the ink is from the "r" to the "s", in ems. The size is set from them so the ink runs exactly
// from one edge of the page's content to the other.
const INSET_EM = 0.051;
const INK_EM = 5.112;

/**
 * The footer's last word: the logo set huge and faint, as wide as the page's
 * content and cut off by the footer's bottom edge. Its letters fill with a
 * gradient that darkens towards that edge. The first time it scrolls into view
 * the letters rise from behind the edge one by one; after that a small wave
 * runs through them every few seconds. Without JavaScript or with reduced
 * motion it simply stands (`.footer-wordmark` in globals.css).
 */
export function FooterWordmark() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = box.current;
    if (!element || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    element.classList.add("wm-ready");
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Rises once, when half of it is in view; the wave only runs while it's on screen.
        if (entry.intersectionRatio >= 0.5) element.dataset.inview = "true";
        if (entry.isIntersecting) element.dataset.onscreen = "true";
        else delete element.dataset.onscreen;
      },
      { threshold: [0, 0.5] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div aria-hidden className="pointer-events-none mx-auto mt-14 max-w-6xl px-6 select-none">
      <div ref={box} className="footer-wordmark @container">
        <p
          className="flex items-baseline leading-none font-extrabold tracking-[-0.04em] whitespace-nowrap"
          style={{ fontSize: `calc(100cqw / ${INK_EM})`, marginLeft: `${-INSET_EM}em`, marginBottom: "-0.13em" }}
        >
          {LETTERS.map((letter, index) => (
            <span key={index} className="wm-letter" style={{ "--i": index } as CSSProperties}>
              {letter === "sun" ? <Sun className="mx-[0.015em] size-[0.7em] translate-y-[0.075em]" /> : letter}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
