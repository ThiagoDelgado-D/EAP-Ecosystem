export type { DecryptedSecret, Keystore } from "./common/keystore.port.js";
export { preferredPasswordStore } from "./common/password-store-preference.js";
export { electronKeystore } from "./adapters/electron-keystore.js";
export {
  FakeKeystore,
  type FakeKeystoreState,
} from "./common/testing/fake-keystore.js";
