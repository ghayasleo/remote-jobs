"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DownloadIcon, EllipsisIcon, LoaderCircleIcon, PlusIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { CompanyLogo } from "@/components/company/company-logo";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { surface } from "@/components/ui/surface";
import { aiStatusLabel, type AiStatus } from "@/lib/ai/credits-model";
import { confirmAction } from "@/lib/confirm";
import { compileLatex } from "@/lib/cv-maker/compile";
import { cvFileName, downloadFile, openInOverleaf } from "@/lib/cv-maker/download";
import { cvToLatex } from "@/lib/cv-maker/latex";
import { cvPath, isEmptyCv, type CvRecord } from "@/lib/cv-maker/model";
import { jobPath } from "@/lib/jobs";
import { cn } from "@/lib/utils";
import { ImportDialog, saveImportAsMain, stashImportNote, useOpenOnFileDrag, type CvImport } from "./import-dialog";
import { PaidPlanNote } from "./paid-plan";

type Cvs = { main: CvRecord | null; tailored: CvRecord[]; paid: boolean; ai: AiStatus };

const edited = (iso: string) => {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return `Edited ${date.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) })}`;
};

const postingHref = (cv: CvRecord) => {
  if (cv.job) return cv.job.href;
  const [company, ...rest] = (cv.jobKey ?? "").split("/");
  return company && rest.length > 0 ? jobPath({ company, id: rest.join("/"), title: cv.title }) : null;
};

/** "Meets 4 of 6 requirements": from the AI fit, when the copy was tailored with it. */
function fitLine(cv: CvRecord) {
  const needs = cv.analysis?.mustHaves ?? [];
  if (needs.length === 0) return null;
  const met = needs.filter((need) => need.met === "yes").length;
  const partly = needs.filter((need) => need.met === "partly").length;
  return `Meets ${met} of ${needs.length} requirements${partly > 0 ? `, ${partly} partly` : ""}`;
}

/**
 * One CV in the list. The whole row opens it; the download and the menu sit
 * above that link so they stay their own buttons.
 */
