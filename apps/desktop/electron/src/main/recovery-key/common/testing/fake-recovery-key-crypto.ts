import type {
  RecoveryKeyCrypto,
  SealedDatabaseKey,
} from "../recovery-key-crypto.port.js";

const hexOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");

const sealOf = (secret: Uint8Array, associatedData: string): string =>
  `${hexOf(secret)}|${associatedData}`;

export class FakeRecoveryKeyCrypto implements RecoveryKeyCrypto {
  constructor(private readonly nextSecrets: Uint8Array[] = []) {}

  generateSecret(): Uint8Array {
    const secret = this.nextSecrets.shift();
    if (!secret) throw new Error("the fake crypto has no secret left to give");
    return secret;
  }

  fingerprint(secret: Uint8Array): string {
    return `fingerprint:${hexOf(secret)}`;
  }

  seal(
    databaseKey: string,
    secret: Uint8Array,
    associatedData: string,
  ): SealedDatabaseKey {
    return {
      salt: "fake-salt",
      nonce: "fake-nonce",
      ciphertext: databaseKey,
      tag: sealOf(secret, associatedData),
    };
  }

  open(
    sealed: SealedDatabaseKey,
    secret: Uint8Array,
    associatedData: string,
  ): string | undefined {
    if (sealed.tag !== sealOf(secret, associatedData)) return undefined;
    return sealed.ciphertext;
  }
}
