// Prisma Cloud compute mounts the process home read-only. camoufox installs its
// browser under the user cache directory, so pick the writable directory with
// the most free space before any module that reads it is evaluated.

import { mkdirSync, rmSync, statfsSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const candidates = [
  "/tmp",
  "/var/tmp",
  "/mnt/app",
  "/mnt/app/data",
  "/mnt/app/home",
  "/data",
  process.cwd(),
]

let best: { dir: string; free: number } | undefined

for (const dir of candidates) {
  try {
    mkdirSync(dir, { recursive: true })
    const probe = join(dir, ".trawl-write-probe")
    writeFileSync(probe, "ok")
    rmSync(probe)
    const stats = statfsSync(dir)
    const free = Number(stats.bavail) * Number(stats.bsize)
    console.log(`[fs] ${dir} writable, ${(free / 1e9).toFixed(2)} GB free`)
    if (!best || free > best.free) best = { dir, free }
  } catch (error) {
    console.log(`[fs] ${dir} not usable: ${(error as NodeJS.ErrnoException).code ?? error}`)
  }
}

if (best) {
  process.env.XDG_CACHE_HOME = join(best.dir, "trawl-cache")
  process.env.TMPDIR = join(best.dir, "trawl-tmp")
  mkdirSync(process.env.TMPDIR, { recursive: true })
  console.log(`[fs] using ${best.dir} (${(best.free / 1e9).toFixed(2)} GB free)`)
}

// camoufox reads its install dir once, when its module is evaluated, so set the
// writable cache location before importing the app.
await import("./index")