function CvRow({
  cv,
  title,
  detail,
  preparing,
  locked,
  onDownload,
  onDelete,
  deleteLabel = "Delete copy",
}: {
  cv: CvRecord;
  title: string;
  detail: string;
  preparing: boolean;
  locked: boolean;
  onDownload: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
}) {
  const empty = isEmptyCv(cv.data);
  const posting = postingHref(cv);
  const job = cv.job;
  const fit = fitLine(cv);
  return (
    <li
      className={cn(
        "relative flex gap-3 px-4 transition-colors duration-150 hover:bg-muted/50 sm:px-5 dark:hover:bg-white/[0.03]",
        job ? "items-start gap-4 py-4" : "items-center py-3.5",
      )}
    >
      {job && <CompanyLogo name={job.companyName} domain={job.domain} />}
      <div className="min-w-0 flex-1">
        <Link
          href={cvPath(cv)}
          className={cn(
            "line-clamp-2 outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset",
            job ? "font-semibold" : "font-medium",
          )}
        >
          {job ? job.title : title}
        </Link>
        {job ? (
          <>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{[job.companyName, job.location].filter(Boolean).join(" · ")}</p>
            <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm tabular-nums">
              {fit && <span>{fit}</span>}
              <span className="text-muted-foreground">{detail}</span>
              {!job.open && <span className="text-muted-foreground">Job closed</span>}
            </p>
          </>
        ) : (
          <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{detail}</p>
        )}
      </div>
      <div className="relative flex shrink-0 items-center gap-1">
        <Button
          variant="outline"
          className="h-9 rounded-full px-3.5 pointer-coarse:h-11"
          disabled={empty || locked}
          title={empty ? "Nothing to download yet" : undefined}
          onClick={onDownload}
        >
          {preparing ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : <DownloadIcon aria-hidden />}
          <span className="max-sm:sr-only">{preparing ? "Preparing…" : "Download PDF"}</span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`More for ${title}`}
            className="grid size-9 place-items-center rounded-full text-muted-foreground outline-none transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-muted pointer-coarse:size-11"
          >
            <EllipsisIcon className="size-4" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
            <DropdownMenuItem asChild className="rounded-lg px-2 py-2">
              <Link href={cvPath(cv)}>Edit</Link>
            </DropdownMenuItem>
            <DropdownMenuItem className="rounded-lg px-2 py-2" disabled={empty} onSelect={() => downloadFile(cvFileName(cv.data, "tex"), cvToLatex(cv.data), "application/x-tex")}>
              Download .tex
            </DropdownMenuItem>
            <DropdownMenuItem className="rounded-lg px-2 py-2" disabled={empty} onSelect={() => openInOverleaf(cvToLatex(cv.data), `${cv.data.basics.name.trim() || "My"} CV`)}>
              Open in Overleaf
            </DropdownMenuItem>
            {posting && (
              <DropdownMenuItem asChild className="rounded-lg px-2 py-2">
                <Link href={posting}>{job?.open === false ? "The job (closed)" : "Open the job"}</Link>
              </DropdownMenuItem>
            )}
            {onDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="rounded-lg px-2 py-2" variant="destructive" onSelect={onDelete}>
                  {deleteLabel}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}

/**
 * Every CV the person has: the main one and the copies tailored to jobs.
 * Each opens in the editor and downloads from here. Someone without a CV
 * sees one way to start, or to import the CV they already have.
 */
export function CvLibrary() {
  const router = useRouter();
  const [cvs, setCvs] = useState<Cvs | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preparing, setPreparing] = useState<string | null>(null);

  useEffect(() => {
    // A tailored CV used to open at /dashboard/cv?id=…; links to it still work.
    const legacy = new URLSearchParams(window.location.search).get("id");
    if (legacy) {
      router.replace(`/dashboard/cv/${encodeURIComponent(legacy)}`);
      return;
    }
    let cancelled = false;
    fetch("/api/cv")
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const body = (await response.json()) as Cvs;
        if (cancelled) return;
        setCvs(body);
        // Next keeps this page alive after an import moves on to the editor; coming back, it's done.
        setSaving(false);
      })
      .catch(() => !cancelled && setLoadError("Couldn't load your CVs."));
    return () => {
      cancelled = true;
    };
  }, [router]);

  useOpenOnFileDrag(Boolean(cvs?.paid) && !saving, () => setImportOpen(true));

  // The import goes into the main CV (made now if there isn't one), then the editor opens for checking.
  const importIntoMain = async (result: CvImport) => {
    const main = cvs?.main;
    if (main && !isEmptyCv(main.data)) {
      const ok = await confirmAction({
        title: "Replace your main CV with the imported one?",
        description: "What's in your main CV now is replaced by what's read from the file. Tailored copies stay as they are.",
        confirmLabel: "Replace",
        destructive: true,
      });
      if (!ok) return;
    }
    setSaving(true);
    if (!(await saveImportAsMain(result, main?.data))) {
      setSaving(false);
      toast.error("Couldn't save the imported CV just now. Please try again.");
      return;
    }
    stashImportNote({ file: result.file, found: result.found, columns: result.columns });
    router.push("/dashboard/cv/main");
  };

  const download = async (cv: CvRecord) => {
    setPreparing(cv.id);
    const result = await compileLatex(cvToLatex(cv.data)).catch(() => null);
    setPreparing(null);
    if (result?.ok) downloadFile(cvFileName(cv.data, "pdf"), result.pdf.slice(), "application/pdf");
    else toast.error("Couldn't make the PDF just now.", { description: "Open the CV to see what's stopping it." });
  };

  const deleteCopy = async (cv: CvRecord) => {
    const ok = await confirmAction({
      title: "Delete this tailored copy?",
      description: `The CV for ${cv.title} goes, along with any changes you made to it. Your main CV stays as it is.`,
      confirmLabel: "Delete copy",
      destructive: true,
    });
    if (!ok) return;
    const response = await fetch(`/api/cv/${cv.id}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) {
      toast.error("Couldn't delete that copy just now. Please try again.");
      return;
    }
    setCvs((list) => list && { ...list, tailored: list.tailored.filter((item) => item.id !== cv.id) });
  };

  const deleteAll = async () => {
    const copies = cvs?.tailored.length ?? 0;
    const ok = await confirmAction({
      title: "Delete all your CVs?",
      description:
        copies > 0
          ? `Your main CV and ${copies === 1 ? "its tailored copy" : `all ${copies} tailored copies`} are deleted from your account right away. This can't be undone.`
          : "Your main CV is deleted from your account right away. This can't be undone.",
      confirmLabel: "Delete all CVs",
      destructive: true,
    });
    if (!ok) return;
    const response = await fetch("/api/cv", { method: "DELETE" }).catch(() => null);
    if (!response?.ok) {
      toast.error("Couldn't delete your CVs just now. Please try again.");
      return;
    }
    setCvs((list) => list && { ...list, main: null, tailored: [] });
    toast.success("Your CVs are deleted");
  };

  if (loadError) return <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">{loadError}</p>;
  if (!cvs) return <div className="h-96" aria-busy="true" />;

  const { main, tailored, paid, ai } = cvs;
  const importButton = (label: string, className: string) => (
    <Button variant="outline" className={className} disabled={saving} onClick={() => setImportOpen(true)}>
      {saving ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : <UploadIcon aria-hidden />}
      {saving ? "Importing…" : label}
    </Button>
  );

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h1 className="text-[clamp(1.75rem,3.5vw,2.25rem)] leading-tight font-extrabold tracking-[-0.03em]">Your CVs</h1>
        <div className="flex flex-wrap items-center gap-2">
          {paid && (
            <Button asChild variant="outline" className="h-10 rounded-full px-4">
              <Link href="/dashboard/cv/ai">
                AI tailoring
                <span className="text-muted-foreground tabular-nums">{aiStatusLabel(ai)}</span>
              </Link>
            </Button>
          )}
          {main && paid && importButton("Import CV", "h-10 rounded-full px-4")}
        </div>
      </header>

      {!paid && <PaidPlanNote className="mb-8" hasCvs={Boolean(main)} />}
      {!main && !paid ? null : !main ? (
        <div className="grid justify-items-center gap-6 rounded-3xl border border-dashed px-6 py-16 text-center sm:py-24">
          <div className="grid gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-balance">You don&apos;t have a CV yet</h2>
            <p className="max-w-sm text-pretty text-muted-foreground">Start one here, or import the CV you already have.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild className="h-11 rounded-full px-5 text-sm">
              <Link href="/dashboard/cv/main">
                <PlusIcon aria-hidden />
                Create your CV
              </Link>
            </Button>
            {importButton("Import a CV", "h-11 rounded-full px-5 text-sm")}
          </div>
        </div>
      ) : (
        <div className="grid gap-10">
          <ul className={cn(surface, "overflow-hidden")}>
            <CvRow
              cv={main}
              title="Main CV"
              detail={[[main.data.basics.name, main.data.basics.headline].filter((part) => part.trim()).join(" · ") || "Nothing written yet", edited(main.updatedAt)].join(" · ")}
              preparing={preparing === main.id}
              locked={preparing !== null}
              onDownload={() => download(main)}
              onDelete={deleteAll}
              deleteLabel="Delete all CVs"
            />
          </ul>

          <section className="grid gap-3" aria-labelledby="tailored-heading">
            <div className="flex items-baseline gap-2">
              <h2 id="tailored-heading" className="text-lg font-bold tracking-tight">
                Tailored to jobs
              </h2>
              {tailored.length > 0 && <span className="text-sm text-muted-foreground tabular-nums">{tailored.length}</span>}
            </div>
            {tailored.length > 0 ? (
              <ul className={cn(surface, "divide-y overflow-hidden dark:divide-white/[0.06]")}>
                {tailored.map((cv) => (
                  <CvRow
                    key={cv.id}
                    cv={cv}
                    title={cv.title}
                    detail={edited(cv.updatedAt)}
                    preparing={preparing === cv.id}
                    locked={preparing !== null}
                    onDownload={() => download(cv)}
                    onDelete={() => deleteCopy(cv)}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                None yet.{" "}
                <Link href="/jobs" className="font-medium text-foreground underline-offset-4 hover:underline">
                  Open a job
                </Link>{" "}
                and choose Match my CV to tailor a copy to it.
              </p>
            )}
          </section>
        </div>
      )}

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImport={importIntoMain} />
    </>
  );
}
