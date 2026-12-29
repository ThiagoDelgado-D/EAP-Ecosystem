import { utilityProcess } from "electron";
import type { ApiProcessLauncher } from "../common/api-process.port.js";

export const utilityProcessLauncher: ApiProcessLauncher = {
  launch: (launch, environment) =>
    utilityProcess.fork(launch.entry, [], {
      serviceName: "Cauce API",
      cwd: launch.workingDirectory,
      env: environment,
      stdio: "inherit",
    }),
};
