import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { appFiles } from "./app-files.js";

describe("appFiles", () => {
  it("should run the bundled API and serve the web client from the installed app's resources", () => {
    const installedResources = join("/opt", "Cauce", "resources");

    expect(
      appFiles({ packaged: true, resourcesPath: installedResources }),
    ).toEqual({
      apiEntry: join(installedResources, "api", "server", "main.mjs"),
      apiWorkingDirectory: join(installedResources, "api"),
      webDist: join(installedResources, "web"),
    });
  });

  it("should run the built API and web client from the checkout during development", () => {
    const checkout = join("/home", "learner", "projects", "cauce");

    expect(appFiles({ packaged: false, repositoryRoot: checkout })).toEqual({
      apiEntry: join(
        checkout,
        "apps",
        "api",
        "dist",
        "apps",
        "api",
        "src",
        "main.js",
      ),
      apiWorkingDirectory: join(checkout, "apps", "api"),
      webDist: join(checkout, "apps", "web", "dist", "web", "browser"),
    });
  });
});
