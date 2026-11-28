"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Marks its block `data-inview` the first time it scrolls into view, so the
 * icons inside draw themselves in (see `.draw-ready` in globals.css). Without
 * JavaScript, or with reduced motion, the icons are simply drawn.
 */
export function InView({ className, children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = box.current;
    if (!element || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    element.classList.add("draw-ready");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.dataset.inview = "true";
        observer.disconnect();
      },
      { threshold: 0.25 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className={className}>
      {children}
    </div>
  );
}
