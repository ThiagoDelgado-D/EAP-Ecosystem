import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import electronPath from "electron";

type Keyring = "unlocked" | "locked" | "none";

interface Expectation {
  starts: boolean;
  errors?: string[];
  asksForTheWords?: boolean;
}

interface Scenario {
  name: string;
  platforms: NodeJS.Platform[];
  sandbox: string;
  keyring?: Keyring;
  args?: string[];
  prepare?: (userData: string) => void;
  expect: Expectation;
  probeWindow?: boolean;
  probeSession?: boolean;
  probeUnlockScreen?: boolean;
  probeRestore?: boolean;
  environment?: NodeJS.ProcessEnv;
  waitSeconds?: number;
  closeAbruptly?: boolean;
}

interface Outcome {
  started: boolean;
  error?: string;
  asksForTheWords?: boolean;
  log: string;
}

const shellFolder = join(dirname(fileURLToPath(import.meta.url)), "..");
const smokeFolder = join(shellFolder, "smoke");
const shellVersion = (): string =>
  (
    JSON.parse(readFileSync(join(shellFolder, "package.json"), "utf8")) as {
      version: string;
    }
  ).version;
const electronBinary = electronPath as unknown as string;
const isLinux = process.platform === "linux";
const everywhere: NodeJS.Platform[] = ["linux", "win32"];
const linuxOnly: NodeJS.Platform[] = ["linux"];
const runRoot = mkdtempSync(join(tmpdir(), "cauce-smoke-"));
const openedLog = join(runRoot, "opened.log");

const writeRandomBytes = (file: string, size: number): void => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, randomBytes(size));
};

const scenarios: Scenario[] = [
  {
    name: "a new data folder opens the window",
    platforms: everywhere,
    sandbox: "learner",
    keyring: "unlocked",
    expect: { starts: true },
    probeWindow: true,
  },
  {
    name: "the next launch opens the same database",
    platforms: everywhere,
    sandbox: "learner",
    keyring: "unlocked",
    expect: { starts: true },
    probeSession: true,
  },
  {
    name: "a first launch restores a backup from a folder and opens on it",
    platforms: everywhere,
    sandbox: "new-computer",
    keyring: "unlocked",
    environment: {
      OneDrive: join(runRoot, "learner", "user-data", "backups"),
    },
    expect: { starts: true },
    probeRestore: true,
  },
  {
    name: "a first launch closed abruptly opens the window",
    platforms: everywhere,
    sandbox: "abrupt-close",
    keyring: "unlocked",
    expect: { starts: true },
    closeAbruptly: true,
  },
  {
    name: "the next launch after an abrupt close opens the same database",
    platforms: everywhere,
    sandbox: "abrupt-close",
    keyring: "unlocked",
    expect: { starts: true },
  },
  {
    name: "a database without its key asks for the recovery key",
    platforms: everywhere,
    sandbox: "orphan-database",
    keyring: "unlocked",
    prepare: (userData) => writeRandomBytes(join(userData, "cauce.db"), 4096),
    expect: { starts: false, asksForTheWords: true },
    probeUnlockScreen: true,
  },
  {
    name: "a damaged database shows the API's reason",
    platforms: everywhere,
    sandbox: "learner",
    keyring: "unlocked",
    prepare: (userData) => writeRandomBytes(join(userData, "cauce.db"), 65_536),
    expect: { starts: false, errors: ["ApiStartupFailedError"] },
  },
  {
    name: "no Secret Service means no keystore",
    platforms: linuxOnly,
    sandbox: "no-secret-service",
    keyring: "none",
    expect: { starts: false, errors: ["KeystoreUnavailableError"] },
  },
  {
    name: "the plain-text store means no keystore",
    platforms: linuxOnly,
    sandbox: "plain-text-store",
    keyring: "unlocked",
    args: ["--password-store=basic"],
    expect: { starts: false, errors: ["KeystoreUnavailableError"] },
  },
  {
    name: "a keyring nobody unlocks is given up on",
    platforms: linuxOnly,
    sandbox: "locked-keyring",
    keyring: "locked",
    expect: {
      starts: false,
      errors: ["KeystoreTimeoutError", "KeystoreUnavailableError"],
    },
    waitSeconds: 140,
  },
];

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() =>
        typeof address === "object" && address
          ? resolve(address.port)
          : reject(new Error("no port")),
      );
    });
  });

const sandboxEnvironment = (sandbox: string): NodeJS.ProcessEnv => {
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    SMOKE_SANDBOX: sandbox,
    SMOKE_OPENED_LOG: openedLog,
  };
  for (const secret of [
    "DB_KEY",
    "JWT_SECRET",
    "REFRESH_TOKEN_SECRET",
    "DISPLAY",
    "WAYLAND_DISPLAY",
  ]) {
    delete environment[secret];
  }
  if (!isLinux) return environment;
  return {
    ...environment,
    XDG_CONFIG_HOME: join(sandbox, "config"),
    XDG_DATA_HOME: join(sandbox, "data"),
    XDG_CACHE_HOME: join(sandbox, "cache"),
    XDG_CURRENT_DESKTOP: "none",
    PATH: `${join(smokeFolder, "bin")}:${process.env.PATH ?? ""}`,
  };
};

