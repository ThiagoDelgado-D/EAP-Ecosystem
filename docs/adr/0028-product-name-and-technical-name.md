# ADR-0028: Cauce as the Product Name, EAP as the Technical Name

**Date:** 2026-10-07

## Status

Accepted. Revised 2027-01-01: Cauce becomes the only name, and EAP is
retired. See the revision at the end of this document.

## Context

The project has carried one name since its first commit: EAP, short for
"Ecosistema de Aprendizaje Personal". That name lives in two very
different places. On one side is everything a learner reads: the tab
title, the sidebar wordmark, the sign-in and onboarding screens, Settings
copy, the subject and body of every email, the metadata a shared link
shows. On the other is everything only the codebase sees: the repository,
the workspace packages, the database and its user, environment variables,
constants such as `EAP_EMAIL_DECLARATIONS`, the browser storage keys
`eap:resource-list-params` and `eap-theme`, and the ADR and CHANGELOG
history that refers to the project by that name.

The product now has a name meant for people rather than for the codebase:
**Cauce**, the bed a river runs through. The tool channels whatever energy
the learner has toward what fits it, and learning follows its course from
there. It comes with a symbol, a circle crossed by a river, and a
wordmark.

A rename can reach as far as either side. Carrying it into the technical
side means touching imports, migrations, environment configuration and
deployment names, with no change a learner would ever notice. Leaving the
user-facing side as EAP keeps an acronym that explains nothing to someone
who doesn't already know what it stands for. The question is where the
line between the two names sits, and what happens to the copy that
currently uses "Ecosystem" as if it were the product's name.

## Decision

### Two names, split by audience

**Cauce** is the product name: everything a learner reads, sees or
receives. **EAP** stays the technical name: everything only the codebase,
its tooling and its contributors see. Neither name leaks into the other's
side.

| Product name: Cauce                                    | Technical name: EAP                               |
| ------------------------------------------------------ | ------------------------------------------------- |
| Tab titles, `<title>`, description and Open Graph tags | Repository and workspace package names            |
| Sidebar, sign-in and onboarding wordmark               | Database name and user, environment variables     |
| Favicon, web app manifest, link preview image          | Code identifiers (`EAP_EMAIL_DECLARATIONS`, etc.) |
| Copy that names the product (Settings, onboarding)     | Browser storage keys (`eap:*`, `eap-theme`)       |
| Email subject, body, wordmark and footer               | Container image names                             |
| API documentation title, once it exists                | ADR, CHANGELOG and wiki history                   |

Browser storage keys stay on the technical side even though they live in
the learner's browser. They are never displayed, and renaming them would
either reset each learner's saved theme and library filters once or
require a read-old-write-new migration to carry them over, for no visible
change.

### Wordmark and descriptor

- Inside the app, the wordmark is **cauce**, lowercase.
- Outside the app (a future landing page, emails, link previews), it is
  **cauce.study**: the domain carries the context the word alone doesn't.
  The domain is available, and registering it belongs to deploy
  preparation. The in-app wordmark doesn't depend on it.
- Next to the wordmark, a descriptor states what the product is:
  **personal learning ecosystem**. It is written in English like the rest
  of the interface, and gets its Spanish form through internationalization
  rather than as a hard-coded exception. It also keeps the origin of the
  EAP acronym visible to anyone who meets it in the codebase.
- In running prose the name is capitalized: "Cauce".

### Copy describes actions, not the brand

