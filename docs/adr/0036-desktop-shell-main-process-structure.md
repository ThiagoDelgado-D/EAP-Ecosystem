# ADR-0036: Desktop Shell Main Process Structure

**Date:** 2026-12-24

## Status

Accepted

## Context

The desktop shell's main process (`apps/desktop/electron/src/main`) grew one module at a time while the desktop app was built (ADR-0018, ADR-0020, ADR-0035). It now holds about twenty modules side by side in one folder, plus three folders that grew later (`recovery-key/`, `updates/`, `database/`). The packages behind the API follow ADR-0002's layers and ADR-0004's use cases, but nothing decided how the shell is organized inside, and each module took the shape that was convenient when it was written.

Most modules mix several reasons to change in one file:

- `database-key.ts` declares the keystore port, five errors, the key's format, how the key is stored on disk and the keystore's time limit. The keystore adapter imports its own port from there, so the dependency points the wrong way.
- `api-process.ts` holds three errors, the API's environment, the life of its process and the whole message protocol with it: the secrets, the backup places, the second backup folder, a new recovery key and the shutdown.
- `host-bridge.ts` validates what the window sends, turns the API's answer into a launch state, holds the logic of creating a profile, and builds its handlers from seven positional arguments.
- `second-backup-folder.ts` reads and writes its settings file, suggests a cloud folder and runs the choice.
- `recovery-key/recovery-key.ts` holds types, two errors, eleven cryptographic constants, the words' format, the wrapping, the validation of the wrapped key file and reading and writing it.
- `main.ts` wires everything in 234 lines, with logic of its own in between.

The modules also depend on each other in a circle: the host bridge uses the recovery key's and the updates' types, while the recovery key's screen uses the host bridge's frame check and registry. And some rules are written more than once: parsing a URL without throwing appears in two modules, reading a private JSON file and falling back to nothing in four, and the database key's pattern in two shell modules, lowercase only, while the API accepts either case.

Shell modules throw errors, and the host bridge turns some of them into outcomes for the window. The API's use cases return their errors as values (ADR-0004).

The shell is part of what learners install, holds the database key and decides what the window may do (ADR-0018, 2026-12-15 revision). Restoring backups, the notices channel and in-place updates all add to it, so its code has to stay easy to read, test and change.

## Decision

### The shell is organized by mechanism

Each mechanism the shell owns gets a folder under `src/main`. A mechanism is a piece of behavior with a reason to change of its own. The first map is:

| Mechanism             | What it owns                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------- |
| `private-files`       | Writing and reading files only their owner can open, and the owner-only database          |
| `keystore`            | The keystore port, its adapter and choosing the system's password store                   |
| `database-key`        | Creating, storing and loading the database key, and the secrets derived from it           |
| `bridge-channel`      | Checking that a call comes from the app's window, and the registry calls are handled on   |
| `window`              | The locked-down window, its navigation and permission policy and its session              |
| `api-process`         | Starting and stopping the API, and every message exchanged with it, local access included |
| `recovery-key`        | The recovery key itself: its words, wrapping the database key and the wrapped key file    |
| `recovery-key-screen` | The window that shows and tests the recovery key, its challenge and its screen policy     |
| `backups`             | The backup places and the second folder                                                   |
| `updates`             | Checking, downloading and installing updates                                              |
| `host-bridge`         | What the window may ask the shell, and the facts it is told about its host                |

`main.ts` stays at the root as the composition root. The map can change as the moves happen; a new mechanism needs its reason to change written in its pull request.

### Mechanisms depend on each other in one direction

No mechanism depends, directly or through another, on one that depends on it. A mechanism that needs something from another declares the port it needs in its own code, and the composition root hands it the other's implementation. The host bridge, for instance, declares the recovery key and updates operations it calls instead of importing their hosts' types, and both the host bridge and the recovery key screen depend on `bridge-channel`, which depends on neither.

### Inside a mechanism, pure code and adapters are apart

A mechanism has up to two subfolders:

- **`common/`** holds code that does no I/O, reads no clock, generates no randomness and touches no process state: types, errors, ports, rules (formats, validation, policies) and flows that combine them through ports. Time and randomness come in as parameters or ports. Its imports are limited to its own mechanism's `common/`, another mechanism's `common/` through its door, the channel package, `node:crypto`'s deterministic functions, `node:path` and the recovery key's word list. It never imports Electron.
- **`adapters/`** holds code that reaches outside: Electron's APIs, the file system, dialogs, the API's process, timers and random bytes. Each adapter implements a port from `common/`.

