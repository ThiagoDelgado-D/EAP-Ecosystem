import type { RecoveryKey } from "../../../recovery-key/index.js";

export const fakeRecoveryKeyFor = (words: readonly string[]): RecoveryKey => ({
  words: words.join(" "),
  secret: new TextEncoder().encode(words.join(" ")),
});

export const fakeReadRecoveryKey =
  (readableWords: readonly string[]) =>
  (typed: string): RecoveryKey | undefined =>
    typed === readableWords.join(" ")
      ? fakeRecoveryKeyFor(readableWords)
      : undefined;
