// Temporary diagnostics for Prisma Cloud compute: find out which mounts are
// writable, whether they keep directory permissions, and whether a file we ship
// in the bundle stays executable. Remove once the deploy path is settled.

import fs from "node:fs"
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { spawnSync } from "node:child_process"

const describe = (path: string): string => {
  try {
    const st = statSync(path)
    return `mode=${(st.mode & 0o7777).toString(8)} uid=${st.uid} gid=${st.gid}`
  } catch (error) {
    return `stat failed: ${(error as NodeJS.ErrnoException).code ?? error}`
  }
}

console.log(`[diag] uid=${process.getuid?.()} gid=${process.getgid?.()} HOME=${process.env.HOME} cwd=${process.cwd()}`)
try {
  const mounts = fs
    .readFileSync("/proc/mounts", "utf8")
    .split("\n")
    .filter((line) => line.includes(" /mnt") || line.includes(" /tmp ") || line.includes(" /dev/shm ") || line.includes(" / "))
  console.log(`[diag] mounts:\n${mounts.join("\n")}`)
} catch (error) {
  console.log(`[diag] mounts unreadable: ${error}`)
}

try {
  console.log(`[diag] /mnt/app/home entries: ${fs.readdirSync("/mnt/app/home").join(", ")}`)
  for (const entry of fs.readdirSync("/mnt/app/home")) {
    console.log(`[diag]   ${entry} ${describe(join("/mnt/app/home", entry))}`)
  }
} catch (error) {
  console.log(`[diag] /mnt/app/home listing failed: ${error}`)
}

// The bundle is read-only, but a shipped file may keep its executable bit.
const shipped = join(import.meta.dir, "exec-probe.sh")
console.log(`[diag] shipped probe ${describe(shipped)}`)
const shippedRun = spawnSync(shipped, { timeout: 5_000 })
console.log(`[diag] shipped probe run: status=${shippedRun.status} error=${shippedRun.error?.message ?? "none"}`)

for (const dir of ["/mnt/app/home", "/tmp", "/var/tmp", "/dev/shm"]) {
  const unique = join(dir, `trawl-diag-${Date.now()}-${process.pid}`)
  try {
    mkdirSync(unique)
    console.log(`[diag] ${unique} ${describe(unique)}`)
    const sub = join(unique, "sub")
    mkdirSync(sub)
    console.log(`[diag] ${sub} ${describe(sub)}`)
    const script = join(sub, "run.sh")
    writeFileSync(script, "#!/bin/sh\nexit 0\n")
    console.log(`[diag] ${script} written ${describe(script)}`)
    try {
      fs.chmodSync(script, 0o755)
      console.log(`[diag] chmod ok ${describe(script)}`)
    } catch (error) {
      console.log(`[diag] chmod failed: ${(error as NodeJS.ErrnoException).code ?? error}`)
    }
    const run = spawnSync(script, { timeout: 5_000 })
    console.log(`[diag] run: status=${run.status} error=${run.error?.message ?? "none"}`)
  } catch (error) {
    console.log(`[diag] ${unique} failed: ${(error as NodeJS.ErrnoException).code ?? error}`)
  } finally {
    rmSync(unique, { recursive: true, force: true })
  }
}

// Point the launcher at a cache on the roomiest mount for now; the diagnostics
// above decide the final layout.
process.env.XDG_CACHE_HOME = "/mnt/app/home/trawl-cache"
process.env.TMPDIR = "/mnt/app/home/trawl-tmp"

await import("./index")