Copy that currently uses "Ecosystem" as a stand-in for the product name
("Add to Ecosystem →", "discovery across the EAP Ecosystem", "EAP is an
ecosystem of blocks") is rewritten to say what happens rather than name
the product: "Add to library →", "discovery across your library". The
brand appears where a name belongs (wordmark, titles, emails, onboarding),
not on individual buttons. Where a sentence genuinely refers to the
product, it says Cauce.

### One source for the product name per app

Each app reads the product name from a single constant instead of
repeating the literal. The web app already does this for tab titles
(`APP_NAME`); the same constant feeds the wordmark and metadata. The API
passes the name to its email templates as a variable instead of writing
it into each subject and template. A future change to the name, or to the
external wordmark, touches one place per app.

## Consequences

### Positive

- The rename touches only what a learner can see: no migrations, no
  package or import churn, no configuration changes for anyone running the
  project.
- Contributors and tooling keep one stable identifier across the whole
  history: existing ADRs, CHANGELOG entries, branch names and issues stay
  correct as written.
- Copy that describes actions instead of naming the brand survives any
  future rename unchanged.

### Negative

- Two names coexist, and a newcomer reading the code meets "EAP" while the
  product says "Cauce". The README and `ARCHITECTURE.md` state the
  relationship once, near the top, so it never has to be inferred.
- The boundary needs judgment for new cases. The rule is the one above: if
  a learner can read it, it says Cauce; if only the codebase can, it says
  EAP.

## Rejected Alternatives

- **Full rename, technical side included** — rejected. It means renaming
  packages, the database, environment variables and storage keys, with a
  migration for each, and gives a learner nothing they can see in return.
- **Keep EAP as the product name** — rejected. An acronym of a Spanish
  phrase explains nothing to someone meeting the product for the first
  time, and carries no image the symbol can build on.
- **Rename storage keys with a one-time migration** — rejected. The keys
  are never displayed, and the migration would be code written only to be
  removed later.
- **Use the brand in action copy ("Add to Cauce →")** — rejected. It ties
  every button to the current name and reads as branding where the learner
  only needs to know what the button does.

## Revision 2027-01-01 — One name: Cauce

**Status of this revision:** Accepted

### What prompted this revision

With 1.0 out as a desktop app, the repository became the product's public
home. The README is the page a learner lands on from a search or a shared
link, the download button points to its releases, and the installed app
checks those releases for updates. A review of how the repository is found
on GitHub showed that its name was the missing piece: searching GitHub for
"Cauce" doesn't find `EAP-Ecosystem`, because repository search weighs the
name most, and the repository's topics described its stack rather than what
the product does. The topics were rewritten the same day.

Moving only the repository would have left the split in place, with a
repository called Cauce holding a project that calls itself EAP. Measuring
what the technical side actually holds showed that the split protects far
less than this ADR expected, so the question became whether to keep it at
all.

### What the original decision assumed

It placed the repository on the technical side because in October 2026
only contributors reached it: the product was a web app behind a server,
and learners met it through its pages, never through GitHub. It rejected a
full rename on the expectation that the technical name ran through
packages, imports, the database, environment variables and storage keys,
each needing a migration, for nothing a learner would see. EAP was also the
project's only name until then, with Cauce newly arrived.

### Why it changed

ADR-0018's 2026-11-16 revision made the desktop app the main product and
published its installers on GitHub Releases, and its 2026-12-04 revision
made the app update itself from those releases. Since then a learner reads
the repository's name in the download link, on the release page and in
search results, and this ADR's own rule, that whatever a learner can read
says Cauce, puts the repository on the product side.

The rest of the technical side turned out to be small:

- No workspace package carries EAP. The packages are named after their
  area (`@learning-resource/domain`, `desktop-channel`, `web`), and only the
  root package is called `EAP-Ecosystem`.
- No environment variable carries EAP.
- The desktop app's database is already `cauce.db`, in a folder named
  Cauce. Only the development database, its user and its container keep
  `eap` names.
- In code, EAP survives in two email constants, a handful of CSS class and
  animation names, a colour seed and two browser storage keys.

With a footprint that small, a second name costs more than it saves: every
newcomer has to learn that two names mean one project, and every new
identifier has to pick a side. The project is also being treated as a
product from here on, and one name is part of that.

### New decision

#### Cauce is the only name

Cauce names the product and the project. The technical name EAP is
retired: the repository, the root package, code identifiers, CSS names,
the development database and its container all take `cauce`. The two-column
table of the original decision no longer applies, and the rule "if a
learner can read it, it says Cauce" becomes "everything says Cauce".

The wordmark, the `cauce.study` domain, the descriptor and the rule that
copy describes actions rather than the brand stand as written. The
descriptor, personal learning ecosystem, stays as a description of the
product, with no acronym behind it.

#### The repository is named `cauce`

The repository becomes `ThiagoDelgado-D/cauce`, lowercase like the in-app
wordmark.

GitHub redirects the old name's web and API addresses to the new one for as
long as no repository takes the old name again. Installed versions rely on
that: 1.0.0 and 1.0.1 carry `EAP-Ecosystem` in their update configuration,
and they reach the releases feed, the latest release and its update
manifests through the redirect. No repository under this account is ever
named `EAP-Ecosystem` again.

From the first release after the rename, the desktop app's publish
configuration names the new repository, so versions installed from then on
no longer depend on the redirect. Links a learner or a contributor follows
point to the new name: the README, the security policy and code of conduct,
the issue templates, the contributing guide and the landing page.

#### Storage keys move without losing anything

The theme and library filter keys take a `cauce` prefix. The first read
after the update looks for the new key, falls back to the old one, writes
the value under the new key and removes the old one, so no learner loses a
saved theme or filter. The fallback goes once the versions that wrote the
old keys are no longer supported.

#### The development database starts under new names

The example environment, the development container and its volume take
`cauce` names. Only contributors' local databases are affected, and the
development guide says how to keep an existing one or start from a new one.

#### History stays as written

ADRs, the CHANGELOG, past issues, pull requests, branch names and the
Evolution entries of the mechanism documents keep EAP where they used it.
They record what was true when they were written. Links inside them to the
old repository resolve through the redirect. "How it works today" in each
mechanism document, `ARCHITECTURE.md`, the README and the development guide
describe the present and say Cauce.

The copyright holder in `LICENSE` becomes the project's author rather than
a project name.

### Consequences of the revision

#### Positive

- One name everywhere, so no newcomer has to learn the split and no new
  identifier has to choose a side.
- Searching GitHub for the product finds its repository, and the download,
  release and clone links read Cauce.
- Learners keep their theme and library filters through the change.

#### Negative

- Versions 1.0.0 and 1.0.1 update through the redirect until they update
  past it. Each address the updater uses was checked on another Electron
  app's repository after it moved, and updating across the rename is
  checked at the first release after it.
- The storage fallback is code that exists only to be removed later, the
  cost the original decision rejected. It is kept small and has a date to
  go.
- The record reads EAP up to this revision and Cauce after it. A reader of
  an older ADR meets a name the code no longer uses, and this revision is
  where the two meet.

### Alternatives rejected in this revision

- **Rename only the repository and keep EAP in the code:** it keeps two
  names for a technical side that holds a handful of identifiers, and a
  repository called Cauce holding a project that calls itself EAP.
- **Keep `EAP-Ecosystem` and rely on the description and topics:** they
  help, but the name is what search ranks first and what a shared link
  shows.
- **Rename the storage keys and accept one reset:** simpler, but a learner
  who updates finds the theme back to the default and the library filters
  cleared, for a change they never asked for.
- **Rewrite EAP out of the history:** ADRs, the CHANGELOG and past pull
  requests would no longer say what was true when they were written.
- **Move the repository to an organization named after the product now:**
  `cauce-app` already belongs to someone else, and an organization is one
  more account to run for a project with one maintainer. GitHub redirects a
  transfer the same way it redirects a rename, so moving later stays open.
- **`cauce-study`, after the domain:** the domain carries the context the
  word lacks outside the app, as the original decision says, but on GitHub
  the description and topics carry it, and the repository matches the
  in-app wordmark.

## References

- ADR-0001: Monorepo with Yarn workspaces (package names)
- ADR-0020: Authentication architecture (sign-in emails)

Revision 2027-01-01 — what puts the repository in front of learners, and
what the rename touches:

- ADR-0018: Desktop client strategy — its 2026-11-16 revision publishes the
  installers on GitHub Releases, and its 2026-12-04 revision has the
  installed app update itself from them, through the repository's name
- ADR-0001: Monorepo with Yarn workspaces — the root package takes the new
  name, and the workspace packages, named after their areas, don't change
