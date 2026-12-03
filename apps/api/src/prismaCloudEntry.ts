// Temporary diagnostics: what can the Prisma Cloud compute runtime execute?
import fs from "node:fs"
import { copyFileSync, chmodSync, existsSync } from "node:fs"
import { join } from "node:path"
import { spawnSync } from "node:child_process"

const check = (path: string) => console.log(`[diag] ${existsSync(path) ? "yes" : "no "} ${path}`)

for (const path of [
  "/bin/sh",
  "/bin/bash",
  "/usr/bin/env",
  "/usr/local/bin/bun",
  "/usr/bin/bun",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/usr/bin/firefox",
  "/opt/camoufox/camoufox",
]) check(path)

for (const dir of ["/opt", "/usr/local/bin", "/usr/bin"]) {
  try {
    const names = fs.readdirSync(dir).filter((n) => /chrome|chromium|firefox|camoufox|bun|node|sh|env/i.test(n))
    console.log(`[diag] ${dir}: ${names.slice(0, 40).join(", ") || "(none matching)"}`)
  } catch (error) {
    console.log(`[diag] ${dir}: ${(error as NodeJS.ErrnoException).code ?? error}`)
  }
}

for (const dir of ["/usr/lib/x86_64-linux-gnu", "/lib/x86_64-linux-gnu", "/usr/lib64"]) {
  try {
    const all = fs.readdirSync(dir)
    const wanted = ["libgtk-3", "libnss3", "libnspr4", "libdbus-1", "libasound", "libgbm", "libX11", "libatk-1.0", "libcairo", "libpango", "libfontconfig", "libdrm", "libxkbcommon"]
    console.log(`[diag] ${dir}: ${wanted.map((w) => `${w}=${all.some((n) => n.startsWith(w)) ? "y" : "n"}`).join(" ")}`)
  } catch (error) {
    console.log(`[diag] ${dir}: ${(error as NodeJS.ErrnoException).code ?? error}`)
  }
}

// ELF execution probe: copy the running bun binary somewhere writable.
const bun = process.execPath
console.log(`[diag] execPath=${bun}`)
for (const dir of ["/tmp", "/mnt/app/home"]) {
  const copy = join(dir, `bun-probe-${process.pid}`)
  try {
    copyFileSync(bun, copy)
    chmodSync(copy, 0o755)
    const run = spawnSync(copy, ["--version"], { timeout: 10_000, encoding: "utf8" })
    console.log(`[diag] elf exec ${dir}: status=${run.status} out=${(run.stdout ?? "").trim()} err=${run.error?.message ?? (run.stderr ?? "").trim()}`)
  } catch (error) {
    console.log(`[diag] elf exec ${dir} failed: ${(error as NodeJS.ErrnoException).code ?? error}`)
  } finally {
    try {
      fs.rmSync(copy, { force: true })
    } catch {}
  }
}

const shell = spawnSync("/bin/sh", ["-c", "echo shell-ok"], { timeout: 5_000, encoding: "utf8" })
console.log(`[diag] shell: status=${shell.status} out=${(shell.stdout ?? "").trim()} err=${shell.error?.message ?? (shell.stderr ?? "").trim()}`)

process.exit(0)
