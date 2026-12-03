// @ts-check
import node from "@prisma/composer/node";
import { compute } from "@prisma/composer-prisma-cloud";

export default compute({
  name: "api",
  deps: {},
  // `scripts/build-api-deploy.ts` emits a complete bundle (JS plus the native
  // packages that cannot be bundled), so deploy copies it as-is.
  build: node({ module: import.meta.url, dir: "dist", entry: "index.js", dependencies: "bundled" }),
});
