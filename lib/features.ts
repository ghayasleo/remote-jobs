/**
 * The CV tools (the CV maker, with a main CV and copies tailored to jobs made
 * with LaTeX in the browser, Match my CV on job pages, AI tailoring, Matches),
 * the Prices page and the paid plans. On under `next dev`; in production only
 * when the build's environment has NEXT_PUBLIC_CV_TOOLS=on (it's read at
 * build time, so switching it needs a new build). Off, their pages and APIs
 * answer 404.
 */
export const CV_MAKER_ENABLED = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_CV_TOOLS === "on";

/** The signed-in account MCP server: development only for now. */
export const ACCOUNT_MCP_ENABLED = process.env.NODE_ENV === "development";
