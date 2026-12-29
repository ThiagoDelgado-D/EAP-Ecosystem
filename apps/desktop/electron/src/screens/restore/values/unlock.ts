export type UnlockCause =
  | { type: "key-unreadable" }
  | { type: "key-missing" }
  | {
      type: "keystore-changed";
      savedKeystore: string;
      currentKeystore: string;
    };

export type UnlockOutcome =
  | { unlocked: true }
  | { unlocked: false; problem: "words-unreadable" | "words-rejected" }
  | { unlocked: false; problem: "no-copy-on-this-computer" }
  | { unlocked: false; problem: "keystore-not-saved" };
