import type { Metafile } from "esbuild";
import { describe, expect, it } from "vitest";
import { bundledFakes } from "./bundled-fakes.js";

const mainProcessBundle = (
  inputs: Record<string, number>,
): Metafile["outputs"][string] => ({
  bytes: Object.values(inputs).reduce((total, bytes) => total + bytes, 0),
  inputs: Object.fromEntries(
    Object.entries(inputs).map(([input, bytesInOutput]) => [
      input,
      { bytesInOutput },
    ]),
  ),
  imports: [],
  exports: [],
});

const metafileWith = (
  outputs: Record<string, Metafile["outputs"][string]>,
): Metafile => ({ inputs: {}, outputs });

describe("bundledFakes", () => {
  it("should find nothing when the bundle carries only the app's code", () => {
    const metafile = metafileWith({
      "dist/main/main.js": mainProcessBundle({
        "src/main/main.ts": 9_204,
        "src/main/keystore/adapters/electron-keystore.ts": 1_377,
        "src/main/restore/common/put-backup-in-place.ts": 2_918,
      }),
    });

    expect(bundledFakes(metafile)).toEqual([]);
  });

  it("should name each fake whose code reaches the bundle", () => {
    const metafile = metafileWith({
      "dist/main/main.js": mainProcessBundle({
        "src/main/main.ts": 9_204,
        "src/main/keystore/common/testing/fake-keystore.ts": 811,
        "src/main/restore/common/testing/fake-backup-files.ts": 1_052,
      }),
    });

    expect(bundledFakes(metafile)).toEqual([
      "src/main/keystore/common/testing/fake-keystore.ts",
      "src/main/restore/common/testing/fake-backup-files.ts",
    ]);
  });

  it("should leave out a fake the bundle loaded but shook away", () => {
    const metafile = metafileWith({
      "dist/main/main.js": mainProcessBundle({
        "src/main/database-key/index.ts": 0,
        "src/main/database-key/common/testing/fake-database-key-storage.ts": 0,
      }),
    });

    expect(bundledFakes(metafile)).toEqual([]);
  });

  it("should not take a folder named testing outside common for a fake", () => {
    const metafile = metafileWith({
      "dist/main/main.js": mainProcessBundle({
        "src/main/restore/adapters/testing/details-sealed-by-the-api.ts": 640,
        "../../../node_modules/some-package/testing/index.js": 233,
      }),
    });

    expect(bundledFakes(metafile)).toEqual([]);
  });
});
