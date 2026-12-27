import type { RecoveryKeyStorage } from "./recovery-key-storage.port.js";

export interface ConfirmRecoveryKeyDependencies {
  storage: RecoveryKeyStorage;
}

export const confirmRecoveryKey = ({
  storage,
}: ConfirmRecoveryKeyDependencies): void => {
  storage.removePendingKey();
};
