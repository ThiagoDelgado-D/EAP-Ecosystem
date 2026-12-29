import { describe, expect, it } from "vitest";
import { stopApi } from "./stop-api.js";
import { FakeApiProcess } from "./testing/fake-api-process.js";

describe("stopApi", () => {
  it("should ask the API to shut down and wait until it exits", async () => {
    const api = new FakeApiProcess();

    const stopping = stopApi({ api });
    api.exit(0);
    await stopping;

    expect(api.received).toEqual([{ type: "shutdown" }]);
  });
});