const launch = (
  scenario: Scenario,
  sandbox: string,
  debuggingPort: number,
): ChildProcess => {
  const electronArgs = [
    ".",
    `--user-data-dir=${join(sandbox, "user-data")}`,
    `--remote-debugging-port=${debuggingPort}`,
    ...(isLinux ? ["--ozone-platform=headless"] : []),
    ...(scenario.args ?? []),
  ];
  const [command, args] = isLinux
    ? [
        "bash",
        [
          join(smokeFolder, "linux-session.sh"),
          scenario.keyring ?? "unlocked",
          electronBinary,
          ...electronArgs,
        ],
      ]
    : [electronBinary, electronArgs];
  return spawn(command, args, {
    cwd: shellFolder,
    env: { ...sandboxEnvironment(sandbox), ...scenario.environment },
    detached: isLinux,
    stdio: ["ignore", "pipe", "pipe"],
  });
};

const killIfAlive = (pid: number): void => {
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    return;
  }
};

const belongsToSandbox = (pid: string, sandbox: string): boolean => {
  try {
    return readFileSync(`/proc/${pid}/environ`, "utf8")
      .split("\0")
      .includes(`SMOKE_SANDBOX=${sandbox}`);
  } catch {
    return false;
  }
};

const exited = (child: ChildProcess): Promise<void> =>
  child.exitCode === null && child.signalCode === null
    ? new Promise((resolve) => child.once("exit", () => resolve()))
    : Promise.resolve();

const closeWindow = async (
  child: ChildProcess,
  port: number,
): Promise<void> => {
  const page = await appPage(port);
  if (!page) return;
  await fetch(`http://127.0.0.1:${port}/json/close/${page.id}`).catch(
    () => undefined,
  );
  await Promise.race([exited(child), sleep(20_000)]);
};

const stop = async (child: ChildProcess, sandbox: string): Promise<void> => {
  if (child.pid === undefined) return;
  const exit = exited(child);
  if (isLinux) {
    killIfAlive(-child.pid);
    for (const pid of readdirSync("/proc").filter((entry) =>
      /^\d+$/.test(entry),
    )) {
      if (belongsToSandbox(pid, sandbox)) killIfAlive(Number(pid));
    }
  } else {
    child.kill();
  }
  await exit;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface DebuggingTarget {
  id: string;
  type: string;
  url: string;
  webSocketDebuggerUrl: string;
}

const appPage = async (port: number): Promise<DebuggingTarget | undefined> => {
  try {
    const targets = (await (
      await fetch(`http://127.0.0.1:${port}/json`)
    ).json()) as DebuggingTarget[];
    return targets.find(
      (target) =>
        target.type === "page" && target.url.startsWith("http://127.0.0.1"),
    );
  } catch {
    return undefined;
  }
};

const STARTUP_ERROR = /(?<![A-Za-z])((?:Keystore|DatabaseKey|Api)\w*Error): /;

const waitForOutcome = async (
  child: ChildProcess,
  port: number,
  waitSeconds: number,
): Promise<Outcome> => {
  let log = "";
  child.stdout?.on("data", (chunk) => (log += chunk));
  child.stderr?.on("data", (chunk) => (log += chunk));
  const deadline = Date.now() + waitSeconds * 1000;
  while (Date.now() < deadline) {
    const error = STARTUP_ERROR.exec(log);
    if (error) return { started: false, error: error[1], log };
    if (await appPage(port)) return { started: true, log };
    if (await restorePage(port)) {
      return { started: false, asksForTheWords: true, log };
    }
    await sleep(500);
  }
  return { started: false, error: "no outcome before the deadline", log };
};

type Evaluate = (expression: string) => Promise<unknown>;

const recoveryKeyPage = async (
  port: number,
): Promise<DebuggingTarget | undefined> => {
  try {
    const targets = (await (
      await fetch(`http://127.0.0.1:${port}/json`)
    ).json()) as DebuggingTarget[];
    return targets.find(
      (target) =>
        target.type === "page" &&
        target.url.startsWith("cauce-shell://recovery-key/"),
    );
  } catch {
    return undefined;
  }
};

const restorePage = async (
  port: number,
): Promise<DebuggingTarget | undefined> => {
  try {
    const targets = (await (
      await fetch(`http://127.0.0.1:${port}/json`)
    ).json()) as DebuggingTarget[];
    return targets.find(
      (target) =>
        target.type === "page" &&
        target.url.startsWith("cauce-shell://restore/"),
    );
  } catch {
    return undefined;
  }
};

const evaluateInWindow = (port: number): Promise<Evaluate> =>
  evaluateIn(port, appPage);

const pageLoaded = async (evaluate: Evaluate): Promise<void> => {
  for (let attempt = 0; attempt < 40; attempt++) {
    if ((await evaluate("document.readyState")) === "complete") return;
    await sleep(250);
  }
};

const evaluateIn = async (
  port: number,
  findPage: (port: number) => Promise<DebuggingTarget | undefined>,
): Promise<Evaluate> => {
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const page = await findPage(port);
      if (page) {
        const socket = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve) =>
          socket.addEventListener("open", resolve),
        );
        let nextId = 0;
        const pending = new Map<number, (value: unknown) => void>();
        socket.addEventListener("message", (event) => {
          const message = JSON.parse(String(event.data)) as {
            id: number;
            result?: {
              result?: { value?: unknown };
              exceptionDetails?: {
                exception?: { description?: string };
                text?: string;
              };
            };
          };
          const failure = message.result?.exceptionDetails;
          pending.get(message.id)?.(
            failure
              ? `exception: ${failure.exception?.description ?? failure.text}`
              : message.result?.result?.value,
          );
          pending.delete(message.id);
        });
        const evaluate: Evaluate = (expression) =>
          new Promise((resolve) => {
            const id = ++nextId;
            pending.set(id, resolve);
            socket.send(
              JSON.stringify({
                id,
                method: "Runtime.evaluate",
                params: { expression, awaitPromise: true, returnByValue: true },
              }),
            );
          });
        await pageLoaded(evaluate);
        return evaluate;
      }
    } catch {
      await sleep(500);
      continue;
    }
    await sleep(500);
  }
  throw new Error("the window never exposed a page to inspect");
};

