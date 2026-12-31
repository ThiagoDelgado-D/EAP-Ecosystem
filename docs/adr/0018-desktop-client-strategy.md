# ADR-0018: Desktop Client Strategy

## Status

Accepted

## Context

A desktop client for EAP would enable OS-level integrations that are not
possible in a browser or mobile WebView: system tray presence, native
notifications for the Pomodoro timer, global keyboard shortcuts to start
a focus session without switching windows, and deep offline support via
local database access.

The desktop client is deprioritized relative to mobile (see ADR-0017) because
mobile captures the broadest set of out-of-desk study moments. Desktop is
the last new surface before v1.0.0 — it completes the ecosystem rather than
extending its reach.

Two mainstream approaches exist for building desktop apps with web technology:
**Electron** and **Tauri**.

## Decision

**Tauri** for the desktop client, targeting v0.13.0.

```
apps/
├── web/        ← shared Angular source
├── mobile/     ← Capacitor project
├── desktop/    ← Tauri project (src-tauri/)
```

### Why Tauri over Electron

| Concern           | Electron                     | Tauri                          |
| ----------------- | ---------------------------- | ------------------------------ |
| Bundle size       | ~150 MB (ships Chromium)     | ~10 MB (uses OS WebView)       |
| Memory footprint  | High (full Chromium process) | Low (Rust + OS WebView)        |
| Native API access | Node.js + electron APIs      | Rust backend via IPC           |
| Build complexity  | npm scripts                  | Cargo + npm                    |
| Security model    | Chromium sandbox             | Rust memory safety + allowlist |

Tauri uses the system's native WebView (WebKit on macOS/Linux, WebView2 on
Windows) to render the Angular frontend — the same HTML/CSS/TypeScript codebase
runs inside the desktop shell with zero modification. The Rust backend handles
OS-level operations via an explicit IPC allowlist.

### Monorepo integration

`apps/desktop/src-tauri/` contains the Tauri Rust project. The `tauri.conf.json`
points `distDir` to `apps/web/dist` — the Angular build output. Building the
desktop app is:

```bash
cd apps/desktop
yarn tauri build        # produces platform binary in src-tauri/target/release/bundle/
```

The Angular source is not duplicated. `apps/web` is the single source of truth
for the frontend; both the web server (Nginx) and the Tauri desktop shell
consume its build output.

### Rust backend — IPC commands

Native capabilities are exposed to Angular via Tauri's `invoke()` IPC bridge:

```typescript
// Angular service
import { invoke } from "@tauri-apps/api/tauri";

await invoke("start_pomodoro_notification", {
  resourceTitle: "System Architecture",
  durationSecs: 2700,
});
```

```rust
// src-tauri/src/main.rs
#[tauri::command]
fn start_pomodoro_notification(resource_title: String, duration_secs: u64) {
    // schedule OS notification via tauri-plugin-notification
}
```

**IPC commands planned for v0.13.0:**

| Command                        | Purpose                                    |
| ------------------------------ | ------------------------------------------ |
| `start_pomodoro_notification`  | Schedule OS notification at session end    |
| `cancel_pomodoro_notification` | Cancel on pause/stop                       |
| `show_tray_session_status`     | Update tray icon with active resource name |
| `open_focus_window`            | Open the Deep Work full-screen view        |
| `register_global_shortcut`     | `Ctrl+Shift+F` → start focus session       |

### Tray integration

The system tray icon shows the current session status (idle, in-progress,
paused) and provides quick actions: "Start Focus Session", "View Today's
Sessions", "Open EAP". This gives EAP a persistent desktop presence
without requiring the window to be open.

### Offline and local database

The desktop app can optionally run a local SQLite database (via
`tauri-plugin-sql`) that mirrors a subset of the user's data for offline
access. Sync strategy is the same as mobile (see ADR-0017, offline ADR
planned): last-write-wins with server timestamp authority, write queue
replayed on reconnect.

### Distribution

- **macOS**: `.dmg` via Tauri bundler; notarized via Apple Developer account
- **Windows**: `.msi` or `.exe` via Tauri bundler; code-signed
- **Linux**: `.AppImage` and `.deb`; distributed via GitHub Releases

GitHub Actions builds platform-specific binaries on release tag push.
No separate app store submission for desktop (unlike mobile).

## Consequences

**Positive**

- Angular codebase is completely shared — zero duplication between web
  and desktop frontends
- Bundle size (~10 MB) is acceptable for a developer-focused productivity tool
- Rust backend provides memory safety and a minimal attack surface vs.
  Node.js in Electron
