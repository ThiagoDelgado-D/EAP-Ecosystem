import type {
  RecoveryKeyChallenge,
  RecoveryKeyCheck,
  RecoveryKeyScreenMode,
} from "../../screens/recovery-key/contract.js";
import type { RecoveryKey } from "../recovery-key/index.js";
import type { RandomPosition } from "./common/random-position.port.js";

export const WORDS_TO_TYPE_BACK = 3;

export const RECOVERY_KEY_WORDS = 12;

export interface ChallengeForDependencies {
  randomPosition: RandomPosition;
}

export interface ChallengeForInput {
  recoveryKey: RecoveryKey;
  mode: Exclude<RecoveryKeyScreenMode, "test">;
}

export const challengeFor = (
  { randomPosition }: ChallengeForDependencies,
  { recoveryKey, mode }: ChallengeForInput,
): RecoveryKeyChallenge => {
  const words = recoveryKey.words.split(" ");
  const positions = new Set<number>();
  while (positions.size < WORDS_TO_TYPE_BACK) {
    positions.add(randomPosition.among(words.length));
  }
  return { mode, words, positions: [...positions].sort((a, b) => a - b) };
};

export const testChallenge = (): RecoveryKeyChallenge => ({
  mode: "test",
  words: [],
  positions: Array.from(
    { length: RECOVERY_KEY_WORDS },
    (_, index) => index + 1,
  ),
});

const normalize = (typed: string): string => typed.trim().toLowerCase();

export const checkChallenge = (
  challenge: RecoveryKeyChallenge,
  typedWords: unknown,
): RecoveryKeyCheck => {
  const typed = Array.isArray(typedWords) ? typedWords : [];
  const wrongPositions = challenge.positions.filter((position, index) => {
    const word = typed[index];
    return (
      typeof word !== "string" ||
      normalize(word) !== challenge.words[position - 1]
    );
  });
  if (wrongPositions.length > 0) {
    return { confirmed: false, wrongPositions };
  }
  return { confirmed: true };
};
