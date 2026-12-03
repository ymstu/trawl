// @ts-check
import { appRoot } from "@prisma/composer";
import apiService from "./apps/api/service.mjs";
import webService from "./apps/web/service.mjs";

export default appRoot("trawl", ({ provision }) => {
  provision(apiService);
  provision(webService);
});
