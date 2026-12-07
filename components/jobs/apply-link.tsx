"use client";

import { track } from "@/lib/analytics/track";

/** The link to a role's own posting, counted as an application started. */
export function ApplyLink({
  company,
  jobId,
  ...props
}: React.ComponentProps<"a"> & { company: string; jobId: string }) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      {...props}
      onClick={(event) => {
        track("job_apply", { company, job_id: jobId });
        props.onClick?.(event);
      }}
    />
  );
}
