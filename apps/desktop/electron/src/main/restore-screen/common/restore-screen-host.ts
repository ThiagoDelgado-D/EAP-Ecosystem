import type { RestoreScreenStart } from "../../../screens/restore/values/start.js";

export type RestoreScreenEnd =
  | { type: "unlocked"; databaseKey: string }
  | { type: "restored"; databaseKey: string }
  | { type: "quit" };

export interface RestoreScreenHandlers {
  getStart(): Promise<RestoreScreenStart>;
  quit(): Promise<void>;
}

export interface RestoreScreenHost {
  readonly screen: RestoreScreenHandlers;
  readonly ended: Promise<RestoreScreenEnd>;
}

export interface RestoreScreenHostInput {
  start: RestoreScreenStart;
}

export const restoreScreenHost = ({
  start,
}: RestoreScreenHostInput): RestoreScreenHost => {
  let end: (ending: RestoreScreenEnd) => void = () => undefined;
  const ended = new Promise<RestoreScreenEnd>((resolve) => {
    end = resolve;
  });

  const getStart = (): Promise<RestoreScreenStart> => Promise.resolve(start);

  const quit = (): Promise<void> => {
    end({ type: "quit" });
    return Promise.resolve();
  };

  return { ended, screen: { getStart, quit } };
};
