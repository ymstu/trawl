// Prisma Cloud compute mounts the process home read-only, and camoufox installs
// its browser under the user cache directory. Point XDG_CACHE_HOME at a writable
// location before any module that reads it is evaluated (camoufox resolves the
// directory once, at import time).

const cache = process.env.XDG_CACHE_HOME
if (!cache || cache.startsWith("/mnt/app/")) {
  process.env.XDG_CACHE_HOME = "/tmp/cache"
}

await import("./index")
