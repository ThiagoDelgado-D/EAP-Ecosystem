import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KEYSTORE_TIMEOUT_MS,
  KeystoreChangedError,
  KeystoreTimeoutError,
  KeystoreUnavailableError,
  loadDatabaseKey,
  type DatabaseKeyLocation,
  type DecryptedSecret,
  type Keystore,
} from "./database-key.js";

interface FakeKeystoreState {
  backend: string;
  available: boolean;
  protecting: boolean;
  generation: number;
  rotated: boolean;
}

class FakeKeystore implements Keystore {
  private readonly state: FakeKeystoreState;

  constructor(state: Partial<FakeKeystoreState> = {}) {
    this.state = {
      backend: "gnome_libsecret",
      available: true,
      protecting: true,
      generation: 1,
      rotated: false,
      ...state,
    };
  }

  backend(): string {
    return this.state.backend;
  }

  isAvailable(): Promise<boolean> {
    return Promise.resolve(this.state.available);
  }

  encrypt(secret: string): Promise<Buffer> {
    const sealed = `${this.state.backend}|${this.state.generation}|${secret}`;
    return Promise.resolve(Buffer.from(sealed).reverse());
  }

  decrypt(encrypted: Buffer): Promise<DecryptedSecret> {
    const [backend, , secret] = Buffer.from(encrypted).reverse().toString().split("|");
    if (backend !== this.state.backend) {
      return Promise.reject(new Error("sealed by another keystore"));
    }
    return Promise.resolve({ secret, shouldReEncrypt: this.state.rotated });
  }

  protects(): boolean {
    return this.state.protecting;
  }
}

describe("loadDatabaseKey", () => {
  let dataFolder: string;
  let location: DatabaseKeyLocation;

  const storedKeyFile = () => JSON.parse(readFileSync(location.keyFile, "utf8"));

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    location = {
      keyFile: join(dataFolder, "database-key.json"),
      databasePath: join(dataFolder, "cauce.db"),
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    rmSync(dataFolder, { recursive: true, force: true });
  });

  describe("on first launch", () => {
    it("should create a 256-bit key", async () => {
      const key = await loadDatabaseKey(new FakeKeystore(), location);

      expect(key).toMatch(/^[0-9a-f]{64}$/);
    });

    it("should keep the key only in its protected form", async () => {
      const key = await loadDatabaseKey(new FakeKeystore(), location);

      expect(readFileSync(location.keyFile, "utf8")).not.toContain(key);
    });

    it("should record which keystore protected the key", async () => {
      await loadDatabaseKey(new FakeKeystore({ backend: "kwallet6" }), location);

      expect(storedKeyFile()).toMatchObject({ backend: "kwallet6" });
    });

    it("should make the key file readable only by its owner", async () => {
      await loadDatabaseKey(new FakeKeystore(), location);

      expect(statSync(location.keyFile).mode & 0o777).toBe(0o600);
    });

    it("should refuse to store a key the keystore didn't really protect", async () => {
      const builtInKeyFallback = new FakeKeystore({ protecting: false });

      await expect(loadDatabaseKey(builtInKeyFallback, location)).rejects.toThrow(
        KeystoreUnavailableError,
      );
      expect(existsSync(location.keyFile)).toBe(false);
    });
  });

  it("should return the same key on the next launch", async () => {
    const firstLaunchKey = await loadDatabaseKey(new FakeKeystore(), location);

    await expect(loadDatabaseKey(new FakeKeystore(), location)).resolves.toBe(firstLaunchKey);
  });

  it("should protect the key again when the keystore rotated its own key", async () => {
    const firstLaunchKey = await loadDatabaseKey(new FakeKeystore(), location);
    const protectedBeforeRotation = storedKeyFile().encryptedKey;

    const rotatedKeystore = new FakeKeystore({ generation: 2, rotated: true });
    const key = await loadDatabaseKey(rotatedKeystore, location);

    expect(key).toBe(firstLaunchKey);
    expect(storedKeyFile().encryptedKey).not.toBe(protectedBeforeRotation);
  });

  describe("without a keystore", () => {
    it("should refuse to create a key when encryption isn't available", async () => {
      const missingKeystore = new FakeKeystore({ available: false });

      await expect(loadDatabaseKey(missingKeystore, location)).rejects.toThrow(
        KeystoreUnavailableError,
      );
    });

    it("should treat the plain-text fallback as no keystore", async () => {
      const plainTextFallback = new FakeKeystore({ backend: "basic_text" });

      await expect(loadDatabaseKey(plainTextFallback, location)).rejects.toThrow(
        KeystoreUnavailableError,
      );
    });
  });

  describe("when a database already exists", () => {
    it.each(["cauce.db", "cauce.db-wal", "cauce.db-shm"])(
      "should never create a new key next to %s",
      async (existingFile) => {
        writeFileSync(join(dataFolder, existingFile), "");

        await expect(loadDatabaseKey(new FakeKeystore(), location)).rejects.toThrow(
          DatabaseKeyMissingError,
        );
      },
    );
  });

  it("should say the keystore changed when another one protected the key", async () => {
    await loadDatabaseKey(new FakeKeystore({ backend: "kwallet6" }), location);

    await expect(
      loadDatabaseKey(new FakeKeystore({ backend: "gnome_libsecret" }), location),
    ).rejects.toThrow(KeystoreChangedError);
  });

  it("should refuse a stored key that the keystore didn't really protect", async () => {
    await loadDatabaseKey(new FakeKeystore(), location);

    await expect(
      loadDatabaseKey(new FakeKeystore({ protecting: false }), location),
    ).rejects.toThrow(DatabaseKeyUnreadableError);
  });

  it("should fail when the keystore can't decrypt the key", async () => {
    await loadDatabaseKey(new FakeKeystore(), location);
    writeFileSync(
      location.keyFile,
      JSON.stringify({ ...storedKeyFile(), encryptedKey: Buffer.from("tampered").toString("base64") }),
    );

    await expect(loadDatabaseKey(new FakeKeystore(), location)).rejects.toThrow(
      DatabaseKeyUnreadableError,
    );
  });

  it("should give up on a keystore that never answers, such as an unanswered unlock prompt", async () => {
    vi.useFakeTimers();
    const unansweredKeystore = new FakeKeystore();
    unansweredKeystore.isAvailable = () => new Promise<boolean>(() => undefined);

    const loading = loadDatabaseKey(unansweredKeystore, location);
    const rejection = expect(loading).rejects.toBeInstanceOf(KeystoreTimeoutError);
    vi.advanceTimersByTime(KEYSTORE_TIMEOUT_MS);

    await rejection;
  });

  it("should fail when the key file is damaged", async () => {
    writeFileSync(location.keyFile, "{ not json");

    await expect(loadDatabaseKey(new FakeKeystore(), location)).rejects.toThrow(
      DatabaseKeyUnreadableError,
    );
  });
});
