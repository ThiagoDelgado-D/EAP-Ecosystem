interface LocalState {
  os_crypt?: { encrypted_key?: unknown };
}

const parsedLocalState = (contents: string): LocalState | undefined => {
  try {
    return JSON.parse(contents) as LocalState;
  } catch {
    return undefined;
  }
};

export const holdsKeystoreKey = (localState: string | undefined): boolean => {
  if (localState === undefined) return false;

  const savedKey = parsedLocalState(localState)?.os_crypt?.encrypted_key;
  return typeof savedKey === "string" && savedKey.length > 0;
};
