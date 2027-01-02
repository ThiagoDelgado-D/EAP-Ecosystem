# Development

How to run Cauce from a checkout, test it and build it. For how the code is organized and why, see [ARCHITECTURE.md](../ARCHITECTURE.md); for how to contribute, see [CONTRIBUTING.md](../CONTRIBUTING.md).

Older decision records, changelog entries and pull requests call the project EAP, its technical name until it took the product's name everywhere ([ADR-0028](adr/0028-product-name-and-technical-name.md)).

---

## Prerequisites

- Node.js 24+
- Yarn 4.x

## Installation

```bash
git clone https://github.com/ThiagoDelgado-D/cauce
cd cauce
yarn install
```

## Run the desktop app

```bash
yarn workspace desktop start
```

This builds the shell and opens Cauce. The shell starts the API on an encrypted SQLite database in the app's data folder and serves the web client to its window.

## Run the API and the web client on their own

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

The API will be available at `http://localhost:3000`. Its endpoints are listed in [api.md](api.md).

```bash
cd apps/web
npm run start
```

The frontend will be available at `http://localhost:4200`.

## Run tests

```bash
# All workspaces
yarn test

# Specific workspace
yarn workspace @learning-resource/application test

# The desktop app end to end
yarn workspace desktop smoke
```

## Before opening a pull request

```bash
yarn pre-pr
```

It runs the type-check, the boundary check between modules, every test suite and the build.

## Build

```bash
yarn build
```

---

## Tech Stack

| Area          | Technology                                               |
| ------------- | -------------------------------------------------------- |
| Runtime       | Node.js 24 + ESM                                         |
| Language      | TypeScript 5.9                                           |
| Desktop shell | Electron 45                                              |
| API Framework | NestJS 11                                                |
| Frontend      | Angular 21                                               |
| Styling       | Tailwind CSS v4                                          |
| Monorepo      | Yarn 4 Workspaces                                        |
| Testing       | Jest + Supertest + Vitest                                |
| Storage       | Encrypted SQLite (desktop), PostgreSQL (hosted), TypeORM |

## Project Structure

Each module (`learning-resource`, `pomodoro`, `recommendation`, `user`) has the same three layers, shown here for `user`.

```
cauce/
├── apps/
│   ├── api/                        # NestJS REST API
│   ├── web/                        # Angular 21 frontend
│   └── desktop/electron/           # Electron shell, installers, smoke test
├── learning-resource/              # Resources, topics and learning paths
├── pomodoro/                       # Focus sessions and breaks
├── recommendation/                 # What to study now
├── user/                           # Learners, sign-in and preferences
│   ├── domain/                     # Entities, repository interfaces
│   ├── application/                # Use cases, validation, errors
│   └── infrastructure/             # TypeORM entities and repositories
├── shared/
│   ├── domain-lib/                 # Base entities, errors, types, validators
│   ├── infrastructure-lib/         # CryptoService, JsonStorage
│   ├── backup-envelope/            # The format of a backup file
│   └── desktop-channel/            # Messages between the shell, the API and the window
└── docs/
    ├── adr/                        # Architecture Decision Records
    ├── architecture/               # One page per mechanism that crosses modules
    └── security/                   # The desktop security checklist
```
