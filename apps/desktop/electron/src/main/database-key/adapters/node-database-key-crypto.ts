import { hkdfSync, randomBytes } from "node:crypto";
import type { DatabaseKeyCrypto } from "../common/database-key-crypto.port.js";

const DATABASE_KEY_BYTES = 32;
const SECRET_BYTES = 32;

export const nodeDatabaseKeyCrypto: DatabaseKeyCrypto = {
  generateKey: () => randomBytes(DATABASE_KEY_BYTES).toString("hex"),
  deriveSecret: (databaseKey, label) =>
    Buffer.from(
      hkdfSync(
        "sha256",
        Buffer.from(databaseKey, "hex"),
        Buffer.alloc(0),
        label,
        SECRET_BYTES,
      ),
    ).toString("hex"),
};
