import type { Timer } from "../common/timer.port.js";

export const systemTimer: Timer = {
  after: (milliseconds, task) => {
    const timeout = setTimeout(task, milliseconds);
    return () => clearTimeout(timeout);
  },
};
