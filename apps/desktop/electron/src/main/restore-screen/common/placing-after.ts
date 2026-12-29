import type { CopyPlacer } from "./copy-placer.port.js";

export type BeforePlacing = () => Promise<void>;

export const placingAfter = (
  beforePlacing: BeforePlacing,
  placer: CopyPlacer,
): CopyPlacer => ({
  place: async (copy, recovered) => {
    await beforePlacing();
    return placer.place(copy, recovered);
  },
});
