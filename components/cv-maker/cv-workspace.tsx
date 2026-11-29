"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, ChevronDownIcon, DownloadIcon, ExternalLinkIcon, LoaderCircleIcon, Trash2Icon, UploadIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { confirmAction } from "@/lib/confirm";
import { compileLatex, engineStatus, onEngineStatus, type EngineStatus } from "@/lib/cv-maker/compile";
import { cvToLatex } from "@/lib/cv-maker/latex";
import { tailorCvFor } from "@/lib/cv-maker/client";
import { importCv } from "@/lib/cv-maker/import";
import { isEmptyCv, starterCv, type CvData, type CvRecord, type CvSummary } from "@/lib/cv-maker/model";
import { readabilityChecks } from "@/lib/cv/analyze";
import { readCvFile } from "@/lib/cv/extract";
import { cvSuggestions, type Suggestion } from "@/lib/cv-maker/suggestions";
import { jobPath } from "@/lib/jobs";
import { cn } from "@/lib/utils";
import { SuggestionsContext } from "./fields";
import { CvPreview } from "./preview";
import { AddSection, BasicsEditor, DesignControls, RemoteEditor, SectionEditor, type Change } from "./sections";

type SaveState = "idle" | "saving" | "saved" | "error";

const fileName = (cv: CvData, extension: string) =>
  `${(cv.basics.name || "CV").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "CV"}-CV.${extension}`;

function download(name: string, bytes: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the LaTeX as a new Overleaf project, using Overleaf's documented "open a snippet" form. */
function openInOverleaf(tex: string, projectName: string) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "https://www.overleaf.com/docs";
  form.target = "_blank";
  for (const [name, value] of Object.entries({ encoded_snip: encodeURIComponent(tex), snip_name: projectName, engine: "pdflatex" })) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
  form.remove();
}

