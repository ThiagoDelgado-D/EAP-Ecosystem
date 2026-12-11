import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { TypeOrmModule, type TypeOrmModuleOptions } from "@nestjs/typeorm";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { DataSource } from "typeorm";
import { databaseOptions, InvalidDatabaseKeyError } from "./database-options.js";
import { useShellSecrets } from "../shell-secrets.js";

type PrepareDatabase = (database: EncryptedSqlite.Database) => void;

const PLAIN_SQLITE_HEADER = Buffer.from("SQLite format 3\0");
const MEMORY_TEMP_STORE = 2;

const generateDatabaseKey = () => randomBytes(32).toString("hex");
const secretsFromShell = (databaseKey: string) => ({
  databaseKey,
  accessTokenSecret: generateDatabaseKey(),
  refreshTokenSecret: generateDatabaseKey(),
});
const generateNote = () => randomBytes(16).toString("hex");
const fingerprint = (path: string) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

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
    useShellSecrets(undefined);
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
    test("should use PostgreSQL when DB_TYPE asks for it", () => {
      const options = databaseOptions(
        new ConfigService({
          DB_TYPE: "postgres",
          DB_HOST: "localhost",
          DB_PORT: "5432",
          DB_USER: `user-${generateNote()}`,
          DB_PASSWORD: generateNote(),
          DB_NAME: `db-${generateNote()}`,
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

    test("should open the database with the key the desktop shell handed over", () => {
      const storedNote = generateNote();
      createDatabaseWith([storedNote]);
      useShellSecrets(secretsFromShell(databaseKey));

      const options = databaseOptions(sqliteConfig());
      const reader = new EncryptedSqlite(databasePath);
      (options as { prepareDatabase: PrepareDatabase }).prepareDatabase(reader);

      expect(readNotes(reader)).toEqual([{ body: storedNote }]);
      reader.close();
    });

    test("should prefer the shell's key over DB_KEY", () => {
      const storedNote = generateNote();
      createDatabaseWith([storedNote]);
      useShellSecrets(secretsFromShell(databaseKey));

      const reader = openWithOptions(generateDatabaseKey());

      expect(readNotes(reader)).toEqual([{ body: storedNote }]);
      reader.close();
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

    test("should not look like a SQLite file or carry the key", () => {
      createDatabaseWith([generateNote()]);
      const file = readFileSync(databasePath);

      expect(file.subarray(0, PLAIN_SQLITE_HEADER.length).equals(PLAIN_SQLITE_HEADER)).toBe(false);
      expect(file.includes(databaseKey)).toBe(false);
      expect(file.includes(Buffer.from(databaseKey, "hex"))).toBe(false);
    });

    test("should use SQLCipher, so the library's default cipher can't open it with the same key", () => {
      createDatabaseWith([generateNote()]);

      const defaultCipher = new EncryptedSqlite(databasePath);
      defaultCipher.pragma(`key = "x'${databaseKey}'"`);

      expect(() => readNotes(defaultCipher)).toThrow("file is not a database");
      defaultCipher.close();
    });

    test("should encrypt the write-ahead log before it is checkpointed", () => {
      const pendingNote = generateNote();
      const writer = openWithOptions(databaseKey);
      writer.pragma("journal_mode = WAL");
      writeNotes(writer, [pendingNote]);

      const writeAheadLog = readFileSync(`${databasePath}-wal`);

      expect(writeAheadLog.length).toBeGreaterThan(0);
      expect(writeAheadLog.includes(pendingNote)).toBe(false);
      writer.close();
    });

    test("should leave the file untouched when it is opened with the wrong key", () => {
      createDatabaseWith([generateNote()]);
      const before = fingerprint(databasePath);

      const withAnotherKey = openWithOptions(generateDatabaseKey());
      expect(() => readNotes(withAnotherKey)).toThrow();
      withAnotherKey.close();

      expect(fingerprint(databasePath)).toBe(before);
    });

    test("should refuse to read a page that was tampered with", () => {
      const manyNotes = Array.from({ length: 200 }, generateNote);
      createDatabaseWith(manyNotes);
      const file = readFileSync(databasePath);
      const tamperedOffset = file.length - 512;
      const originalByte = file[tamperedOffset];
      if (originalByte === undefined) throw new Error("expected the file to span several pages");
      file[tamperedOffset] = originalByte ^ 0xff;
      writeFileSync(databasePath, file);

      const reader = openWithOptions(databaseKey);

      expect(() => readNotes(reader)).toThrow();
      reader.close();
    });

    test("should keep temporary data in memory so it never reaches the disk unencrypted", () => {
      const database = openWithOptions(databaseKey);

      expect(database.pragma("temp_store", { simple: true })).toBe(MEMORY_TEMP_STORE);
      database.close();
    });
  });

  describe("startup", () => {
    test("should fail at once instead of retrying a local file that won't open", () => {
      const options = databaseOptions(sqliteConfig(databaseKey));

      expect(options).toMatchObject({ retryAttempts: 0 });
    });
  });

  describe("migrations", () => {
    test("should run every pending migration when the API opens the database", async () => {
      const testingModule = await Test.createTestingModule({
        imports: [TypeOrmModule.forRoot(databaseOptions(sqliteConfig(databaseKey)))],
      }).compile();
      const app = testingModule.createNestApplication();
      await app.init();
      const dataSource = app.get(DataSource);

      await expect(dataSource.showMigrations()).resolves.toBe(false);
      expect(dataSource.migrations.length).toBeGreaterThan(0);

      await app.close();
    });
  });

  describe("shutdown", () => {
    test("should close the database and fold the write-ahead log into the file when the app closes", async () => {
      const storedNote = generateNote();
      const options: TypeOrmModuleOptions = {
        ...databaseOptions(sqliteConfig(databaseKey)),
        entities: [],
      };
      const testingModule = await Test.createTestingModule({
        imports: [TypeOrmModule.forRoot(options)],
      }).compile();
      const app = testingModule.createNestApplication();
      await app.init();
      const dataSource = app.get(DataSource);
      await dataSource.query("CREATE TABLE notes (body TEXT)");
      await dataSource.query("INSERT INTO notes VALUES (?)", [storedNote]);
      expect(existsSync(`${databasePath}-wal`)).toBe(true);

      await app.close();

      expect(dataSource.isInitialized).toBe(false);
      expect(existsSync(`${databasePath}-wal`)).toBe(false);
      const reader = openWithOptions(databaseKey);
      expect(readNotes(reader)).toEqual([{ body: storedNote }]);
      reader.close();
    });
  });
});
