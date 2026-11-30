import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CvWorkspace } from "@/components/cv-maker/cv-workspace";
import { CV_MAKER_ENABLED } from "@/lib/features";

export const metadata: Metadata = { title: "CV" };

// A private editor drawn in the browser: no need for Next to check it can be shown before its id is known.
export const instant = false;

type Props = PageProps<"/dashboard/cv/[id]">;

// The main CV's address is known ahead; a tailored CV's id is filled in when it's opened.
export function generateStaticParams() {
  return [{ id: "main" }];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One CV in the editor: the main one at /dashboard/cv/main, a tailored one by its id. */
export default function CvEditorPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-96" aria-busy="true" />}>
      <CvEditor params={params} />
    </Suspense>
  );
}

async function CvEditor({ params }: Pick<Props, "params">) {
  const { id } = await params;
  // Development only for now (see lib/features.ts). Checked once the id is known: a 404 here,
  // before it, would leave Next nothing to show for ids it hasn't seen.
  if (!CV_MAKER_ENABLED || (id !== "main" && !UUID.test(id))) notFound();
  return <CvWorkspace key={id} recordId={id === "main" ? undefined : id} />;
}
