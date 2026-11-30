"use client";

import { useEffect, useRef } from "react";

const number = new Intl.NumberFormat("en");

/**
 * A live figure that counts up to its value the first time it scrolls into
 * view. The server HTML already holds the final number, so it reads right
 * without JavaScript, to screen readers and in search results; with reduced
 * motion it simply stays put.
 */
export function NumberTicker({ value, className }: { value: number; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = box.current;
    if (!element || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        let start = -1;
        const step = (now: number) => {
          if (start < 0) start = now;
          const t = Math.min(1, (now - start) / 1100);
          const eased = 1 - 2 ** (-10 * t); // ease-out-expo
          element.textContent = number.format(Math.round(value * (t === 1 ? 1 : eased)));
          if (t < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <span ref={box} className={className}>
      {number.format(value)}
    </span>
  );
}
