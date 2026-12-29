import type { RecoveredBackup } from "../../../restore/index.js";
import type { CopyPlacer, CopyPlacing } from "../copy-placer.port.js";

export class FakeCopyPlacer implements CopyPlacer {
  readonly placedCopies: { copy: string; recovered: RecoveredBackup }[] = [];

  constructor(
    private readonly answer: CopyPlacing = { placed: true, keyKept: true },
  ) {}

  place(copy: string, recovered: RecoveredBackup): Promise<CopyPlacing> {
    this.placedCopies.push({ copy, recovered });
    return Promise.resolve(this.answer);
  }
}
