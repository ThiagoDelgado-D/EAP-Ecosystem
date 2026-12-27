import { join } from "node:path";

export interface AppFiles {
  apiEntry: string;
  apiWorkingDirectory: string;
  schemaMigrations: string;
  webDist: string;
}

export type AppFilesSource =
  | { packaged: true; resourcesPath: string }
  | { packaged: false; repositoryRoot: string };

export const appFiles = (source: AppFilesSource): AppFiles => {
  if (source.packaged) {
    const apiFolder = join(source.resourcesPath, "api");
    return {
      apiEntry: join(apiFolder, "server", "main.mjs"),
      apiWorkingDirectory: apiFolder,
      schemaMigrations: join(apiFolder, "schema-migrations.json"),
      webDist: join(source.resourcesPath, "web"),
    };
  }
  const apiFolder = join(source.repositoryRoot, "apps", "api");
  return {
    apiEntry: join(apiFolder, "dist", "apps", "api", "src", "main.js"),
    apiWorkingDirectory: apiFolder,
    schemaMigrations: join(apiFolder, "dist", "schema-migrations.json"),
    webDist: join(
      source.repositoryRoot,
      "apps",
      "web",
      "dist",
      "web",
      "browser",
    ),
  };
};