const appRendered = async (
  evaluate: (expression: string) => Promise<unknown>,
  appOrigin: string | undefined,
): Promise<void> => {
  const rendered = `document.readyState === 'complete' && location.origin === ${JSON.stringify(appOrigin)} && !window.smokeLeftBehind && !!document.querySelector('app-root')?.firstElementChild`;
  for (let attempt = 0; attempt < 60; attempt++) {
    if ((await evaluate(rendered)) === true) return;
    await sleep(250);
  }
};

const FIRST_LAUNCH_FORM =
  "new Promise((resolve) => { const started = Date.now(); const poll = () => { if (document.getElementById('last-name-input')) resolve(location.pathname); else if (Date.now() - started > 10000) resolve(location.pathname + ' without the form'); else setTimeout(poll, 100); }; poll(); })";

const SUBMIT_FIRST_LAUNCH_FORM =
  "new Promise((resolve) => { const fill = (id, value) => { const field = document.getElementById(id); field.value = value; field.dispatchEvent(new Event('input')); }; fill('first-name-input', 'Smoke'); fill('last-name-input', 'Test'); [...document.querySelectorAll('button')].find((button) => button.textContent.includes('Continue')).click(); const started = Date.now(); const poll = () => { if (document.body.textContent.includes('Waiting for your recovery key')) resolve('recovery key'); else if (Date.now() - started > 10000) resolve(document.querySelector('[role=alert]')?.textContent ?? 'still on the name'); else setTimeout(poll, 100); }; poll(); })";

const GOALS_STEP =
  "new Promise((resolve) => { const started = Date.now(); const poll = () => { if (document.body.textContent.includes('What are you here for')) resolve('goals'); else if (Date.now() - started > 10000) resolve('no goals step'); else setTimeout(poll, 100); }; poll(); })";

const RECOVERY_KEY_WORDS =
  "new Promise((resolve) => { const started = Date.now(); const poll = () => { const words = [...document.querySelectorAll('#words li')].map((item) => item.textContent); if (words.length === 12) resolve(JSON.stringify(words)); else if (Date.now() - started > 10000) resolve('[]'); else setTimeout(poll, 100); }; poll(); })";

const RECOVERY_KEY_POSITIONS =
  "document.getElementById('written').click(), JSON.stringify([...document.querySelectorAll('#fields label')].map((label) => Number(label.textContent.replace('Word ', ''))))";

const typeBackRecoveryKey = (typed: string[]): string =>
  `new Promise((resolve) => { const inputs = [...document.querySelectorAll('#fields input')]; ${JSON.stringify(typed)}.forEach((word, index) => { inputs[index].value = word; }); document.getElementById('check').requestSubmit(); setTimeout(() => resolve(document.getElementById('check-error').textContent), 1000); })`;

const filesMention = (folder: string, text: string): boolean =>
  readdirSync(folder)
    .filter((name) => name.endsWith(".json"))
    .some((name) => readFileSync(join(folder, name), "utf8").includes(text));

const databasePermissions = (userData: string): string =>
  ["cauce.db", "cauce.db-wal", "cauce.db-shm"]
    .map((name) => (statSync(join(userData, name)).mode & 0o777).toString(8))
    .join(" ");

const collectFailures = () => {
  const failures: string[] = [];
  const check = (label: string, actual: unknown, expected: unknown) => {
    if (actual !== expected) {
      failures.push(
        `${label}: expected ${String(expected)}, got ${String(actual)}`,
      );
    }
  };
  return { failures, check };
};

let confirmedRecoveryKeyWords: string[] = [];

const backupsAfterNewRecoveryKey = (userData: string): string[] => {
  const backupFolder = join(userData, "backups");
  if (!existsSync(backupFolder)) return [];
  return readdirSync(backupFolder, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && entry.name.startsWith("cauce-backup-"),
    )
    .map((entry) => join(backupFolder, entry.name))
    .filter(
      (backup) =>
        (
          JSON.parse(readFileSync(join(backup, "envelope.json"), "utf8")) as {
            reason: { type: string };
          }
        ).reason.type === "new-recovery-key",
    )
    .sort();
};

const newBackupAfterNewRecoveryKey = async (
  userData: string,
  earlier: string[],
): Promise<string | undefined> => {
  for (let attempt = 0; attempt < 20; attempt++) {
    const backup = backupsAfterNewRecoveryKey(userData).find(
      (candidate) => !earlier.includes(candidate),
    );
    if (backup) return backup;
    await sleep(250);
  }
  return undefined;
};

const wrappedKeyIn = (folder: string): string =>
  readFileSync(join(folder, "wrapped-database-key.json"), "utf8");

const TEST_FIELDS =
  "new Promise((resolve) => { const started = Date.now(); const poll = () => { const count = document.querySelectorAll('#fields input').length; if (count === 12 && !document.getElementById('check-step').hidden) resolve(count); else if (Date.now() - started > 10000) resolve(count); else setTimeout(poll, 100); }; poll(); })";

