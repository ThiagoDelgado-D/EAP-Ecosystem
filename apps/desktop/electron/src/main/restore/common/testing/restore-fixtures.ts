import {
  backupDetailsAssociatedData,
  buildBackupEnvelope,
  type BackupDetails,
} from "backup-envelope";
import type { RecoveryKey } from "../../../recovery-key/index.js";
import { fakeSealedDetails } from "./fake-backup-details-crypto.js";
import type { FakeBackup } from "./fake-backup-files.js";
import {
  fakeFingerprintOf,
  fakeWrappedKey,
} from "./fake-backup-key-unwrapper.js";

const randomBytes = (length: number): Buffer =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(length)));

const RECOVERY_KEY_BYTES = 16;
const DATABASE_KEY_BYTES = 32;
const CHECKSUM_BYTES = 32;

export const aRecoveryKey = (): RecoveryKey => ({
  words: randomBytes(RECOVERY_KEY_BYTES).toString("hex"),
  secret: new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)),
});

export const aDatabaseKey = (): string =>
  randomBytes(DATABASE_KEY_BYTES).toString("hex");

export const someBackupDetails = (): BackupDetails => ({
  appVersion: `1.0.${randomBytes(1)[0]}`,
  operatingSystem: "linux",
  computerName: `desk-${crypto.randomUUID().slice(0, 8)}`,
  resources: randomBytes(1)[0],
  focusSessions: randomBytes(1)[0],
  learningPaths: randomBytes(1)[0] % 20,
  lastActivityAt: new Date().toISOString(),
});

export interface BackupMadeWith {
  recoveryKey: RecoveryKey;
  databaseKey: string;
  profileId: string;
  details?: BackupDetails;
  takenAt?: Date;
  schemaMigration?: string;
  wrappedKeyRecoveryKey?: RecoveryKey;
  wrappedKeyProfileId?: string;
}

export const backupMadeWith = ({
  recoveryKey,
  databaseKey,
  profileId,
  details = someBackupDetails(),
  takenAt = new Date(),
  schemaMigration = `${Date.now()}-baseline`,
  wrappedKeyRecoveryKey = recoveryKey,
  wrappedKeyProfileId = profileId,
}: BackupMadeWith): FakeBackup => ({
  envelope: JSON.stringify(
    buildBackupEnvelope({
      profileId,
      recoveryKeyFingerprint: fakeFingerprintOf(recoveryKey),
      schemaMigration,
      takenAt,
      reason: { type: "daily" },
      databaseChecksum: randomBytes(CHECKSUM_BYTES).toString("hex"),
      details: fakeSealedDetails(
        JSON.stringify(details),
        databaseKey,
        backupDetailsAssociatedData(profileId),
      ),
    }),
  ),
  wrappedKey: fakeWrappedKey(
    databaseKey,
    wrappedKeyRecoveryKey,
    wrappedKeyProfileId,
  ),
});
