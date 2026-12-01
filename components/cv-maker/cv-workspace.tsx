"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, ChevronDownIcon, DownloadIcon, ExternalLinkIcon, LoaderCircleIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { confirmAction } from "@/lib/confirm";
import { compileLatex, engineStatus, onEngineStatus, type EngineStatus } from "@/lib/cv-maker/compile";
import { cvToLatex } from "@/lib/cv-maker/latex";
import { tailorCvFor } from "@/lib/cv-maker/client";
import { cvFileName, downloadFile, openInOverleaf } from "@/lib/cv-maker/download";
import { isEmptyCv, starterCv, type CvData, type CvRecord } from "@/lib/cv-maker/model";
import { cvSuggestions, type Suggestion } from "@/lib/cv-maker/suggestions";
import { jobPath } from "@/lib/jobs";
import { cn } from "@/lib/utils";
import { SuggestionsContext } from "./fields";
import { CV_FILE_TYPES, ImportDialog, ImportNote, takeImportNote, useOpenOnFileDrag, type CvImport, type ImportNoteData } from "./import-dialog";
import { CompanyLogo } from "@/components/company/company-logo";
import { PaidPlanNote } from "./paid-plan";
import { TailoredFit } from "./tailored-fit";
import { CvPreview } from "./preview";
import { AddSection, BasicsEditor, DesignControls, RemoteEditor, SectionEditor, type Change } from "./sections";

type SaveState = "idle" | "saving" | "saved" | "error";