const recoveryKeyWindowGone = async (port: number): Promise<boolean> => {
  for (let attempt = 0; attempt < 20; attempt++) {
    if (!(await recoveryKeyPage(port))) return true;
    await sleep(250);
  }
  return false;
};

const settledOutcome = (evaluateApp: Evaluate): Promise<unknown> =>
  Promise.race([
    evaluateApp("window.smokeOutcome"),
    sleep(5000).then(() => "still waiting"),
  ]);

const testRecoveryKeyInItsWindow = async (
  port: number,
  evaluateApp: Evaluate,
  typed: string[],
  expected: "opens" | "refused",
): Promise<{ fields: unknown; refusal: string; outcome: unknown }> => {
  await evaluateApp(
    "window.smokeOutcome = window.cauceHost.testRecoveryKey(), true",
  );
  const evaluate = await evaluateIn(port, recoveryKeyPage);
  const fields = await evaluate(TEST_FIELDS);
  let refusal = "";
  if (expected === "opens") {
    void evaluate(typeBackRecoveryKey(typed));
  } else {
    refusal = String(
      await Promise.race([
        evaluate(typeBackRecoveryKey(typed)),
        sleep(5000).then(() => "the window closed instead of refusing"),
      ]),
    );
    void evaluate("document.getElementById('back').click(), true");
  }
  if (!(await recoveryKeyWindowGone(port))) {
    void evaluate("document.getElementById('back').click(), true");
    await recoveryKeyWindowGone(port);
  }
  return { fields, refusal, outcome: await settledOutcome(evaluateApp) };
};

const REPLACE_CONTINUE =
  "document.getElementById('replace-continue').click(), true";

const CANCEL_FROM_WORDS = "document.getElementById('later').click(), true";

const replaceTheRecoveryKey = async (
  port: number,
  userData: string,
  evaluateApp: Evaluate,
): Promise<string[]> => {
  const { failures, check } = collectFailures();
  const wrappedKeyFile = join(userData, "wrapped-database-key.json");
  const wrappedBefore = readFileSync(wrappedKeyFile, "utf8");
  const backupsBefore = backupsAfterNewRecoveryKey(userData);

  await evaluateApp(
    "window.smokeOutcome = window.cauceHost.replaceRecoveryKey(), true",
  );
  let evaluate = await evaluateIn(port, recoveryKeyPage);
  await evaluate(REPLACE_CONTINUE);
  await evaluate(RECOVERY_KEY_WORDS);
  void evaluate(CANCEL_FROM_WORDS);
  await recoveryKeyWindowGone(port);
  check("a cancelled replacement", await settledOutcome(evaluateApp), "closed");
  check(
    "the key after a cancelled replacement",
    readFileSync(wrappedKeyFile, "utf8"),
    wrappedBefore,
  );
  check(
    "backups after a cancelled replacement",
    backupsAfterNewRecoveryKey(userData).join(),
    backupsBefore.join(),
  );

  await evaluateApp(
    "window.smokeOutcome = window.cauceHost.replaceRecoveryKey(), true",
  );
  evaluate = await evaluateIn(port, recoveryKeyPage);
  await evaluate(REPLACE_CONTINUE);
  const newWords = JSON.parse(
    String(await evaluate(RECOVERY_KEY_WORDS)),
  ) as string[];
  check(
    "new words differ from the confirmed ones",
    newWords.join(" ") === confirmedRecoveryKeyWords.join(" "),
    false,
  );
  const positions = JSON.parse(
    String(await evaluate(RECOVERY_KEY_POSITIONS)),
  ) as number[];
  void evaluate(
    typeBackRecoveryKey(positions.map((position) => newWords[position - 1])),
  );
  check(
    "replacement window after confirming",
    await recoveryKeyWindowGone(port),
    true,
  );
  check(
    "a confirmed replacement",
    await settledOutcome(evaluateApp),
    "confirmed",
  );
  check(
    "the key after a confirmed replacement",
    readFileSync(wrappedKeyFile, "utf8") === wrappedBefore,
    false,
  );
  const replacementBackup = await newBackupAfterNewRecoveryKey(
    userData,
    backupsBefore,
  );
  check(
    "the new recovery key in a backup once the replacement is confirmed",
    replacementBackup &&
      wrappedKeyIn(replacementBackup) === wrappedKeyIn(userData),
    true,
  );

  const oldWords = await testRecoveryKeyInItsWindow(
    port,
    evaluateApp,
    confirmedRecoveryKeyWords,
    "refused",
  );
  check(
    "testing the replaced words",
    oldWords.refusal.includes("don't open your data"),
    true,
  );
  const replacedWords = await testRecoveryKeyInItsWindow(
    port,
    evaluateApp,
    newWords,
    "opens",
  );
  check("testing the new words", replacedWords.outcome, "confirmed");
  check(
    "recovery key after replacing",
    await evaluateApp("window.cauceHost.getRecoveryKeyStatus()"),
    "confirmed",
  );
  confirmedRecoveryKeyWords = newWords;
  return failures;
};