- OS notification and tray support are the features that make the desktop
  experience genuinely different from a browser tab — not just packaging
- Global keyboard shortcuts enable focus-session entry without context-switching

**Negative**

- Rust introduces a second language in the monorepo; the Tauri IPC surface
  must be kept minimal to limit the Rust surface area
- Different system WebViews (WebKit, WebView2) can produce minor rendering
  differences; CSS compatibility must be verified across platforms
- Apple Developer account and Windows code signing certificate required for
  distribution without security warnings
- Building for all three platforms requires CI runners for each (macOS,
  Windows, Linux) — adds to build time and GitHub Actions minutes

## Rejected Alternatives

- **Electron**: Bundle size and memory overhead are the primary rejections.
  A ~150 MB app shipping its own Chromium for a personal study tool is
  disproportionate. Tauri achieves the same Angular rendering with a fraction
  of the footprint.
- **Native app (Swift/Kotlin)**: Would require completely separate codebases
  per platform, separate design implementations, and context-switching out
  of the TypeScript/Angular ecosystem. Not justified when Tauri achieves
  native OS integration via a thin Rust layer.
- **Browser extension as desktop substitute**: A browser extension provides
  URL capture but not OS-level tray, global shortcuts, or offline database.
  It is a complementary tool (v0.9.5), not a desktop client replacement.

## Revision 2026-11-16 — Electron, with the API and database bundled

**Status of this revision:** Accepted

### What prompted this revision

Version 1.0.0 ships Cauce first as a desktop app for people who are not
technical: they download an installer, open it and start, with no server to
set up. The desktop app is no longer a client of a remote API; it carries the
API, the web client and an encrypted database (ADR-0034) inside the installer.
That changes what the shell has to do, so both shells were built around the
same API and measured the same way before choosing.

### What the original decision assumed

- The desktop app would be a thin client of a remote API, so the shell only
  had to render the web client.
- Native work would live in a small Rust backend reached through IPC.
- A Tauri installer would weigh about 10 MB and use far less memory than
  Electron, because it uses the system WebView instead of shipping Chromium.
- Desktop would ship after mobile, as the last surface before v1.0.0.

### Why it changed

The API is a NestJS application on Node.js. Bundling it means shipping a Node
runtime with either shell: Electron already contains one, while Tauri has to
carry a separate Node binary next to its Rust executable. Rewriting the API in
Rust was never an option.

Both shells were built and measured before choosing; the next section
describes how. The results on Windows:

| Metric | Electron | Tauri with a Node sidecar |
|---|---|---|
| Installer download | 119 MB | 26 MB |
| Installed on disk | 374 MB | 103 MB |
| First launch to window ready | 1.5 s | 9.0 s |
| Later launches to window ready (median) | 0.76 s | 1.83 s |
| Memory at rest, private bytes | 257 MB | 259 MB |
| Close | 74 ms | 345 ms |

Once Node is bundled, memory is the same: the API weighs the same in both, and
the system WebView on Windows is itself a Chromium engine with several
processes. Tauri keeps a clear advantage in download and disk size; Electron
opens more than twice as fast every day and about six times as fast the first
time.

### How the numbers were obtained

- **Two experimental branches**, never merged:
  `exp/v100-desktop-shell-spike` holds the Electron shell, and
  `exp/v100-desktop-tauri-spike` adds a Tauri shell on top of it. Both run the
  same API bundle, the same web client build and the same encrypted SQLite
  database; only the shell differs. The Tauri shell starts the API as a
  separate Node binary and passes it the database key over standard input,
  the way Electron passes it over its own process channel.
- **One workflow builds and measures both:**
  `.github/workflows/desktop-measure.yml` runs on every push to those
  branches. For each shell it builds the API and the web client, packages the
  Windows installer, installs it silently and runs
  `apps/desktop/scripts/measure-windows.ps1`.
- **What the script measures:** the installer and installed sizes; five
  launches, the first one on a fresh install, each timed from starting the
  executable until the app's page has finished loading in the window; memory
  20 seconds after the last launch, summed over every process the app started
  (WebView processes included); and the time to close, checking that no
  process is left behind.
- **Where it ran:** GitHub's `windows-latest` runner (Windows Server 2025,
  4 CPUs), each shell on its own fresh machine, in run #10 of the workflow on
  2026-11-16. The workflow publishes the comparison table and both installers
  as artifacts of the run.
- **Limits:** each number comes from a single run on a CI machine, not on a
  learner's computer. They are good for comparing the two shells with each
  other, not as the times a learner will see. An earlier run of the same
  workflow measured Tauri's first launch at 6.6 s instead of 9.0 s; the order
  between the shells did not change.

