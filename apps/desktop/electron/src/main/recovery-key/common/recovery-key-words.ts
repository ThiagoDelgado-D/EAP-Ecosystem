import {
  entropyToMnemonic,
  mnemonicToEntropy,
  validateMnemonic,
} from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import type { RecoveryKey } from "./recovery-key.types.js";

export const RECOVERY_KEY_BYTES = 16;

export const recoveryKeyFrom = (secret: Uint8Array): RecoveryKey => ({
  words: entropyToMnemonic(secret, wordlist),
  secret,
});

export const readRecoveryKey = (typed: string): RecoveryKey | undefined => {
  const words = typed.trim().toLowerCase().replaceAll(/\s+/g, " ");
  if (!validateMnemonic(words, wordlist)) return undefined;

  const secret = mnemonicToEntropy(words, wordlist);
  if (secret.length !== RECOVERY_KEY_BYTES) return undefined;

  return { words, secret };
};
