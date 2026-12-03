import { chmod, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

// Builds the directory the Prisma Cloud `node` adapter ships for trawl.api.
//
// The service ships `dependencies: "bundled"`: the bundle below is complete, so
// deploy copies it verbatim instead of tracing imports with @vercel/nft. That
// trace cannot be used here: it does not parse TypeScript, reads every absolute
// path a dependency touches (camoufox scans /sys and /proc, playwright-core
// probes container markers), and refuses to stage anything outside the project.
//
// The API is bundled to one JS file. playwright-core (it resolves files from
// its own package directory) and the impit/node-wreq native bindings stay
// external and are copied with their platform packages. camoufox is bundled so
// its JS dependencies do not need to be staged, and its data files — read
// through a variable path — are copied next to the bundle.

const root = fileURLToPath(new URL("../", import.meta.url))
const out = join(root, "apps/api/dist")
const externalPackages = ["playwright-core", "impit", "node-wreq"]

await rm(out, { recursive: true, force: true })

const result = await Bun.build({
  entrypoints: [join(root, "apps/api/src/prismaCloudEntry.ts")],
  outdir: out,
  target: "bun",
  format: "esm",
  naming: "index.js",
  external: externalPackages,
})

if (!result.success) {
  for (const log of result.logs) console.error(log)
  process.exit(1)
}

// powProcess spawns this by a path relative to import.meta.url, which the
// bundle keeps as the bundle directory.
await cp(
  join(root, "packages/tiers/src/utils/nativePowSolver.ts"),
  join(out, "nativePowSolver.ts"),
)

// Bundled camoufox reads these from `path.join(import.meta.dirname, "data-files")`.
const require = createRequire(import.meta.url)
const camoufox = dirname(require.resolve("camoufox/package.json"))
await cp(join(camoufox, "dist", "data-files"), join(out, "data-files"), { recursive: true })

const copied = new Set<string>()
const queue = [...externalPackages]

while (queue.length > 0) {
  const name = queue.shift()
  if (!name || copied.has(name)) continue

  let manifestPath: string
  try {
    manifestPath = require.resolve(`${name}/package.json`)
  } catch {
    // Optional platform bindings that this install does not contain.
    continue
  }

  copied.add(name)
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"))
  const target = join(out, "node_modules", ...name.split("/"))
  await mkdir(dirname(target), { recursive: true })
  await cp(dirname(manifestPath), target, { recursive: true, verbatimSymlinks: true })

  for (const dependency of Object.keys({
    ...manifest.dependencies,
    ...manifest.optionalDependencies,
  })) {
    if (!copied.has(dependency)) queue.push(dependency)
  }
}

// Diagnostic: does the artifact keep the executable bit?
const probe = join(out, "exec-probe.sh")
await writeFile(probe, "#!/bin/sh\nexit 0\n")
await chmod(probe, 0o755)

console.log(`[build-api-deploy] bundle ready at ${out} (${copied.size} packages copied)`)
