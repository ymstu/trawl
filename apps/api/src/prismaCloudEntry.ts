// Prisma Cloud compute mounts the process home read-only for the usual cache
// path, so pick a writable directory and verify it supports what camoufox's
// installer needs before importing the app.

import { chmodSync, mkdirSync, mkdtempSync, rmSync, statfsSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const candidates = ["/tmp", "/var/tmp", "/mnt/app/home", process.cwd()]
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
  const tmp = join(best.dir, "trawl-tmp")
  const cache = join(best.dir, "trawl-cache")
  mkdirSync(tmp, { recursive: true })
  mkdirSync(cache, { recursive: true })
  chmodSync(tmp, 0o777)
  chmodSync(cache, 0o777)
  try {
    const made = mkdtempSync(join(tmp, "selftest-"))
    rmSync(made, { recursive: true, force: true })
    console.log(`[fs] mkdtemp works in ${tmp}`)
  } catch (error) {
    console.log(`[fs] mkdtemp FAILS in ${tmp}: ${(error as NodeJS.ErrnoException).code ?? error}`)
  }
  process.env.XDG_CACHE_HOME = cache
  process.env.TMPDIR = tmp
  console.log(`[fs] using ${best.dir} (${(best.free / 1e9).toFixed(2)} GB free)`)
}

await import("./index")
