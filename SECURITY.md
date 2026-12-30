# Security Policy

Cauce keeps a learner's study data on their own computer, in an encrypted database whose key lives in the operating system's keystore, and updates itself from this repository's releases. A weakness in any of that matters, so please report it privately rather than in a public issue.

## Supported versions

Only the latest release gets security fixes. An installed Cauce checks for updates on its own, so a fix reaches learners as a new release.

| Version | Supported |
| ------- | --------- |
| 1.x     | Yes       |
| < 1.0   | No        |

## Reporting a vulnerability

Open a private report at <https://github.com/ThiagoDelgado-D/EAP-Ecosystem/security/advisories/new>. Only the maintainer sees it.

A useful report says:

- which Cauce version and operating system it affects;
- what an attacker can do, and what they need first (access to the computer, a crafted file, a network position);
- the steps to reproduce it, or a proof of concept.

You'll get an answer in the report itself. Once a fix is released, the advisory is published with credit to you, unless you'd rather stay anonymous.

## What's in scope

- The desktop app: the shell, the window and its bridge to the shell, the local API, the database and its key, the recovery key, backups and restoring.
- Updates and installers: how releases are built, published and checked before installing.
- The API and the web client when hosted.

How the desktop app covers Electron's security recommendations and the OWASP Top 10 is in the [desktop security checklist](docs/security/desktop-checklist.md). Installers aren't code-signed yet; that is known and tracked, and isn't a vulnerability on its own.