A mechanism with no pure code has no `common/` folder, and one with nothing outside has no `adapters/` folder. The line is drawn by what the code does, not by which module it imports, so deriving a key is pure and generating one is not.

### A file has one reason to change

Each file has one reason to change, and its name says what it holds:

| Holds                                               | Name                                         |
| --------------------------------------------------- | -------------------------------------------- |
| Data shapes the mechanism shares across its files   | `<subject>.types.ts`                         |
| Errors shared across its files                      | `<subject>.errors.ts`                        |
| An interface the mechanism needs from outside       | `<subject>.port.ts`                          |
| One pure decision: a format, a validation, a policy | `<subject>-<decision>.ts`                    |
| One thing the mechanism does, through its ports     | `<verb>-<subject>.ts`                        |
| Several operations over shared state                | `<subject>-host.ts`                          |
| An adapter, named by what it adapts                 | `electron-keystore.ts`, `stored-key-file.ts` |

Types and errors stay in the file that uses them until a second file needs them. A file is not split for its role alone: a port and the shapes it passes stay together while only that port uses them.

### Flows follow ADR-0004

A flow in `common/` is a function that receives its dependencies as one object first and its input second, and returns its errors as values, as the API's use cases do. Adapters may throw where the platform throws; the flow that calls them turns that into a value. `main.ts` is the one place that turns a startup error into the dialog the learner sees.

### A mechanism has two doors

- **`index.ts`** exports what the composition root and other mechanisms may use, including a factory that wires the mechanism's adapters into its flows.
- **`testing.ts`** exports the fakes of its ports, which live in `common/testing/`. Only specs import it.

Nothing else lives at a mechanism's root, and no module imports another mechanism's files past its doors. Another mechanism's `common/` imports only types and pure exports through `index.ts`, never an adapter.

### No loose files and no drawer folders

`src/main` holds `main.ts` and mechanism folders, nothing else. There are no `utils/`, `helpers/` or `shared/` folders. A piece used by two mechanisms is a mechanism of its own. When the API needs it too, it moves to a workspace package, as the channel's messages did. Specs sit next to the file they test.

The screen contract the recovery key window shares with its preload (`src/screens/recovery-key/contract.ts`) is the one import from outside `src/main` that `common/` may use, until it moves into the channel package.

### `main.ts` only wires

`main.ts` builds each mechanism through the factory in its `index.ts`, hands mechanisms the ports they declare and registers what Electron calls. Logic it holds today, such as placing the session cookie or choosing the second backup folder, moves into the mechanism it belongs to.

### The build checks the structure

The boundary check fails when:

- a file in `common/` imports Electron, an adapter or a module outside its allowed list, or reaches Electron through another module;
- a module imports another mechanism past its doors, or a module other than a spec imports a `testing.ts`;
- mechanisms depend on each other in a circle.

The desktop workspace type-checks `common/` folders without Node's global types, so a timer or the process's environment there fails to compile. A spec fails when `src/main` or a mechanism's root holds a file other than its doors. File names are kept by review, not by the build.

### The move is gradual and changes no behavior

Each mechanism moves in its own pull request, starting with those that depend on nothing else in the shell (private files, the keystore, the database key) and ending with the host bridge and the composition root. The boundary rules apply to each folder from the pull request that creates it, and the spec against loose files lands with the last move. A move changes no behavior: the specs keep what they assert, the desktop smoke test passes, and the channel and bridge contracts don't change. Turning thrown errors into values is a change of shape inside the shell, never of what the window or the API sees.

## Consequences

### Positive

- A file's name says what it holds, and each file has one reason to change.
- Rules, flows and errors are tested without Electron or the disk, through fakes of their ports.
- The shell's flows read like the API's use cases.
- A new mechanism has a shape to follow, and the build keeps pure code apart from adapters and mechanisms from leaning on each other in a circle.
- Rules written more than once get one home.

### Negative

- More files and folders for the same code, and every import in the shell changes once.
- Turning thrown errors into values touches flows whose behavior is already tested, so each move has to keep its specs' assertions intact.
- The map of mechanisms is a first guess and some will merge or split as they move.
- Until the last move lands, the shell has two shapes side by side.

## Rejected Alternatives

