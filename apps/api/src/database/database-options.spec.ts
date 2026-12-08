import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigService } from "@nestjs/config";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { databaseOptions, InvalidDatabaseKeyError } from "./database-options.js";

type PrepareDatabase = (database: EncryptedSqlite.Database) => void;

const generateDatabaseKey = () => randomBytes(32).toString("hex");
const generateNote = () => randomBytes(16).toString("hex");

describe("databaseOptions", () => {
  let databaseFolder: string;
  let databasePath: string;
  let databaseKey: string;

  beforeEach(() => {
    databaseFolder = mkdtempSync(join(tmpdir(), "cauce-db-"));
    databasePath = join(databaseFolder, "cauce.db");
    databaseKey = generateDatabaseKey();
  });

  afterEach(() => {
    rmSync(databaseFolder, { recursive: true, force: true });
  });

  const sqliteConfig = (key?: string) =>
    new ConfigService({
      DB_TYPE: "sqlite",
      DB_PATH: databasePath,
      ...(key === undefined ? {} : { DB_KEY: key }),
    });

  const openWithOptions = (key: string): EncryptedSqlite.Database => {
    const options = databaseOptions(sqliteConfig(key));
    if (!("prepareDatabase" in options) || !options.prepareDatabase) {
      throw new Error("expected SQLite options to unlock the database");
    }
    const database = new EncryptedSqlite(databasePath);
    (options.prepareDatabase as PrepareDatabase)(database);
    return database;
  };

  const writeNotes = (database: EncryptedSqlite.Database, notes: string[]) => {
    database.exec("CREATE TABLE IF NOT EXISTS notes (body TEXT)");
    const insert = database.prepare("INSERT INTO notes VALUES (?)");
    notes.forEach((note) => insert.run(note));
  };

  const readNotes = (database: EncryptedSqlite.Database) =>
    database.prepare("SELECT body FROM notes").all();

  const createDatabaseWith = (notes: string[]) => {
    const writer = openWithOptions(databaseKey);
    writeNotes(writer, notes);
    writer.close();
  };

  describe("engine selection", () => {
    test("should use PostgreSQL when DB_TYPE is not set", () => {
      const options = databaseOptions(
        new ConfigService({
          DB_HOST: "localhost",
          DB_PORT: "5432",
          DB_USER: "cauce",
          DB_PASSWORD: "cauce",
          DB_NAME: "cauce",
        }),
      );

      expect(options.type).toBe("postgres");
      expect(options.synchronize).toBe(false);
    });

    test("should open the database file at DB_PATH without synchronizing the schema", () => {
      const options = databaseOptions(sqliteConfig(databaseKey));

      expect(options.type).toBe("better-sqlite3");
      expect(options).toMatchObject({ database: databasePath, enableWAL: true });
      expect(options.synchronize).toBe(false);
    });

    test("should leave the key out of TypeORM's own key option, which would pick another cipher", () => {
      const options = databaseOptions(sqliteConfig(databaseKey));

      expect(options).not.toHaveProperty("key");
    });
  });

  describe("the database key", () => {
    test("should refuse to start without a key instead of opening an unencrypted file", () => {
      expect(() => databaseOptions(sqliteConfig())).toThrow("DB_KEY");
    });

    test("should reject a key that is not 64 hexadecimal characters", () => {
      const passphraseKey = "a passphrase typed by someone";

      expect(() => databaseOptions(sqliteConfig(passphraseKey))).toThrow(
        new InvalidDatabaseKeyError().message,
      );
    });
  });

  describe("encryption at rest", () => {
    test("should encrypt what it writes so the file can't be read without the key", () => {
      const storedNote = generateNote();
      createDatabaseWith([storedNote]);

      expect(readFileSync(databasePath).includes(storedNote)).toBe(false);

      const withoutKey = new EncryptedSqlite(databasePath);
      expect(() => readNotes(withoutKey)).toThrow("file is not a database");
      withoutKey.close();

      const withAnotherKey = openWithOptions(generateDatabaseKey());
      expect(() => readNotes(withAnotherKey)).toThrow("file is not a database");
      withAnotherKey.close();

      const reader = openWithOptions(databaseKey);
      expect(readNotes(reader)).toEqual([{ body: storedNote }]);
      reader.close();
    });
  });
});
