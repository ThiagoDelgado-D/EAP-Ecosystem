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

    test("should accept the key in uppercase as the same key", () => {
      const storedNote = generateNote();
      createDatabaseWith([storedNote]);

      const reader = openWithOptions(databaseKey.toUpperCase());

      expect(readNotes(reader)).toEqual([{ body: storedNote }]);
      reader.close();
    });

    test("should not echo the rejected key in its error", () => {
      const leakedPassphrase = `passphrase-${generateNote()}`;

      expect(() => databaseOptions(sqliteConfig(leakedPassphrase))).toThrow(
        expect.objectContaining({
          name: new InvalidDatabaseKeyError().name,
          message: expect.not.stringContaining(leakedPassphrase),
        }),
      );
    });

    const malformedKeys: [string, (key: string) => string][] = [
      ["a passphrase typed by someone", () => "a passphrase typed by someone"],
      ["an empty key", () => ""],
      ["one character short", (key) => key.slice(1)],
      ["one character long", (key) => `${key}0`],
      ["non-hexadecimal characters", (key) => "g".repeat(key.length)],
      ["surrounding whitespace", (key) => ` ${key} `],
      ["a trailing newline", (key) => `${key}\n`],
      ["a quote that closes the key literal", (key) => `${key.slice(1)}'`],
      ["a second statement after the key", (key) => `${key}"; PRAGMA rekey = "`],
      ["a key already wrapped as a raw literal", (key) => `x'${key}'`],
      ["a SQL comment", (key) => `${key.slice(2)}--`],
      ["a null byte", (key) => `${key.slice(1)}\0`],
    ];

    test.each(malformedKeys)("should reject %s before it reaches SQL", (_, malform) => {
      expect(() => databaseOptions(sqliteConfig(malform(databaseKey)))).toThrow(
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
