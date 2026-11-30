const number = new Intl.NumberFormat("en");
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 0 });

/** How many remote roles show pay at all, as a half-circle gauge with the share written in its middle. */
export function PayGauge({ shown, total }: { shown: number; total: number }) {
  const share = total ? shown / total : 0;
  const arc = "M 12 100 A 88 88 0 0 1 188 100";
  return (
    <figure className="flex flex-col items-center text-center">
      <div className="relative w-full max-w-[15rem]">
        <svg viewBox="0 0 200 108" className="block w-full" aria-hidden>
          <path d={arc} fill="none" className="stroke-muted" strokeWidth={16} strokeLinecap="round" />
          <path d={arc} fill="none" className="stroke-chart-bar" strokeWidth={16} strokeLinecap="round" pathLength={100} strokeDasharray={`${share * 100} 100`} />
        </svg>
        <p className="absolute inset-x-0 bottom-0 text-4xl font-extrabold tracking-[-0.04em] tabular-nums">{percent.format(share)}</p>
      </div>
      <figcaption className="mt-3 max-w-[18rem] text-sm text-pretty text-muted-foreground">
        {number.format(shown)} of {number.format(total)} open remote roles show pay on the listing.
      </figcaption>
    </figure>
  );
}
