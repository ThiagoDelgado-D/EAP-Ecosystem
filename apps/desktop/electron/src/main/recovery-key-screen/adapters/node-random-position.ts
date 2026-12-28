import { randomInt } from "node:crypto";
import type { RandomPosition } from "../common/random-position.port.js";

export const nodeRandomPosition: RandomPosition = {
  among: (words) => randomInt(1, words + 1),
};
