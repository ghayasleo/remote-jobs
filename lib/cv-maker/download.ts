"use client";

import type { CvData } from "./model";

// Getting a CV out of the browser: the files it downloads and the LaTeX it
// opens in Overleaf. Used by the CV list and the editor.

export const cvFileName = (cv: CvData, extension: string) =>
  `${(cv.basics.name || "CV").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "CV"}-CV.${extension}`;

export function downloadFile(name: string, bytes: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the LaTeX as a new Overleaf project, using Overleaf's documented "open a snippet" form. */
export function openInOverleaf(tex: string, projectName: string) {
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
