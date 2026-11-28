// Where the service worker (public/sw.js) is registered from. In development it
// runs in a mode that caches nothing: the dev server keeps its files' names as
// they change, so a cached copy would serve yesterday's code. Push alerts still
// work there, which is why it's registered at all outside production.
export const SERVICE_WORKER_URL = process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?dev=1";