const testTheConfirmedRecoveryKey = async (
  port: number,
  evaluateApp: Evaluate,
): Promise<string[]> => {
  const { failures, check } = collectFailures();

  const passing = await testRecoveryKeyInItsWindow(
    port,
    evaluateApp,
    confirmedRecoveryKeyWords,
    "opens",
  );
  check("words asked for the test", passing.fields, 12);
  check("testing the confirmed words", passing.outcome, "confirmed");

  const scrambled = [...confirmedRecoveryKeyWords].reverse();
  const failing = await testRecoveryKeyInItsWindow(
    port,
    evaluateApp,
    scrambled,
    "refused",
  );
  check(
    "testing scrambled words",
    failing.refusal.includes("don't open your data"),
    true,
  );
  check("a refused test once cancelled", failing.outcome, "closed");
  check(
    "recovery key after testing",
    await evaluateApp("window.cauceHost.getRecoveryKeyStatus()"),
    "confirmed",
  );
  return failures;
};

const confirmRecoveryKeyInItsWindow = async (
  port: number,
  userData: string,
): Promise<string[]> => {
  const { failures, check } = collectFailures();
  const evaluate = await evaluateIn(port, recoveryKeyPage);
  const words = JSON.parse(
    String(await evaluate(RECOVERY_KEY_WORDS)),
  ) as string[];
  check("recovery key words shown", words.length, 12);
  check(
    "host bridge in the recovery key window",
    await evaluate("typeof window.cauceHost"),
    "undefined",
  );
  check(
    "wrapped key written before confirming",
    existsSync(join(userData, "wrapped-database-key.json")),
    true,
  );
  check(
    "pending recovery key kept until confirmed",
    existsSync(join(userData, "pending-recovery-key.json")),
    true,
  );
  check(
    "recovery key words in the data folder",
    filesMention(userData, words.slice(0, 3).join(" ")),
    false,
  );
  check(
    "backups after a new recovery key, before confirming it",
    backupsAfterNewRecoveryKey(userData).length,
    0,
  );

  const positions = JSON.parse(
    String(await evaluate(RECOVERY_KEY_POSITIONS)),
  ) as number[];
  check("words asked back", positions.length, 3);
  confirmedRecoveryKeyWords = words;
  const rightWords = positions.map((position) => words[position - 1]);
  const oneWrongWord = [`${rightWords[0]}x`, ...rightWords.slice(1)];
  check(
    "a wrong word",
    String(await evaluate(typeBackRecoveryKey(oneWrongWord))).includes(
      "doesn't match",
    ),
    true,
  );
  void evaluate(
    typeBackRecoveryKey(rightWords.map((word) => word.toUpperCase())),
  );
  for (
    let attempt = 0;
    attempt < 20 && (await recoveryKeyPage(port));
    attempt++
  )
    await sleep(250);
  check(
    "recovery key window after confirming",
    Boolean(await recoveryKeyPage(port)),
    false,
  );
  check(
    "pending recovery key after confirming",
    existsSync(join(userData, "pending-recovery-key.json")),
    false,
  );
  const firstBackup = await newBackupAfterNewRecoveryKey(userData, []);
  check(
    "the first recovery key in a backup once confirmed",
    firstBackup && wrappedKeyIn(firstBackup) === wrappedKeyIn(userData),
    true,
  );
  return failures;
};

const WORDS_WITH_A_VALID_CHECKSUM = [
  ...Array<string>(11).fill("abandon"),
  "about",
];

const UNLOCK_LEAD = "document.getElementById('unlock-lead').textContent";

const typeAndUnlock = (words: string[]): string =>
  `new Promise((resolve) => { const inputs = [...document.querySelectorAll('#unlock-fields input')]; ${JSON.stringify(words)}.forEach((word, index) => { inputs[index].value = word; }); document.getElementById('unlock').requestSubmit(); const started = Date.now(); const poll = () => { const error = document.getElementById('unlock-error').textContent; if (!document.getElementById('copies-step').hidden) resolve('copies'); else if (error) resolve(error); else if (Date.now() - started > 10000) resolve('no answer'); else setTimeout(poll, 100); }; poll(); })`;

const probeUnlockScreen = async (
  child: ChildProcess,
  port: number,
  userData: string,
): Promise<string[]> => {
  const { failures, check } = collectFailures();
  const evaluate = await evaluateIn(port, restorePage);
  check(
    "why the words are asked for",
    String(await evaluate(UNLOCK_LEAD)).includes("not the file with its key"),
    true,
  );
  check(
    "word fields on the unlock screen",
    await evaluate("document.querySelectorAll('#unlock-fields input').length"),
    12,
  );
  check(
    "host bridge in the unlock screen",
    await evaluate("typeof window.cauceHost"),
    "undefined",
  );
  check(
    "app window while the words are asked for",
    Boolean(await appPage(port)),
    false,
  );
  const scrambled = [...WORDS_WITH_A_VALID_CHECKSUM].reverse();
  check(
    "words out of order",
    String(await evaluate(typeAndUnlock(scrambled))).includes(
      "wrong or out of order",
    ),
    true,
  );
  check(
    "words with no copy of the key on this computer",
    await evaluate(typeAndUnlock(WORDS_WITH_A_VALID_CHECKSUM)),
    "copies",
  );
  check(
    "the note that this computer has no copy of the key",
    await evaluate("!document.getElementById('copies-no-key').hidden"),
    true,
  );
  check(
    "a key written by words that open nothing",
    existsSync(join(userData, "database-key.json")),
    false,
  );
  void evaluate("document.getElementById('copies-back').click(), true");
  check(
    "quitting from the restore screen",
    await Promise.race([
      exited(child).then(() => "closed"),
      sleep(20_000).then(() => "still open"),
    ]),
    "closed",
  );
  return failures;
};

const LAUNCH_STEP =
  "window.cauceHost.getLaunchState().then((state) => state.step)";

