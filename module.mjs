// @ts-check
import { appRoot } from "@prisma/composer";
import webService from "./apps/web/service.mjs";

// trawl.api is not provisioned on Prisma Cloud: it needs camoufox's browser
// binaries and a writable cache directory, which this compute target does not
// provide. It deploys from apps/api/Dockerfile instead.
export default appRoot("trawl", ({ provision }) => {
  provision(webService);
});
