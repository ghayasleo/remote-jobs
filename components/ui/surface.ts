// The site's card surface, the same on the home page and the dashboard: a
// soft, lifted card on the light page (a hairline ring and a long, faint
// shadow); at night, a faint white wash with a hairline and a lit top edge,
// since shadows don't read on near-black.
export const surface =
  "rounded-3xl bg-card ring-1 ring-black/[0.06] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_16px_40px_-20px_rgb(0_0_0/0.14)] dark:bg-transparent dark:bg-[linear-gradient(180deg,rgb(255_255_255/0.05),rgb(255_255_255/0.015))] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] dark:ring-white/[0.08]";

/** A surface that opens something: it lifts a little on hover, and its ring brightens at night. */
export const liftOnHover = "transition-[translate,box-shadow] duration-300 ease-out hover:-translate-y-0.5 dark:hover:ring-white/[0.14]";