- **Moving the modules into folders as they are:** it groups the files but leaves each one mixing errors, rules, storage and wiring, and keeps the circle between mechanisms.
- **Layers at the top, as in ADR-0002:** it matches the API's packages, but a mechanism of sixty lines ends up in three trees, and reading one means jumping between them.
- **Layers inside each mechanism (`domain/`, `application/`, `infrastructure/`):** three folders where most mechanisms fill one or two; the shell has no domain of its own, only rules and adapters around the API's.
- **A folder per runtime (`common/`, `node/`, `electron/`):** the shell runs in one process, so a line between Node and Electron separates nothing that runs apart.
- **One role per file:** a 15-line port with its shapes becomes two files, and every mechanism gets an errors file for one error; the folder fills with fragments.
- **Drawing the line by imports alone:** the key derivation would land in adapters while a timer read through a global would pass as pure.
- **Throwing in flows, as the shell does today:** the outcomes of a flow stay out of its signature, unlike the API's.

## Deferred

- **A common base for the shell's errors**, like the one the API's packages share, decided when the moved mechanisms show what their errors have in common.
- **The database key's format in a package shared with the API**, so one rule decides on both sides of the channel which case it accepts.
- **The screen contract in the channel package**, removing the one outside import `common/` allows.

## Revision 2026-12-24 — Cryptography reaches pure code through a port

**Status of this revision:** Accepted

### What prompted this revision

