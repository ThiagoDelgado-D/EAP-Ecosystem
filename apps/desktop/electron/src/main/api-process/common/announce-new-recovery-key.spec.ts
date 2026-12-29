import { describe, expect, it } from "vitest";
import { announceNewRecoveryKey } from "./announce-new-recovery-key.js";
import { FakeApiProcess } from "./testing/fake-api-process.js";

describe("announceNewRecoveryKey", () => {
  it("should tell the API that a new recovery key was written", () => {
    const api = new FakeApiProcess();

    announceNewRecoveryKey({ api });

    expect(api.received).toEqual([{ type: "new-recovery-key" }]);
  });
});