function SaveStatus({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  return (
    <p className={cn("text-xs text-muted-foreground", state === "error" && "text-destructive")} aria-live="polite">
      {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Couldn't save. Retrying."}
    </p>
  );
}

/** Download and LaTeX: off until the CV has something in it, so there's never a blank page to download. */
function ExportMenu({ cv, pdf, empty }: { cv: CvData; pdf: Uint8Array | null; empty: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button className="h-10 rounded-full px-4" disabled={!pdf || empty} onClick={() => pdf && downloadFile(cvFileName(cv, "pdf"), pdf.slice(), "application/pdf")}>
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
          <DropdownMenuItem className="rounded-lg px-2 py-2" onSelect={() => downloadFile(cvFileName(cv, "tex"), cvToLatex(cv), "application/x-tex")}>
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

/**
 * The CV maker: the editor on the left, the PDF it makes on the right. The
 * CV is LaTeX underneath, typeset in the browser; people only ever see the
 * form, the suggestions and the result.
 */
export function CvWorkspace({ recordId }: { recordId?: string }) {
  const router = useRouter();
  const [record, setRecord] = useState<CvRecord | null>(null);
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
  const [importOpen, setImportOpen] = useState(false);
  const [imported, setImported] = useState<ImportNoteData | null>(null);
  // Without the paid plan a CV can be read and downloaded but not changed.
  const [paid, setPaid] = useState(true);
  const dirty = useRef(false);

  useEffect(() => onEngineStatus(setEngine), []);
  // Tailored copies don't take imports: they're made from the main CV.
  useOpenOnFileDrag(Boolean(cv) && paid && record?.kind !== "tailored", () => setImportOpen(true));

  // Load: a tailored CV by id, or the main CV (a fresh one if none is saved yet).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const response = await fetch(recordId ? `/api/cv/${recordId}` : "/api/cv");
      if (!response.ok) throw new Error(response.status === 404 ? "This CV doesn't exist, or it isn't yours." : "Couldn't load your CV.");
      if (recordId) {
        const found = (await response.json()) as CvRecord & { paid: boolean };
        if (!cancelled) {
          setPaid(found.paid);
          setRecord(found);
          setCv(found.data);
        }
      } else {
        const { main, paid } = (await response.json()) as { main: CvRecord | null; paid: boolean };
        if (!cancelled) {
          setPaid(paid);
          setRecord(main);
          setCv(main?.data ?? starterCv());
          // An import made on the CV list arrives with its note (see import-dialog.tsx). Taken here
          // rather than when the editor first mounts, because Next keeps a visited page alive and
          // shows it again with its old state.
          const note = takeImportNote();
          if (note) setImported(note);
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

  const deleteCopy = async (copy: CvRecord) => {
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
    return true;
  };

  // An existing CV, read into the fields for the person to check.
  const applyImport = async (result: CvImport) => {
    if (!cv) return;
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
      draft.basics = result.data.basics;
      draft.remote = result.data.remote;
      draft.sections = result.data.sections;
    });
    setImported({ file: result.file, found: result.found, columns: result.columns });
    window.scrollTo({ top: 0, behavior: "smooth" });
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
    // The server replaces the copy only once it can make the new one (it's part of the paid plan).
    const outcome = await tailorCvFor(record.jobKey, (href) => router.replace(href), { again: true });
    setBusy(false);
    if (outcome === "needs-key") {
      toast("Add your AI key to tailor CVs", {
        description: "It's on your account page.",
        action: { label: "Add key", onClick: () => router.push("/dashboard/account") },
      });
    }
  };

  if (loadError) {
    return (
      <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed p-8 text-center">
        <p className="text-muted-foreground">{loadError}</p>
        <Link href="/dashboard/cv" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Back to your CVs
        </Link>
      </div>
    );
  }
  if (!cv) return <div className="h-96" aria-busy="true" />;
  if (!paid && !record) {
    return (
      <div className="grid gap-4">
        <Link href="/dashboard/cv" className="inline-flex items-center gap-1 justify-self-start text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" aria-hidden />
          Your CVs
        </Link>
        <PaidPlanNote hasCvs={false} />
      </div>
    );
  }

  const tailored = record?.kind === "tailored";
  const empty = isEmptyCv(cv);
  const [company, ...rest] = (record?.jobKey ?? "").split("/");
  const job = tailored ? record?.job : undefined;
  const jobHref = job?.href ?? (tailored && company && rest.length > 0 ? jobPath({ company, id: rest.join("/"), title: record?.title ?? "" }) : null);

  return (
    <SuggestionsContext.Provider value={byTarget}>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <Link
            href="/dashboard/cv"
            className="mb-1 inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ArrowLeftIcon className="size-4" aria-hidden />
            Your CVs
          </Link>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-[clamp(1.75rem,3.5vw,2.25rem)] leading-tight font-extrabold tracking-[-0.03em] text-balance">
              {job ? job.title : tailored ? record?.title : "Main CV"}
            </h1>
            <SaveStatus state={save} />
          </div>
          {tailored && record && (
            <div className="mt-2 max-w-[36rem] text-sm text-pretty">
              {job && (
                <p className="flex items-center gap-2">
                  <CompanyLogo name={job.companyName} domain={job.domain} size="xs" />
                  <span className="font-medium">{job.companyName}</span>
                  {!job.open && <span className="text-muted-foreground">· Job closed</span>}
                </p>
              )}
              {/* Skills the posting names that the CV doesn't, when there's no AI fit saying it better. */}
              {!record.analysis && record.gaps.length > 0 && (
                <p className="mt-2 text-muted-foreground">
                  Not on your CV: <span className="text-foreground">{record.gaps.join(", ")}</span>
                </p>
              )}
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                {jobHref && (
                  <Link href={jobHref} className="font-medium text-primary underline-offset-4 hover:underline">
                    Open the job
                  </Link>
                )}
                {paid && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={remake}
                    className="inline-flex items-center gap-1.5 rounded-md font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
                  >
                    {busy && <LoaderCircleIcon className="size-4 animate-spin" aria-hidden />}
                    Make it again
                  </button>
                )}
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
          {!tailored && paid && (
            <Button variant="outline" className="h-10 rounded-full px-4" onClick={() => setImportOpen(true)}>
              <UploadIcon aria-hidden />
              Import CV
            </Button>
          )}
          <ExportMenu cv={cv} pdf={pdf} empty={empty} />
        </div>
      </header>

      {!paid && <PaidPlanNote className="mb-6" />}
      {tailored && record && <TailoredFit analysis={record.analysis} changes={record.changes} />}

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
        <div className={cn("grid min-w-0 grid-cols-1 content-start gap-12", mobileView === "preview" && "max-lg:hidden")}>
          {imported && <ImportNote imported={imported} onClose={() => setImported(null)} />}
          {!tailored && !imported && empty && paid && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-4">
              <p className="text-sm">
                Already have a CV? Import it to fill these in.
                <span className="mt-0.5 block text-xs text-muted-foreground">{CV_FILE_TYPES}</span>
              </p>
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => setImportOpen(true)}>
                <UploadIcon aria-hidden />
                Import CV
              </Button>
            </div>
          )}
          {/* Read-only without the paid plan: a disabled fieldset turns every field and button in it off. */}
          <fieldset disabled={!paid} className="contents">
            <BasicsEditor cv={cv} change={change} />
            <RemoteEditor cv={cv} change={change} />
            {cv.sections.map((section, index) => (
              <SectionEditor key={section.id} section={section} index={index} count={cv.sections.length} change={change} />
            ))}
            {paid && (
              <div className="-mt-6">
                <AddSection cv={cv} change={change} />
              </div>
            )}
          </fieldset>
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
              controls={
                <fieldset disabled={!paid} className="contents">
                  <DesignControls cv={cv} change={change} />
                </fieldset>
              }
            />
          </div>
        </div>
      </div>
      {!tailored && <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImport={applyImport} />}
    </SuggestionsContext.Provider>
  );
}
