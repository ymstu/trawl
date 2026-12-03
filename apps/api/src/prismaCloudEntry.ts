// Prisma Compute runs deployed services on a distroless Bun image: no shell,
// no GTK/NSS/X11 system libraries, and no writable volume large enough for
// camoufox's ~1.3 GB browser. A warm pool therefore cannot start here.
//
// Boot with a cold pool instead: the API listens immediately and serves
// tier-1 requests, and the first browser-backed request warms the pool (and
// fails on this target). Full tier 2-4 scraping stays on the Docker image in
// apps/api/Dockerfile, which bundles the browser and its libraries.

export {}

if (process.env.BROWSER_COLD_BOOT === undefined) {
  process.env.BROWSER_COLD_BOOT = "true"
}

await import("./index")
