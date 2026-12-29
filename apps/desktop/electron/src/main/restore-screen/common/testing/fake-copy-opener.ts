import type { RecoveryKey } from "../../../recovery-key/index.js";
import type { CopyOpener, CopyOpening } from "../copy-opener.port.js";

export class FakeCopyOpener implements CopyOpener {
  readonly openedCopies: string[] = [];

  constructor(
    private readonly openings: Record<string, CopyOpening> = {},
    private readonly opensWith?: RecoveryKey,
  ) {}

  open(copy: string, recoveryKey: RecoveryKey): CopyOpening {
    this.openedCopies.push(copy);
    if (this.opensWith && this.opensWith.words !== recoveryKey.words) {
      return { opened: false, problem: "words-rejected" };
    }
    return this.openings[copy] ?? { opened: false, problem: "copy-damaged" };
  }
}