### Why Electron, in this project

- **Launch time is what learners feel.** The app is opened every study
  session, while the installer is downloaded once. Electron is faster on
  every launch, and its slowest launch is faster than Tauri's usual one.
- **Tauri's memory advantage does not apply here.** It comes from keeping the
  backend in Rust. This project's backend is a Node application that has to
  ship anyway, and with it bundled both shells use the same memory.
- **Getting Tauri's real advantages means rewriting the backend in Rust.**
  That is most of the codebase: every bounded context, its use cases and its
  persistence, plus the tests around them. It is not something to take on
  for v1.0.0, but it is not ruled out either; see the alternatives below.
- **One language and fewer moving parts.** The shell stays in TypeScript and
  JavaScript like the rest of the monorepo, runs the API on the Node runtime
  it already contains, and includes the operating system keystore access the
  database key needs.

### New decision

#### Electron is the desktop shell

`apps/desktop/electron/` holds the shell. Tauri, the Rust backend and its IPC
command list from the original decision are dropped.

#### The desktop app is the main v1.0.0 product

It ships before mobile and before any hosted version. ADR-0017's order changes
accordingly; the hosted deployment, drafted as ADR-0033, is out of v1.0.0.

#### The app bundles the API, the database and the web client

- The API runs in a separate Node process started by the shell, listening only
  on `127.0.0.1` on a free port chosen at each launch, and serves the web
  client from the same origin.
- The process inherits the shell's environment and adds its own settings: on
  Windows, Node needs system variables such as `SystemRoot` that a replaced
  environment would drop.
- The database is the encrypted SQLite file of ADR-0034, in the app's data
  folder.

#### Secrets never pass through the environment

The shell generates the database key and the token signing secrets on first
launch, keeps them protected by the operating system keystore, and hands them
to the API over the channel between the two processes. If no keystore is
available, the app never stores them unprotected; it asks for the recovery key
at each launch instead (ADR-0020, revision 2026-11-17). If
the API does not receive its key, or does not answer, within a fixed time, it
exits with a clear error and the shell shows it, instead of waiting forever.

#### The window is locked down

The window runs sandboxed, with context isolation and without Node
integration. It can only navigate within the app's own origin; links to other
sites open in the system browser.

#### Distribution

Windows gets a per-user installer that needs no administrator rights; Linux
gets an AppImage. Both are published on GitHub Releases. Installers are
unsigned in v1.0.0, so Windows shows a warning on first install; signing is a
cost decided later. macOS is not part of v1.0.0.

#### Launch time is a tracked metric

The measurement workflow stays in the repository. Before optimizing, launch is
measured by phase (process start, API ready, window painted), so the work goes
where the time actually goes.

### Consequences of the revision

#### Positive

- The fastest launch of the two shells, every day.
- One language across the monorepo, shell included.
- Keystore access and a sandboxed window come with the shell.
- The same measurement workflow catches regressions in size, memory and launch
  time.

#### Negative

- A 119 MB download and 374 MB on disk, about four times Tauri's.
- Electron ships its own Chromium, so security fixes reach learners only when
  Cauce ships an update with a newer Electron. Keeping Electron current
  becomes part of every release.
- Unsigned installers trigger a warning on Windows that non-technical learners
  may find alarming.
- The tray, notifications and global shortcuts of the original decision have
  to be rebuilt on Electron's APIs when they are scheduled.

### Alternatives rejected in this revision

- **Tauri with a Node sidecar:** the smallest installer, but no memory
  advantage once Node is bundled, a launch more than twice as slow, a second
  language in the monorepo, and keystore access added through a separate
  library.
- **Tauri with the API rewritten in Rust (deferred, not discarded):** it is
  the only way to get Tauri's size and memory advantages, and it would also
  remove the bundled Node runtime. Today it would mean rewriting and
  maintaining most of the codebase in a second language before v1.0.0 can
  ship. It can be reconsidered later, for example if installer size or memory
  become real complaints from learners, or if parts of the backend move to
  Rust for other reasons. The measurement workflow can be pointed at such a
  build to compare it the same way.
- **A browser app on a hosted server:** needs a server, a domain and running
  costs before anyone can use Cauce, which is what the desktop app avoids for
  v1.0.0.

## Revision 2026-12-04 — The desktop app updates itself

**Status of this revision:** Accepted

### What prompted this revision

