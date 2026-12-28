import { generateRecoveryKey, readRecoveryKey } from "../recovery-key/index.js";
import { nodeRandomPosition } from "./adapters/node-random-position.js";
import {
  recoveryKeyHost as recoveryKeyHostWith,
  type RecoveryKeyHost,
  type RecoveryKeyHostDependencies,
} from "./common/recovery-key-host.js";

export type { RecoveryKeyHost } from "./common/recovery-key-host.js";
export {
  openRecoveryKeyWindow,
  registerShellScreenScheme,
  shellScreenSession,
} from "./adapters/recovery-key-window.js";
export { registerRecoveryKeyScreen } from "./adapters/register-recovery-key-screen.js";

export const recoveryKeyHost = (
  dependencies: Omit<
    RecoveryKeyHostDependencies,
    "randomPosition" | "generateRecoveryKey" | "readRecoveryKey"
  >,
): RecoveryKeyHost =>
  recoveryKeyHostWith({
    prepare: dependencies.prepare,
    confirm: dependencies.confirm,
    opens: dependencies.opens,
    replace: dependencies.replace,
    announceNewRecoveryKey: dependencies.announceNewRecoveryKey,
    openWindow: dependencies.openWindow,
    randomPosition: nodeRandomPosition,
    generateRecoveryKey,
    readRecoveryKey,
  });
