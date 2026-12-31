<p align="center">
  <img src="apps/web/public/favicon.svg" alt="" width="88" height="88" />
</p>

<h1 align="center">Cauce</h1>

<p align="center">
  <strong>Know what to study next, with the time and energy you have right now.</strong>
</p>

<p align="center">
  A study companion for anyone studying on their own, for a degree, a course or a new skill.<br />
  It runs on your computer, keeps your data encrypted and needs no account.
</p>

<p align="center">
  <a href="https://github.com/ThiagoDelgado-D/EAP-Ecosystem/releases/latest"><img alt="Download for Windows and Linux" src="https://img.shields.io/badge/Download-Windows_%7C_Linux-2f6f4f?style=for-the-badge" /></a>
</p>

<p align="center">
  <a href="https://github.com/ThiagoDelgado-D/EAP-Ecosystem/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/ThiagoDelgado-D/EAP-Ecosystem?label=release" /></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue.svg" /></a>
  <a href="https://github.com/ThiagoDelgado-D/EAP-Ecosystem/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/ThiagoDelgado-D/EAP-Ecosystem.svg" /></a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dashboard-dark.webp" />
  <img alt="Cauce's dashboard: it suggests an interactive Git course because it matches a medium energy, fits a 45-minute window and is the next step in a learning path, with three second choices and the energy, time and mental state it was calibrated with" src="docs/images/dashboard-light.webp" />
</picture>

---

## How it works

Bookmarks pile up, courses get forgotten, and when you finally have twenty free minutes you don't know what to pick up. Cauce keeps everything you want to study in one place and tells you what fits the moment.

1. **Save what you want to study.** Courses, videos, articles, books and podcasts, from a link, by voice, from a file or with a form. Each one says how long it takes, how hard it is and what kind of attention it needs.
2. **Say how you are.** How much time you have, how much energy, and whether you're up for deep focus, a light read or a quick review.
3. **Start on what fits.** Cauce suggests one thing, says why it chose it, and starts a focus session on it. If it isn't for today, it offers the next best.

When you first open it, Cauce asks what you're here for and how you like to study, and turns on only what helps: the recommendations, learning paths and the focus timer are each optional.

## What's inside

**A library with real costs.** Every resource carries its time, difficulty, energy and the mental state it asks for, and every badge changes with a click. Search, filter by any of them, and see where your attention is going by topic.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/library-dark.webp" />
  <img alt="The library: resources as cards with their type, time, difficulty, energy and status, with filters above them" src="docs/images/library-light.webp" />
</picture>

**Learning paths.** Put resources in order, or lay them out as a graph when a topic branches. Each step tracks its progress, and the path's next step is what Cauce suggests when it fits.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/learning-path-dark.webp" />
  <img alt="A learning path, Web development from zero: five steps in order, the first done, the second in progress and the last still without a resource" src="docs/images/learning-path-light.webp" />
</picture>

**Focus sessions tied to what you study.** A Pomodoro timer that knows which resource or step you're working on, so the time you put in lands where it belongs. Pause, extend, switch what you're on mid-session, and look back at your week.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/pomodoro-dark.webp" />
  <img alt="A running 50-minute focus session on the Version control with Git step, with the session's intention beside it" src="docs/images/pomodoro-light.webp" />
</picture>

And a command palette (Ctrl/⌘ K) to jump to any resource, path or action.

## Your data stays yours

- **On your computer, encrypted.** Cauce is an app, not a website. Your data lives in an encrypted database on this computer, and its key is kept by the operating system's keystore.
- **A 12-word recovery key.** Written down once, it opens your data on a new computer or after a reinstall. No one can recover it for you, Cauce included.
- **Backups you can count on.** Cauce keeps verified backups on its own, and can copy them to a second folder you choose, such as one your cloud drive syncs. On a new computer, you can bring your data back from them.
- **No account.** There is nothing to sign up for.

## Download and install

Download the installer for your system from the [latest release](https://github.com/ThiagoDelgado-D/EAP-Ecosystem/releases/latest). Cauce checks for updates on its own, downloads a new version in the background and installs it when you close the app.

**Windows.** Run `Cauce-Setup-<version>.exe`. It installs for your user only, without administrator rights. The installer isn't signed yet, so Windows may show "Windows protected your PC": choose **More info**, then **Run anyway**.

**Linux.** Download the `.AppImage`, make it executable and open it:

```bash
chmod +x Cauce.AppImage
./Cauce.AppImage
```

**macOS.** Not available yet.

## Where it stands

Cauce is on version 1.0.1. 1.0.0 was its first release as a desktop app, and 1.0.1 brought the first fixes found by using it, along with quieter updates from here on. What changed is in the [changelog](CHANGELOG.md), with what Cauce doesn't do yet under Known Limitations, and what comes next is in the [roadmap](https://github.com/ThiagoDelgado-D/EAP-Ecosystem/wiki).

---

## How it's built

Cauce is built by one person, in the open, and every decision that shapes it is written down before the code that follows it.

**Decisions first.** The repository holds [34 architecture decision records](docs/adr/), each with the context, the options that were weighed and why one won. When a decision stops holding, it gets a dated revision that says what it assumed and what changed, instead of being rewritten.

**From a hosted web app to an app on your computer.** Cauce began as a web app with a server, a PostgreSQL database and sign-in by email. For 1.0.0 it became something a person who isn't technical can download and open, with no server to set up. That reversed an earlier choice: the desktop shell was going to be Tauri, but once the app had to carry its own API, both shells were built and measured on Windows, and Electron opened in 1.5 seconds against 9 ([ADR-0018](docs/adr/0018-desktop-client-strategy.md)). The same API now runs on an encrypted SQLite database on the desktop and on PostgreSQL when hosted ([ADR-0034](docs/adr/0034-database-engine-per-deployment.md)), and backups and restoring are designed around a learner who has never heard of a database file ([ADR-0035](docs/adr/0035-desktop-backups-and-restore.md)).

**Security reviewed before release.** The desktop app is checked against Electron's security recommendations and the OWASP Top 10, item by item, each one marked as covered or tied to the issue that covers it ([checklist](docs/security/desktop-checklist.md)). Before 1.0.0 that brought a sandboxed window, a closed bridge between the window and the shell, a content security policy, an API that listens only on the computer itself, and logs that no longer record request bodies or sign-in codes.

**Tested at every level.** About 3,000 tests across the domain, the use cases, the API, the web client and the desktop shell, plus a smoke test that starts the real app on Windows and Linux in CI: a first launch, a restore, an abrupt close, a missing key, a damaged database and, on Linux, a keystore that is missing or never unlocks.

**Modules with boundaries.** Each area (learning resources, Pomodoro, recommendations, users) is split into domain, application and infrastructure, and a check fails the build when one module reaches into another's internals. [ARCHITECTURE.md](ARCHITECTURE.md) maps the modules, and [docs/architecture](docs/architecture/) explains each mechanism that crosses them.

### For developers

- [Development](docs/development.md): run, test and build from a checkout, the tech stack and the project structure
- [API](docs/api.md): every endpoint
- [Architecture](ARCHITECTURE.md) and [the decision records](docs/adr/)
- [Contributing](CONTRIBUTING.md)

EAP-Ecosystem is the repository's technical name, used across packages and code; the product ships as Cauce ([ADR-0028](docs/adr/0028-product-name-and-technical-name.md)).

## License

MIT, see [LICENSE](LICENSE).