Moving the first mechanism (#585) added the check that compiles `common/` folders with only the language's own library and none of Node's types. Tried there, an import of `node:crypto` doesn't compile: the types of Node's modules ship in the same package as Node's globals, so a `common/` folder that can see one can see the other. The same holds for `node:path`.

### What the original decision assumed

That `common/` could import `node:crypto`'s deterministic functions and `node:path` while compiling without Node's globals, so a timer or the process's environment would fail there and key derivation would not.

### Why it changed

Both can't hold at once. Keeping Node's types in `common/` would leave timers, the process's environment and buffers to review alone, which is the part of the rule the build was meant to keep. Writing declarations for only the functions `common/` uses would bring Node's types back by hand, and they would drift from Node's.

### New decision

- `common/` imports no `node:` module. Hashing, key derivation, encryption and random bytes reach it through ports it declares, and adapters implement them with Node's crypto. The database key and the recovery key each declare the operations they need.
- Composing file paths needs `node:path`, so modules that only build paths, such as where the installed app finds the API, live in `adapters/`.
- The imports `common/` may use are its own mechanism's `common/`, another mechanism's `common/` through its door, the channel package, the recovery key's word list and the recovery key screen's contract.
- Reading the clock and making random numbers through the language's own `Date` and `Math.random` compile in `common/`, so that part of the rule is kept by review.

### Consequences of the revision

- The check against Node's globals in `common/` has no exceptions.
- The flows of the database key and the recovery key are tested with fakes of their crypto ports, and the real derivation and encryption are tested once, in their adapters.
- The database key and the recovery key each get one more port and adapter.
- A module that only builds paths can't be pure, even though nothing it does reaches outside.

### Alternatives rejected in this revision

- **`common/` compiled with Node's types:** `node:crypto` would compile, and so would every global the rule forbids.
- **Hand-written declarations for the crypto functions `common/` uses:** a second copy of Node's types to keep in step, for a handful of functions a port wraps just as well.

## Revision 2026-12-27 — Restoring is a mechanism, and pure code reads the backup's format

**Status of this revision:** Accepted

### What prompted this revision

Restoring a backup (#590) reads a backup's envelope, recovers its database key with the recovery key and opens its details, all in the shell before the API has a key. The first map has no mechanism for it, and the backup's format now lives in a workspace package of its own that the shell and the API share (#589).

### What the original decision assumed

That `backups` held everything about backups the shell owns, and that the channel package was the only workspace package pure code would need.

### Why it changed

Reading and putting back a copy changes for other reasons than where copies are written: the envelope's format, the recovery key's words and what the learner is shown before choosing a copy. Kept in `backups`, they would mix with the second folder's settings. And reading the envelope is pure work the shell and the API must do alike, so pure code needs the package that holds it.

### New decision

- The map gains `restore`: reading a backup, recovering its database key with the recovery key, opening its details and putting it in place of the app's database. It reaches the recovery key through a port it declares.
- The imports `common/` may use add the backup's format package. It compiles without Node's types, like `common/` itself.

### Consequences of the revision

- The shell and the API read the envelope with the same code, and seal and open the details under the same label and associated data.
- One more mechanism, with its own port to the recovery key.

### Alternatives rejected in this revision

- **Restoring inside `backups`:** one folder with two reasons to change.
- **Restoring inside `recovery-key`:** reading envelopes and details is not about the recovery key.

## Revision 2026-12-28 — A mechanism has one door, and the build keeps fakes out

**Status of this revision:** Accepted

### What prompted this revision

Moving the bridge channel (#584) added a fifth `testing.ts` next to an `index.ts`. The workspace packages behind the API export their fakes and factories from the same `index.ts` as the rest of their code, and a mechanism with two doors reads differently from every package a contributor already knows.

### What the original decision assumed

That a door of its own for fakes was the way to keep them out of the app, since the boundary check could then refuse any import of a `testing.ts` from a module that isn't a spec.

### Why it changed

The second door keeps fakes out by where they are imported from, not by what the learner installs. What matters is that no fake runs in the shell the learner installs, and the shell's build already knows exactly which files end up in the main process. Checking the build keeps that rule however a fake is reached, and lets a mechanism keep the one door the packages have.

### New decision

- A mechanism has one door, `index.ts`. It exports what the composition root and other mechanisms may use and, after them, the fakes of its ports. The fakes still live in `common/testing/`, and only specs use them.
- The shell's build fails when the main process's bundle carries code from any `common/testing/` folder. The boundary check no longer refuses imports of a `testing.ts`, since there is none.
- A mechanism's root holds only `index.ts`, `common/` and `adapters/`.

### Consequences of the revision

- Specs import a mechanism's fakes from the same door as its flows, as the packages' specs do.
- Whether a fake reaches the app is checked on what ships, and only when the build runs: a fake imported by app code fails `yarn build`, not the boundary check.
- The five mechanisms moved so far drop their `testing.ts`.

### Alternatives rejected in this revision

- **Keeping `testing.ts`:** a second door the packages don't have, guarded by a rule about import paths rather than about what ships.
- **A `testing/` folder with its own `index.ts`:** the same second door under another name.
- **Fakes in `index.ts` with no check:** nothing would stop a fake from reaching the shell the learner installs.

## Revision 2026-12-28 — Screens share one protocol, and unlocking and restoring are one screen

**Status of this revision:** Accepted

### What prompted this revision

Unlocking with the recovery key and restoring a backup (#593) happen before the API has the database key, so the app's window can't show them and the shell shows them in a window of its own (ADR-0018, 2026-12-15 revision), as it does the recovery key. The recovery key screen owns the `cauce-shell://` scheme today: its session, its content security policy, which files an address serves and which frame counts as the screen. A second screen would have to borrow all of that from the first, and the first map has no mechanism for unlocking or restoring.

### What the original decision assumed

That the recovery key's window was the only screen the shell would show, so the protocol that serves it was part of that screen.

### Why it changed

Serving a screen and telling which screen a frame belongs to change for other reasons than the recovery key's challenge: a new screen, a stricter policy, a new kind of file. Left in `recovery-key-screen`, the restore screen would depend on another screen. And unlocking and restoring lead into each other: a learner whose words open nothing restores instead, and one who restores from the unlock screen has already typed the words the copy needs.

### New decision

- The map gains `shell-screens`: the `cauce-shell://` scheme, its session, its content security policy, serving a screen's files and telling which screen a frame comes from. Every screen the shell owns is served through it, and `recovery-key-screen` keeps only its window, challenge and host.
- The map gains `restore-screen`: one window that unlocks the database with the recovery key and restores a backup from a folder, with the host behind it. It reaches the database key and restoring through their doors.
- Each screen's contract with its preload lives in `src/screens/<screen>/`: what the screen may ask the shell, its operations' names and its address in `contract/`, and the values that cross between them in `values/`. The recovery key screen keeps its single `contract.ts` until it changes. The scheme every screen shares lives in `src/screens/shell-screens.ts`. The imports `common/` may use include every screen's contract and values and that shared file, in place of the recovery key screen's contract alone.

### Consequences of the revision

- Every screen is served with the same policy and session, and a screen is added by naming its files, not by copying the protocol.
- The words typed to unlock carry over to restoring, so a learner types them once.
- Two more mechanisms, and `recovery-key-screen` depends on `shell-screens`.

### Alternatives rejected in this revision

- **The protocol kept in `recovery-key-screen`:** the restore screen would depend on another screen to be served.
- **A scheme and session for each screen:** the same policy written twice, and two sessions to keep without permissions.
- **Unlocking and restoring as two screens:** the words would be typed twice, or passed between two windows through the shell.

## References

- [ADR-0002: Layered Architecture per Bounded Context](0002-layered-architecture-per-bounded-context.md)
- [ADR-0004: Functional Use Cases with Explicit Dependency Injection](0004-functional-use-cases-with-explicit-di.md)
- [ADR-0018: Desktop Client Strategy](0018-desktop-client-strategy.md)
- [ADR-0020: Authentication Architecture](0020-authentication-architecture.md)
- [ADR-0035: Desktop Backups and Restore](0035-desktop-backups-and-restore.md)