The previous revision publishes installers on GitHub Releases and stops
there: to get a new version, a learner has to notice it exists, download the
installer and run it. Its own consequences show why that falls short. Electron
ships its own Chromium, so a browser security fix reaches a learner only when
they install a newer Cauce, and the learners of v1.0.0 are not technical
people who check a releases page. Planning v1.0.0 therefore added updates in
place (issue #411).

Working out how an update would reach a learner uncovered three things the
previous revision did not have to answer:

- The updater rejects an update on Windows unless it is signed by the same
  publisher as the installed app. Installers are unsigned in v1.0.0, so
  without an explicit decision no update would ever install.
- Both installers replace the running version. The Windows installer
  uninstalls the previous version before installing; the AppImage is renamed
  over the previous file. Neither keeps the version that was running.
- The first launch of a new version runs its migrations before the window
  opens (ADR-0034). If they fail, the new version can't open the database and
  the old version is no longer on the computer.

```mermaid
%%{init: {'theme': 'dark'}}%%
sequenceDiagram
    participant S as Shell (installed version)
    participant R as GitHub Releases
    participant N as New version, first launch
    participant D as Database

    rect rgb(30, 30, 30)
        S->>R: Is there a newer version?
        R-->>S: Manifest with the new version and its hash
        S->>R: Download the installer in the background
        Note over S: Hash checked after download and again before installing
        Note over S: Learner accepts the restart, or the app installs on quit
        S->>N: Installer replaces the app and starts it
        N->>D: Back up, then run migrations in one transaction
        D--xN: A migration fails, the transaction rolls back
        Note over N: Cannot open the database, and the previous version is gone
    end
```

### What the previous revision left open

- How an installed app learns about and gets a new version: only manual
  downloads were described.
- Whether an unsigned update can be trusted, since signing was "a cost
  decided later".
- What happens to a learner whose update fails after it has replaced the
  previous version.

### Why it changed

Learners who never update keep an ageing Chromium and never get fixes, which
undoes the point of a desktop app meant to work without technical help. The
answers to the three open questions decide whether updates can work
at all with unsigned installers, and whether a failed update leaves a learner
with no app.

### New decision

#### The app looks for updates on GitHub Releases

- It checks at launch and once a day while it stays open, on the stable
  channel only.
- The check is on by default. Settings has a switch to turn it off and a
  "Check for updates" button. This check is the only connection the desktop
  app makes to the internet; without a connection it fails quietly and tries
  again at the next check.
- On Linux, updates work when the app runs as an AppImage; an extracted
  AppImage doesn't update itself.

#### It downloads on its own and asks only to restart

A new version is downloaded in the background. When it is ready, the app
offers to restart now; if the learner declines, it installs when the app is
closed. The updater never installs a version older than the running one.

#### What makes the app trust an update

- The release manifest carries the SHA-512 hash of each installer. The
  updater checks it once the download finishes and again right before it
  starts the installer, and discards a file that doesn't match.
- While installers are unsigned, the configuration turns the updater's code
  signature check off explicitly, so it is a visible setting to switch back on
  once releases are signed, not a default nobody chose.
- The root of trust is therefore the account that publishes releases. It
  requires two-factor authentication, and release tags are protected so only
  the repository's maintainers can create them. This protects against a corrupted or tampered
  download, not against someone who controls that account: they can publish
  an installer and its hash together.

#### A failed update goes back to the previous version on its own

- **The previous version is kept.** The app keeps the installer of every
  version it installs, in its data folder. For the version a learner installed
  by hand, it downloads that version's installer once, from its own release,
  and checks it against that release's hash. On Linux the app copies the
  running AppImage before replacing it. Only the version that was running
  before the current one is kept; the next successful update replaces it.
- **Migrations fail safely.** The first launch of a new version takes the
  backup that ADR-0020 requires and runs every pending migration in a single
  transaction, so a failure leaves the database as it was. If the database
  doesn't pass an integrity check afterwards, the backup is restored.
- **The shell goes back.** It records the new version as failed on this
  computer and starts the kept version: on Windows it runs the previous
  installer silently, which removes the newer version and keeps the learner's
  data; on Linux it puts the previous AppImage back. The previous version opens
  with a notice naming the version that failed and a way to copy the error
  details.
- **A failed version isn't offered again.** The updater skips any version
  recorded as failed on this computer; a newer release clears the record.
- **If going back fails too,** because the kept version is missing or the
  installer doesn't finish, the shell shows an error screen saying the data is
  safe and linking to the previous version's release to install it by hand.

#### What isn't supported

- Going back after a migration has succeeded. The previous version can't open
  a database migrated by a newer one, so the only way back is restoring the
  backup taken before the update and losing what was recorded since. The app
  doesn't offer this on its own.
- A beta channel, deferred below.

### Consequences of the revision

#### Positive

- Learners get security fixes and new versions without checking for releases.
- A corrupted or altered download never installs.
- A failed migration leaves the learner on the version they had, with their
  data intact, without having to do anything.
- The code signature check is one setting away from being enforced once
  releases are signed.

#### Negative

- Anyone who controls the account that publishes releases can push an update
  to every learner until releases are signed.
- Keeping the previous installer costs about the size of one installer on
  disk, plus one extra download for the version installed by hand.
- Going back to a previous version is a path that rarely runs, so it is
  rehearsed automatically in CI on Windows and Linux on every change to the
  migrations and before every release.
- The app now makes a connection to the internet, which a learner who wants
  none has to turn off.

### Alternatives rejected in this revision

- **Manual downloads only:** what the previous revision described; learners
  stay on old versions and an ageing Chromium.
- **Asking before downloading as well as before restarting:** two
  interruptions for one update, and many learners would keep postponing it.
- **Checking always, with no switch:** leaves no way to use the app with no
  connection to the internet at all.
- **Checking off by default:** learners who never turn it on stay on old
  versions.
- **Restoring and asking the learner to reinstall the previous version by
  hand:** the simplest to build, but it leaves a learner who isn't technical
  stuck and needing help. It remains the fallback when going back fails.
- **Restoring and offering to go back with one click:** the same mechanism as
  going back on its own, started by the learner instead. Rejected so that a
  failed update asks nothing of the learner.
- **Buying a code signing certificate:** a yearly cost, and it only covers
  Windows.

### Deferred

- **Signed releases.** Free code signing for open source projects requires a
  project that is already released, so it can only start after v1.0.0. An
  alternative that needs no certificate is signing the release manifest with a
  key kept off the publishing account, with the public key inside the app.
  Either one closes the gap left by trusting the publishing account; tracked
  in #434.
- **A beta channel** for learners who want new versions early, with its own
  switch in Settings and a way back to stable; tracked in #435.

## Revision 2026-12-15 — What the window knows about its host, and how it asks the shell

**Status of this revision:** Accepted

### What prompted this revision

The desktop window loads the same web client the API serves anywhere else, and that client can't tell it runs inside the desktop app. Building the local profile (issues #476 to #478) made this concrete: a profile with no email reaches screens that show one, and Settings offers signing out and a device list that mean nothing with a single local profile.

Working out the screens that only the desktop app has showed a larger gap. They don't only need to be shown or hidden; they need the shell to do something, and some of them happen before there is a session or even an API:

- The first launch creates the profile (#478) before any session exists, so `/auth/refresh` answers 401 exactly as it does for a signed-out learner on a server.
- Choosing a backup folder (#400) and a backup to restore (#401) needs the operating system's folder dialog, which only the shell can open.
- Testing and regenerating the recovery key (#399) involves a secret the shell holds, and the 2026-11-17 revision of ADR-0020 sends these operations "through the shell", without saying how a click in the window reaches it.
- Restarting to install an update (#411), and the notices that an update is ready or that the app went back to a previous version, start in the shell.
- Without a working keystore the app asks for the recovery key at every launch, and restoring replaces the database and its key. The shell only starts the API once it has the key, and the API serves the web client, so in both cases there is no page yet to show anything in.

The window has no preload script and no messages to the shell today, which is why the security checklist marks validating message senders as not applicable.

```mermaid
%%{init: {'theme': 'dark'}}%%
sequenceDiagram
    participant S as Shell
    participant K as Keystore
    participant A as API
    participant W as Window (web client)

    rect rgb(30, 30, 30)
        S->>K: Get the database key
        alt No keystore, or it fails
            K--xS: No key
            Note over S: The recovery key is needed, but no API<br/>and no web client exist yet
        else First launch with a working keystore
            K-->>S: A new key
            S->>A: Start with the key and the secrets
            A-->>S: Listening on a port the system assigned
            S->>W: Open the app at the API's origin
            W->>A: POST /auth/refresh
            A-->>W: 401, there is no profile yet
            Note over W: Same answer as a signed-out learner on a server:<br/>nothing tells the window to show the profile form
        end
    end
```

### What the previous revisions left open

- How the web client learns what the deployment it runs in offers.
- How a click in the window reaches the shell, which operations it may ask for, and how the shell tells the window about something it started.
- Where the screens live that must run before the API has started.

### Why it changed

Every screen that exists only in the desktop app (#399, #400, #401, #411, #478) needs these answers, and they shape the API, the shell and the web client at once. Left to each issue, each screen would find its own way to detect the desktop and reach the shell, and the window's exposure would grow one screen at a time without a rule.

### New decision

#### Each source tells the window what it knows, and nobody relays another's facts

Three things decide what the window shows, and each comes straight from the part of the system that holds it:

- **The API** knows its deployment and the learner. It writes a small deployment descriptor into the web client's page when it serves it, so the window has it before any session and without a new route, and it keeps sending the learner's resolved capabilities with the session (ADR-0015).
- **The host** knows what the program around the web client can do: whether updates in place work, whether backups are possible, whether there is a keystore. On the desktop the shell hands these facts to the window directly. In a browser there is no host and nothing is supported.
- **The shell's launch state** says which step comes first: there is no profile yet, backups were found, the recovery key is needed. The shell holds this state, so the shell decides.

The web client combines them in one check. A screen that exists only where a host supports it asks for both what the host supports and, when the learner matters, the learner's capability. The API never relays the host's facts and the shell never relays the learner's.

#### The web client talks to its host through a port

The web client depends on a host port, with an adapter per host: the desktop adapter talks to the shell, the browser adapter supports nothing, and a mobile client would add its own (ADR-0017). Screens depend on the port, never on Electron, and the boundary check that already keeps the shell and the web client apart enforces it.

The port speaks the product's language. It says what the host can do, such as "updates in place", never how or why, such as "this is an extracted AppImage". Turning a platform detail into a product fact happens inside the shell and stays there.

#### The shell exposes a closed list of named operations

- A preload script exposes one function per operation, each with typed arguments, and one subscription per event the shell sends to the window. It never exposes a generic way to send any message.
- The operations, events and host facts are declared once in a shared package that the shell and the web client both use. A test checks that the preload exposes exactly that contract, and that the shell registers exactly one handler per operation.
- Every handler checks that the message comes from the app's main frame at the API's current origin, and validates its arguments.
- The window keeps its sandbox and context isolation.
- Whether the bridge exists decides nothing. Only the facts and the state it returns do.

#### Operations are classified by what they can harm

- **Read:** the host's facts, the launch state, the update status. The window may call them freely.
- **Requested by the window:** checking for updates, opening the folder dialog, creating the profile. Creating the profile is refused once a profile exists. The folder dialog returns a folder the learner picked in the operating system's own dialog; the window never sends a path, and the shell hands the chosen path to the API over the channel between the processes.
- **Confirmed in the shell:** regenerating the recovery key, restoring a backup, changing the backup folder, restarting to install an update. The window may ask for them, and the shell carries them out only after the learner confirms in a dialog the shell owns.
- **Secrets never reach the window.** The recovery key's words are shown, and typed back to check them, in a surface the shell owns, never in the web client.

#### Some screens belong to the shell, before the API starts

Unlocking with the recovery key and restoring a backup run before the API has the database key. The shell shows them in a small screen it ships itself, loaded through its own protocol with its own minimal preload, and starts the API afterwards. Restarting the API, for example after a restore, is a shell operation that reloads the window at the API's new origin; every origin check reads the current origin rather than the one from the launch.

#### A content security policy comes before the bridge

The bridge gives any script running in the window a way to ask the shell for something. The content security policy, still open on the security checklist, lands before the bridge does, and the checklist's items on validating message senders and on not exposing Electron to web content are covered with tests when it does.

### Consequences of the revision

#### Positive

- Screens decide from facts, not from guessing where they run, and the same check works for the browser, the desktop and a future mobile client.
- The learner's capabilities stay a statement about the learner; nothing about the installation leaks into them.
- The API keeps knowing nothing about the program around it.
- A script injected through imported content can't read the recovery key, point a backup at a folder of its choosing, or restore and restart without the learner confirming in the shell.

#### Negative

- Every new operation touches the contract, the preload, a handler and the adapter. The shared contract and its test keep them aligned, but the cost per operation is real.
- The bridge adds attack surface to a window that had none, which the content security policy and the sender checks have to keep closed.
- The shell gains a small screen of its own, with its own look, for the steps before the API.
- Three sources feed one decision in the web client, which is more to follow than a single flag.

### Alternatives rejected in this revision

- **Everything through the API over HTTP, which forwards to the shell:** the steps before a session need an HTTP route that works without one, which ADR-0020 rules out, and the server would end up opening the operating system's dialogs.
- **The bridge's presence as the desktop flag:** each screen would branch per platform, and a mobile client would add another branch everywhere.
- **A fourth capability state for what a deployment doesn't offer:** a capability is something a plan could grant (ADR-0015). Backups or hiding sign-out aren't, and the new state would have to outrank `locked`, rewriting the resolver's ordering for every learner.
- **The shell sending its facts to the API to publish them:** the API would depend on a contract it never uses, and a mobile client has no shell to send them.
- **Exposing a generic message function to the window:** any script in the window could send any message with any argument.

## Revision 2026-12-30 — An update waits for the next restart, without interrupting

**Status of this revision:** Accepted

### What prompted this revision

Cauce 1.0.0 is the first version that updates itself, and installing it showed how the 2026-12-04 revision feels in use. As soon as a new version finishes downloading, the shell opens a dialog over the window that asks to restart now or later. The download happens in the background and at no particular moment, so the dialog lands in the middle of whatever the learner is doing: a focus session, a note half written, a resource being added. It takes the keyboard, and answering it is the only way back to the work.

The update itself needs nothing from the learner at that moment. Declining already installs it when the app closes, so the dialog asks a question whose answer can wait.

Changing the dialog into something quieter touches the 2026-12-15 revision too. It classifies restarting to install an update as an operation confirmed in the shell: the window may ask for it, and the shell carries it out only after the learner confirms in a dialog the shell owns. A notice in the window would then be followed by the same dialog. And the bridge has no events yet, so the window can't learn that an update became ready while it is open.

### What the previous revisions left open

- How the app tells the learner that a downloaded version is ready, beyond "offers to restart now".
- Whether restarting into an update that was already downloaded and checked needs the shell's confirmation.
- How the shell tells the window about a change it started, which the 2026-12-15 revision allows as an event but never needed until now.

### Why it changed

The dialog interrupts work in order to ask about something that happens on its own anyway. A learner who wants to keep studying should be able to ignore an update entirely, and a learner who wants the new version now should find a way to get it without hunting for it in Settings.

### New decision

#### An update installs when the app closes, and never interrupts

A downloaded version that passes its hash check installs the next time the learner closes Cauce, with no question asked. The shell never opens a dialog or takes focus because an update is ready. The rest of the 2026-12-04 revision stays as it is: the checks, the hash checked after the download and again right before installing, the switch in Settings, and going back after a failed update.

#### A quiet notice offers to relaunch now

While a version is ready, the window shows a small notice at the foot of the sidebar that names the version and offers to relaunch. It doesn't cover the content and doesn't move focus, and it stays until the app restarts. Relaunching installs the version and opens it; ignoring the notice changes nothing, because the version installs on close anyway. Settings shows the same state and the same action.

The notice appears only where the host says updates in place work.

#### Restarting into a ready update is requested by the window

Restarting to install an update moves from the operations confirmed in the shell to the operations requested by the window. The shell still refuses it when no version is ready, and checks the downloaded file against the release's hash before installing, as it does on close. What a script in the window could do with this operation is restart the app into the version the learner would get on the next close anyway. That can lose what the learner was typing, but it can't install anything that wasn't published, downloaded and checked, and it touches no data and no secret.

#### The shell tells the window when the update status changes

The shell sends the window an event each time the update status changes, through one subscription the preload exposes for it, declared in the shared contract like every operation. The window also reads the status when it loads, so a window that reloads after the event still shows the notice. This is the first event of the bridge.

#### What's new stays after the restart

The notes of a version ship with that version. The running app doesn't have the notes of the one it downloaded, and the release page's text isn't shown in the window, so the notice only names the version. The notes appear on the first launch of the new version, as they do today.

#### On Linux

The AppImage replaces its own file when the app closes, and the copy that is running keeps working until then, so the behaviour is the same as on Windows. When the file name carries the version, the updater writes the new version under its own name and deletes the old file, which breaks a launcher that points at the old name; publishing the AppImage under a name without the version is tracked in #627.

#### When it takes effect

What happens when an update is ready is decided by the version that is running, not by the one being downloaded. The quiet flow therefore starts once 1.0.1 is installed: the update from 1.0.0 to 1.0.1 still shows the dialog of 1.0.0, and every update after it waits for the next restart. The same holds for the AppImage's name: 1.0.0 writes 1.0.1 under the new name and deletes the old file once, and from then on the file is replaced in place.

### Consequences of the revision

#### Positive

- An update never interrupts a learner's work.
- A learner who wants the new version now gets it in one click, from where they already are.
- The shell's events to the window have a first, small case that sets the pattern for the next ones, such as the notice that the app went back to a previous version.

#### Negative

- A learner who never closes the app, and puts the computer to sleep instead, stays on the old version until they relaunch from the notice. A security fix waits for them too.
- Any script running in the window can restart the app into a ready update without the learner confirming, losing unsaved typing.
- The bridge now pushes to the window, which adds a subscription to the contract, the preload and its tests.

### Alternatives rejected in this revision

- **Keeping the dialog:** it interrupts work to ask a question whose answer can wait.
- **Installing on close with no notice at all:** the least to build, but a learner who wants a fix now would have to find it in Settings, and nothing tells a learner who never closes the app that a version is waiting.
- **The notice in the window, confirmed again in a dialog of the shell:** two steps for one decision, and the dialog is what this revision removes.
- **The window asking for the status when it regains focus, instead of an event:** no change to the shape of the contract, but the notice shows late, or not at all while the learner keeps the window in front.
- **A strip across the top of the window, like the backup reminder:** it competes with the content for a fact that can wait, and stacks with the reminder when both apply.

### Deferred

- **A dialog, or a notice that can't be ignored, for important updates.** It needs a way to mark a release as important and a rule for what counts, and the risk is that every release ends up marked. If a security fix ever needs it, the notice can become more insistent for a marked version, without going back to a modal dialog.

## References

- ADR-0012: Modular Application System (featureConfig is the same on desktop
  — the Angular app reads preferences from the API identically)
- ADR-0014: Real-time Communication (WebSocket client runs in Tauri WebView
  without modification)
- ADR-0019: Self-Hosting (desktop can connect to self-hosted API via
  configurable base URL in Tauri settings)
- ADR-0017: Mobile Client Strategy (mobile ships before desktop)
- Roadmap: v0.13.0 — Tauri desktop client (superseded by the 2026-11-16 revision)
- ADR-0020: Authentication architecture (local access mode for the desktop app, revision pending)
- ADR-0034: Database engine per deployment

Revision 2026-12-04 — updates in place:

- ADR-0020: Authentication architecture — its 2026-11-17 revision requires a
  backup before every migration, which a failed update restores
- ADR-0034: Database engine per deployment — migrations run before the window
  opens, which is where a failed update shows up
- electron-builder, `electron-updater` source
  (https://github.com/electron-userland/electron-builder/tree/master/packages/electron-updater/src)
  — rejects unsigned Windows updates unless the signature check is turned off,
  checks the SHA-512 hash after download and before install, never downgrades
  by default, and updates an AppImage only when it runs as one
- electron-builder NSIS templates
  (https://github.com/electron-userland/electron-builder/tree/master/packages/app-builder-lib/templates/nsis)
  — an installer removes the installed version before installing, with no
  version check, which is what makes going back possible on Windows
- SignPath Foundation conditions for open source projects
  (https://signpath.org/terms.html) — free code signing that requires an
  already released project, behind the "Signed releases" deferral
- Issue #411: Update the desktop app in place

Revision 2026-12-15 — what the window knows about its host, and how it asks the shell:

- ADR-0015: Modular application system — its 2026-12-15 revision keeps the deployment and the host out of the learner's capabilities, which this revision combines with them in the web client
- ADR-0017: Mobile client strategy — a mobile client would be another adapter of the same host port
- ADR-0020: Authentication architecture — its 2026-11-17 revision rules out HTTP routes that work without a session and sends the recovery key, backups and restoring through the shell, which this revision gives a way in
- Electron security checklist (https://www.electronjs.org/docs/latest/tutorial/security) — items 7 (define a content security policy), 17 (validate the sender of all IPC messages) and 20 (don't expose Electron APIs to untrusted web content), behind the bridge's rules and their order
- Electron context isolation (https://www.electronjs.org/docs/latest/tutorial/context-isolation) — "Security considerations" calls exposing a generic send function bad code and recommends one method per message
- Electron inter-process communication (https://www.electronjs.org/docs/latest/tutorial/ipc) — "Pattern 3: Main to renderer", the shape of the shell's events to the window
- Desktop security checklist (`docs/security/desktop-checklist.md`) — where items 7, 17 and 20 stand today
- Issues #399, #400, #401, #411 and #478 — the screens that need the bridge

Revision 2026-12-30 — an update waits for the next restart, without interrupting:

- Revision 2026-12-04 of this ADR — the checks, the hash, the switch and going back after a failed update, which this revision keeps
- Revision 2026-12-15 of this ADR — the classification of operations and the shell's events to the window, which this revision changes for restarting into an update
- electron-builder, `electron-updater` source (https://github.com/electron-userland/electron-builder/tree/master/packages/electron-updater/src) — `AppImageUpdater` writes the new version under its own name and deletes the old file when the old name carries a version, and overwrites the file in place when it doesn't
- Issue #565: Show and control updates in Settings
- Issue #626: Install a downloaded update on the next restart, without interrupting
