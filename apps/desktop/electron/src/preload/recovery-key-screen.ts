import {
  RECOVERY_KEY_SCREEN_OPERATIONS,
  type RecoveryKeyChallenge,
  type RecoveryKeyCheck,
  type RecoveryKeyScreen,
} from "../screens/recovery-key/contract.js";
import type { Invoke } from "./host-bridge.js";

export const recoveryKeyScreen = (invoke: Invoke): RecoveryKeyScreen => ({
  getChallenge: () =>
    invoke(
      RECOVERY_KEY_SCREEN_OPERATIONS.getChallenge,
    ) as Promise<RecoveryKeyChallenge>,
  confirm: (typedWords) =>
    invoke(
      RECOVERY_KEY_SCREEN_OPERATIONS.confirm,
      typedWords.map(String),
    ) as Promise<RecoveryKeyCheck>,
  later: () => invoke(RECOVERY_KEY_SCREEN_OPERATIONS.later) as Promise<void>,
  cancel: () => invoke(RECOVERY_KEY_SCREEN_OPERATIONS.cancel) as Promise<void>,
});
