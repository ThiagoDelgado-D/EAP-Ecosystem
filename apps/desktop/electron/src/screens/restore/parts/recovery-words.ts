export const RECOVERY_KEY_LENGTH = 12;

export type WordProblem = "missing" | "unfinished" | "not-a-word";

const LIST_NUMBERING = /^\d+[.)]?$/;

export const wordsFromPaste = (pasted: string): string[] => {
  const pieces = pasted.toLowerCase().split(/\s+/);
  const nonEmpty = pieces.filter((piece) => piece.length > 0);
  return nonEmpty.filter((piece) => !LIST_NUMBERING.test(piece));
};

export const spreadFrom = (
  typed: readonly string[],
  position: number,
  pasted: readonly string[],
): string[] => {
  const spread = [...typed];
  const room = RECOVERY_KEY_LENGTH - position;
  pasted.slice(0, room).forEach((word, offset) => {
    spread[position + offset] = word;
  });
  return spread;
};

export const completionOf = (
  typed: string,
  wordList: readonly string[],
): string | undefined => {
  if (typed.length === 0) return undefined;
  const candidates = wordList.filter((word) => word.startsWith(typed));
  if (candidates.length !== 1) return undefined;
  const [completion] = candidates;
  return completion === typed ? undefined : completion;
};

export const wordProblem = (
  typed: string,
  wordList: readonly string[],
): WordProblem | null => {
  if (typed.length === 0) return "missing";
  if (wordList.includes(typed)) return null;
  if (wordList.some((word) => word.startsWith(typed))) return "unfinished";
  return "not-a-word";
};
