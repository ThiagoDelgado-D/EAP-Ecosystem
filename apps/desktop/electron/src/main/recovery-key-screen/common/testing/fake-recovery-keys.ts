import type { RecoveryKey } from "../../../recovery-key/index.js";

const WORDS = 12;
const SECRET_BYTES = 16;

const normalized = (typed: string): string =>
  typed.trim().toLowerCase().replaceAll(/\s+/g, " ");

export class FakeRecoveryKeys {
  private readonly generated = new Map<string, RecoveryKey>();

  generate(): RecoveryKey {
    const tag = crypto.randomUUID().slice(0, 8);
    const recoveryKey = {
      words: Array.from(
        { length: WORDS },
        (_, index) => `word${index + 1}${tag}`,
      ).join(" "),
      secret: crypto.getRandomValues(new Uint8Array(SECRET_BYTES)),
    };
    this.generated.set(recoveryKey.words, recoveryKey);
    return recoveryKey;
  }

  read(typed: string): RecoveryKey | undefined {
    return this.generated.get(normalized(typed));
  }
}
