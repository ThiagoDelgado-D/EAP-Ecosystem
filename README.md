# EAP-Ecosystem

> **E**cosistema de **A**prendizaje **P**ersonal  
> A comprehensive personal learning ecosystem built with modern architectural principles to optimize your learning journey based on energy levels, focus, and content management.
>
> The product ships as **Cauce**. EAP stays the technical name used across the repository, packages and code — see [ADR-0028](docs/adr/0028-product-name-and-technical-name.md).

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E=18-43853D.svg)](https://nodejs.org/)
[![Yarn](https://img.shields.io/badge/Yarn-4.9-2C8EBB.svg)](https://yarnpkg.com/)
[![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6E9F18.svg)](https://vitest.dev/)
[![ESM](https://img.shields.io/badge/Modules-ESM-F7DF1E.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)

[![Clean Architecture](https://img.shields.io/badge/Architecture-Clean_Architecture-blueviolet.svg)](https://8thlight.com/blog/uncle-bob/2012/08/13/the-clean-architecture.html)
[![Hexagonal Architecture](https://img.shields.io/badge/Architecture-Hexagonal-ff69b4.svg)](https://alistair.cockburn.us/hexagonal-architecture/)
[![DDD](https://img.shields.io/badge/Domain--Driven_Design-DDD-8A2BE2.svg)](https://www.domainlanguage.com/ddd/)

[![Commit Style](https://img.shields.io/badge/Commits-Conventional_Commits-FE5196.svg)](https://www.conventionalcommits.org/)
[![Version](https://img.shields.io/badge/version-0.11.0-blue.svg)](https://github.com/ThiagoDelgado-D/EAP-Ecosystem/releases)
[![Project Status](https://img.shields.io/badge/Status-Active-brightgreen.svg)](https://github.com/ThiagoDelgado-D/EAP-Ecosystem)
[![Issues](https://img.shields.io/github/issues/ThiagoDelgado-D/EAP-Ecosystem.svg)](https://github.com/ThiagoDelgado-D/EAP-Ecosystem/issues)
[![Last Commit](https://img.shields.io/github/last-commit/ThiagoDelgado-D/EAP-Ecosystem.svg)](https://github.com/ThiagoDelgado-D/EAP-Ecosystem/commits/main)

---

## What is EAP?

Managing learning resources is harder than it looks. Bookmarks pile up, courses get forgotten, and when you finally have 20 minutes free you don't know what to pick up. EAP solves that by letting you catalog your resources with metadata that matters: difficulty, energy required, estimated duration, and status.

A recommendation engine suggests what to study based on how much time and mental energy you actually have at that moment.

**Right now**, EAP is a full-stack application with a REST API and an Angular 21 frontend.
Users authenticate via magic link or Google Sign-In, answer a short onboarding intake about what
they are here for and how they like to study, confirm the setup it proposes, and land on a
dashboard with their resource library. Resources can
be managed with inline metadata editing, filtered by difficulty and energy level, and added via
guided form, URL import, voice capture, or file import. A Settings section lets users manage active sessions, toggle which modules and widgets are visible, and configure appearance preferences (timezone, date format, time format, language, density) — persisted to the backend and restored on every sign-in. Resources can be sequenced into Learning Paths with progress tracking, visualized and edited as an interactive knowledge graph. A Pomodoro timer runs focus sessions and breaks against any resource or path node — full, mini, and zen views, a suggestion engine that reads path progress, and a weekly summary with a day-by-day log of time invested.

---

## 🎯 Current Status (v0.11.0)

| Component                  | Status               | Notes                                                                             |
| -------------------------- | -------------------- | --------------------------------------------------------------------------------- |
| **Domain Layer**           | ✅ Stable            | `LearningResource` + `User` domains complete                                      |
| **Application Layer**      | ✅ Stable            | Use cases + URL preview port + all toggle use cases                               |
| **API Layer**              | ✅ Stable            | NestJS REST, PostgreSQL, TypeORM                                                  |
| **Frontend**               | ✅ Stable            | Angular 21, dashboard, resource library, detail/edit/delete views                 |
| **URL Import**             | ✅ Complete          | oEmbed + Open Graph + graceful fallback (v0.6.0)                                  |
| **Voice Capture**          | ✅ Complete          | Web Speech API + rule‑based mapping (v0.7.0)                                      |
| **CSV/JSON File Import**   | ✅ Complete          | Drag & drop, preview table, batch import (v0.7.0)                                 |
| **Quick Toggles**          | ✅ Complete          | Inline difficulty / energy / status badges with optimistic UI (v0.7.4)            |
| **Mental State Toggle**    | ✅ Complete          | `PATCH /:id/mental-state` + detail view badge with null placeholder (v0.7.5)      |
| **Docker Deployment**      | ✅ Complete          | Full-stack Compose: PostgreSQL + NestJS API + nginx/Angular (v0.8.0)              |
| **Authentication**         | ✅ Complete          | Magic link sign-in, JWT + httpOnly refresh token, auth guard (v0.8.1)             |
| **Onboarding**             | ✅ Complete          | Intake of goals and study style that composes the first setup, retaken from Settings (v0.11.0) |
| **OAuth (Google)**         | ✅ Complete          | Google Sign-In, account linking, redirect flow (v0.8.2)                           |
| **Email Templates**        | ✅ Complete          | HBS templates, Ethereal dev fallback, welcome email (v0.8.2)                      |
| **User Settings**          | ✅ Complete          | Settings layout (9 sections), preferences API, session management (v0.8.3)        |
| **Modules & Capabilities** | ✅ Complete          | One domain module catalog; capabilities decide what each screen shows (v0.11.0)   |
| **Danger Zone**            | ✅ Complete          | Reset preferences endpoint + Settings panel, full use case test coverage (v0.8.5) |
| **Pagination & Filtering** | ✅ Complete          | Server-side filtering + PaginatorComponent + sessionStorage nav state (v0.8.6)    |
| **Soft-match Search**      | ✅ Complete          | pg_trgm + GIN index, getSuggestions use case, empty-state suggestions UI (v0.8.6) |
| **Appearance Preferences** | ✅ Complete          | Timezone, date/time format, language, density persisted to DB (v0.8.7)            |
| **Learning Paths**         | ✅ Complete          | Ordered resource sequences, stub promotion, progress tracking, interactive knowledge graph canvas — drag-to-reposition, add/delete edges (v0.9.0) |
| **Pomodoro & Sessions**    | ✅ Complete          | Server-authoritative session/break lifecycle, full/mini/zen views, suggestion engine, weekly summary (v0.9.5) |
| **Recommendation Engine**  | ✅ Complete          | Rule-based ranking of resources and path steps from a persisted energy/time/mental-state calibration, shared with Pomodoro's suggestion (v0.10.0) |
| **Command Palette**        | ✅ Complete          | Ctrl/⌘K search across resources, paths and nodes, plus commands (v0.10.0)         |
| **Topics**                 | ✅ Complete          | Owned by each learner, with a tone; picked, created and edited wherever they're used (v0.11.0) |
| **Error Contract**         | ✅ Complete          | One error format from the API; every screen says what went wrong (v0.11.0)        |
| **Rate Limiting**          | ✅ Complete          | API-wide, stricter on sign-in and URL preview (v0.11.0)                            |
| **Desktop App**            | 🚧 In progress       | Encrypted SQLite engine in the API (v0.11.0); shell, local access and installers in v1.0.0 |

See the [Roadmap](https://github.com/ThiagoDelgado-D/EAP-Ecosystem/wiki) for the full plan.

---

## Getting Started

### Prerequisites

- Node.js 24+
- Yarn 4.x

### Installation

```bash
git clone https://github.com/ThiagoDelgado-D/EAP-Ecosystem
cd EAP-Ecosystem
yarn install
```

### Run the API

```bash
# Copy and fill environment variables
cp apps/api/.env.example apps/api/.env

# Start PostgreSQL
docker-compose -f .docker/docker-compose.yml --env-file apps/api/.env up -d

# Run migrations
yarn workspace api migration:run

# (Optional) Seed sample data
yarn workspace api seed

# Start in development mode
yarn workspace api start:dev
```

The API will be available at `http://localhost:3000`.

### Run the Frontend

```bash
cd apps/web
npm run start
```

The frontend will be available at `http://localhost:4200`.

### Run tests

```bash
# All workspaces
yarn test

# Specific workspace
yarn workspace @learning-resource/application test
```

### Build

```bash
yarn build
```

---

## API Endpoints

Base URL: `http://localhost:3000/api/v1`

| Method | Endpoint                                     | Description                                                                                                            |
| ------ | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`                                    | Health check                                                                                                           |
| POST   | `/auth/request-sign-in`                      | Send a sign-in code by email                                                                                           |
| POST   | `/auth/verify-sign-in`                       | Verify the code, issue a JWT and the refresh token cookie                                                              |
| GET    | `/auth/google`                               | Redirect to Google OAuth consent screen                                                                                |
| GET    | `/auth/google/callback`                      | OAuth callback, issue a JWT and redirect to the frontend                                                               |
| POST   | `/auth/refresh`                              | Rotate the refresh token and issue a new JWT                                                                           |
| POST   | `/auth/sign-out`                             | Sign out of the current session                                                                                        |
| PATCH  | `/auth/onboarding`                           | Complete onboarding with the confirmed setup and intake                                                                |
| GET    | `/auth/sessions`                             | List active sessions for current user                                                                                  |
| DELETE | `/auth/sessions/:id`                         | Revoke a specific session                                                                                              |
| DELETE | `/auth/sessions`                             | Revoke all other sessions                                                                                              |
| GET    | `/preferences/stats`                         | Account stats for Settings                                                                                             |
| GET    | `/preferences/modules`                       | Enabled modules and capabilities for current user                                                                      |
| PATCH  | `/preferences/modules`                       | Update enabled modules                                                                                                 |
| GET    | `/preferences/widgets`                       | Get widget configuration for current user                                                                              |
| PATCH  | `/preferences/widgets`                       | Update widget configuration                                                                                            |
| GET    | `/preferences/last-seen-version`             | Get the last app version whose notes the learner saw                                                                   |
| PATCH  | `/preferences/last-seen-version`             | Remember the app version whose notes the learner saw                                                                   |
| GET    | `/preferences/appearance`                    | Get appearance preferences, including the weekly focus goal                                                            |
| PATCH  | `/preferences/appearance`                    | Update appearance preferences                                                                                          |
| GET    | `/preferences/intake`                        | Get the learner's intake answers                                                                                       |
| PUT    | `/preferences/intake`                        | Retake the intake and apply the confirmed setup                                                                        |
| POST   | `/preferences/intake/preview`                | Preview the setup an intake would compose                                                                              |
| POST   | `/preferences/reset`                         | Reset all preferences to defaults                                                                                      |
| POST   | `/learning-resources`                        | Create a resource                                                                                                      |
| GET    | `/learning-resources`                        | List resources; optional query params: page, pageSize, q, sort, resourceTypeId, topicIds, status, difficulty, energyLevel, mentalState |
| GET    | `/learning-resources/suggestions`            | Fuzzy title search: up to 5 similar resources                                                                          |
| GET    | `/learning-resources/:id`                    | Get by ID                                                                                                              |
| PATCH  | `/learning-resources/:id`                    | Update resource                                                                                                        |
| DELETE | `/learning-resources/:id`                    | Delete resource                                                                                                        |
| PATCH  | `/learning-resources/:id/difficulty`         | Toggle difficulty                                                                                                      |
| PATCH  | `/learning-resources/:id/energy`             | Toggle energy level                                                                                                    |
| PATCH  | `/learning-resources/:id/status`             | Toggle status                                                                                                          |
| PATCH  | `/learning-resources/:id/mental-state`       | Toggle mental state                                                                                                    |
| POST   | `/learning-resources/preview`                | Extract metadata from URL                                                                                              |
| GET    | `/resource-types`                            | List the resource type catalog                                                                                         |
| GET    | `/topics`                                    | List the learner's topics                                                                                              |
| POST   | `/topics`                                    | Create a topic                                                                                                         |
| PATCH  | `/topics/:id`                                | Rename or recolor a topic                                                                                              |
| DELETE | `/topics/:id`                                | Delete a topic                                                                                                         |
| POST   | `/learning-paths`                            | Create a Learning Path                                                                                                 |
| GET    | `/learning-paths`                            | List Learning Paths                                                                                                    |
| GET    | `/learning-paths/with-nodes`                 | List Learning Paths with their nodes                                                                                   |
| GET    | `/learning-paths/:id`                        | Get a Learning Path by ID                                                                                              |
| PATCH  | `/learning-paths/:id`                        | Update a Learning Path                                                                                                 |
| DELETE | `/learning-paths/:id`                        | Delete a Learning Path                                                                                                 |
| POST   | `/learning-paths/:id/nodes`                  | Add a node                                                                                                             |
| PATCH  | `/learning-paths/:id/nodes/:nodeId`          | Update a node                                                                                                          |
| DELETE | `/learning-paths/:id/nodes/:nodeId`          | Delete a node                                                                                                          |
| PATCH  | `/learning-paths/:id/nodes/:nodeId/progress` | Update a node's progress                                                                                               |
| PATCH  | `/learning-paths/:id/nodes/:nodeId/position` | Move a node on the graph canvas                                                                                        |
| POST   | `/learning-paths/:id/edges`                  | Add an edge                                                                                                            |
| DELETE | `/learning-paths/:id/edges/:edgeId`          | Delete an edge                                                                                                         |
| GET    | `/recommendations`                           | Ranked recommendations; optional exclude list                                                                          |
| GET    | `/recommendations/context`                   | Get the learner's calibration                                                                                          |
| POST   | `/recommendations/context`                   | Save the learner's calibration                                                                                         |
| GET    | `/pomodoro/sessions/active`                  | Get the current user's active session, for refresh recovery                                                            |
| POST   | `/pomodoro/sessions`                         | Start a session                                                                                                        |
| PATCH  | `/pomodoro/sessions/:id/target`              | Switch a session's target mid-session                                                                                  |
| PATCH  | `/pomodoro/sessions/:id/attach`              | Attach an open segment to the session                                                                                  |
| PATCH  | `/pomodoro/sessions/:id/attribute`           | Retroactively attribute a completed session to a resource/node                                                         |
| POST   | `/pomodoro/sessions/:id/end`                 | End a session                                                                                                          |
| POST   | `/pomodoro/sessions/:id/continue`            | Continue a session past its planned boundary                                                                           |
| PATCH  | `/pomodoro/sessions/:id/extend`              | Extend a running session in place                                                                                      |
| GET    | `/pomodoro/breaks/active`                    | Get the current user's active break                                                                                    |
| POST   | `/pomodoro/breaks`                           | Start a break, ending the active session                                                                               |
| PATCH  | `/pomodoro/breaks/:id/extend`                | Extend an active break                                                                                                 |
| POST   | `/pomodoro/breaks/:id/end`                   | End a break                                                                                                            |
| GET    | `/pomodoro/suggestion`                       | Get a scored suggestion for what to work on next                                                                       |
| GET    | `/pomodoro/history`                          | Weekly summary: day-by-day session/break log and week-over-week delta                                                  |

---

## Tech Stack

| Area          | Technology                |
| ------------- | ------------------------- |
| Runtime       | Node.js 24 + ESM          |
| Language      | TypeScript 5.7            |
| API Framework | NestJS 11                 |
| Frontend      | Angular 21                |
| Styling       | Tailwind CSS v4           |
| Monorepo      | Yarn 4 Workspaces         |
| Testing       | Jest + Supertest + Vitest |
| Storage       | PostgreSQL + TypeORM      |

---

## Project Structure

```
EAP-Ecosystem/
├── apps/
│   └── api/                        # NestJS REST API
│   └── web/                        # Angular 21 frontend
├── learning-resource/
│   ├── domain/                     # Entities, repository interfaces
│   ├── application/                # Use cases, validation, errors
│   └── infrastructure/             # TypeORM entities and repositories
├── shared/
│   ├── domain-lib/                 # Base entities, errors, types, validators
│   └── infrastructure-lib/         # CryptoService, JsonStorage
└── .docs/
    └── adr/                        # Architecture Decision Records
```

---

## Documentation

- [Architecture](ARCHITECTURE.md) — a map of the modules, layers and the mechanisms that cross them
- [Changelog](CHANGELOG.md) — version history
- [ADRs](docs/adr/) — individual architectural decision records
- [Roadmap & Progress](https://github.com/ThiagoDelgado-D/EAP-Ecosystem/wiki) — versioned roadmap and feature tracking

---

## License

MIT — see [LICENSE](LICENSE) for details.
