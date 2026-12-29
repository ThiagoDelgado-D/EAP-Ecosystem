export type RestoreOutcome =
  | { restored: true; keyKept: boolean }
  | {
      restored: false;
      problem:
        | "copy-damaged"
        | "made-by-newer-cauce"
        | "not-placed"
        | "restore-unavailable";
    };
