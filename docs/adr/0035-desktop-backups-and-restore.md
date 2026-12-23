# ADR-0035: Desktop Backups and Restore

**Date:** 2026-12-18

## Status

Accepted

## Context

The desktop app keeps the learner's data in an encrypted SQLite database in the app's data folder (ADR-0034). The database key lives in the operating system keystore, and a recovery key the learner writes down can unwrap a copy of it (ADR-0020, 2026-11-17 revision). Neither protects the data itself: a dead disk, a reinstalled operating system or a corrupted file loses it. A failed update is a fourth risk, since the first launch of a new version migrates the database before the window opens and goes back to the previous version on its own when a migration fails (ADR-0018, 2026-12-04 revision).

ADR-0020's 2026-11-17 revision decided how backups and restoring work, as part of the desktop's local access. Planning the backups (#400) against the update path showed that a backup can only exist once the learner has chosen a folder during onboarding. An installation that went through its first launch before that step existed, or a learner who skipped it, has no folder. A folder on a cloud drive can also be missing when a backup is due, because the drive isn't mounted or its client isn't running. In both cases the first launch of a new version has nowhere to put the backup it takes before migrating, and a failed migration has nothing to restore.

```mermaid
%%{init: {'theme': 'dark'}}%%
sequenceDiagram
    participant S as Shell
    participant A as API, new version
    participant F as Chosen backup folder

    rect rgb(30, 30, 30)
        S->>A: Start after an update
        Note over A: Migrations are pending
        A->>F: Back up before migrating
        F--xA: No folder chosen, or the folder isn't there
        Note over A: Migrate with no backup, or refuse to start
    end
```

The same review showed that a backup's metadata (profile id, recovery key fingerprint, schema migration version and date) says what a copy is, but not why it was taken or on which computer. That context is what a learner needs to pick a copy when restoring. Written in the clear next to the encrypted database, a richer version of it would also tell anyone with access to the cloud folder how much the learner has recorded and when they last studied.

Backups are a subject of their own: they protect the data, not who may open it. This ADR takes over backups and restoring from ADR-0020, which keeps the keys and the recovery key, and records both the rules it carries over and what changes.

## Decision

### Backups go to the app's data folder by default

From the first launch, the API writes backups to a folder inside the app's data folder, with no step in onboarding. These copies cover a corrupted database and a failed migration. The backup taken before migrating always goes there.

### A second folder is optional and chosen from Settings

The learner can add a second folder from Settings, through the operating system's folder dialog the shell owns (ADR-0018, 2026-12-15 revision). The app suggests one synced to the cloud when it finds one (OneDrive, Google Drive). From then on every backup is written to both folders. The folder is a setting of this computer, kept by the shell and not in the database, so a database restored elsewhere never points at another computer's folder.

### A missing folder is reported, never created

If the second folder isn't there when a backup is due, the backup still goes to the data folder, the second folder is skipped, and Settings says so. The app never creates the folder itself, since a folder created where a cloud drive should be mounted wouldn't be synced.

### Each copy is consistent and verified

The API writes each backup with SQLite's online backup, with the database key set explicitly on the destination, to a temporary file in the target folder. Before renaming it into place it checks that the file header isn't plaintext SQLite, that the copy opens with the key and fails without it, and that `integrity_check` passes.

### Each backup carries its context in two layers

A backup holds the encrypted database, the wrapped key file and an envelope in two layers:

- **In the clear:** the format version, the profile id, the recovery key fingerprint, the schema migration version, the date, why the backup was taken (the daily copy, before migrating from one version to another, after a new recovery key, or by hand) and a checksum of the database copy. This is enough to list the copies, to tell a truncated one from a good one, and to refuse one from another profile or a newer version before the learner types anything.
- **Encrypted:** the app version and the operating system, a name the learner gives this computer, how much the copy holds (resources, focus sessions, learning paths) and the date of the last activity. These details are encrypted with a key derived from the database key through HKDF with its own label, so they can be read once the recovery key is typed during a restore.

### When backups are taken

- At most once a day while the app is open. A backup on close is a bonus, not something the design relies on, since Windows may not let the app finish when it shuts down.
- Before running pending migrations. On the desktop, connecting to the database no longer runs them by itself: when the API starts with migrations pending, it takes a backup first, with "before migrating" as its reason, and only then runs them.
- Right after a new recovery key is written, so the newest copy opens with the newest key.

### Retention, and never someone else's copies

Each folder keeps, on its own, the last 7 daily, 4 weekly and 3 monthly copies, so a silent problem can't replace every good copy within a week. The app only prunes backups that carry its own profile id.

### Settings shows the state, and the app reminds

Settings shows the date of the last verified backup in each folder. When the last one is older than a few days, or there is no second folder yet, the app shows a reminder like the one for an unconfirmed recovery key.

### Restoring

On first launch, if the app finds backups in the suggested cloud folder, restoring is offered before creating a profile; a fresh installation can also restore from any folder the learner points to. Restoring runs in a screen the shell owns, before the API has the database key (ADR-0018, 2026-12-15 revision).

A backup is treated as untrusted input: the app checks the checksum, the wrapped key file's authentication, the profile id and the schema version before using it. The app lists the copies from the clear layer; the learner types the recovery key, the app recovers the database key, shows each copy's details and warns when a copy was made on a computer with another name. The chosen copy's database key is stored in the new computer's keystore and the restored database is opened.

A backup from an older version is migrated after restoring, with a copy of the restored database kept first. A backup from a newer version than the app is refused with a message to update Cauce.

### What isn't supported

- Two computers using the same profile and the same backup folder: their copies diverge and sync tools create conflicting files. The supported way to move is to restore on the new computer and stop using the old one.
- Separate operating system users on one computer each have their own keystore, profile and backup folders; nothing is shared between them.

## Consequences

### Positive

- Every installation has backups from its first day, with nothing to set up.
- Going back after a failed update never depends on a folder the learner chose.
- A copy in a synced folder survives a dead disk, and a reinstalled or new computer gets the learner's data back with it and the recovery key.
- Copies are verified and retained in steps, so one bad day doesn't erase the good ones.
- Restoring becomes a choice with context: why each copy was taken, on which computer, and how much it holds.
- The cloud account holds nothing readable about the learner beyond when backups were taken and why.

### Negative

- Several copies of the database take space in the app's data folder.
- A learner who never adds a second folder loses the copies along with the disk, and only the reminder pushes them to add one.
- Another key is derived from the database key, and a restore needs it to show the details.
- The clear layer still shows when backups were taken and when the app was updated.
- Backups, restoring and the backup before migrating are flows that rarely run on their own, so they need tests that exercise them before every release.

## Rejected Alternatives

- **A folder chosen before the app opens, as in apps whose data is the folder:** it adds a decision before the learner has seen the app, and the backup before a migration would still need a place when that folder is missing.
- **Backups only in the chosen folder, none until one is chosen:** what ADR-0020's 2026-11-17 revision assumed, which leaves a failed update with nothing to restore.
- **All the context in the clear:** it would tell anyone with access to the cloud account how much the learner has recorded and when they study.
- **All the context encrypted:** the app couldn't list the copies or refuse an unusable one before the learner typed the 12 words, which they would then type for nothing.
- **Copying the database file directly:** a copy of a database in use is no more consistent than a crash; the online backup copies it while the app keeps reading and writing.

## Deferred

- **A notifications channel in the app**, grouping notices by subject (backups, updates, the recovery key), each with its level, worked out from the current state rather than stored. The reminder above moves there when it exists. Tracked in #523.
- **A privacy notice** that says which details travel with each backup, which are encrypted and why. Tracked in #524.
- **Several computers sharing one profile** stays unsupported. Keeping them in step is a sync problem, not a backup one, and belongs to the offline sync decision ADR-0017 points to.

## Revision 2026-12-18 — Copies are written with VACUUM INTO

**Status of this revision:** Accepted

### What prompted this revision

Writing the first backup (#526) on the database the desktop app actually uses showed that the driver refuses SQLite's online backup from an encrypted database: it opens the destination without a key and offers no way to give it one, so the copy fails as incompatible with its source.

### What the original decision assumed

That each copy is written with SQLite's online backup, with the database key set explicitly on the destination.

### Why it changed

`VACUUM INTO`, run on the connection that already holds the key, writes the copy encrypted with the same cipher and key. Like the online backup, it reads one consistent state of the database while the app keeps reading and writing, and SQLite documents it as the alternative for copying a database in use. Tried on an encrypted database in WAL mode, the copy's header isn't plaintext SQLite, it opens with the key and passes `integrity_check`, and it fails to open without the key.

### New decision

Each copy is written with `VACUUM INTO` to a temporary name in the target folder. Every check of "Each copy is consistent and verified" stays as it is. The copy also comes out compacted, which costs a full rewrite of a database that is small.

### Alternatives rejected in this revision

- **Opening the destination with the key and copying page by page through the online backup:** the driver exposes no way to reach a destination connection it didn't open itself.
- **Copying the file while the app holds no connection:** it means stopping the API for every backup, and the daily backup happens while the app is open.

## Revision 2026-12-18 — Which copies retention keeps

**Status of this revision:** Accepted

### What prompted this revision

Writing the retention (#527) showed that "the last 7 daily, 4 weekly and 3 monthly copies" can be read in two ways, and that the copy taken before migrating competes with the daily copy of the same day. A copy interrupted halfway also leaves a folder with no envelope, which the rule doesn't mention.

### What the original decision assumed

That 7 daily, 4 weekly and 3 monthly copies per folder is a complete rule, and that every copy is pruned only by it.

### Why it changed

- Backups are taken only while the app is open, so there are gaps: a week away leaves days with no copy. Counted as windows of time back from now, a long gap empties the daily window and keeps only old weekly copies. Counted as the most recent days that have a copy, the 7 daily copies stay the 7 most recent ones, whenever they were taken.
- When two copies share a day, only the newer survives, so the copy taken before an update would be gone once the daily copy of that day is written. A migration that breaks something quietly may only be noticed days later.
- An interrupted copy can't be resumed: `VACUUM INTO` writes the whole database in one pass, and a half-written folder was left by a process that stopped. Trying again means starting over, which leaves the old folder behind.

### New decision

#### Periods that have copies, by the local calendar

Retention keeps the newest copy of each of the 7 most recent days that have a copy, of the 4 most recent weeks (Monday to Sunday) that have one, and of the 3 most recent months that have one, by the computer's local calendar. A copy kept by more than one of these rules is kept once.

#### The last copy before migrating is always kept

On top of those, the newest copy taken before migrating is kept, whatever its day.

#### Interrupted copies are cleared only where they are ours

A folder left by an interrupted copy has no envelope, so nothing says which profile it belongs to. Retention removes these folders in the app's data folder, which only this app writes to, and leaves them alone in the second folder.

### Alternatives rejected in this revision

- **Windows of time back from now** (a week of daily copies, then four weeks of weekly ones, then a year of monthly ones): a gap in use empties the most recent window, and windows of different lengths can let copies fall between them.
- **Treating the copy before migrating like any other:** the daily copy of the same day replaces it before a quiet problem shows.
- **Resuming an interrupted copy:** the copy is written in one pass, and resuming would trust a file a stopped process left.

## Revision 2026-12-23 — Where the reminder lives

**Status of this revision:** Accepted

### What prompted this revision

The first version of the reminder (#544) shipped as a full-width banner above every screen, under the recovery key's own banner, each with a primary button. Checking it in the app (#552) showed that the two stack when both apply, that in the dark theme their buttons are the loudest thing on every screen, and that "there is no second folder yet" is a step still to take rather than a problem that needs attention right now.

### What the original decision assumed

That one reminder, shaped like the one for an unconfirmed recovery key, covers both a missing second folder and an old backup, without saying where it lives.

### Why it changed

- A missing second folder and an unconfirmed recovery key are steps a new profile hasn't taken yet. Shown on every screen until they are done, they compete with the learner's own work and train them to ignore the banner.
- An old backup, or a second folder that is set but can't be reached, is different: something that was working stopped, and the learner should see it wherever they are.
- Separating the two lets the steps show progress, so the learner sees how close they are to done rather than a list of warnings.

### New decision

#### A checklist for the steps

The steps that protect the learner's data form a checklist, "Protect your data": encrypted on this computer, done from the start; the recovery key saved; a second backup folder added. Each step left has one line on why it matters and a link to do it. The checklist exists only where the host keeps a recovery key and backs up, and disappears once every step is done.

It lives in a card on Home, among the other cards, and in the sidebar, above the account, as a small progress ring with the steps left that opens the same checklist from any screen. Neither has a way to dismiss it: the card takes space only on Home, and the ring is one line.

#### A banner only for an active risk

The banner at the top of the app stays only for a second folder that is set but can't be reached, or a last backup older than three days. It is one line with a link to fix the cause, and goes away once the cause is fixed. The recovery key no longer has a banner of its own.

### Consequences of the revision

#### Positive

- Every screen but Home is free of reminders while nothing is wrong.
- The banner keeps its weight: when it shows, something stopped working.

#### Negative

- A learner who never opens Home and never notices the ring may not add a second folder; the sidebar ring is the only place it shows outside Home.

### Alternatives rejected in this revision

- **Keeping one banner per reminder, with a way to dismiss it:** the steps still compete with the work on every screen, and a dismissed reminder for a missing second folder has nowhere to come back from.
- **A dialog at launch listing the steps:** it interrupts the learner before they can do anything else, every launch until the steps are done.

## References

- ADR-0017: Mobile client strategy — points to the offline sync decision that sharing a profile across computers belongs to
- ADR-0018: Desktop client strategy (revision 2026-12-04) — a failed update restores the backup taken before migrating, which this ADR keeps in the app's data folder
- ADR-0018: Desktop client strategy (revision 2026-12-15) — the folder dialog and the restore screen belong to the shell
- ADR-0020: Authentication architecture (revision 2026-11-17) — the keystore, the recovery key and the wrapped key file a backup carries, and the backup rules this ADR takes over
- ADR-0034: Database engine per deployment — the encrypted SQLite database these backups copy
- SQLite Online Backup API (sqlite.org/backup.html) — copies a database while other connections keep reading and writing it

Revision 2026-12-18 — copies are written with VACUUM INTO:

- SQLite VACUUM (sqlite.org/lang_vacuum.html) — `VACUUM INTO` writes a copy of a database in use into a new file

Revision 2026-12-18 — which copies retention keeps:

- Restic, removing backup snapshots (restic.readthedocs.io) — keeps the newest snapshot of each of the most recent days, weeks and months that have one, by calendar boundaries
- Duplicati, retention settings (docs.duplicati.com) — keeps one backup per interval within windows of time measured back from now

Revision 2026-12-23 — where the reminder lives:

- ADR-0020: Authentication architecture (revision 2026-12-17) — confirming the recovery key can wait, so its reminder is a step the checklist keeps rather than a blocking screen
