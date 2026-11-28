"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircleIcon, TriangleAlertIcon } from "lucide-react";
import type { EngineStatus } from "@/lib/cv-maker/compile";
import { cn } from "@/lib/utils";

const PDF_WORKER = "/vendor/pdf.worker.min.mjs?v=6.5.438";

type PdfDocument = Awaited<ReturnType<typeof import("pdfjs-dist").getDocument>["promise"]>;

async function openPdf(bytes: Uint8Array): Promise<PdfDocument> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER;
  // pdf.js takes ownership of the buffer it's given, so it gets a copy.
  return pdfjs.getDocument({ data: bytes.slice() }).promise;
}

/** The text a hiring system gets from this PDF, line by line, in reading order. */
export async function readPdfText(bytes: Uint8Array): Promise<string> {
  const pdf = await openPdf(bytes);
  const pages: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const content = await (await pdf.getPage(number)).getTextContent();
    let line = "";
    const lines: string[] = [];
    for (const item of content.items as { str?: string; hasEOL?: boolean }[]) {
      if (typeof item.str !== "string") continue;
      line += item.str;
      if (item.hasEOL) {
        lines.push(line.replace(/\s+/g, " ").trim());
        line = "";
      }
    }
    if (line.trim()) lines.push(line.replace(/\s+/g, " ").trim());
    pages.push(lines.filter(Boolean).join("\n"));
  }
  return pages.join("\n\n— page break —\n\n");
}

/** Draws every page of the PDF to fit the column's width, sharp on high-density screens. */
function PdfPages({ pdf, onPages }: { pdf: Uint8Array; onPages: (count: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = box.current;
    if (!element || width === 0) return;
    let cancelled = false;
    (async () => {
      const doc = await openPdf(pdf);
      if (cancelled) return;
      onPages(doc.numPages);
      const canvases: HTMLCanvasElement[] = [];
      for (let number = 1; number <= doc.numPages; number++) {
        const page = await doc.getPage(number);
        const base = page.getViewport({ scale: 1 });
        const ratio = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: (width / base.width) * ratio });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = "100%";
        canvas.className = "block rounded-md bg-white shadow-sm ring-1 ring-black/10";
        canvas.setAttribute("aria-label", `Page ${number} of ${doc.numPages}`);
        await page.render({ canvas, viewport }).promise;
        if (cancelled) return;
        canvases.push(canvas);
      }
      // Swap in all pages at once, so the preview never flickers half-drawn.
      element.replaceChildren(...canvases);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdf, width, onPages]);

  return <div ref={box} className="grid gap-3" />;
}

export function CvPreview({
  pdf,
  compiling,
  error,
  engine,
  pages,
  onPages,
  controls,
}: {
  pdf: Uint8Array | null;
  compiling: boolean;
  error: string | null;
  engine: EngineStatus;
  pages: number | undefined;
  onPages: (count: number) => void;
  /** The design choices, shown above the PDF they change. */
  controls?: React.ReactNode;
}) {
  const [reading, setReading] = useState<string | null>(null);
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    if (!showText || !pdf) return;
    let cancelled = false;
    readPdfText(pdf).then((text) => !cancelled && setReading(text)).catch(() => !cancelled && setReading(null));
    return () => {
      cancelled = true;
    };
  }, [showText, pdf]);

  const long = (pages ?? 0) > 2;

  return (
    <div className="grid gap-3">
      {controls}

      <div className="flex min-h-8 items-center justify-between gap-3">
        <p className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", long && !compiling && !error && "text-foreground")} aria-live="polite">
          {engine.stage === "loading" ? (
            <>
              <LoaderCircleIcon className="size-3.5 animate-spin" aria-hidden />
              Preparing the PDF
            </>
          ) : compiling ? (
            <>
              <LoaderCircleIcon className="size-3.5 animate-spin" aria-hidden />
              Updating
            </>
          ) : error ? (
            <>
              <TriangleAlertIcon className="size-3.5 text-amber-600 dark:text-amber-400" aria-hidden />
              Couldn&apos;t update the PDF with the last change
            </>
          ) : pages ? (
            <>
              {long && <TriangleAlertIcon className="size-3.5 text-amber-600 dark:text-amber-400" aria-hidden />}
              {pages === 1 ? "1 page" : `${pages} pages`}
              {long && ": bring it down to two"}
            </>
          ) : null}
        </p>
        {pdf && (
          <button
            type="button"
            aria-pressed={showText}
            onClick={() => setShowText((value) => !value)}
            className={cn(
              "-mr-3 inline-flex h-8 items-center rounded-full px-3 text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-10",
              showText ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            Plain text
          </button>
        )}
      </div>

      {error && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Details</summary>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap">{error}</pre>
        </details>
      )}

      {showText && (
        <pre className="max-h-96 overflow-auto rounded-xl border bg-card p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">{reading ?? "Reading…"}</pre>
      )}

      <div className={cn("transition-opacity duration-200", compiling && "opacity-70")}>
        {pdf ? (
          <PdfPages pdf={pdf} onPages={onPages} />
        ) : (
          <div className="grid aspect-[1/1.414] place-items-center rounded-md bg-white p-6 text-center text-sm text-neutral-500 ring-1 ring-black/10">
            {engine.stage === "failed" && `The PDF can't be made in this browser: ${engine.detail ?? "unknown error"}`}
          </div>
        )}
      </div>
    </div>
  );
}
