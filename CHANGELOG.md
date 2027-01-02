## [Unreleased]

### Changed

- The repository is now `ThiagoDelgado-D/cauce`, and the README, the security
  policy, the issue templates and the contributing guide link to it. Installed
  versions keep finding their updates through the old name, which redirects,
  and versions from the next release on look in the new one (#639)

### Fixed

- Settings reads the backup folders again each time it opens, so a drive
  unmounted while the app is open shows as missing, and one connected again
  shows as present, without reloading the app (#554)

---

## [1.0.1] - 2026-12-30

### Cauce Looks Like Itself

The first fixes after 1.0.0, found by installing it. The app carries its own icon, the window loses a menu that opened the developer tools, Settings stops offering a choice the dashboard never used, and an update waits quietly for the next restart instead of interrupting.

### Changed

- A downloaded update no longer opens a dialog over the window. It installs
  when the app closes, and while it waits a small notice at the foot of the
  sidebar names the version and offers to relaunch now. The window asks the
  shell for the restart directly, and the shell still checks the file against
  the release's hash first. This starts once 1.0.1 is installed: the update
  from 1.0.0 to 1.0.1 still shows the dialog of 1.0.0 (#626)
- The host bridge sends the window its first event, the update status, so the
  notice appears as soon as a version is ready

### Fixed

- The installers, the launcher entry and the windows carry Cauce's own icon
  instead of Electron's default, and on Linux the executable, the desktop
  entry, its icon and the window share one name, `cauce`, so the desktop
  links the running window to its launcher (#623)
- The window no longer shows the default menu bar, whose View menu opened
  the developer tools with Ctrl+Shift+I and reloaded the page with Ctrl+R
  (#624)
- Settings no longer offers the dashboard widgets, a choice the dashboard
  never read (#625)
- The AppImage is published as `Cauce.AppImage`, without the version in its
  name, so an update replaces the file in place and a launcher or dock pin
  that points at it keeps working. An AppImage from 1.0.0 is renamed once,
  on the update to 1.0.1, and keeps its path from then on (#627)

---

## [1.0.0] - 2026-12-30

### Cauce on Your Computer

Cauce became an app learners install. The desktop shell runs the API and the web client on the learner's own computer, keeps the data in an encrypted SQLite database whose key lives in the operating system keystore, and opens the window with the profile's session, with no account, email or server involved (ADR-0018, ADR-0020). Twelve words the learner writes down open the data when the keystore can't. Backups are written every day, before every migration and after each new recovery key, to the app's data folder and to a second folder the learner chooses, and a new computer can restore one at first launch, from the cloud folder Cauce finds or from any folder (ADR-0035). The app checks for updates, installs them in place and tells the learner what changed. The shell's main process was reorganized into mechanisms of pure code and adapters (ADR-0036), and a security review closed what the desktop app needed before shipping: resources are reached only through their owner, link previews come only from public addresses, and the database is readable only by its owner.

### Added

- The desktop shell (`apps/desktop/electron`): Electron starts the API in its
  own process on `127.0.0.1`, on a port the system assigns, and opens the web
  client, which the API now serves from the same origin
- The database key: the desktop shell creates it on first launch, keeps it
  protected by the operating system keystore and hands it to the API over the
  channel between the two processes, never the environment. Without a
  keystore it refuses to start instead of storing the key unprotected
- Starting the desktop app fails closed: the API gives up if its key doesn't
  arrive, the shell gives up on a keystore or an API that doesn't answer in
  time, and the reason is shown. Pending migrations run before the window
  opens
- The desktop window is locked down: sandboxed, isolated from Node, limited to
  the app's own origin, with other links opened in the system browser and only
  the microphone and clipboard writes allowed among the browser's permissions
- The desktop app runs the API in a desktop deployment: the shell derives the
  token secrets from the database key and hands them over with it, no `.env`
  file or development mode is involved, and email is turned off instead of
  reaching a test mail server
- `yarn check:boundaries` fails the build when the desktop shell, the API or
  the web client imports another's source, or anything outside the shell's
  main process imports Electron; the channel's messages are declared once in
  `shared/desktop-channel`
- CI starts the desktop app on Linux and Windows in every case it can end in,
  each in a session of its own, and checks the running window
  (`yarn workspace desktop smoke`)
- A security checklist for the desktop app (`docs/security/desktop-checklist.md`)
  that goes through Electron's recommendations and the OWASP Top 10 and points
  each item to the code or the issue that covers it
- Repository specs on both engines: the queries that depend on the engine
  (dates, accents and case, aggregates, structured columns, paging) run on
  SQLite and, in CI, on PostgreSQL, each spec file in its own throwaway
  database
- The desktop deployment serves no sign-in routes and refuses requests for
  any host but the app's own address. It also sends API responses uncached,
  trusts no proxy, allows no cross-origin requests and parses only JSON bodies
- The desktop app's profile signs in with an identity of its own, `local`,
  whose subject is the profile's id, and needs only a first name: email and
  last name became optional, and an email is still unique when present
- The desktop shell opens the profile's session over the channel between the
  processes, never through an HTTP route: the API creates the profile when
  there is none yet and hands back a refresh token, revoking the previous
  launch's session
- The desktop window has a content security policy: the API sends it in the
  desktop deployment and the shell adds a floor of its own, so the page runs
  only the app's scripts and loads fonts, sounds and data only from the app
- The page the API serves says which deployment it runs in, desktop or server,
  so the web client knows it before anyone signs in
- The desktop window reaches the shell through a preload that exposes only
  named operations: what the host supports, the launch state, and creating the
  profile. The shell answers only the app's main frame at the API's current
  origin, and the smoke test creates the profile through it
- The web client asks its host through a port: on the desktop it answers from
  the shell's bridge, and in a browser it supports nothing. The deployment the
  page names picks the answer, never whether a bridge is there
- The desktop window gets its session: the shell places the refresh cookie in
  a window session that lives only in memory, at each launch and right after
  the profile is created, and the window blocks every other loopback address
  and port
- On the desktop's first launch the onboarding's name step asks for a first
  name and an optional last name, creates the profile through the shell, and
  goes on to the intake with the new session
- On the desktop's first launch the shell shows the recovery key in a window of its own, above the app: 12 words to write down, three of them typed back to confirm, or left for later as a step still to take in the app until they're confirmed. The key works as soon as it's shown, and the same words come back until they're confirmed
- Settings on the desktop shows the recovery key's state and lets the learner test it, by typing all 12 words in the shell's window, or replace it; a replacement keeps the current key working until the new words are confirmed
- Settings on the desktop shows each backup folder, where it is and when its last verified backup was, says when the second folder isn't there, and lets the learner choose or change the second folder in the shell's own dialogs. A one-line banner at the top of the app says when the second folder is missing or the last backup is more than three days old, with a link to fix it, until the cause is fixed
- On the desktop, a "Protect your data" checklist shows what keeps the learner's data safe: encrypted on this computer, the recovery key saved, a second backup folder added, each step left with a link to do it. It sits in a card on Home and behind a progress ring in the sidebar that opens it from any screen, and both go away once every step is done
- After the desktop app updates, its first launch shows what changed in each version since the one the learner last saw, written for learners and bundled with the app, newest first. Closing it counts as seen; the API keeps the last version seen with the learner's preferences, so a first install shows nothing and going back to an older version doesn't move it back. Settings has an Updates section with the installed version, and both it and the command palette open the notes again
- Settings has a Feedback section: it opens the learner's email app with a message to the feedback address ready, ending with the version of Cauce and the system it runs on, and for learners without an email app it shows the address and copies those details to paste into a webmail. "Support" in the top bar opens it

- On the desktop, the API writes a verified backup: a copy of the encrypted database next to the wrapped key file, described by an envelope with a clear layer to list and check it before any key is typed and an encrypted layer with the details a learner needs to pick one (ADR-0035)
- Each backup folder keeps the last 7 daily, 4 weekly and 3 monthly copies, and only prunes copies of the learner's own profile
- Backups run every day, before pending migrations, right after the profile is created, after a recovery key is confirmed or replaced, and right after a second folder is chosen, into the data folder and the second folder
- A per-user Windows installer and a Linux AppImage, both unsigned, built by CI on every change to the desktop app; a version tag attaches them to a draft GitHub Release
- The desktop app checks this repository's GitHub Releases for updates, downloads them in the background and asks before restarting to install
- When the keystore can't give the database key back, because it can't read it, its file is missing or another keystore sealed it, the app opens a screen of its own before the API starts and asks for the twelve words; once they unlock the database, its key is stored again and the launch goes on
- The same screen restores a backup: it lists a folder's copies, shows each one's details once the words are typed, warns when a copy comes from a computer with another name, and puts the chosen copy in place after setting the current database aside. A copy from an older version is migrated, and one from a newer version is refused
- At first launch, the profile step offers restoring a backup instead of creating a profile, and when the suggested cloud folder holds this app's backups, a card says how many there are and when the newest was taken; Cauce then starts again on the restored copy

### Changed

- Dependency bumps closing the open Dependabot alerts: `@angular/cli` and
  `@angular/build` 21.2.32 (`zod` 4.6.6, `@modelcontextprotocol/sdk` 1.32.1,
  `vite` 7.3.8), `vitest` 4.1.12 with `vite` 8.1.7, `node-gyp` 13 with `tar`
  8, `nodemailer` 10.6.6, `dompurify` 3.5.1, `multer` 2.5.0, `body-parser`
  2.4.0, `ws` 8.23.1, `undici` 7.30.5

- The web client's fonts ship with it instead of loading from Google's font
  servers, so the desktop app makes no connection for them and keeps its
  typography without a network

- The web client loads its whole stylesheet through a plain link instead of inlining the critical CSS, whose inline `onload` handler the desktop window's content security policy blocks, leaving the desktop app without its styles

- Starting a focus session, switching or attaching its target and attributing it afterwards accept a resource only when it is one of the learner's own, whether it is named on its own or through a path step

- Link previews only read public web pages: the API resolves the link's host itself and connects only to the addresses it checked, follows at most three redirects and checks each one the same way, reads only HTML pages and oEmbed answers, stops at 1 MiB and gives up after five seconds

- A learning path step links only to one of the learner's own resources, both when it is added and when it is edited, and recommendations and focus suggestions read only the learner's own resources behind their path steps
- On the desktop, the database file and its write-ahead log and shared-memory files are readable and writable only by their owner on Linux, inside a data folder only the owner can open; an install that already had them open to other users is tightened on its next launch

- The desktop shell's main process is organized by mechanism (ADR-0036): the private files, the keystore, the database key, the recovery key, the window, the API process and the bridge channel each live in a folder with pure code in `common/` and the rest in `adapters/`, reached through one door, with errors given back as values; the build refuses to bundle any test fake

- Dependency bumps: `semver`, `glob`, `minimatch` and `css-what` onto patched releases, `papaparse` 5.7.1, `hono` 4.13.28

### Fixed

- A profile without a last name shows only the first name in Settings, the sidebar and the dashboard greeting, instead of the first name followed by "null"

- The recovery key buttons in Settings and onboarding that rendered as plain text now use the outline style, outline buttons show their hover on any surface, and every button reached by keyboard shows a focus ring

- The database key survives an abrupt close right after the first launch: the shell waits until the keystore has saved it before creating the database, and a key that can't be read while no database exists yet is replaced by a new one

- The API no longer logs request bodies or sign-in codes

- Choosing the same second backup folder again keeps it without asking, and choosing one says whether it failed before or after it was confirmed

### Documentation

- `ARCHITECTURE.md` and the authentication, error contract and Pomodoro session documents brought up to date with the desktop deployment

### Architecture Decision Records

- ADR-0035 (Desktop Backups and Restore) — Accepted, and revised 2026-12-18 (copies are written with `VACUUM INTO`; which copies retention keeps) and 2026-12-23 (where the reminder lives)
- ADR-0036 (Desktop Shell Main Process Structure) — Accepted, and revised 2026-12-24 (cryptography reaches pure code through a port), 2026-12-27 (restoring is a mechanism) and 2026-12-28 (a mechanism has one door; unlocking and restoring are one screen)
- ADR-0015 (Modular Application System) — revised 2026-12-15 (the host is not a capability)
- ADR-0018 (Desktop Client Strategy) — revised 2026-12-15 (what the window knows about its host, and how it asks the shell)
- ADR-0020 (Authentication Architecture) — revised 2026-12-17 (confirming the recovery key can wait) and 2026-12-18 (backups and restoring move to ADR-0035)

### Known Limitations (intentional)

- The installers aren't signed: Windows warns before the first run, and the AppImage has to be made executable. There is no macOS build.
- A failed update doesn't go back to the previous version on its own yet (#564).
- Restoring is offered at first launch and when the keystore loses the key, not from Settings once a profile exists (#617).
- The suggested cloud folder is found only for OneDrive (#616).
- ADR-0030 and ADR-0032 are still proposed.
- Pausing a focus session or a break is client-only, so paused time still counts as focus.

---

## [0.11.0] - 2026-12-09

### Cauce, Capabilities + Desktop Groundwork

The product got its name in this release: Cauce, with EAP kept as the
technical name (ADR-0028). Most of the work after that went into making the
app fit each learner. Topics now belong to each learner (ADR-0029), modules
come from one catalog and resolve into capabilities that decide what every
screen shows (ADR-0015), and onboarding asks what the learner is here for and
composes their first setup from the answers. Errors became one contract from
the API to the web client (ADR-0030), so every screen can say what actually
went wrong, and the API gained rate limiting. Pomodoro's loop got tighter:
starting a break ends the focus session, a break ends on time, and the
today's log shows breaks next to each block. The last stretch is groundwork
for the 1.0.0 desktop app: its decisions (ADR-0018, ADR-0020, ADR-0034) and
an encrypted SQLite engine the API can already run on.

---

### Added

#### Backend

- Topics owned by each learner (ADR-0029): an owner and a tone per topic,
  and creating, renaming, recoloring and deleting them on the API
- Sorting the resources library and filtering it by topic
- Account stats and a weekly focus goal (`weeklyGoalMinutes`) for Settings
- Rate limiting across the API, with stricter limits on sign-in and URL
  preview, and a backoff on repeated sign-in code requests per email
- One error format for every error response (ADR-0030): each error keeps its
  name and a typed context, and only that context reaches clients
- Modules from a domain catalog: `enabledModules` replaces `featureConfig`
  (ADR-0015)
- Capabilities resolved per learner and returned with the session and the
  module preferences; Recommendations and Pomodoro stop proposing path steps
  the learner can't use
- Onboarding intake (ADR-0015, revised 2026-10-13): `composeSetup` turns the
  learner's goals and study style into modules and a weekly goal, each with
  the answers behind it, stored next to those answers; the intake can be
  retaken from Settings
- Starting a break ends the active focus session (ADR-0022, revised
  2026-10-16)
- An encrypted SQLite engine for the desktop app (ADR-0034), chosen with
  `DB_TYPE=sqlite`: a SQLCipher-compatible file opened with a raw 256-bit
  key, portable column types shared with PostgreSQL, its own migrations
  folder starting from a baseline, temporary data kept in memory, and
  `lower()` and `similarity()` registered on every connection
- `HOST` to listen on a single interface, and the database closed cleanly on
  shutdown

#### Frontend

- Cauce rebrand (ADR-0028): name, brand mark, favicon and link previews,
  and the product name in the API's emails
- The theme follows the system until the learner picks one
- Resources library: a sort control and a topic filter
- Topic picker: choose, create, rename, recolor and delete topics wherever
  they're picked, including when promoting a stub
- Settings: account stats and an editable weekly focus goal
- Every API error read by name, with a message for each: sign-in,
  onboarding, the library, recommendations, capture, the resource page,
  Learning Paths, Pomodoro and Settings all say why loading or saving failed
- Screens decide what to show from the learner's capabilities: Learning
  Paths, Pomodoro and its sub-capabilities, Recommendations and calibration,
  and the dashboard's ways into Pomodoro
- Onboarding composes the first setup from an intake, shows the reason behind
  each choice before confirming, and can be retaken from Settings
- Pomodoro mini widget: drag it anywhere, and it remembers where and how it
  was left; a running session is restored after a reload on any page
- Today's log on Pomodoro Start shows breaks next to focus blocks, names each
  block after its material, and marks blocks that ended early
- A break ends on time and returns to the start screen; "End break" ends one
  early with its real duration
- Learning Paths fully in English

### Fixed

- Sign-in: Pomodoro's session entity no longer shadows the auth session
  repository
- A rotated refresh token stays usable for a short grace window (ADR-0020,
  revised 2026-10-23); the web client refreshes once and signs out only when
  the server rejects the session
- A missing sign-in session is reported under its own error name
- A break that ran past its time is recorded as ending at its planned end
- Pomodoro no longer carries the planned-time prompt into the next session,
  and rejects continuing a session before its planned time
- Resuming a resource from the dashboard attaches it to the session
- A failed calibration load no longer overwrites the saved calibration
- The guided form shows its save error as soon as it happens
- The sidebar's New Entry opens the capture sheet; the material picker is
  titled for the screen that opens it; Pomodoro Start's menus close each
  other; resetting preferences describes what it actually does; onboarding's
  module cards are readable
- Docker builds both images and serves the API behind the web's `/api` path
- Production finds its migrations from the compiled data source
- Every new database starts with the resource type catalog, on both engines

### Changed

- Node 24 across CI, the Docker images and `engines`
- PostgreSQL migrations moved to `migrations/postgres/`
- Rate-limit messages say how long to wait in minutes
- `@angular/animations` kept out of the initial bundle
- Web test doubles reject with the API's own errors; the dashboard's minutes
  go through one shared helper; user application specs are type-checked
- Dependency bumps: `piscina` 5.3.2 (critical advisory), resolution bumps
  closing the open high Dependabot alerts, `proxy-addr` 2.0.8,
  `source-map-js` 1.2.2, `handlebars` 4.7.10, `@angular/router` 21.2.25,
  `hono` 4.13.13, `fast-uri` 3.1.9

### Documentation

- `ARCHITECTURE.md` rewritten as a map of the system as it is today, with a
  document per mechanism (authentication, capabilities, the error contract,
  rate limiting, the Pomodoro session lifecycle and the recommendation
  engine), each with how it works today and an append-only history

### Architecture Decision Records

- ADR-0028 (Product Name and Technical Name) — Accepted
- ADR-0029 (Topics Owned by Each Learner) — Accepted
- ADR-0030 (Web Client Shares the Domain's Error Types) — Proposed
- ADR-0032 (Loading, Error and Empty States) — Proposed
- ADR-0034 (Database Engine per Deployment) — Accepted
- ADR-0015 (Modular Application System) — revised 2026-10-13 (an intake
  replaces choosing modules) and 2026-10-21 (capability tree, entitlements
  and a beta channel)
- ADR-0018 (Desktop Client Strategy) — revised to an Electron shell that
  bundles the API and the database, and again so the desktop app updates
  itself
- ADR-0019 (Self-Hosting with Docker) — revised so Google sign-in, not
  passwords, is the alternative to SMTP, and corrected on starting the API
  without SMTP
- ADR-0020 (Authentication Architecture) — revised with a grace window for
  rotated refresh tokens, and with a local access mode for the desktop app
- ADR-0022 (Pomodoro Focus Sessions) — revised 2026-10-16 (starting a break
  ends the active session)

### Known Limitations (intentional)

- The desktop app isn't installable yet. The API can run on SQLite, but the
  shell, local access, backups and installers are 1.0.0's work.
- ADR-0032's loading, error and empty states are proposed, not built.
- Pausing a focus session or a break is client-only, so paused time still
  counts as focus.
- On SQLite, names with accents sort differently than on PostgreSQL.
- A full reload on `/pomodoro/active` during a break lands on the dashboard.

---

## [0.10.0] - 2026-10-07

### Recommendation Engine + Product UX Rebuild

This release started as the Recommendation Engine deferred from 0.9.5 and
ended up touching almost every screen. The engine itself (ADR-0027) ranks
resources and active Learning Path nodes against a persisted calibration of
energy, available minutes, and mental state, and that same calibration now
drives the dashboard, the header, and Pomodoro's Start suggestion. Around it,
the frontend was rebuilt onto one warm token system with light and dark
themes, a global capture sheet, and a command palette. Before any of that,
per-user data isolation and `CurrentUser` injection (ADR-0026) closed the
pre-deploy security gate carried over from 0.9.5.

---

### Added

#### Backend

- `CurrentUser` adopted as an injected dependency across learning-resource,
  learning-path, and pomodoro (ADR-0026) — identity resolved once at the HTTP
  boundary instead of validated as caller-supplied payload
- `LearningResource` gained a `userId` column and full per-owner scoping
  across its use cases
- Recommendation Engine (ADR-0027): persisted per-user
  `RecommendationContext` (energy level, available minutes, mental state),
  `getRecommendations`/`setRecommendationContext` use cases, cross-module
  read ports into `LearningResource` and active `LearningPath` nodes, and
  `GET/POST /api/v1/recommendations` — coexists with Pomodoro's own
  `suggestSessionTarget`, not a replacement
- `GET /recommendations/context` to read the persisted calibration back
- `exclude` parameter on `GET /recommendations` so dismissed candidates are
  left out of the ranking
- Pomodoro's `suggestSessionTarget` accepts `mentalState` as a match-only
  signal ranked below energy

#### Frontend

- Dashboard's "Ideal Match" consumes the real Recommendation Engine, with
  dismiss-and-rerank and resource-level filtering
- Calibration shared across the app (energy, available minutes, mental
  state), with a mental-state chip in the header
- "Focus now" and second choices open Pomodoro Start with the recommended
  item attached; "Not today" dismissals persist through the day, refill the
  list, and can be restored from the card
- Pomodoro Start's suggestion follows the dashboard's calibration
- Command palette (Ctrl/⌘K): search resources, paths, and nodes, and run
  commands
- Visual identity rebuild: warm palette, light/dark theme toggle, and
  reveal/scramble/counter motion primitives
- "Active paths" card shows a real node-level trail and next step instead of
  a `done/total` counter
- Resource color tones derive from `Topic.color` across widgets
- Resources library: topic filtering and a reworked paginator; status badge
  becomes a tap-to-advance chip
- Resource detail rebuilt, with save/bookmark and editable notes
- Learning Paths: node-level list redesign, plus meter/input primitives
- Pomodoro Start rebuilt around a weekly chart, a suggestion card, and
  today's log
- Global capture bottom sheet replaces the standalone `/add` page
- Settings collapsed into a single scrollable page with section anchors
- Per-route tab titles (entity names on detail pages) and base page metadata

### Fixed

- Pomodoro node-target sessions: `LearningPathMembershipPort` now verifies
  real path/node ownership before trusting a caller-supplied target
  (previously an IDOR)
- `resource-type` and `topic` controllers now require authentication
- `DELETE /auth/sessions/:id` validates the session id as a UUID, returning
  400 instead of an unhandled 500
- `GET /learning-resources` list response matches the detail endpoint's
  shape and no longer leaks `userId`
- `pomodoro_sessions`/`pomodoro_breaks` timestamp columns migrated to
  `timestamptz`
- `domain-error-mapper` no longer discards `error.name` from the response
  body
- `startBreak` rejects starting a break while a session is already active
- Weekly summary: an abandoned break missing `endedAt` no longer inflates a
  prior week's totals
- Dashboard's recent activity keys off `lastViewed` instead of `updatedAt`,
  so editing notes no longer bumps a resource to the top
- Dashboard's in-progress resources load from the unified list endpoint
- Text drawn in background colors on Edit Resource and accent buttons
- Dialogs and toasts readable in both themes, one frame per dialog
- Learning Path graph stub titles and edges readable on the canvas
- Browse picker: All paths collapsed into an accordion, dialog width fixed
- Mini-widget dynamic import memoized to stop a CI teardown race

### Changed

- Every remaining screen (auth, capture, edit resource, Learning Path
  detail/graph) migrated onto the shared theme tokens
- Paper-theme `ink-dim`, `ink-faint`, and ochre tokens lifted to readable
  contrast
- Unused components, helpers, methods, and fields removed from the frontend
- All workspace `vitest.config.ts` files converged onto a shared
  `baseNodeVitestConfig` factory
- Dependency bumps: `multer` 2.4.0, `undici` 7.30.0, `fast-uri` 3.1.8,
  `dompurify` 3.4.16, `nodemailer` 10.0.9, `@angular/router` 21.2.24

### Architecture Decision Records

- ADR-0026 (`CurrentUser` as an Injected Dependency) — Accepted
- ADR-0027 (Recommendation Engine) — Accepted 2026-09-28, revised
  2026-10-06 (client-held dismissals; Pomodoro's suggestion ranks with the
  shared calibration)
- ADR-0022 (Pomodoro Focus Sessions) — revised 2026-10-06 (recommendation
  entry point into Start)

### Known Limitations (intentional)

- "Not today" dismissals have no memory across days: dismissing the same
  candidate daily returns it each morning at the same score. What repeated
  dismissal should mean is left to a later design.
- The Recommendation Engine does not read Pomodoro session history; only
  Pomodoro's own suggestion uses it (continue-last-session and momentum).
  Whether history should push toward momentum or rotation is left to a
  later design.
- Full auto-cycling between sessions is Post-MVP (ADR-0024), not part of
  this release — this corrects 0.9.5's note deferring it to v0.10.0.
- Cross-device session sync (WebSocket gateway) remains Post-MVP.

---

## [0.9.5] - 2026-09-24

### Pomodoro Focus Sessions + Weekly Summary

What started as a simple timer tied to the active resource grew, over roughly
seventy PRs across three weeks, into a full Pomodoro system: server-authoritative
session and break lifecycles, full/mini/zen views, a cross-context suggestion
engine that reads Learning Path progress, a weekly summary with a day-by-day
log, and a session-honesty model that stops trusting the client's clock instead
of the original session-history-only scope. See ADR-0022 (and its three
revisions), ADR-0023, ADR-0024, and ADR-0025 for how the design evolved.

---

### Added

#### Backend — Domain & Application

- `Session` and `Segment` domain entities, with `startSession`, `switchTarget`
  (mid-session material switching), `endSession` (`NotificationPort` +
  minimum-duration discard), `continueSession`, and `extendSession` (in-place
  duration extension) use cases
- `Break` promoted from a stateless side effect to a first-class persisted
  entity (ADR-0022, revised 2026-09-13): `startBreak`, `getActiveBreak`,
  `extendBreak`, `endBreak`
- Session-honesty lifecycle (ADR-0022, revised 2026-09-16): sessions auto-close
  at `plannedMin` server-side instead of trusting the client's `endSession`
  call, with `continueSession` to keep going past the boundary
- Retroactive session attribution (`attributeSession`) — assign a completed
  session to a resource or path node after the fact
- Cross-context suggestion engine: session-history queries, a `candidate-nodes`
  port into Learning Paths, and a scoring use case
- Weekly summary (ADR-0025): two range queries over existing session/break
  data, no new persisted entity, day-by-day log and week-over-week delta
  computed at read time

#### Backend — Infrastructure & API

- TypeORM entities and repositories for `Session`/`Segment`/`Break`,
  migrations, and full `pomodoro` module wiring
- `GET /pomodoro/sessions/active` for refresh recovery / session rehydration
- Full sessions/breaks REST surface: `POST /pomodoro/sessions`,
  `PATCH .../target`, `PATCH .../attach`, `PATCH .../attribute`,
  `POST .../end`, `POST .../continue`, `PATCH .../extend`;
  `GET /pomodoro/breaks/active`, `POST /pomodoro/breaks`,
  `PATCH .../extend`, `POST .../end`; `GET /pomodoro/suggestion`,
  `GET /pomodoro/history`
- Weekly summary history endpoint

#### Frontend

- Start, Active, and End screens, with session rehydration on refresh
- Full / mini / zen view-mode parity for both focus sessions and breaks,
  behind a shared overlay host and root providers
- Break support end to end: take a break from the Active view or the End
  screen, extend it, break support in the mini widget and zen view
- Weekly summary screen (v1, then v2 with a day-by-day log), and a Today
  panel with a session-honesty boundary prompt and a hover breakdown of
  focus/break blocks
- Browse/picker flow: an aggregate `learning-path-with-nodes` endpoint,
  a categorization service, and a picker dialog for choosing a session's
  target
- Settings: sound picker with volume, default view mode, hide-shortcut-hints
  toggle
- Custom duration input and in-place focus-session extend
- Start screen redesign (ADR-0022, revised 2026-09-23): defaults to free
  focus instead of a single suggestion hero, quick-start suggestions, the
  `PomodoroRing` component, active-session UX polish, Library row parity,
  and a wider contrast pass

### Fixed

- Missing `typescript` devDependency across workspaces
- Estimated duration not shown in the resources library
- Take a Break failing with a missing `BreakEntity` and silently destroying
  the session
- `endSession` still counting time past the planned boundary
- Sound-preference tests leaking real `localStorage` writes
- Switch-modal intercepting the spacebar, and time drift on break-extend

### Changed

- Design tokens and enum values (`Difficulty`/`Energy`/`Status`/`MentalState`)
  centralized for dashboard components
- Dependency bumps: `@angular/core`/`@angular/common` 21.2.20, `vitest`
  4.1.11, `faker` 10.5.0, `multer` 2.3.0, `nodemailer` 9.1.1, `qs` 6.16.0,
  `fast-uri` 3.1.7

### Architecture Decision Records

- ADR-0022 (Pomodoro Focus Sessions) — Accepted 2026-09-05, revised
  2026-09-13 (Break as a persisted entity), 2026-09-16 (session-honesty
  lifecycle), and 2026-09-23 (Start defaults to free focus)
- ADR-0023 (Notification Strategy) — Accepted 2026-09-05
- ADR-0025 (Weekly Summary) — Accepted 2026-09-15

### Known Limitations (intentional)

- ADR-0024 (Settings & cycle awareness — short/long break distinction, a
  real `Settings` entity) is Accepted but explicitly Post-MVP, not
  scheduled; nothing from it shipped in this release.
- Full auto-cycling between sessions (planning a chain in advance and
  auto-advancing through it) stays out of scope even for ADR-0024, and is
  deferred to be designed together with the Recommendation engine (v0.10.0).
- Where recommendation re-enters the flow after the Start-screen redesign
  is deferred to that same v0.10.0 work.
- Cross-device session sync (WebSocket gateway) remains Post-MVP, unchanged
  from v0.9.0.
- Per-user data isolation for `LearningResource` is still outstanding —
  tracked separately as a pre-deploy gate, not part of this release.

---

## [0.9.0] - 2026-09-02

### Learning Paths + Knowledge Graph

Resources can be sequenced into a `LearningPath`, in either sequential or graph mode.
A path holds nodes that either link to an existing `LearningResource` or stand alone
as a lightweight stub, each with independent progress (pending / in progress / done).
Sequential mode is a drag-to-reorder rail with status chips; graph mode is a new
interactive canvas — `d3-force` auto-layout, pan/zoom, drag-to-reposition, and
creating/deleting edges directly on the canvas.

---

### Added

#### Backend — Domain & Application

- `LearningPath`, `LearningPathNode` (linked or stub), `LearningPathEdge` domain
  entities
- Path-level, node-level, and edge-level CRUD use cases, with ownership
  verification centralized across all three
- Shared faker.js mock factory for Learning Path specs

#### Backend — Infrastructure

- Controller, TypeORM repository, and DI module wiring for the Learning Path
  bounded context
- Node position (`x`/`y`) persistence endpoint

#### Frontend — Sequential view

- `CreateLearningPathWizardComponent` — 3-question wizard that leans the
  suggested mode (sequential/graph) toward one, with manual override
- `LearningPathListComponent` — card grid with per-path progress/done/linked/stub
  counts
- `LearningPathDetailComponent` — sequential rail (drag-to-reorder, live-updating
  progress) and node detail / promote-stub panel, shared with graph mode
- Progress editable on stub nodes, not just linked ones

#### Frontend — Graph canvas

- `LearningPathGraphComponent` — one-shot `d3-force` auto-layout (already-placed
  nodes pinned via `fx`/`fy`), `d3-zoom` pan/zoom
- Drag-to-reposition nodes, persisted via the node position endpoint, with
  automatic snap-back on a failed request
- Create/delete edges directly on the canvas, with client-side rejection of
  self-loops and duplicate edges before the request goes out

### Fixed

- `LearningPath` entities were missing from `DatabaseModule` registration
- Duplicated border/background on `ConfirmDialogComponent` — the component's own
  wrapper re-applied styles already covered by the Material dialog surface

### Changed

- `@angular/cli` bumped to 21.2.22 — patches a `pacote` denial-of-service
  vulnerability (GHSA-w4pp-8pjf-rmxw)

### Known Limitations (intentional)

- Edges are untyped — the originally planned `PREREQUISITE`/`BUILDS_ON`/`RELATED`/
  `ALTERNATIVE` typing was cut from this release.
- No Kanban view — only Sequential and Graph modes shipped.
- No full-text search (`tsvector`) across path titles/notes.
- No working roadmap.sh import — `PathSource.ROADMAP_SH` is tracked on the entity,
  but nothing fetches or parses a roadmap.sh JSON yet.
- No milestones/phases, and no PWA groundwork (`@angular/pwa`, Service Worker).
- The graph canvas shipped on raw `d3-force`/`d3-zoom` instead of the
  `@swimlane/ngx-graph` (Dagre) ADR-0021 documents — that ADR is now stale.

---

## [0.8.7] - 2026-06-17

### Appearance Preferences Persistence

Completes the Settings section with fully persisted appearance preferences.
Users can now configure timezone, date format, time format, language, and density
from the Settings > Appearance panel — choices are saved to the backend and
restored on every sign-in. The panel is wired to new `GET/PATCH /preferences/appearance`
endpoints backed by `UserAppearancePreferences` in the `user` domain. A reusable
`SearchableSelectComponent` powers the timezone picker with filter-as-you-type support.

The Dashboard Widgets section is also redesigned: widgets now split into Active
and Inactive groups with per-widget accent toggles, ↑/↓ reorder controls, and an
optimistic fire-and-forget update pattern that eliminates the double re-render
that previously occurred on toggle.

---

### Added

#### Backend — Domain

- `UserAppearancePreferences` value object on the `User` entity —
  `timezone` (IANA string), `dateFormat`, `timeFormat`, `language`, `density`
- `DEFAULT_APPEARANCE` constant extracted as a shared reference — prevents
  accidental mutation of the default object across user creation paths

#### Backend — Application

- `getAppearance(userId)` use case — returns the user's current appearance config
- `updateAppearance(userId, patch)` use case — merges partial input over existing
  config; rejects null fields; enforces `timezone` max length (50) at DTO level
- Full unit-test suite for both use cases

#### Backend — API

- `GET /api/v1/preferences/appearance` — returns `UserAppearancePreferences` for
  the authenticated user; guarded by `JwtAuthGuard`
- `PATCH /api/v1/preferences/appearance` — accepts a partial `UpdateUserAppearanceDto`;
  null fields rejected (422); timezone validated as IANA string with max length 50

#### Frontend — Shared

- `SearchableSelectComponent` — standalone Angular component with filter-as-you-type;
  used by the timezone selector in the Appearance panel; fully accessible
  (`aria-expanded`, `aria-activedescendant`, keyboard navigation)

#### Frontend — Settings

- Appearance panel wired end-to-end: `PreferencesHttpRepository`, `PreferencesService`,
  and `PreferencesComponent` updated with `getAppearance()` / `updateAppearance()` methods
- UI states: loading skeleton, idle, saving (optimistic), success toast, error fallback
- Timezone picker uses `SearchableSelectComponent` with IANA timezone list
- Date format, time format, language, and density exposed as labeled selects
- Dashboard Widgets redesigned with Active / Inactive split sections, per-widget
  accent color toggles, and ↑/↓ accessible reorder controls

### Fixed

- `UpdateUserAppearanceDto` — null fields now rejected at DTO validation level;
  timezone capped at 50 chars (IANA ID constraint)
- Feature and widget config toggles apply fire-and-forget optimistic update —
  eliminates double re-render that occurred when a toggle triggered two sequential
  signal writes
- Appearance a11y: timezone IANA ID used as option value; widget reorder buttons
  expose `aria-label`; `DEFAULT_APPEARANCE` shared reference prevents mutation
  in parallel user-creation paths

### Docs

- ADR-0021 added: Learning Paths — domain model, sequential/graph modes, stub node
  pattern, `@swimlane/ngx-graph` adoption for graph mode and Atlas View,
  roadmap.sh import flow

---

## [0.8.6] - 2026-06-15

### Server-side Pagination, Filtering & Soft-match Search

Replaces the client-side filter endpoint with a unified, server-driven resource list.
The backend implements `findWithFiltersAndCount` via TypeORM QueryBuilder with a stable
`createdAt DESC, id ASC` sort order, and adds a `pg_trgm` GIN index that powers fuzzy
title matching. The Angular client is rewritten around a query-key cache, a new
`PaginatorComponent`, and `sessionStorage`-backed navigation state so filters survive
the back button. When a search returns zero results, the app now surfaces similar
resources as suggestions instead of an empty screen.

---

### Added

#### Backend — Infrastructure

- `pg_trgm` extension enabled and GIN index created on `learning_resources.title` —
  powers trigram similarity queries without sequential scan
- `findSimilarTitles(title, limit)` added to `ILearningResourceRepository` and
  implemented with a `pg_trgm` similarity query; result set capped at 5, ordered by
  similarity score descending
- `findWithFiltersAndCount` implemented via TypeORM QueryBuilder — accepts
  `resourceTypeId`, `topicIds`, `status`, `difficulty`, `energyLevel` as optional
  filters; separates topic-filter join from hydration join to prevent row inflation

#### Backend — Application

- `getResourcesByFilter` refactored: now accepts `page`/`pageSize` and returns
  `{ resources, total, page, pageSize }` — consumers get pagination metadata without
  coupling to the DB layer
- `getSuggestions(title)` use case added: delegates to `findSimilarTitles`, returns
  up to 5 `ResourceSuggestion` objects; fully unit-tested including the empty-result path

#### Backend — API

- `GET /api/v1/learning-resources` unified: accepts `page`, `pageSize`, `resourceTypeId`,
  `topicIds`, `status`, `difficulty`, `energyLevel` as optional query params;
  removes the stale `/filter` endpoint
- `GET /api/v1/learning-resources/suggestions?q=...` — returns fuzzy title matches;
  UUID guard on `resourceTypeId` prevents filter bypass on invalid input

#### Frontend — Domain & Application

- `PaginatedResourcesResponse` and `ResourceQueryParams` interfaces added
- `LearningResourceService` rewritten around a query-key cache keyed on filter params;
  optimistic toggle patches the correct cache entry to prevent stale-data flip after
  inline edits
- Full filter state serialized to `sessionStorage` and restored on `ngOnInit`
  after browser back — including page number, selected filters, and search term

#### Frontend — Presentation

- `PaginatorComponent` added — per-page dropdown (10/25/50), page-number display,
  prev/next controls; `[ngValue]` preserves numeric type on emit
- Empty search state shows a "Similar resources" section powered by `/suggestions`;
  a sequence counter guards against stale async responses

### Fixed

- `resourceTypeId` filter now ignored when value is not a valid UUID
- Topic filter join separated from hydration join — previously inflated rows when a
  resource had multiple topics
- `orderBy createdAt DESC, id ASC` added to guarantee stable page boundaries
- `page` and `pageSize` params guarded against `NaN` on non-numeric input
- `sessionStorage` JSON.parse wrapped in try/catch in `ngOnInit`
- Query cache keys encode special characters to prevent collisions on `+`, `&`, etc.

---

## [0.8.5] - 2026-05-13

### Danger Zone

Adds the Danger Zone panel to the Settings UI and wires the backend reset endpoint.
Users can reset all preferences to defaults or revoke all active sessions without
direct DB access. The preferences use cases gain full unit-test coverage, including
concurrent-write branch paths for session metadata.

---

### Added

#### Backend — Application

- `resetPreferences(userId)` use case: restores `featureConfig` and `widgetConfig`
  to their default values; exposed through the preferences NestJS service
- Full unit-test suite for all preferences use cases including `resetPreferences`
- Branch coverage added for session metadata writes and concurrent-access paths

#### Backend — API

- `POST /api/v1/preferences/reset` — resets all preferences to defaults for the
  authenticated user; returns 204 No Content; guarded by `JwtAuthGuard`

#### Frontend

- Danger Zone panel in Settings UI — "Reset preferences" and "Revoke all other
  sessions" actions, both with a confirmation step before firing

---

## [0.8.4] - 2026-05-13

### Settings Enhancement & Module Catalog

Overhauls the Modules section of Settings with a three-column grid, per-module
accent color toggles, and a typed `FeatureModuleCatalog` that centralises module
metadata. Introduces `StatusBadgeComponent` as a standalone display primitive.
Removes the legacy `ThemeService` and dark mode toggle from the shell layout.

---

### Added

#### Frontend — Components & Pipes

- `FeatureModuleCatalog`: typed array of module descriptors with `key`, `label`,
  `description`, and `accentColor` — single source of truth for the modules grid
- `ModuleLabelPipe`: maps a `FeatureKey` to its human-readable label; standalone, pure
- `StatusBadgeComponent`: standalone component for rendering `ResourceStatusType` as
  a styled chip; replaces ad-hoc inline badge markup
- Interactive `EnumBadge` restored in resource detail — clicks cycle through enum values

#### Frontend — Settings

- Modules settings page rewritten: three-column grid, each card shows name, description,
  and accent-coloured toggle; always-on modules render without a toggle
- Account component updated to display always-active vs user-enabled modules separately

### Removed

- `ThemeService` and dark mode toggle removed from shell layout — non-functional feature

### Dependencies

- `hono` 4.12.14 → 4.12.18 (#79), `uuid` 11.1.0 → 11.1.1 (#75),
  `fast-uri` 3.1.0 → 3.1.2 (#80)

---

## [0.8.3] - 2026-05-07

### User Settings & Preferences

Introduces the Settings section end-to-end. The backend extends session tracking
with device context and adds a Preferences API for feature and widget configuration
plus full session management. The frontend builds `SettingsLayoutComponent` with
nine sections under `/settings`, wires the shell dynamically to `AuthStore` signals,
and ships six fully functional sections alongside three "Coming soon" stubs.

---

### Added

#### Backend — Infrastructure

- `userAgent varchar(500)` and `ipAddress varchar(45)` columns added to `SessionEntity`
  with a TypeORM migration — enables the Active sessions UI to display browser/OS
  context and IP per session; `varchar(45)` accommodates IPv6

#### Backend — Application (`user` BC)

- `getFeatureConfig(userId)` / `updateFeatureConfig(userId, patch)` — typed against
  `FeatureConfig` domain type; PATCH semantics merge incoming partial over existing
  config to prevent accidental full-overwrite from a single-toggle request
- `getWidgetConfig(userId)` / `updateWidgetConfig(userId, patch)` — same pattern
  for `widgetConfig`; separate use cases to preserve ADR-0004 typed error surface
- `getActiveSessions(userId)` — returns `SessionDto[]` with `id`, `userAgent`,
  `ipAddress`, `createdAt`, `expiresAt`
- `revokeSession(userId, sessionId)` — validates ownership before deletion; typed
  error on not-found or cross-user access attempt
- `revokeAllOtherSessions(userId, currentSessionId)` — deletes all sessions except
  the active one; Danger zone invokes this without `excludeSessionId`
- All use cases fully unit-tested

#### Backend — API

- `GET /api/v1/preferences/features` / `PATCH /api/v1/preferences/features` —
  reads and patches `featureConfig`; body validated via `UpdateFeatureConfigDto`
- `GET /api/v1/preferences/widgets` / `PATCH /api/v1/preferences/widgets` —
  same for `widgetConfig`
- `GET /api/v1/auth/sessions` — returns active sessions for the current user
- `DELETE /api/v1/auth/sessions/:id` — revokes a single session, returns 204
- `DELETE /api/v1/auth/sessions` — revokes all sessions except current; accepts
  optional `{ excludeSessionId }` body
- All endpoints guarded by `JwtAuthGuard`; wired into existing `UserModule`

#### Frontend — Shell

- `ShellLayoutComponent` wired to `AuthStore.currentUser()` signals: user pill
  with first name, workspace header (`"${firstName}'s EAP"`), nav items rendered
  conditionally based on `featureConfig`

#### Frontend — Settings

- `SettingsLayoutComponent` — sidebar nav + `<router-outlet>`, child of `ShellLayout`
  under `/settings`
- 9 child routes lazy-loaded: `my-account`, `notifications`, `modules`, `dashboard`,
  `import-export`, `sessions`, `login-security`, `preferences`, `danger-zone`
- **Modules** — toggle list wired to `PATCH /preferences/features`; Resource Library
  locked with CORE badge; PLANNED modules rendered disabled; on save, response updates
  `AuthStore.setSession()` so shell nav reflects immediately
- **Dashboard widgets** — toggle list wired to `PATCH /preferences/widgets`; Angular
  CDK `DragDropModule` for drag-to-reorder with ↑/↓ accessible fallback
- **Active sessions** — table from `GET /auth/sessions` with userAgent + ipAddress;
  per-row revocation via `DELETE /auth/sessions/:id`
- **Login & security** — connected providers from `GET /auth/identities` (email,
  Google if linked); 2FA and login history rendered as stubs
- **Danger zone** — three actions with confirmation dialog: reset preferences, delete
  all sessions, delete account
- **Preferences** — appearance toggle (Light / Dark / System) wired to `ThemeService`
- **Stubs with "Coming soon" badge**: My account (name/email read-only visible),
  Notifications (all flags), Import & export

---

## [0.8.2] - 2026-05-05

### Google OAuth & Email Templates

Adds Google Sign-In as a second authentication provider and replaces the dev-only
`LoggerEmailService` with a real HBS-backed email system. The OAuth flow uses native
`fetch` — no Passport.js. Account linking handles the case where an existing
magic-link user signs in with Google using the same email.

---

### Added

#### Backend — Application (`user` BC)

- `handleGoogleOAuth` use case — exchanges authorization code at `oauth2.googleapis.com/token`,
  fetches profile from `googleapis.com/oauth2/v2/userinfo`; three code paths: known
  `providerSubject` → reuse user; known email, no Google identity → account linking;
  unknown email → create `User` + `Identity` fresh
- `GoogleOAuthError` typed error — returned as value, never thrown (ADR-0004)
- Unit tests covering all paths: token exchange, profile fetch, find-or-create,
  account linking, session creation, and error cases

#### Backend — API

- `GET /api/v1/auth/google` — builds Google authorization URL and issues 302 redirect
- `GET /api/v1/auth/google/callback` — receives code, calls use case, sets `refreshToken`
  httpOnly cookie, redirects to `${WEB_HOST}/auth/callback` with `access_token`, user
  fields, and `onboarding` flag. Failures redirect to `/auth/sign-in?error=oauth_failed`
- `EnvironmentService` gains `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`

#### Backend — Email

- `EmailServiceImpl` — accepts `templateDir`, `declarations`, and resolved `SmtpConfig`
  via constructor; eagerly compiles all declared `.hbs` files at startup — throws
  `MissingTemplateError` on missing file (fail-fast)
- `UserModule` async factory: real SMTP when `SMTP_HOST` is configured; Ethereal
  auto-account otherwise — zero config for local dev, preview link logged per send
- `EAP_EMAIL_DECLARATIONS` — single registration point for templates
- `magic-link-code.hbs` and `welcome.hbs` — dark identity (slate-950 bg, violet accent)
- Welcome email sent to new users on first sign-in

#### Frontend

- `OAuthCallbackComponent` — standalone component at `/auth/callback`; reads query
  params, calls `authStore.setSession()`, navigates to `/onboarding` or `/dashboard`
- Google button in `EmailStepComponent` promoted from disabled `<button>` to
  `<a [href]="googleAuthUrl">` with absolute URL — relative href was intercepted by
  Angular's router (port 4200) before reaching NestJS (port 3000)

---

## [0.8.1] - 2026-05-01

### Authentication & Onboarding

Completes the full authentication loop end-to-end. Users can sign in via magic link,
complete a two-step onboarding flow (name + module selection), and have their session
and feature configuration persisted across logins.

---

### Added

#### Infrastructure

- `JwtServiceImpl` — real JWT sign/verify using default import (required for Node.js ESM runtime)
- `EnvironmentService` — typed wrapper over `process.env` with strict presence checks
- `onboardingCompleted` column — TypeORM migration added to `users` table
- `featureConfig` and `widgetConfig` stored as `jsonb` columns on `users` entity

#### Backend — Application (`user` BC)

- `requestSignIn` use case — generates 6-digit code, hashes it, persists `SignInChallenge`, sends magic link email
- `verifySignIn` use case — validates code + challenge state, creates user on first login, issues `accessToken` + `refreshToken`, opens `Session`; returns `featureConfig` in user payload
- `completeOnboarding` use case — sets `firstName`, `featureConfig`, `onboardingCompleted: true`
- `UserNotFoundError` typed error (`USER_NOT_FOUND_ERROR`, HTTP 404)
- Unit tests for all three use cases following inline-deps convention

#### Backend — API

- `POST /api/v1/auth/request-sign-in` and `POST /api/v1/auth/verify-sign-in`
- `PATCH /api/v1/auth/onboarding` — Bearer token extraction, delegates to `completeOnboarding`
- `CompleteOnboardingDto` — `firstName` (trimmed, min 1), `featureConfig` validated via `@IsIn(Object.values(FeatureKey), { each: true })`
- `refreshToken` set as `httpOnly` cookie (30 days, path: `/api/v1/auth`)
- `USER_NOT_FOUND_ERROR` registered in `DomainErrorMapper`
- `credentials: true` added to `enableCors()`

#### Frontend — Auth infrastructure

- `AuthStore` — `providedIn: 'root'`, signals: `currentUser`, `accessToken`, `isAuthenticated`, `setSession`, `clearSession`
- `AuthHttpService` — `requestSignIn` + `verifySignIn` with `firstValueFrom()`; maps `featureConfig`
- `OnboardingHttpService` — `completeOnboarding(firstName, featureConfig)` via `PATCH /auth/onboarding`
- `FEATURE_KEY` const object + `FeatureKey` union type in `auth.model.ts`; `featureConfig` added to `AuthUser` and `AuthUserDto`
- `authInterceptor` — `withCredentials: true` on all requests; `Authorization: Bearer` when token present
- `authGuard` — real implementation checking `AuthStore.isAuthenticated()`

#### Frontend — Sign-in UI

- `SignInComponent` — orchestrator with `signal<'email' | 'code' | 'success'>`
- `EmailStepComponent`, `CodeStepComponent` (6-digit OTP, auto-advance, paste, 30s countdown), `SuccessStepComponent`
- Routes to `/onboarding` if `onboardingCompleted === false`, else to `/dashboard`

#### Frontend — Onboarding UI

- `OnboardingComponent` — two-step orchestrator, calls API, updates `AuthStore`, navigates to `/dashboard`
- `NameStepComponent` — first name input with validation
- `ModulesStepComponent` — five modules with per-module hex color styling; toggles are `<button>` with `aria-pressed`; defaults: Learning Paths + Knowledge Graph

### Fixed

- `jwt.sign is not a function` in Node.js ESM — caused by `import * as jwt` instead of default import
- `refreshToken` cookie not stored — missing `credentials: true` in CORS config and `withCredentials` in Angular interceptor
- `featureConfig` collapsing to `[]` on subsequent logins — field was omitted from `verifySignIn` response
- `USER_NOT_FOUND_ERROR` missing from `DomainErrorMapper` — TypeScript compile error
- Module toggle rows not keyboard-operable — replaced `<div>` with `<button type="button">`
- Whitespace-only `firstName` accepted by `@MinLength(1)` — `@Transform` trims before validation

---

## [0.8.0] - 2026-04-28

### Docker + User Entity Foundation

Full-stack Docker Compose setup for local and production deployment. Introduces the `User`
entity with `featureConfig` and `widgetConfig` as first-class fields, and wires the NestJS
auth module with all required infrastructure (repositories, services, email adapter).

---

### Added

#### Infrastructure

- `docker-compose.yml` — full-stack Compose: PostgreSQL, NestJS API, nginx/Angular with health checks
- `apps/api/Dockerfile` and `apps/web/Dockerfile` — multi-stage builds
- `.env.example` — all required environment variables documented

#### Backend — `user` BC

- `User` entity with `featureConfig: FeatureKey[]` and `widgetConfig: WidgetKey[]` from day one
- `Identity`, `Session`, `SignInChallenge` domain entities and TypeORM implementations
- `TypeOrmUserRepository`, `TypeOrmIdentityRepository`, `TypeOrmSessionRepository`, `TypeOrmSignInChallengeRepository`
- `UserModule` wired in NestJS with all repositories and services registered
- Initial database migration for the `users`, `identities`, `sessions`, and `sign_in_challenges` tables

---

## [0.7.5] - 2026-04-17

### Mental State Toggle

Completes the inline toggle story by wiring `mentalState` end-to-end: a
dedicated backend use case, a new `PATCH /:id/mental-state` endpoint, and
an interactive badge in the resource detail view. As a side effect, the
`EnumBadgeComponent` now supports null values — rendering a "Set..."
placeholder that lets users assign a field from scratch without leaving
the page.

---

### Added

#### Backend — Application

- `toggleMentalState` use case
  (`learning-resource/application/src/use-cases/toggles/toggle-mental-state.ts`) —
  validates `id` (UUID) + `mentalState` (enum) via `toggleMentalStateSchema`;
  returns `InvalidDataError` on validation failure, `LearningResourceNotFoundError`
  when the resource is absent; partial `update()` on the repository
- `toggle-mental-state.spec.ts` — 8 tests: all five `MentalStateType` values,
  not-found, invalid value, invalid UUID, and field isolation
- `toggles/index.ts` and `use-case-map.ts` updated with new export

#### Backend — API

- `ToggleMentalStateDto` with `@IsEnum(MentalStateType)`
- `PATCH /api/v1/learning-resources/:id/mental-state` endpoint
- `dto/request/index.ts` updated
- 4 integration tests: success (deep_focus, light_read), 404, 400 invalid enum

#### Frontend — Shared

- `EnumBadgeComponent` — `value` changed from `@Input({ required: true }) value!: string`
  to `@Input() value: string | null = null`; added `isUnset` getter; null state renders
  a dashed-border "Set..." pill — fully interactive, opens the same dropdown
- `EnumBadgeComponent` — added `@HostListener('window:scroll')` and
  `@HostListener('window:resize')` to close the dropdown on viewport changes

#### Frontend — resource-detail

- `resource-detail.component.ts` — imports `EnumBadgeComponent`; adds option arrays
  for all four toggleable fields; adds `toggleLoadingField` signal; adds `onToggle()`
  with local optimistic update and rollback (injects `LearningResourceRepository`
  directly — the service's `optimisticToggle` is not usable in the detail view where
  `resources[]` is empty); removes dead `getDifficultyClass`, `getEnergyClass`,
  `getStatusClass` methods
- `resource-detail.component.html` — static metadata spans replaced with labeled
  `<app-enum-badge>` pill groups (`bg-slate-800/40` container + `text-slate-300` label);
  `mentalState` receives `r.mentalState ?? null` — shows "Set..." when unset; Duration
  moved to last position; duplicate "Learning Context" sidebar card removed

### Fixed

- `LearningResourceService.toggleMentalState` was calling `repository.updateResource`
  instead of the dedicated `repository.toggleMentalState` — fixed
- `@HostListener('window:scroll', ['$event'])` caused `TS2554: Expected 0 arguments,
but got 1` — fixed by removing the `['$event']` argument

---

## [0.7.4] - 2026-04-17

### Quick Toggles — Inline Badges

Introduces `EnumBadgeComponent`, a reusable Notion-style dropdown badge that
lets users toggle `difficulty`, `energyLevel`, and `status` directly from the
resource cards in the home view — no navigation required.

---

### Added

#### Frontend — Shared

- `EnumBadgeComponent` (`apps/web/src/app/shared/components/enum-badge/`) —
  standalone Angular component with Notion-style inline dropdown
- `EnumOption<T>` interface — `value`, `label`, `badgeClass`, `dotClass`
- Module-level `openBadgeId` signal — ensures only one dropdown is open at a
  time across all badge instances
- `position: fixed` dropdown via `getBoundingClientRect()` — escapes
  `overflow: hidden` on parent cards
- `@HostListener('document:click')` and `@HostListener('document:keydown.escape')`
  for outside-click and keyboard dismissal

#### Frontend — learning-resource

- `LearningResourceRepository` — added abstract `toggleStatus` and
  `toggleMentalState` methods to the frontend repository contract
- `LearningResourceHttpRepository` — implemented `toggleStatus`, `toggleMentalState`;
  fixed `toggleDifficulty` and `toggleEnergy` to apply API lowercasing
  (`toApiDifficulty`, `toApiEnergyLevel`) before sending
- `LearningResourceService` — added private `optimisticToggle` helper; added
  `toggleDifficulty`, `toggleEnergy`, `toggleStatus`, `toggleMentalState` public
  methods with optimistic update + rollback on error
- `HomeComponent` — added `difficultyOptions`, `energyOptions`, `statusOptions`,
  `mentalStateOptions` arrays; `toggleLoadingId` signal; `onToggle()` handler;
  replaced static badge spans with `<app-enum-badge>` in grid and list views;
  removed `getDifficultyClass`, `getEnergyClass`, `getStatusClass`

### Fixed

- Card navigation firing when clicking a badge — `event.stopPropagation()` added
  inside `toggle()` and `select()` in `EnumBadgeComponent`
- API toggle calls sending PascalCase values (`Medium`, `High`) instead of
  lowercase (`medium`, `high`) — applied `toApiDifficulty()` / `toApiEnergyLevel()`
  in the HTTP repository toggle methods
- `currentOption` re-evaluated as a getter instead of `computed()` — `computed()`
  only tracks signal dependencies; plain `@Input()` properties require a getter
  for correct change detection

---

## [0.7.3] - 2026-04-16

### Edit Resource

Adds `EditResourceComponent` at `/resources/:id/edit`, allowing users to update
all resource fields inline without recreating the resource.

### Added

- `EditResourceComponent` — standalone page at `/resources/:id/edit`; pre-fills
  all existing fields on load via `getById`; supports partial updates (`PATCH`)
  for title, URL, imageUrl, resource type, topics, difficulty, energy, status,
  duration, notes, and mentalState
- Redirect to `/resources/:id` (detail view) on successful update
- Cancel button returns to detail view without saving
- Toast notifications on success and error

---

## [0.7.2] - 2026-04-15

### Delete Resource

Adds destructive action support to the detail view with a confirmation dialog
and clean redirect flow.

### Added

- Delete button in `ResourceDetailComponent` — opens a `ConfirmDialogService`
  modal before calling `DELETE /api/v1/learning-resources/:id`
- Redirect to `/resources` on successful deletion
- Toast on success and on error

---

## [0.7.1] - 2026-04-15

### Resource Detail View

Adds `ResourceDetailComponent` — a full standalone page for each learning
resource, reachable at `/resources/:id`.

### Added

- `ResourceDetailComponent` at `/resources/:id` — displays all resource fields:
  title, URL, imageUrl, difficulty, energy, status, duration, mentalState, topics,
  notes, and timestamps
- Hero image when `imageUrl` is present; markdown rendering for notes via
  `MarkdownPipe`
- Navigation from every card in `HomeComponent` (grid and list views) via
  `onCardClick()` with `ResourceLibraryService.trackRecent()`
- Back button returning to `/resources`
- Edit and Delete action buttons (Delete implemented in v0.7.2,
  Edit implemented in v0.7.3)

---

## [0.7.0] - 2026-04-14

### Voice Capture & File Import

This release completes the v0.7.0 roadmap with two major smart capture methods:
**Voice Capture** (hands‑free entry via browser speech recognition) and
**File Import** (bulk addition from CSV/JSON files). Both features are
purely frontend, client‑side only – no new backend endpoints were required.

---

### Added

#### Voice Capture – PR 1 & 2 (`feature/voice-recording-ui`, `feature/voice-field-mapping`)

- `VoiceCaptureComponent` with four‑state UI (`idle`, `recording`, `done`, `unsupported`)
  and granular error states (`permission-denied`, `device-error`).
- **Web Speech API** integration with `continuous: true`, `interimResults: true`,
  live transcript area, and red pulsing indicator.
- `parseTranscript()` pure function – rule‑based field mapping:
  - URL detection → `url` field
  - Keyword matching (EN/ES: `libro`, `book`, `video`, `artículo`, `course`, etc.) → `resourceTypeCode` hint
  - Remaining text → `title` field
- Confirmation screen (no redirect to Guided Form):
  - Editable transcript text area, pre‑filled title, URL, resource type selector,
    notes field, and mandatory topic chip selector.
  - Save via `LearningResourceService.addResource()` with defaults
    (`difficulty: Medium`, `energyLevel: Medium`, `estimatedDurationMinutes: 30`).
  - Save errors shown inline without leaving the confirmation state.
  - Redirect to `/resources` on success.
- `OnDestroy` cleanup for recognition instance and microphone permission stream.
- **Accessibility**: full typing for `SpeechRecognition` API (no `any`), `aria‑label`
  and `aria-pressed` on interactive elements.

#### File Import – PR 3, 4 & 5 (`feature/file-import-dropzone`, `feature/file-import-preview-table`, `feature/file-import-batch-import`)

- **Drag & drop zone** + click‑to‑browse, client‑side parsing only (`FileReader`).
- CSV parsing via `papaparse`, JSON parsing with array validation.
- `normalizeRow()` maps case‑insensitive columns and handles alternate keys
  (`topicnames` / `topic_names` / `topics`, `energylevel` / `energy_level`,
  `estimateddurationminutes` / `duration`).
- **Preview table** with inline validation per row:
  - Blocking errors: missing `title`, invalid `difficulty`/`energyLevel`/`status`,
    invalid URL format, zero topics resolved.
  - Warnings: missing optional fields (defaults applied).
  - **Per‑row topic selector** (chips) – manual selection, file’s `topicNames` used
    only as pre‑selection hint.
  - Checkbox only enabled when row has at least one topic and no blocking errors.
  - “Select all valid” / “Deselect all” respect the same eligibility rules.
- **Batch import** – sequential `POST` calls via `LearningResourceRepository.addResourceLearning()`
  (no per‑row `loadAll` spam). Progress bar + counter, summary screen with success
  count and failure list.
- **Expected format section** with CSV / JSON tabs, copy‑to‑clipboard examples,
  and field reference.
- `ngOnDestroy` cleans up clipboard timeout and object URLs.

---

### Fixed

- `urlField` in `domain-lib` now correctly handles empty strings when `allowEmpty: true`
  (used by `PATCH` to clear URL fields).
- `PreviewUrlDto` – added `@IsString()` and `@Transform` for whitespace trimming
  before `@IsUrl()` validation.
- `toggleAll(true)` in File Import no longer selects rows without topics.
- Invalid `difficulty` / `energyLevel` / `status` values now produce **blocking**
  errors instead of silent defaults.
- Duration validation: `0` minutes is now a blocking error (must be positive);
  missing duration shows a non‑blocking warning and defaults to 30.
- JSON parsing preserves `topicNames` as an array (no unintended comma‑splitting).
- `toggleAll` and `toggleRowSelection` now respect the “at least one topic” rule.
- `ngOnInit` in `FileImportComponent` awaits `loadAll()` for `resourceTypes` and
  `topics` before enabling the “Review & Import” button.
- Added `aria‑label` to row checkboxes and `aria‑pressed` to topic chips for
  screen‑reader accessibility.
- `copyExample()` clipboard promise now sets `copied` only on success (no false
  positive flash).

---

### Architecture Notes

- **Voice**: Firefox fallback (Transformers.js + MediaRecorder) is explicitly **out
  of scope** for v0.7.0 – tracked for a future isolated PR.
- **File Import** uses the repository directly (`addResourceLearning`) to avoid
  unnecessary `GET` requests after each POST during batch import.
- Both features follow the same product pattern as URL Import: **capture → preview
  (editable) → save**. No redirect to Guided Form, no extra navigation steps.
- All validation rules are pure functions, easily unit‑testable without Angular
  TestBed.

---

### How to Test

```bash
# Backend (if needed for reference data)
yarn workspace api start:dev

# Frontend
cd apps/web && npm run start
```

**Voice Capture:** `/add` → Voice Capture (Chrome/Edge required)
**File Import:** `/add` → Import Externals

---

### Known Limitations (intentional)

- Voice Capture does not work in Firefox (browser limitation). A Transformers.js
  fallback is planned for a later version.
- Very large CSV/JSON files (>1000 rows) may cause UI slowness – row virtualization
  is not implemented for v0.7.0.
- The rule‑based voice parser may mis‑map edge cases; the confirmation screen
  is the safety net.

## [0.6.0] - 2026-04-09

### URL Import — Backend & Frontend

This release introduces URL Import, the first smart capture method in EAP.
Users paste a URL and the system automatically extracts title, description,
thumbnail and resource type before saving — eliminating manual data entry
for the common case.

### Added

#### Backend — URL Metadata Extraction (PR #52)

- `IUrlMetadataService` port in `learning-resource/application/src/ports/`
  defining the `extract(url): Promise<UrlMetadata>` contract
- `previewUrl` use case — validates the URL, delegates extraction to
  `IUrlMetadataService`, resolves `resourceTypeId` when the inferred
  `resourceTypeCode` matches an existing type
- `mockUrlMetadataService` with `setResponse`, `setError`, and `clear`
  for isolated unit testing (12 unit tests)
- `UrlMetadataService` in `learning-resource/infrastructure/` implementing
  a three-tier extraction pipeline:
  - **Tier 1 — oEmbed**: structured JSON from YouTube and Vimeo endpoints
  - **Tier 2 — Open Graph**: server-side Cheerio scraping for `og:title`,
    `og:description`, `og:image`, `og:site_name`, `og:type`; resource type
    inferred from URL patterns when `og:type` is absent
  - **Tier 3 — Graceful degradation**: returns empty `UrlMetadata` when
    both tiers fail; feature never throws to the caller
- `POST /api/v1/learning-resources/preview` endpoint returning `200`
- `PreviewUrlDto` and `PreviewUrlResponseDto`
- SSRF mitigation: private IP ranges and localhost blocked before fetch
- ADR-0011 documenting the three-tier extraction strategy
- ADR-0012 documenting the modular dashboard widget configuration system
  (deferred — planned post-MVP)

#### Frontend — URL Import UI (PR #53)

- `UrlPreviewService` — signals-based service calling `/preview`, managing
  `previewData`, `loading`, and `error` state; uses `API_CONFIG.baseUrl`
- `UrlImportComponent` with four view states:
  - **idle**: URL input with supported domains list
  - **loading**: spinner with simulated progress bar (clamped at 95%)
  - **error**: retry input + "Complete Manually" fallback to `/add/guided`
  - **success**: editable preview card — title field, resource type select,
    topic chip selector (mandatory), image header when `imageUrl` present
- Save errors shown inline without leaving the preview state
- Redirect to `/resources` on successful save
- URL Scrape method enabled in `AddResourceHubComponent`
- `OnDestroy` implemented — both `setInterval` instances torn down on
  component destruction

### Fixed

- `urlField` in `domain-lib` now accepts empty strings when `required: false`,
  allowing `PATCH /learning-resources/:id` to clear the `url` field
- `UpdateResourceDto` — `url` and `imageUrl` use `@ValidateIf` to allow
  empty strings, mirroring the domain-lib fix
- `UrlPreviewService` — `baseUrl` aligned to `API_CONFIG.baseUrl` instead
  of hardcoded `localhost`

---

## [0.5.1] - 2026-04

### User Module Foundation (PR #43)

Backend-only. Structural setup for the user module following Clean Architecture.
Not yet wired to the frontend or authentication system.

### Added

- `user/` module with Clean Architecture layers: `domain/`, `application/`,
  `infrastructure/`
- `User` entity with `id`, `email`, `name`, `status`, `createdAt`, `updatedAt`,
  and email verification token fields
- `IUserRepository` abstract class with CRUD contracts
- `registerUser` use case with email validation, password hashing, token
  generation, and email verification workflow
- `EmailAlreadyExistsError` domain error
- `EmailService` interface and `EmailServiceImpl` via nodemailer (SMTP)
- Email templates for registration and verification
- `MockedEmailService` and `MockUserRepository` for isolated unit testing
- ADR-0010 documenting auth integration within the user module
- Workspace and TypeScript path alias integration (`@user/domain`,
  `@user/application`)

## [0.5.0] - 2026-04-06

### Added

#### Backend — Mental State & Image URL (PR #44)

- `MentalStateType` domain concept with five values: `deep_focus`, `light_read`,
  `creative`, `quick_op`, `review`
- `imageUrl?: string` and `mentalState?: MentalStateType` optional fields on
  `LearningResource` entity
- `findByMentalState()` method added to `ILearningResourceRepository`
- `mentalState` filter support in `getResourcesByFilter` use case with AND logic
- TypeORM entity columns: `imageUrl varchar(2048)` and `mentalState varchar(20)`
  (nullable, no default)
- Database migration `Migration1774968984426`
- `AddResourceDto`, `UpdateResourceDto`, `GetResourcesFilterDto` updated with
  optional `imageUrl` and `mentalState` fields
- Seed script updated with random `imageUrl` and `mentalState` data

#### Backend — User Module Foundation (PR #43)

- `user/` module with Clean Architecture layers: `domain/`, `application/`,
  `infrastructure/`
- `User` entity with `id`, `email`, `name`, `status`, `createdAt`, `updatedAt`,
  and email verification token fields
- `IUserRepository` abstract class with CRUD contracts
- `registerUser` use case with email validation, password hashing, token
  generation, and email verification workflow
- `EmailAlreadyExistsError` domain error
- `EmailService` interface and `EmailServiceImpl` via nodemailer (SMTP)
- Email templates for registration and verification
- `MockedEmailService` and `MockUserRepository` for isolated unit testing
- ADR-0010 documenting auth integration within the user module
- Workspace and TypeScript path alias integration (`@user/domain`,
  `@user/application`)

#### Frontend — Dashboard & Shell Layout (PR #45)

- `ShellLayoutComponent` in `core/layout/` — responsive header and sidebar
  (desktop collapsible, mobile slide-in drawer with backdrop), theme toggle,
  `isPlatformBrowser` guard for SSR safety
- `DashboardComponent` — orchestrator with `selectedEnergy` and
  `selectedMentalState` signals, generation-counter guard to prevent stale
  filter responses
- `SystemCheckComponent` — energy selector (Low / Med / High) with battery
  SVG icons and mental state chip selector; `duration-300` transitions
- `IdealMatchComponent` — displays first matching resource from API with
  hardcoded fallback map per energy level
- `FocusPulseComponent` — weekly efficiency bar chart and energy flow bar
  (hardcoded — pending session tracking)
- `PendingTasksComponent` — task list with icon variants (hardcoded — pending
  task module)
- `ResourceLibraryService` — `providedIn: 'root'` service persisting
  `savedIds` (Set) and `recentIds` (last 10) in `localStorage` with
  `isPlatformBrowser` SSR guard
- Resource Library (HomeComponent) — thumbnail cards with `imageUrl` support
  and type-based SVG placeholder icons, ALL / SAVED / RECENT tabs,
  client-side search bar, mental state filter, Architect's Pulse stats widget
- `imageUrl` field added to guided form step 1
- `mentalState` chip selector added to guided form step 2 (deselectable)
- `MentalStateType` union type and `imageUrl` / `mentalState` fields added to
  `LearningResource` frontend model and `LearningResourceFilter`
- `learning-resource.dto.ts` extended with `imageUrl` and `mentalState` fields
- `LearningResourceHttpRepository` sends `mentalState` query param and maps
  both new fields in `toDomain` with type-safe `parseMentalState` guard

### Changed

- Dashboard is now the default route (`/` redirects to `/dashboard`)
- `HomeComponent` accessible at `/resources` (previously `/`)
- Add resource pages (`/add`, `/add/guided`, etc.) outside the shell layout
- All add-resource pages aligned to dark palette (`slate-950`)
- `AddResourceHubComponent` redesigned as "Creation Hub" with SVG icons per
  method variant and "Initialize →" pill CTA
- `GuidedFormComponent` redirect on success changed from `/` to `/dashboard`
- `UrlImportComponent` renamed to "URL Scrape"
- `FileImportComponent` renamed to "Import Externals"

### Fixed

- `ShellLayoutComponent`: `window.innerWidth` access deferred to `ngOnInit`
  with `isPlatformBrowser` guard — prevents `ReferenceError` in non-browser
  contexts (PR #45)
- `DashboardComponent`: generation-counter pattern prevents stale filter
  responses from overwriting newer selections (PR #45)
- `ResourceLibraryService`: `localStorage` access guarded with
  `isPlatformBrowser` (PR #45)
- `mock-user-repository.ts`: `findIndex` predicate self-comparison bug fixed;
  `reset`/`clear` now mutate the same array reference (PR #43)
- `register.spec.ts`: import path changed from `dist/` artifact to source
  module (PR #43)
- `EmailServiceImpl`: `verificationLink` field name aligned between template
  and use case payload (PR #43)
- nodemailer updated to v8.0.4 (PR #43)

## [0.4.0] - 2026-03-29

### Angular Frontend Foundation

This release introduces the first usable UI for managing learning resources
from the browser, built with Angular 21, standalone components, Signals,
and Tailwind CSS v4.

### Added

#### Frontend Application (`apps/web`)

- Angular 21 project setup inside `apps/web/` with Clean Architecture structure
- Tailwind CSS v4 with custom design tokens (`--color-accent`, `--color-ink`,
  `--color-ink-muted`, `--color-accent-soft`)
- Inter font with antialiasing
- Dark mode via native Tailwind v4 `dark:` prefixes and `@custom-variant`
- `ThemeService` with system preference detection and `localStorage` persistence,
  guarded against non-browser environments
- `ToastService` and `ToastComponent` with accessible live region and dismiss button
- `ApiConfig` centralized in `core/config`
- Path aliases (`@core/*`, `@shared/*`, `@features/*`) in `tsconfig.json`

#### Feature: Learning Resource

**Domain:**

- `LearningResource` model with `DifficultyLevel`, `EnergyLevel`, `ResourceStatus`
- `LearningResourceFilter` interface
- `LearningResourceRepository` abstract class (injectable token)
- `Topic` and `ResourceType` domain models and repository contracts

**Infrastructure:**

- `LearningResourceHttpRepository` — GET all, GET by filter, GET by id, POST
- `TopicHttpRepository` — GET all topics
- `ResourceTypeHttpRepository` — GET all resource types
- DTOs and mappers with strict enum validation before domain cast
- Filter values mapped to API enum format before sending
- Date parsing with fail-fast validation

**Application:**

- `LearningResourceService` — signals-based state, `loadAll`, `loadByFilter`,
  `addResource`
- `TopicService` — signals-based state, `loadAll`
- `ResourceTypeService` — signals-based state, `loadAll`

**Presentation:**

- Lazy loaded routing per feature with subroutes for each creation method
- `HomeComponent` — resource list with grid/list toggle, filters by difficulty,
  energy and status, dark mode, empty state with CTA, Notion-style colored badges
- `AddResourceHubComponent` — entry point at `/add` with method selector
- `GuidedFormComponent` — 2-step wizard at `/add/guided` with topic pills,
  visual difficulty/energy selector cards, skeleton loading, toast on success
- Placeholder pages for `/add/url`, `/add/voice`, `/add/import` (coming soon)

#### Backend additions

- `TopicController` — `GET /api/v1/topics`
- `ResourceTypeController` — `GET /api/v1/resource-types`
- `getTopics` use case with full test coverage
- `getResourceTypes` use case with full test coverage
- CORS origin configurable via `CORS_ORIGIN` environment variable

### Changed

- `getResourcesByFilter` now applies AND logic when combining multiple filters,
  loading all resources and filtering in-memory
- `getResourcesByFilter` returns empty array instead of all resources when
  filter validation fails
- URL validation in `AddResourceDto` relaxed to accept standard `http/https` URLs
- Empty string `url` normalized to `undefined` before `@IsUrl` validation

### Fixed

- `topicIds` sent as repeated query params instead of comma-separated string
- `resourceTypeId` used correctly instead of `typeId` in filter requests
- `clearFilters` now awaits `loadAll()` to prevent race conditions
- Stray `>` character removed from resource URL link in home template
- `rel="noopener noreferrer"` added to all external links
- View toggle buttons now expose `aria-label` and `aria-pressed` state
- Toast dismiss button labeled with `aria-label` for screen readers
- Toast container exposes `role="status"` and `aria-live="polite"`
- Unavailable method cards in hub disabled at control level with `aria-disabled`
- `estimatedDuration` aligned as required in DTO matching domain contract
- Date parsing in `toDomain` mapper fails fast on invalid date strings
- `app.spec.ts` updated to match router-outlet based template

## [0.3.0] - 2026-03-18

### Database & Infrastructure Release

This release migrates the persistence layer from the temporary JSON-based storage
to a production-grade PostgreSQL database using TypeORM, and introduces the Docker
infrastructure for local development.

### Added

#### Database Infrastructure

- `docker-compose.yml` with PostgreSQL service configuration
- `apps/api/.env.example` with all required environment variables
- `AppDataSource` configuration (`data-source.ts`) for TypeORM CLI migrations,
  independent from the NestJS module
- `DatabaseModule` — global NestJS module encapsulating the TypeORM connection
- Initial schema migration covering all entities
  (`1773704888428-migration.ts`)

#### TypeORM Entities (`learning-resource/infrastructure`)

- `LearningResourceEntity` — ORM mapping for `LearningResource`
- `ResourceTypeEntity` — ORM mapping for `ResourceType`
- `TopicEntity` — ORM mapping for `Topic`

#### TypeORM Repositories (`learning-resource/infrastructure`)

- `TypeOrmLearningResourceRepository` — production implementation of
  `ILearningResourceRepository`
- `TypeOrmResourceTypeRepository` — production implementation of
  `IResourceTypeRepository`
- `TypeOrmTopicRepository` — production implementation of `ITopicRepository`

### Changed

- `LearningResourceModule` now injects TypeORM repositories via DI
- `AppModule` imports `DatabaseModule`
- `seed` script updated to execute from TypeScript source
- `@nestjs/config` moved from `devDependencies` to `dependencies`

### Removed

- `JsonLearningResourceRepository` and all JSON-based storage adapters
- `JsonStorage<T>` file-based storage utility
- All JSON data files used for temporary persistence

### Fixed

- `resourceTypeId` column type aligned with migration (`uuid` instead of default `varchar`)
- `logger-middleware` now logs `req.path` instead of `req.originalUrl` to avoid
  leaking query parameters (tokens, emails) into logs
- `TypeOrmLearningResourceRepository.update()` guards against empty `updateData`
  to prevent invalid SQL when patch only carries `topicIds`
- `TypeOrmLearningResourceRepository.update()` explicitly maps `url`/`notes`
  `undefined` values to `NULL` so optional fields can be cleared in the database
- `TypeOrmTopicRepository` — removed unused `findByIds` method that was missing
  from the `ITopicRepository` contract
- `DatabaseModule` uses `getOrThrow()` and explicit `parseInt` for `DB_PORT`
  to fail fast on missing or non-numeric environment variables

---

## [0.2.0] - 2026-03-13

### 🚀 API Foundation Release

This release introduces the NestJS REST API layer with JSON-based storage,
full error handling infrastructure, and integration-tested endpoints for
the Learning Resource module.

### Added

#### 🌐 REST API (NestJS)

- `LearningResourceController` with 9 endpoints:
  - `POST /api/v1/learning-resources`
  - `GET /api/v1/learning-resources`
  - `GET /api/v1/learning-resources/filter`
  - `GET /api/v1/learning-resources/:id`
  - `PATCH /api/v1/learning-resources/:id`
  - `DELETE /api/v1/learning-resources/:id`
  - `PATCH /api/v1/learning-resources/:id/difficulty`
  - `PATCH /api/v1/learning-resources/:id/energy`
  - `PATCH /api/v1/learning-resources/:id/status`
- `ValidationPipe` with whitelist and transform
- `GlobalExceptionFilter` for unhandled errors
- API versioning via `/api/v1/` prefix

#### 🗄️ Infrastructure Layer

- `JsonStorage<T>` generic file-based storage adapter
- `JsonLearningResourceRepository`
- `JsonResourceTypeRepository`
- `JsonTopicRepository`
- Seed script (`yarn seed`) with sample data

#### 🛡️ Error Handling

- `toHttpException()` maps domain errors to HTTP status codes
- `GlobalExceptionFilter` catches all unhandled exceptions
- Domain error → HTTP response flow fully integrated

#### 🧪 Tests

- 31 integration tests for `LearningResourceController`
- 2 tests for `GlobalExceptionFilter`
- Full test setup with `overrideProvider`, `ValidationPipe`, and filter

#### 📖 ADRs

- ADR-0001 through ADR-0009 documenting architectural decisions
  made across v0.1.0 and v0.2.0 development

### Fixed

- `tsconfig` dual-path strategy for monorepo type-checking
- `tsx` runtime for ESM path alias resolution

---

## [0.1.0] - 2025-01-22

### 🎉 Foundation Release - Core Architecture Complete

This release establishes the complete architectural foundation of EAP-Ecosystem, implementing Clean Architecture, Hexagonal Architecture, and Module-Based Architecture principles with a fully functional domain and application layer.

### Added

#### 📦 Project Infrastructure

- Yarn 4.9.2 workspaces monorepo setup
- TypeScript 5.9.3 strict configuration
- Vitest 4.0 testing framework with >90% coverage
- ESM module system throughout
- Comprehensive tsconfig.json with path mappings
- Pre-PR validation script (`yarn pre-pr`)

#### 🏗️ Shared Libraries

**domain-lib** - Core Domain Utilities:

- **Entities**:
  - Base `Entity` interface with UUID type
  - `TimestampedEntity` interface for audit fields
  - `Person` entity interface for user data
- **Types**:
  - `UUID` branded type for type safety
  - `Result<T, E>` type for error handling
  - Generic validation types

- **Errors**:
  - `BaseError` abstract class with status codes
  - `InvalidDataError` (400) for validation failures
  - `NotFoundError` (404) for missing resources
  - `UnauthorizedError` (401) for auth failures
  - `UnexpectedError` (500) for system errors
  - Error type guards (`isError`, `isErrorResult`)

- **Services**:
  - `CryptoService` interface (Port) for hashing and UUID generation
  - Mock implementations for testing

- **Validation System** (Complete):
  - **Field Validators**:
    - `stringField` / `optionalString`: String validation with trim, length, pattern
    - `numberField` / `optionalNumber`: Number validation with range, integer, positive
    - `booleanField` / `optionalBoolean`: Boolean type validation
    - `dateField` / `optionalDate`: Date validation with range, parsing
    - `enumField` / `optionalEnum`: Enum validation with normalization
    - `arrayField` / `optionalArray`: Array validation with item validators
    - `objectField` / `optionalObject`: Nested object validation
    - `uuidField` / `optionalUUID`: UUID format validation
    - `urlField`: URL format validation
    - `emailField`: Email validation with normalization
  - **Schema Creation**:
    - `createValidationSchema<T>`: Type-safe schema builder
    - `ValidationSchemaMap<T>`: Field validator mapping
    - `FieldValidationResult<T>`: Validation result type
  - **Error Handling**:
    - `ValidationError`: Detailed field-level errors
    - Composable validators for complex types

- **Utilities**:
  - `ms()`: Promise-based delay utility
  - `sanitizeString()`: String normalization

**infrastructure-lib** - Shared Implementations:

- `CryptoServiceImpl`: Production-ready crypto service
  - bcrypt password hashing (10 rounds)
  - UUID v4 generation
  - Secure random token generation (32 bytes hex)

#### 📚 Learning Resource Module

**Domain Layer** (`learning-resource/domain`) - ✅ Complete:

- **Entities**:
  - `LearningResource`: Rich learning content entity
    - Core fields: title, URL, notes
    - Categorization: topics, resource type
    - Difficulty levels: Low, Medium, High
    - Energy levels: Low, Medium, High
    - Status: Pending, In Progress, Completed
    - Duration tracking with estimation flag
    - Last viewed timestamp
    - Audit timestamps (created/updated)
  - `ResourceType`: Content type categorization
    - Code and display name
    - Active/inactive flag
  - `Topic`: Subject categorization
    - Name and color for UI

- **Repository Ports** (Hexagonal Architecture):
  - `ILearningResourceRepository`:
    - CRUD operations (save, update, delete, findById, findAll)
    - Advanced queries:
      - `findByTopicIds`: OR logic for multiple topics
      - `findByDifficulty`: Filter by difficulty level
      - `findByEnergyLevel`: Filter by required energy
      - `findByStatus`: Filter by completion status
      - `findByResourceTypeId`: Filter by content type
  - `IResourceTypeRepository`: Type management
  - `ITopicRepository`: Topic management

**Application Layer** (`learning-resource/application`) - ✅ Complete:

- **Use Cases** - All fully tested:
  1. **Resource Management**:
     - `addResource`: Create with validation and auto-suggest
       - Validates all fields using validation schema
       - Auto-suggests energy level (difficulty + duration heuristic)
       - Ensures topics and resource types exist
       - Trims string inputs automatically
       - Marks duration as estimated by default
     - `updateResource`: Partial updates with validation
       - Validates only provided fields
       - Supports updating: title, URL, typeId, topicIds, duration, notes
       - Validates entity references exist
       - Updates timestamp automatically
       - Allows clearing optional fields (URL, notes)
     - `deleteResource`: Safe deletion with checks
       - Validates UUID format
       - Checks resource exists before deletion
     - `getResourceById`: Single resource retrieval
       - Returns formatted response model
       - 404 if not found
     - `getResourcesByFilter`: Advanced filtering
       - Supports multiple filter combinations:
         - Topics (OR logic)
         - Difficulty level
         - Energy level
         - Status
         - Resource type
       - Returns all resources if no filters
       - Graceful handling of invalid filters
     - `listFormattedResourcesLearning`: Get formatted list
       - Returns essential fields only
       - Optimized for UI display

  2. **Toggle Operations** (Quick Updates):
     - `toggleResourceDifficulty`: Change difficulty
     - `toggleResourceEnergy`: Change energy level
     - `toggleResourceStatus`: Update status
     - All validate enum values
     - All update timestamps

- **Validation Schemas**:
  - `addResourceSchema`: Complete validation for creation
    - Required: title, resourceTypeId, topicIds (min 1), difficulty, estimatedDurationMinutes
    - Optional: url, energyLevel, status, notes
    - Constraints: title ≤500 chars, notes ≤5000 chars, URL format, positive duration
  - `updateResourceSchema`: Flexible partial updates
  - `deleteResourceSchema`: UUID validation
  - `getResourceByIdSchema`: UUID validation
  - `getResourcesSchema`: Filter validation with nested object
  - Toggle schemas: ID + enum validation

- **Utilities**:
  - `calculateEnergyLevel(difficulty, duration)`: Smart energy suggestion
    - HIGH: difficulty=HIGH OR duration>120min
    - MEDIUM: difficulty=MEDIUM OR duration>60min
    - LOW: otherwise

- **Errors**:
  - `LearningResourceNotFoundError`: 404 status code

- **Testing Mocks** - Complete test infrastructure:
  - `mockLearningResourceRepository`: Full in-memory implementation
    - All repository operations
    - Reset/clear utilities
    - Count helper
  - `mockResourceTypeRepository`: In-memory type storage
  - `mockTopicRepository`: In-memory topic storage

#### 🧪 Comprehensive Testing

**Test Coverage Statistics**:

- Domain lib: >85% coverage
- Application layer: >95% coverage
- Total test suites: 15+
- Total tests: 150+

**Test Categories**:

1. **Unit Tests** - Use case logic:
   - Happy path scenarios
   - Error scenarios
   - Edge cases (empty, whitespace, boundaries)
   - Validation failures
   - Entity existence checks
   - Auto-suggest logic
   - Timestamp updates
   - Field trimming and normalization

2. **Validation Tests** - Field validators:
   - Required/optional behavior
   - Type checking
   - Length constraints
   - Pattern matching
   - Range validation
   - Enum validation
   - Nested object validation
   - Array validation with item validators
   - Edge cases (empty arrays, null values, special chars)

3. **Integration Tests** - Cross-layer:
   - Use case + repository interaction
   - Validation + use case flow
   - Error propagation

**Test Quality**:

- Arrange-Act-Assert pattern
- Descriptive test names
- beforeEach setup for isolation
- No test interdependencies
- Fast execution (<5s total)

#### 📖 Documentation

- **README.md**:
  - Complete project overview
  - Problem statement and solution
  - Architecture principles
  - Getting started guide
  - Technology stack
  - Detailed roadmap

- **ARCHITECTURE.md**:
  - Architectural principles (SOLID, Clean Code, DDD)
  - Pattern explanations (Clean, Hexagonal, Module-Based)
  - Layer responsibilities
  - Module organization
  - Dependency rules
  - Design decisions with rationale
  - Code examples

- **CHANGELOG.md**:
  - Detailed version history
  - Feature documentation
  - Future roadmap

### Architecture Highlights

**Key Decisions**:

1. **Functional Use Cases**: Functions over classes
   - Simpler testing
   - Explicit dependencies
   - No hidden state
   - Easier composition
   - Better tree-shaking

2. **Errors as Values**: Return errors, don't throw
   - Explicit error handling
   - Type-safe error handling
   - No hidden control flow
   - Clear error paths

3. **Dependency Injection**: Explicit dependencies
   - High testability
   - Easy to swap implementations
   - Clear contracts
   - No magic

4. **Hexagonal Architecture**: Domain isolation
   - Technology-independent core
   - Ports (interfaces) define contracts
   - Adapters (implementations) can be swapped
   - Clear boundaries

5. **Module-Based Organization**: Each module is a hexagon
   - High cohesion within modules
   - Low coupling between modules
   - Independent evolution
   - Future microservices ready

**Project Structure**:

```

EAP-Ecosystem/
├── shared/
│ ├── domain-lib/ ✅ Complete (v0.1.0)
│ │ ├── entities/
│ │ ├── errors/
│ │ ├── services/
│ │ ├── types/
│ │ ├── utils/
│ │ └── validations/ ✅ Comprehensive
│ └── infrastructure-lib/ ✅ Complete (v0.1.0)
│ └── services/
├── learning-resource/
│ ├── domain/ ✅ Complete (v0.1.0)
│ │ ├── entities/
│ │ └── repositories/
│ ├── application/ ✅ Complete (v0.1.0)
│ │ ├── use-cases/
│ │ ├── errors/
│ │ ├── mocks/
│ │ └── utils/
│ └── infrastructure/ 📅 Planned (v0.2.0)
├── user/ 📅 Planned (v0.5.0)
├── recommendation/ 📅 Planned (v0.5.0)
└── api/ 📅 Planned (v0.2.0)

```

### Development Experience

- **Type Safety**: 100% TypeScript with strict mode enabled
- **Fast Tests**: Vitest with instant feedback (<5s)
- **Monorepo Benefits**: Easy code sharing across modules
- **Clean Imports**: Path mappings (@learning-resource/\*, domain-lib)
- **Modern Stack**: ESM, latest TypeScript features
- **DX Tools**:
  - `yarn test`: Run all tests
  - `yarn build`: Build all packages
  - `yarn pre-pr`: Full validation before PR

### Performance

- Test execution: <5 seconds for 150+ tests
- Build time: <10 seconds for all packages
- Type checking: <3 seconds

### Known Limitations (by design for v0.1.0)

- ✅ No persistence layer (in-memory repositories only)
- ✅ No API layer (pure domain + application)
- ✅ No authentication (not needed yet)
- ✅ No frontend (backend-first approach)
- ✅ No external integrations (core first)

These are intentional omissions for v0.1.0 to focus on solid foundations.

### Migration Notes

This release is the foundation. No migrations needed.

### Contributors

- Thiago Delgado (@ThiagoDelgado-D) - Architecture, Implementation, Documentation

---

```

```
