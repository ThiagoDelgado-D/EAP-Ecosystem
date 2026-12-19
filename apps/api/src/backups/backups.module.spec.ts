import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jest } from "@jest/globals";
import { Global, Module, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { mockJwtService, type MockedJwtService } from "domain-lib";
import request from "supertest";
import { DataSource } from "typeorm";
import { useShellSecrets } from "../shell-secrets.js";
import { useBackupPlaces } from "./backup-places.js";
import { BackupService } from "./backup-service.js";
import {
  backupModules,
  BackupsModule,
  ShellBackupsMissingError,
} from "./backups.module.js";
import { DailyBackup } from "./daily-backup.js";
import {
  aDatabaseKey,
  generateBackupPlaces,
  placeWrappedKeyFile,
} from "./testing/backup-fixtures.js";
import {
  openLearnerDatabase,
  type LearnerDatabase,
} from "./testing/learner-database.js";

describe("BackupsModule", () => {
  let dataFolder: string;
  let localFolder: string;
  let databaseKey: string;
  let learner: LearnerDatabase;
  let app: INestApplication | undefined;
  let jwtService: MockedJwtService;

  const startApiWithBackups = async (): Promise<INestApplication> => {
    @Global()
    @Module({
      providers: [{ provide: DataSource, useValue: learner.dataSource }],
      exports: [DataSource],
    })
    class LearnerDatabaseModule {}

    const testingModule = await Test.createTestingModule({
      imports: [LearnerDatabaseModule, BackupsModule],
    })
      .overrideProvider("IJwtService")
      .useValue(jwtService)
      .compile();
    app = testingModule.createNestApplication();
    return app.init();
  };

  const handOverFromShell = () => {
    useShellSecrets({
      databaseKey,
      accessTokenSecret: randomBytes(32).toString("hex"),
      refreshTokenSecret: randomBytes(32).toString("hex"),
    });
    useBackupPlaces(
      generateBackupPlaces({
        localFolder,
        wrappedKeyFile: placeWrappedKeyFile(dataFolder).path,
      }),
    );
  };

  beforeEach(async () => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    localFolder = mkdtempSync(join(tmpdir(), "cauce-local-backups-"));
    databaseKey = aDatabaseKey();
    jwtService = mockJwtService();
    learner = await openLearnerDatabase(dataFolder, databaseKey);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await app?.close();
    app = undefined;
    useShellSecrets(undefined);
    useBackupPlaces(undefined);
    await learner.dataSource.destroy();
    for (const folder of [dataFolder, localFolder]) {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("starts the daily backup once the API is up and stops it when the API closes", async () => {
    handOverFromShell();
    const start = jest
      .spyOn(DailyBackup.prototype, "start")
      .mockImplementation(() => undefined);
    const stop = jest.spyOn(DailyBackup.prototype, "stop");

    const api = await startApiWithBackups();
    expect(start).toHaveBeenCalledTimes(1);

    await api.close();
    app = undefined;
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("backs up the learner's database through the service it provides", async () => {
    handOverFromShell();
    jest
      .spyOn(DailyBackup.prototype, "start")
      .mockImplementation(() => undefined);

    const api = await startApiWithBackups();
    const run = await api.get(BackupService).backUp({ type: "by-hand" });

    expect(run.outcome).toBe("taken");
  });

  it("tells a signed-in window the state of each backup folder", async () => {
    handOverFromShell();
    jest
      .spyOn(DailyBackup.prototype, "start")
      .mockImplementation(() => undefined);
    const api = await startApiWithBackups();
    const learnerToken = await jwtService.sign({
      sub: learner.learner.learnerId,
    });

    const response = await request(api.getHttpServer())
      .get("/api/v1/backups/folders")
      .set({ Authorization: `Bearer ${learnerToken}` })
      .expect(200);

    expect(response.body).toEqual({
      localFolder: {
        folder: localFolder,
        state: "present",
        lastBackupAt: null,
      },
      secondFolder: null,
    });
  });

  it("keeps the backup folders from a window that isn't signed in", async () => {
    handOverFromShell();
    jest
      .spyOn(DailyBackup.prototype, "start")
      .mockImplementation(() => undefined);
    const api = await startApiWithBackups();

    await request(api.getHttpServer())
      .get("/api/v1/backups/folders")
      .expect(401);
  });

  it("refuses to start when the shell never said where backups go", async () => {
    await expect(startApiWithBackups()).rejects.toBeInstanceOf(
      ShellBackupsMissingError,
    );
  });

  it("joins the API only on the desktop", () => {
    expect(backupModules(true)).toEqual([BackupsModule]);
    expect(backupModules(false)).toEqual([]);
  });
});
