"use client";

import { useEffect, useRef, useState } from "react";
import { FileUpIcon, LoaderCircleIcon, XIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { importCv } from "@/lib/cv-maker/import";
import type { CvData } from "@/lib/cv-maker/model";
import { readabilityChecks } from "@/lib/cv/analyze";
import { readCvFile } from "@/lib/cv/extract";
import { cn } from "@/lib/utils";

// Importing a CV someone already has: the popup that takes the file (chosen
// or dropped), the reading, and the note the editor shows afterwards.

export const CV_FILES = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
// What the import reads (lib/cv/extract.ts), said where people choose a file.
export const CV_FILE_TYPES = "PDF, Word (.docx) or text file, up to 10 MB";

export type ImportNoteData = { file: string; found: string[]; columns: boolean };
export type CvImport = ImportNoteData & { data: CvData };

/** Reads a CV file into the maker's fields, or throws with a reason a person can act on. */
export async function readCvImport(file: File): Promise<CvImport> {
  const document = await readCvFile(file);
  const { data, found } = importCv(document.lines ?? document.text.split("\n").map((text) => ({ text, size: 0 })));
  if (found.length === 0 && !data.basics.name && !data.basics.email) {
    throw new Error("We couldn't find a CV's details in that file. If it's a scan or a picture, there's no text in it to read.");
  }
  const columns = readabilityChecks(document).some((check) => check.id === "columns" && check.status !== "good");
  return { data, found, file: file.name, columns };
}

// The note to show once the editor opens, when the import happened on the CV list.
let pendingNote: ImportNoteData | null = null;
export const stashImportNote = (note: ImportNoteData) => {
  pendingNote = note;
};
/** The note waiting for the editor, if any; taking it clears it. */
export const takeImportNote = () => {
  const note = pendingNote;
  pendingNote = null;
  return note;
};

const hasFiles = (event: DragEvent) => Boolean(event.dataTransfer?.types.includes("Files"));

/** Opens the import popup as soon as a file is dragged over the page, so it can be dropped there. */
export function useOpenOnFileDrag(enabled: boolean, open: () => void) {
  const latest = useRef(open);
  useEffect(() => {
    latest.current = open;
  });
  useEffect(() => {
    if (!enabled) return;
    const onDrag = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      // Without this the browser opens a dropped file in place of the page.
      event.preventDefault();
      latest.current();
    };
    const onDrop = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    window.addEventListener("dragenter", onDrag);
    window.addEventListener("dragover", onDrag);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDrag);
      window.removeEventListener("dragover", onDrag);
      window.removeEventListener("drop", onDrop);
    };
  }, [enabled]);
}

/**
 * "Import a CV": choose the file or drop it. While the popup is open a file
 * dropped anywhere on the page counts, not just one dropped on the box.
 */
export function ImportDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (result: CvImport) => void;
}) {
  const [reading, setReading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const take = useRef<(file: File | undefined) => void>(() => {});
  useEffect(() => {
    take.current = async (file) => {
      if (!file || reading) return;
      setError(null);
      setReading(file.name);
      try {
        const result = await readCvImport(file);
        onOpenChange(false);
        onImport(result);
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : "Couldn't read that file.");
      } finally {
        setReading(null);
      }
    };
  });

  useEffect(() => {
    if (!open) return;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      clearTimeout(idle);
      setDragging(false);
    };
    const onOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
      setDragging(true);
      // dragover keeps firing while a file is held over the page; when it stops, the file has gone.
      clearTimeout(idle);
      idle = setTimeout(stop, 700);
    };
    const onLeave = (event: DragEvent) => {
      // Off the edge of the window (moving between elements inside it fires dragleave too).
      if (event.clientX <= 0 || event.clientY <= 0 || event.clientX >= window.innerWidth || event.clientY >= window.innerHeight) stop();
    };
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      stop();
      take.current(event.dataTransfer?.files[0]);
    };
    window.addEventListener("dragenter", onOver);
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      stop();
      window.removeEventListener("dragenter", onOver);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (reading) return;
        if (next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg">
        <div className="grid gap-1.5 pr-8">
          <DialogTitle>Import a CV</DialogTitle>
          <DialogDescription>Its details go into your main CV, for you to check.</DialogDescription>
        </div>
        <input
          ref={input}
          type="file"
          accept={CV_FILES}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            take.current(file);
          }}
        />
        <button
          type="button"
          disabled={Boolean(reading)}
          onClick={() => input.current?.click()}
          aria-describedby="cv-import-types"
          className={cn(
            "grid min-h-52 w-full place-items-center content-center gap-3 rounded-2xl border-2 border-dashed px-6 py-8 text-center outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-wait",
            dragging ? "border-primary bg-primary/5" : "hover:border-foreground/25 hover:bg-muted/50",
          )}
        >
          {reading ? (
            <>
              <LoaderCircleIcon className="size-6 animate-spin text-muted-foreground" aria-hidden />
              <span className="max-w-full truncate text-sm font-medium" aria-live="polite">
                Reading {reading}…
              </span>
            </>
          ) : (
            <>
              <FileUpIcon className={cn("size-7", dragging ? "text-primary" : "text-muted-foreground")} aria-hidden />
              {/* Touch screens can't drag a file in, so there it's only the upload. */}
              <span className="text-base font-semibold pointer-coarse:hidden">{dragging ? "Drop it to import" : "Drag and drop your CV here"}</span>
              <span className="-my-1 text-xs text-muted-foreground pointer-coarse:hidden">or</span>
              <span className="inline-flex h-9 items-center rounded-full border bg-background px-4 text-sm font-medium">Upload a file</span>
            </>
          )}
        </button>
        <p id="cv-import-types" className="-mt-1 text-center text-xs text-muted-foreground">
          {CV_FILE_TYPES}
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** After an import: what was read, and a reminder to check it against the file. */
export function ImportNote({ imported, onClose }: { imported: ImportNoteData; onClose: () => void }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-2xl border p-4 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          Read from {imported.file}
          {imported.found.length > 0 ? `: ${imported.found.join(", ")}.` : "."}
        </p>
        <p className="mt-1 text-muted-foreground">
          Check each section against your file. Reading a CV isn&apos;t perfect.
          {imported.columns && " Your file has two columns, so some lines may have landed in the wrong section."}
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="-m-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <XIcon className="size-4" aria-hidden />
      </button>
    </div>
  );
}
