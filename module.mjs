// @ts-check
import { appRoot } from "@prisma/composer";
import apiService from "./apps/api/service.mjs";

// Only the scraping service is provisioned on Prisma Cloud. apps/web is the
// marketing site; it deploys separately.
export default appRoot("trawl", ({ provision }) => {
  provision(apiService);
});
