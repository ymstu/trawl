// Prisma Cloud compute gives the process a read-only $HOME and a small /tmp.
// camoufox installs a ~1.3 GB browser into $XDG_CACHE_HOME/camoufox on first
// launch, and its unzipper chmods every extracted file — which this container's
// data mount rejects with EPERM. Pick a writable, executable directory with
// room to spare, and make chmod best-effort before camoufox is imported.

import fs from "node:fs"
import { mkdirSync, mkdtempSync, rmSync, statfsSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { spawnSync } from "node:child_process"

const ignoreOnDataMount = new Set(["EPERM", "ENOTSUP", "ENOSYS", "EACCES"])

const originalChmodSync = fs.chmodSync
// @ts-expect-error - the fs default export is the mutable CJS module object.
fs.chmodSync = (path: fs.PathLike, mode: fs.Mode) => {
  try {
    return originalChmodSync(path, mode)
  } catch (error) {
    if (ignoreOnDataMount.has((error as NodeJS.ErrnoException).code ?? "")) return
    throw error
  }
}

const candidates = [
  "/mnt/app/home",
  "/",
  "/var",
  "/var/cache",
  "/opt",
  "/root",
  "/home",
  "/tmp",
  "/var/tmp",
  "/dev/shm",
  process.cwd(),
]

const dirs: { dir: string; free: number }[] = []

for (const dir of candidates) {
  try {
    mkdirSync(dir, { recursive: true })
    const probe = join(dir, ".trawl-write-probe")
    writeFileSync(probe, "ok")
    rmSync(probe)

    // The unzipper chmods files, but what matters for camoufox is whether the
    // mount already marks new files executable.
    const script = join(dir, ".trawl-exec-probe")
    writeFileSync(script, "#!/bin/sh\nexit 0\n")
    const mode = fs.statSync(script).mode & 0o777
    const run = spawnSync(script, { timeout: 5_000 })
    rmSync(script)

    const stats = statfsSync(dir)
    const free = Number(stats.bavail) * Number(stats.bsize)
    const executable = run.status === 0
    console.log(
      `[fs] ${dir} free=${(free / 1e9).toFixed(2)}GB mode=${mode.toString(8)} exec=${executable ? "yes" : `no (${run.error?.message ?? run.status})`}`,
    )
    dirs.push({ dir, free })
  } catch (error) {
    console.log(`[fs] ${dir} unusable: ${(error as NodeJS.ErrnoException).code ?? error}`)
  }
}

const roomy = dirs.filter((d) => d.free > 3_000_000_000).sort((a, b) => b.free - a.free)
const chosen = roomy[0] ?? dirs.sort((a, b) => b.free - a.free)[0]

if (chosen) {
  const cache = join(chosen.dir, "trawl-cache")
  const tmp = join(chosen.dir, "trawl-tmp")
  mkdirSync(cache, { recursive: true })
  mkdirSync(tmp, { recursive: true })
  const made = mkdtempSync(join(tmp, "selftest-"))
  rmSync(made, { recursive: true, force: true })
  process.env.XDG_CACHE_HOME = cache
  process.env.TMPDIR = tmp
  console.log(`[fs] cache=${cache} tmp=${tmp} (${(chosen.free / 1e9).toFixed(2)}GB free)`)
} else {
  console.log("[fs] no writable directory found")
}

await import("./index")