function SaveStatus({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  return (
    <p className={cn("text-xs text-muted-foreground", state === "error" && "text-destructive")} aria-live="polite">
      {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Couldn't save. Retrying."}
    </p>
  );
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** The copies tailored to saved jobs, listed under the main CV. */
function TailoredCopies({ copies, onDelete }: { copies: CvSummary[]; onDelete: (copy: CvSummary) => void }) {
  if (copies.length === 0) return null;
  return (
    <section className="grid gap-2">
      <h2 className="text-lg font-bold tracking-tight">Tailored copies</h2>
      <ul className="divide-y">
        {copies.map((copy) => (
          <li key={copy.id} className="flex items-center gap-3 py-2">
            <Link href={`/dashboard/cv?id=${copy.id}`} className="min-w-0 flex-1 rounded-md text-sm outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className="font-medium">{copy.title}</span>
              <span className="text-muted-foreground"> · {shortDate(copy.updatedAt)}</span>
            </Link>
            <button
              type="button"
              onClick={() => onDelete(copy)}
              aria-label={`Delete the copy for ${copy.title}`}
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors duration-150 hover:bg-muted hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-11"
            >
              <Trash2Icon className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Download and LaTeX: off until the CV has something in it, so there's never a blank page to download. */
function ExportMenu({ cv, pdf, empty }: { cv: CvData; pdf: Uint8Array | null; empty: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button className="h-10 rounded-full px-4" disabled={!pdf || empty} onClick={() => pdf && download(fileName(cv, "pdf"), pdf.slice(), "application/pdf")}>
        <DownloadIcon aria-hidden />
        Download PDF
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={empty}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=open]:bg-muted"
        >
          LaTeX
          <ChevronDownIcon className="size-4 text-muted-foreground" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
          <DropdownMenuItem className="rounded-lg px-2 py-2" onSelect={() => download(fileName(cv, "tex"), cvToLatex(cv), "application/x-tex")}>
            <DownloadIcon aria-hidden />
            Download .tex
          </DropdownMenuItem>
          <DropdownMenuItem className="rounded-lg px-2 py-2" onSelect={() => openInOverleaf(cvToLatex(cv), `${cv.basics.name.trim() || "My"} CV`)}>
            <ExternalLinkIcon aria-hidden />
            Open in Overleaf
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

const CV_FILES = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
// What the import reads (lib/cv/extract.ts), said where people choose a file.
const CV_FILE_TYPES = "PDF, Word (.docx) or text file, up to 10 MB";

type Imported = { file: string; found: string[]; columns: boolean };

/** After an import: what was read, and a reminder to check it against the file. */
function ImportNote({ imported, onClose }: { imported: Imported; onClose: () => void }) {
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

/**
 * The CV maker: the editor on the left, the PDF it makes on the right. The
 * CV is LaTeX underneath, typeset in the browser; people only ever see the
 * form, the suggestions and the result.
 */
export function CvWorkspace({ recordId }: { recordId?: string }) {
  const router = useRouter();
  const [record, setRecord] = useState<CvRecord | null>(null);
  const [copies, setCopies] = useState<CvSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [cv, setCv] = useState<CvData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [pdf, setPdf] = useState<Uint8Array | null>(null);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [compiling, setCompiling] = useState(false);
  const [pages, setPages] = useState<number | undefined>(undefined);
  const [engine, setEngine] = useState<EngineStatus>(engineStatus());
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState<Imported | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dirty = useRef(false);

  useEffect(() => onEngineStatus(setEngine), []);

  // Load: a tailored CV by id, or the main CV (a fresh one if none is saved yet).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const response = await fetch(recordId ? `/api/cv/${recordId}` : "/api/cv");
      if (!response.ok) throw new Error(response.status === 404 ? "This CV doesn't exist, or it isn't yours." : "Couldn't load your CV.");
      if (recordId) {
        const found = (await response.json()) as CvRecord;
        if (!cancelled) {
          setRecord(found);
          setCv(found.data);
        }
      } else {
        const { main, tailored } = (await response.json()) as { main: CvRecord | null; tailored: CvSummary[] };
        if (!cancelled) {
          setRecord(main);
          setCopies(tailored);
          setCv(main?.data ?? starterCv());
        }
      }
    })().catch((error: unknown) => !cancelled && setLoadError(error instanceof Error ? error.message : "Couldn't load your CV."));
    return () => {
      cancelled = true;
    };
  }, [recordId]);

  const change: Change = useCallback((edit) => {
    dirty.current = true;
    setCv((previous) => {
      if (!previous) return previous;
      const next = structuredClone(previous);
      edit(next);
      return next;
    });
  }, []);

  // Autosave, a moment after the last change.
  useEffect(() => {
    if (!cv || !dirty.current) return;
    const timer = setTimeout(async () => {
      setSave("saving");
      const response = await fetch(recordId ? `/api/cv/${recordId}` : "/api/cv", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: cv }),
        keepalive: true,
      }).catch(() => null);
      if (response?.ok) {
        dirty.current = false;
        setSave("saved");
      } else {
        setSave("error");
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [cv, recordId]);

  // Re-typeset a moment after the last change.
  const tex = useMemo(() => (cv ? cvToLatex(cv) : null), [cv]);
  useEffect(() => {
    if (!tex) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setCompiling(true);
      const result = await compileLatex(tex).catch((error: unknown) => ({ ok: false as const, error: String(error), log: "" }));
      if (cancelled || !result) return;
      setCompiling(false);
      if (result.ok) {
        setPdf(result.pdf);
        setCompileError(null);
      } else {
        setCompileError(result.error);
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tex]);

  // Only what's actually wrong, next to where it is: not tips, and not fields that are simply empty.
  const byTarget = useMemo(() => {
    const map = new Map<string, Suggestion[]>();
    for (const suggestion of cv ? cvSuggestions(cv) : []) {
      if (suggestion.level !== "fix" || suggestion.missing) continue;
      map.set(suggestion.target, [...(map.get(suggestion.target) ?? []), suggestion]);
    }
    return map;
  }, [cv]);

  const deleteCopy = async (copy: Pick<CvSummary, "id" | "title">) => {
    const ok = await confirmAction({
      title: "Delete this tailored copy?",
      description: `The CV for ${copy.title} goes, along with any changes you made to it. Your main CV stays as it is.`,
      confirmLabel: "Delete copy",
      destructive: true,
    });
    if (!ok) return false;
    const response = await fetch(`/api/cv/${copy.id}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) {
      toast.error("Couldn't delete that copy just now. Please try again.");
      return false;
    }
    setCopies((list) => list.filter((item) => item.id !== copy.id));
    return true;
  };

  // An existing CV, read into the fields for the person to check.
  const importFile = async (file: File) => {
    if (!cv) return;
    setImporting(true);
    try {
      const document = await readCvFile(file);
      const { data, found } = importCv(document.lines ?? document.text.split("\n").map((text) => ({ text, size: 0 })));
      if (found.length === 0 && !data.basics.name && !data.basics.email) {
        toast.error("We couldn't find a CV's details in that file.", { description: "If it's a scan or a picture, there's no text in it to read." });
        return;
      }
      if (!isEmptyCv(cv)) {
        const ok = await confirmAction({
          title: "Replace this CV with the imported one?",
          description: "Everything in the editor now is replaced by what's read from the file.",
          confirmLabel: "Replace",
          destructive: true,
        });
        if (!ok) return;
      }
      change((draft) => {
        draft.basics = data.basics;
        draft.remote = data.remote;
        draft.sections = data.sections;
      });
      setImported({ file: file.name, found, columns: readabilityChecks(document).some((check) => check.id === "columns" && check.status !== "good") });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't read that file.");
    } finally {
      setImporting(false);
    }
  };

  // A tailored copy, made again from the main CV as it is now.
  const remake = async () => {
    if (!record?.jobKey) return;
    const ok = await confirmAction({
      title: "Make this copy again?",
      description: "It starts over from your main CV as it is now, tailored to this job. Changes you made to this copy are lost.",
      confirmLabel: "Make it again",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    dirty.current = false;
    const response = await fetch(`/api/cv/${record.id}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) {
      setBusy(false);
      toast.error("Couldn't make the copy again just now. Please try again.");
      return;
    }
    await tailorCvFor(record.jobKey, (href) => router.replace(href));
    setBusy(false);
  };

  if (loadError) {
    return <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">{loadError}</p>;
  }
  if (!cv) return <div className="h-96" aria-busy="true" />;

  const tailored = record?.kind === "tailored";
  const empty = isEmptyCv(cv);
  const [company, ...rest] = (record?.jobKey ?? "").split("/");
  const jobHref = tailored && company && rest.length > 0 ? jobPath({ company, id: rest.join("/"), title: record?.title ?? "" }) : null;

  return (
    <SuggestionsContext.Provider value={byTarget}>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          {tailored && (
            <Link
              href="/dashboard/cv"
              className="mb-1 inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ArrowLeftIcon className="size-4" aria-hidden />
              Main CV
            </Link>
          )}
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-[clamp(1.75rem,3.5vw,2.25rem)] leading-tight font-extrabold tracking-[-0.03em] text-balance">
              {tailored ? record?.title : "Your CV"}
            </h1>
            <SaveStatus state={save} />
          </div>
          {tailored && record && (
            <div className="mt-2 max-w-[36rem] text-sm text-pretty">
              <p className="text-muted-foreground">
                {record.gaps.length > 0 ? (
                  <>
                    The posting also asks for <span className="text-foreground">{record.gaps.join(", ")}</span>. Add them only where they&apos;re true.
                  </>
                ) : (
                  "Your CV already names every skill the posting asks for."
                )}
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                {jobHref && (
                  <Link href={jobHref} className="font-medium text-primary underline-offset-4 hover:underline">
                    Read the posting
                  </Link>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={remake}
                  className="inline-flex items-center gap-1.5 rounded-md font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
                >
                  {busy && <LoaderCircleIcon className="size-4 animate-spin" aria-hidden />}
                  Make it again
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (await deleteCopy(record)) router.push("/dashboard/cv");
                  }}
                  className="rounded-md font-medium text-muted-foreground outline-none hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
                >
                  Delete copy
                </button>
              </p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!tailored && (
            <>
              <input
                ref={fileInput}
                type="file"
                accept={CV_FILES}
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void importFile(file);
                }}
              />
              <Button variant="outline" className="h-10 rounded-full px-4" disabled={importing} title={CV_FILE_TYPES} onClick={() => fileInput.current?.click()}>
                {importing ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : <UploadIcon aria-hidden />}
                {importing ? "Reading…" : "Import CV"}
              </Button>
            </>
          )}
          <ExportMenu cv={cv} pdf={pdf} empty={empty} />
        </div>
      </header>

      {/* Phones: one at a time. */}
      <div className="mb-6 flex rounded-full border p-1 lg:hidden" role="tablist" aria-label="Show">
        {(["edit", "preview"] as const).map((view) => (
          <button
            key={view}
            type="button"
            role="tab"
            aria-selected={mobileView === view}
            onClick={() => setMobileView(view)}
            className={cn(
              "h-9 flex-1 rounded-full text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-10",
              mobileView === view ? "bg-secondary text-secondary-foreground" : "text-muted-foreground",
            )}
          >
            {view === "edit" ? "Edit" : "Preview"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] xl:gap-14">
        <div className={cn("grid min-w-0 content-start gap-12", mobileView === "preview" && "max-lg:hidden")}>
          {imported && <ImportNote imported={imported} onClose={() => setImported(null)} />}
          {!tailored && !imported && empty && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-4">
              <p className="text-sm">
                Already have a CV? Import it to fill these in.
                <span className="mt-0.5 block text-xs text-muted-foreground">{CV_FILE_TYPES}</span>
              </p>
              <Button variant="outline" size="sm" className="rounded-full" disabled={importing} onClick={() => fileInput.current?.click()}>
                <UploadIcon aria-hidden />
                Import CV
              </Button>
            </div>
          )}
          <BasicsEditor cv={cv} change={change} />
          <RemoteEditor cv={cv} change={change} />
          {cv.sections.map((section, index) => (
            <SectionEditor key={section.id} section={section} index={index} count={cv.sections.length} change={change} />
          ))}
          <div className="-mt-6">
            <AddSection cv={cv} change={change} />
          </div>
          {!tailored && <TailoredCopies copies={copies} onDelete={deleteCopy} />}
        </div>
        <div className={cn("min-w-0", mobileView === "edit" && "max-lg:hidden")}>
          <div className="lg:sticky lg:top-20">
            <CvPreview
              pdf={pdf}
              compiling={compiling}
              error={compileError}
              engine={engine}
              pages={empty ? undefined : pages}
              onPages={setPages}
              controls={<DesignControls cv={cv} change={change} />}
            />
          </div>
        </div>
      </div>
    </SuggestionsContext.Provider>
  );
}
