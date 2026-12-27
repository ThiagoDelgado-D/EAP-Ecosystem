import { faker } from "@faker-js/faker";
import type { BackupDetails } from "../backup-details.js";
import type {
  BackupEnvelopeFacts,
  BackupReason,
  SealedBackupDetails,
} from "../backup-envelope.js";

const FINGERPRINT_LENGTH = 32;
const CHECKSUM_LENGTH = 64;

const lowercaseHex = (length: number): string =>
  faker.string.hexadecimal({ length, casing: "lower", prefix: "" });

export const aSchemaMigration = (): string =>
  `${faker.date.past().getTime()}-${faker.lorem.slug(2)}`;

export const generateBackupReason = (): BackupReason =>
  faker.helpers.arrayElement<BackupReason>([
    { type: "daily" },
    {
      type: "before-migrating",
      fromSchema: aSchemaMigration(),
      toSchema: aSchemaMigration(),
    },
    { type: "new-recovery-key" },
    { type: "by-hand" },
  ]);

const OPERATING_SYSTEMS = ["win32", "linux", "darwin"];
const COMPUTER_KINDS = ["laptop", "desktop", "notebook"];

export const aComputerName = (): string =>
  `${faker.person.firstName()}'s ${faker.helpers.arrayElement(COMPUTER_KINDS)}`;

export const generateBackupDetails = (
  overrides?: Partial<BackupDetails>,
): BackupDetails => ({
  appVersion: faker.system.semver(),
  operatingSystem: faker.helpers.arrayElement(OPERATING_SYSTEMS),
  computerName: aComputerName(),
  resources: faker.number.int({ min: 0, max: 500 }),
  focusSessions: faker.number.int({ min: 0, max: 1000 }),
  learningPaths: faker.number.int({ min: 0, max: 20 }),
  lastActivityAt: faker.date.recent().toISOString(),
  ...overrides,
});

export const generateSealedBackupDetails = (): SealedBackupDetails => ({
  cipher: "aes-256-gcm",
  nonce: faker.string.alphanumeric(16),
  ciphertext: faker.string.alphanumeric(64),
  tag: faker.string.alphanumeric(24),
});

export const generateBackupEnvelopeFacts = (
  overrides?: Partial<BackupEnvelopeFacts>,
): BackupEnvelopeFacts => ({
  profileId: faker.string.uuid(),
  recoveryKeyFingerprint: lowercaseHex(FINGERPRINT_LENGTH),
  schemaMigration: aSchemaMigration(),
  takenAt: faker.date.recent(),
  reason: generateBackupReason(),
  databaseChecksum: lowercaseHex(CHECKSUM_LENGTH),
  details: generateSealedBackupDetails(),
  ...overrides,
});
