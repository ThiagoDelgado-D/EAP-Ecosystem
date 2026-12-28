import type { Metafile } from "esbuild";

const FAKES_FOLDER = /(^|\/)src\/main\/[^/]+\/common\/testing\//;

export const bundledFakes = (metafile: Metafile): string[] =>
  Object.values(metafile.outputs).flatMap((output) =>
    Object.entries(output.inputs)
      .filter(
        ([input, { bytesInOutput }]) =>
          FAKES_FOLDER.test(input) && bytesInOutput > 0,
      )
      .map(([input]) => input),
  );
