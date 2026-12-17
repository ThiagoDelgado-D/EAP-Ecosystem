import { randomBytes } from "node:crypto";
import {
  entropyToMnemonic,
  mnemonicToEntropy,
  validateMnemonic,
} from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";

export interface RecoveryKey {
  words: string;
  secret: Uint8Array;
}

const RECOVERY_KEY_BYTES = 16;

export const recoveryKeyFrom = (secret: Uint8Array): RecoveryKey => ({
  words: entropyToMnemonic(secret, wordlist),
  secret,
});

export const generateRecoveryKey = (): RecoveryKey =>
  recoveryKeyFrom(new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)));

export const readRecoveryKey = (typed: string): RecoveryKey | undefined => {
  const words = typed.trim().toLowerCase().split(/\s+/).join(" ");
  if (!validateMnemonic(words, wordlist)) return undefined;

  const secret = mnemonicToEntropy(words, wordlist);
  if (secret.length !== RECOVERY_KEY_BYTES) return undefined;

  return { words, secret };
};