const FIND_SUGGESTED_BACKUPS =
  "window.cauceHost.findSuggestedBackups().then((found) => JSON.stringify(found))";

const LEARNER_BACKUPS_FOUND =
  "window.cauceHost.findSuggestedBackups().then((found) => found.found && found.folderName === 'backups' && found.count > 0)";

const RESTORE_FROM_BACKUP =
  "window.cauceHost.restoreFromBackup().then((outcome) => JSON.stringify(outcome))";

const COPIES_SHOWN =
  "document.getElementById('copies-step')?.hidden === false ? document.querySelectorAll('#own-copies input[type=radio]').length : 0";

const WORD_FIELDS_SHOWN =
  "document.getElementById('details-step')?.hidden === false ? document.querySelectorAll('#details-fields input').length : 0";

const typeAndOpenDetails = (words: string[]): string =>
  `new Promise((resolve) => { const inputs = [...document.querySelectorAll('#details-fields input')]; ${JSON.stringify(words)}.forEach((word, index) => { inputs[index].value = word; }); document.getElementById('details-words').requestSubmit(); const started = Date.now(); const poll = () => { const error = document.getElementById('details-error').textContent; if (!document.getElementById('details-shown').hidden) resolve('shown'); else if (error) resolve(error); else if (Date.now() - started > 15000) resolve('no answer'); else setTimeout(poll, 100); }; poll(); })`;

const NO_ANSWER = "no answer";

const answerWithin = (answer: Promise<unknown>, ms: number): Promise<unknown> =>
  Promise.race([answer, sleep(ms).then(() => NO_ANSWER)]);

const pageShows = async (
  evaluate: Evaluate,
  expression: string,
  ms: number,
): Promise<unknown> => {
  const deadline = Date.now() + ms;
  let shown = await answerWithin(evaluate(expression), 2_000);
  while (!shown && Date.now() < deadline) {
    await sleep(100);
    shown = await answerWithin(evaluate(expression), 2_000);
  }
  return shown;
};

const restoreScreenGone = async (port: number): Promise<boolean> => {
  for (let attempt = 0; attempt < 40 && (await restorePage(port)); attempt++)
    await sleep(250);
  return !(await restorePage(port));
};

const relaunchedOnTheRestoredCopy = async (port: number): Promise<string> => {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    const step = await Promise.race([
      evaluateInWindow(port)
        .then((evaluate) => evaluate(LAUNCH_STEP))
        .catch(() => undefined),
      sleep(5_000).then(() => undefined),
    ]);
    if (step === "ready") return "ready";
    await sleep(1_000);
  }
  return "not relaunched";
};

const probeRestore = async (
  port: number,
  userData: string,
): Promise<string[]> => {
  const { failures, check } = collectFailures();
  const evaluateApp = await evaluateInWindow(port);
  check(
    "launch state before restoring",
    await answerWithin(evaluateApp(LAUNCH_STEP), 10_000),
    "profile-needed",
  );
  check(
    "backups found in the suggested cloud folder",
    await answerWithin(evaluateApp(LEARNER_BACKUPS_FOUND), 10_000),
    true,
  );

  const leaving = evaluateApp(RESTORE_FROM_BACKUP);
  let evaluate = await evaluateIn(port, restorePage);
  check(
    "copies listed from the suggested cloud folder",
    Number(await pageShows(evaluate, COPIES_SHOWN, 15_000)) > 0,
    true,
  );
  check(
    "the way back to the profile step",
    await answerWithin(
      evaluate("document.getElementById('copies-back').textContent"),
      10_000,
    ),
    "Back",
  );
  void evaluate("document.getElementById('copies-back').click(), true");
  check(
    "leaving the restore screen",
    await answerWithin(leaving, 15_000),
    JSON.stringify({ restored: false, reason: "cancelled" }),
  );
  check("restore window after leaving it", await restoreScreenGone(port), true);
  check(
    "launch state after leaving",
    await answerWithin(evaluateApp(LAUNCH_STEP), 10_000),
    "profile-needed",
  );

  void evaluateApp(RESTORE_FROM_BACKUP);
  evaluate = await evaluateIn(port, restorePage);
  await pageShows(evaluate, COPIES_SHOWN, 15_000);
  void evaluate("document.getElementById('copies-continue').click(), true");
  await pageShows(evaluate, WORD_FIELDS_SHOWN, 15_000);
  check(
    "the way back from a copy's details",
    await answerWithin(
      evaluate("document.getElementById('details-quit').textContent"),
      10_000,
    ),
    "Back",
  );
  check(
    "the newest copy's details with the learner's words",
    await answerWithin(
      evaluate(typeAndOpenDetails(confirmedRecoveryKeyWords)),
      30_000,
    ),
    "shown",
  );
  void evaluate("document.getElementById('restore-copy').click(), true");
  check(
    "Cauce relaunched on the restored profile",
    await relaunchedOnTheRestoredCopy(port),
    "ready",
  );
  check(
    "backups no longer offered once the restored profile is ready",
    await answerWithin(
      evaluateInWindow(port).then((evaluate) =>
        evaluate(FIND_SUGGESTED_BACKUPS),
      ),
      10_000,
    ),
    JSON.stringify({ found: false }),
  );
  check(
    "the restored copy's key kept in the keystore",
    existsSync(join(userData, "database-key.json")),
    true,
  );
  return failures;
};

const REFRESH_STATUS =
  "fetch('/api/v1/auth/refresh', { method: 'POST' }).then((response) => response.status)";

