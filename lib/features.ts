/**
 * The CV tools (the CV maker, with a main CV and copies tailored to jobs made
 * with LaTeX in the browser, and Match my CV on job pages, which needs the paid
 * plan) and the signed-in account MCP server: development only for now. In
 * production their pages and APIs answer 404.
 */
export const CV_MAKER_ENABLED = process.env.NODE_ENV === "development";
export const ACCOUNT_MCP_ENABLED = process.env.NODE_ENV === "development";
