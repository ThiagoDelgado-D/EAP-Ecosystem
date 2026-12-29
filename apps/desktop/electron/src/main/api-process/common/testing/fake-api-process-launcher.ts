import type { ApiProcess, ApiProcessLauncher } from "../api-process.port.js";
import type { ApiLaunch, ProcessVariables } from "../api-process.types.js";

export interface RecordedLaunch {
  launch: ApiLaunch;
  environment: ProcessVariables;
}

export class FakeApiProcessLauncher implements ApiProcessLauncher {
  readonly launches: RecordedLaunch[] = [];

  constructor(private readonly process: ApiProcess) {}

  launch(launch: ApiLaunch, environment: ProcessVariables): ApiProcess {
    this.launches.push({ launch, environment });
    return this.process;
  }
}