const probeSession = async (
  port: number,
  userData: string,
): Promise<string[]> => {
  const evaluate = await evaluateInWindow(port);
  const { failures, check } = collectFailures();
  const page = await appPage(port);
  await appRendered(evaluate, page ? new URL(page.url).origin : undefined);

  check(
    "launch state on the next launch",
    await evaluate(
      "window.cauceHost.getLaunchState().then((state) => state.step)",
    ),
    "ready",
  );
  check(
    "recovery key on the next launch",
    await evaluate("window.cauceHost.getRecoveryKeyStatus()"),
    "confirmed",
  );
  check("refresh on the next launch", await evaluate(REFRESH_STATUS), 200);
  failures.push(...(await testTheConfirmedRecoveryKey(port, evaluate)));
  failures.push(...(await replaceTheRecoveryKey(port, userData, evaluate)));
  return failures;
};

const refreshCookieOnDisk = (userData: string): boolean =>
  readdirSync(userData, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .some((entry) =>
      readFileSync(join(entry.parentPath, entry.name)).includes("refreshToken"),
    );

const probeWindow = async (
  port: number,
  userData: string,
): Promise<string[]> => {
  const evaluate = await evaluateInWindow(port);
  const { failures, check } = collectFailures();
  const page = await appPage(port);
  const appOrigin = page ? new URL(page.url).origin : undefined;
  await appRendered(evaluate, appOrigin);

  check(
    "Node in the page",
    await evaluate("typeof require + typeof process + typeof module"),
    "undefinedundefinedundefined",
  );
  check(
    "stylesheets on screen",
    await evaluate(
      "[...document.querySelectorAll('link[rel=stylesheet]')].filter((link) => matchMedia(link.media || 'all').matches).length",
    ),
    1,
  );
  check(
    "inline handlers in the page",
    await evaluate(
      "document.querySelectorAll('[onload], [onerror], [onclick]').length",
    ),
    0,
  );
  check(
    "deployment told to the page",
    await evaluate(
      "document.querySelector('meta[name=\"cauce-deployment\"]')?.content",
    ),
    "desktop",
  );
  check(
    "host bridge operations and events",
    await evaluate("Object.keys(window.cauceHost).sort().join()"),
    "checkForUpdates,chooseSecondBackupFolder,createProfile,findSuggestedBackups,getHostFacts,getLaunchState,getRecoveryKeyStatus,getUpdateStatus,onUpdateStatus,replaceRecoveryKey,restartToUpdate,restoreFromBackup,setUpdateChecks,showRecoveryKey,testRecoveryKey",
  );
  check(
    "backups supported by the host",
    await evaluate(
      "window.cauceHost.getHostFacts().then((facts) => facts.backups)",
    ),
    true,
  );
  check(
    "installed version told to the page",
    await evaluate(
      "window.cauceHost.getHostFacts().then((facts) => facts.appVersion)",
    ),
    shellVersion(),
  );
  check(
    "system told to the page",
    await evaluate(
      "window.cauceHost.getHostFacts().then((facts) => typeof facts.system)",
    ),
    "string",
  );
  check(
    "no updates in place outside an installed app",
    await evaluate(
      "window.cauceHost.getUpdateStatus().then((status) => status.state)",
    ),
    "unsupported",
  );
  check(
    "host bridge in an embedded frame",
    await evaluate(
      "new Promise((resolve) => { const frame = document.createElement('iframe'); frame.onload = () => resolve(typeof frame.contentWindow.cauceHost); document.body.append(frame); })",
    ),
    "undefined",
  );
  check(
    "refresh before the profile exists",
    await evaluate(REFRESH_STATUS),
    401,
  );
  check(
    "launch state on the first launch",
    await evaluate(
      "window.cauceHost.getLaunchState().then((state) => state.step)",
    ),
    "profile-needed",
  );
  check("first launch form", await evaluate(FIRST_LAUNCH_FORM), "/onboarding");
  check(
    "recovery key before the profile exists",
    await evaluate("window.cauceHost.getRecoveryKeyStatus()"),
    "none",
  );
  check(
    "creating the profile from the form",
    await evaluate(SUBMIT_FIRST_LAUNCH_FORM),
    "recovery key",
  );
  check(
    "recovery key while its window is open",
    await evaluate("window.cauceHost.getRecoveryKeyStatus()"),
    "pending",
  );
  check(
    "recovery key screen in the app window",
    await evaluate("typeof window.cauceRecoveryKey"),
    "undefined",
  );
  failures.push(...(await confirmRecoveryKeyInItsWindow(port, userData)));
  check(
    "goals once the recovery key is confirmed",
    await evaluate(GOALS_STEP),
    "goals",
  );
  check("refresh once the profile exists", await evaluate(REFRESH_STATUS), 200);
  if (isLinux) {
    check(
      "database, log and shared memory permissions",
      databasePermissions(userData),
      "600 600 600",
    );
    check(
      "data folder permissions",
      (statSync(userData).mode & 0o777).toString(8),
      "700",
    );
  }
  check(
    "launch state once the profile exists",
    await evaluate(
      "window.cauceHost.getLaunchState().then((state) => state.step)",
    ),
    "ready",
  );
  check(
    "a second profile",
    await evaluate(
      "window.cauceHost.createProfile({ firstName: 'Again' }).then((creation) => creation.reason)",
    ),
    "profile-exists",
  );
  check(
    "inline script",
    await evaluate(
      "new Promise((resolve) => { const script = document.createElement('script'); script.textContent = 'window.smokeInlineScript = 1'; document.head.append(script); setTimeout(() => resolve(String(window.smokeInlineScript)), 200); })",
    ),
    "undefined",
  );
  check(
    "image from a loopback port",
    await evaluate(
      "new Promise((resolve) => { document.addEventListener('securitypolicyviolation', (event) => { if (event.blockedURI.includes('smoke.png')) resolve(event.effectiveDirective); }); const image = new Image(); image.src = 'http://127.0.0.1:9/smoke.png'; setTimeout(() => resolve('loaded'), 1000); })",
    ),
    "img-src",
  );
  check(
    "window.open",
    await evaluate(
      "String(window.open('https://example.org/smoke-window-open'))",
    ),
    "null",
  );
  await evaluate("location.href = 'file:///etc/hosts'; 1");
  await sleep(1500);
  check(
    "origin after a local file",
    await evaluate("location.origin"),
    appOrigin,
  );
  check(
    "geolocation",
    await evaluate(
      "navigator.permissions.query({ name: 'geolocation' }).then((p) => p.state)",
    ),
    "denied",
  );
  check(
    "camera",
    await evaluate(
      "navigator.permissions.query({ name: 'camera' }).then((p) => p.state)",
    ),
    "denied",
  );
  await evaluate(
    "window.smokeLeftBehind = true; location.href = location.origin + '/auth/sign-in'; 1",
  );
  await appRendered(evaluate, appOrigin);
  check(
    "base for links on a deep page",
    await evaluate("document.baseURI"),
    `${appOrigin}/`,
  );

  if (isLinux) {
    await evaluate("location.href = 'https://example.org/smoke-navigation'; 1");
    await sleep(1500);
    check(
      "origin after a website",
      await evaluate("location.origin"),
      appOrigin,
    );
    const opened = existsSync(openedLog) ? readFileSync(openedLog, "utf8") : "";
    check(
      "links handed to the system",
      opened.includes("example.org/smoke-window-open") &&
        opened.includes("example.org/smoke-navigation"),
      true,
    );
    check("local file handed to the system", opened.includes("file:"), false);
  }
  return failures;
};

const run = async (scenario: Scenario): Promise<string[]> => {
  const sandbox = join(runRoot, scenario.sandbox);
  const userData = join(sandbox, "user-data");
  mkdirSync(userData, { recursive: true });
  const removeEvenIfStillClosing = {
    force: true,
    maxRetries: 20,
    retryDelay: 250,
  };
  if (scenario.prepare) {
    scenario.prepare(userData);
    rmSync(join(userData, "cauce.db-wal"), removeEvenIfStillClosing);
    rmSync(join(userData, "cauce.db-shm"), removeEvenIfStillClosing);
  }

  const port = await freePort();
  const child = launch(scenario, sandbox, port);
  try {
    const outcome = await waitForOutcome(
      child,
      port,
      scenario.waitSeconds ?? 60,
    );
    const failures: string[] = [];
    if (outcome.started !== scenario.expect.starts) {
      failures.push(
        `expected the app ${scenario.expect.starts ? "to start" : "to refuse"}, got ${outcome.error ?? "a start"}`,
      );
    }
    if (
      !scenario.expect.starts &&
      outcome.error &&
      !scenario.expect.errors?.includes(outcome.error)
    ) {
      failures.push(
        `expected ${scenario.expect.errors?.join(" or ")}, got ${outcome.error}`,
      );
    }
    if (
      (scenario.expect.asksForTheWords ?? false) !==
      (outcome.asksForTheWords ?? false)
    ) {
      failures.push(
        `expected the app ${scenario.expect.asksForTheWords ? "to ask for the recovery key" : "not to ask for the recovery key"}, got ${outcome.error ?? (outcome.started ? "a start" : "the unlock screen")}`,
      );
    }
    if (outcome.asksForTheWords && scenario.probeUnlockScreen)
      failures.push(...(await probeUnlockScreen(child, port, userData)));
    if (
      !scenario.expect.starts &&
      scenario.keyring !== "unlocked" &&
      existsSync(join(userData, "database-key.json"))
    ) {
      failures.push("a key was written without a keystore to protect it");
    }
    if (outcome.started && scenario.probeWindow)
      failures.push(...(await probeWindow(port, userData)));
    if (outcome.started && scenario.probeSession)
      failures.push(...(await probeSession(port, userData)));
    if (outcome.started && scenario.probeRestore)
      failures.push(...(await probeRestore(port, userData)));
    if (outcome.started && !scenario.closeAbruptly)
      await closeWindow(child, port);
    if (failures.length > 0)
      console.error(outcome.log.split("\n").slice(-30).join("\n"));
    return failures;
  } finally {
    await stop(child, sandbox);
  }
};

let failed = false;
for (const scenario of scenarios.filter((candidate) =>
  candidate.platforms.includes(process.platform),
)) {
  const failures = await run(scenario);
  if (
    scenario.probeSession &&
    refreshCookieOnDisk(join(runRoot, scenario.sandbox, "user-data"))
  ) {
    failures.push("the refresh cookie was written to disk");
  }
  failed ||= failures.length > 0;
  console.log(`${failures.length === 0 ? "ok  " : "FAIL"} ${scenario.name}`);
  for (const failure of failures) console.log(`     ${failure}`);
}
rmSync(runRoot, {
  recursive: true,
  force: true,
  maxRetries: 20,
  retryDelay: 250,
});
process.exit(failed ? 1 : 0);
