# API Endpoints

The REST API that the web client calls, in the desktop app and in a hosted deployment. For how to run it, see [development.md](development.md); for the error format every endpoint answers with, see [the error contract](architecture/error-contract.md).

Base URL: `http://localhost:3000/api/v1`

| Method | Endpoint                                     | Description                                                                                                                            |
| ------ | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`                                    | Health check                                                                                                                           |
| POST   | `/auth/request-sign-in`                      | Send a sign-in code by email                                                                                                           |
| POST   | `/auth/verify-sign-in`                       | Verify the code, issue a JWT and the refresh token cookie                                                                              |
| GET    | `/auth/google`                               | Redirect to Google OAuth consent screen                                                                                                |
| GET    | `/auth/google/callback`                      | OAuth callback, issue a JWT and redirect to the frontend                                                                               |
| POST   | `/auth/refresh`                              | Rotate the refresh token and issue a new JWT                                                                                           |
| POST   | `/auth/sign-out`                             | Sign out of the current session                                                                                                        |
| PATCH  | `/auth/onboarding`                           | Complete onboarding with the confirmed setup and intake                                                                                |
| GET    | `/auth/sessions`                             | List active sessions for current user                                                                                                  |
| DELETE | `/auth/sessions/:id`                         | Revoke a specific session                                                                                                              |
| DELETE | `/auth/sessions`                             | Revoke all other sessions                                                                                                              |
| GET    | `/preferences/stats`                         | Account stats for Settings                                                                                                             |
| GET    | `/preferences/modules`                       | Enabled modules and capabilities for current user                                                                                      |
| PATCH  | `/preferences/modules`                       | Update enabled modules                                                                                                                 |
| GET    | `/preferences/widgets`                       | Get widget configuration for current user                                                                                              |
| PATCH  | `/preferences/widgets`                       | Update widget configuration                                                                                                            |
| GET    | `/preferences/last-seen-version`             | Get the last app version whose notes the learner saw                                                                                   |
| PATCH  | `/preferences/last-seen-version`             | Remember the app version whose notes the learner saw                                                                                   |
| GET    | `/preferences/appearance`                    | Get appearance preferences, including the weekly focus goal                                                                            |
| PATCH  | `/preferences/appearance`                    | Update appearance preferences                                                                                                          |
| GET    | `/preferences/intake`                        | Get the learner's intake answers                                                                                                       |
| PUT    | `/preferences/intake`                        | Retake the intake and apply the confirmed setup                                                                                        |
| POST   | `/preferences/intake/preview`                | Preview the setup an intake would compose                                                                                              |
| POST   | `/preferences/reset`                         | Reset all preferences to defaults                                                                                                      |
| POST   | `/learning-resources`                        | Create a resource                                                                                                                      |
| GET    | `/learning-resources`                        | List resources; optional query params: page, pageSize, q, sort, resourceTypeId, topicIds, status, difficulty, energyLevel, mentalState |
| GET    | `/learning-resources/suggestions`            | Fuzzy title search: up to 5 similar resources                                                                                          |
| GET    | `/learning-resources/:id`                    | Get by ID                                                                                                                              |
| PATCH  | `/learning-resources/:id`                    | Update resource                                                                                                                        |
| DELETE | `/learning-resources/:id`                    | Delete resource                                                                                                                        |
| PATCH  | `/learning-resources/:id/difficulty`         | Toggle difficulty                                                                                                                      |
| PATCH  | `/learning-resources/:id/energy`             | Toggle energy level                                                                                                                    |
| PATCH  | `/learning-resources/:id/status`             | Toggle status                                                                                                                          |
| PATCH  | `/learning-resources/:id/mental-state`       | Toggle mental state                                                                                                                    |
| POST   | `/learning-resources/preview`                | Extract metadata from URL                                                                                                              |
| GET    | `/resource-types`                            | List the resource type catalog                                                                                                         |
| GET    | `/topics`                                    | List the learner's topics                                                                                                              |
| POST   | `/topics`                                    | Create a topic                                                                                                                         |
| PATCH  | `/topics/:id`                                | Rename or recolor a topic                                                                                                              |
| DELETE | `/topics/:id`                                | Delete a topic                                                                                                                         |
| POST   | `/learning-paths`                            | Create a Learning Path                                                                                                                 |
| GET    | `/learning-paths`                            | List Learning Paths                                                                                                                    |
| GET    | `/learning-paths/with-nodes`                 | List Learning Paths with their nodes                                                                                                   |
| GET    | `/learning-paths/:id`                        | Get a Learning Path by ID                                                                                                              |
| PATCH  | `/learning-paths/:id`                        | Update a Learning Path                                                                                                                 |
| DELETE | `/learning-paths/:id`                        | Delete a Learning Path                                                                                                                 |
| POST   | `/learning-paths/:id/nodes`                  | Add a node                                                                                                                             |
| PATCH  | `/learning-paths/:id/nodes/:nodeId`          | Update a node                                                                                                                          |
| DELETE | `/learning-paths/:id/nodes/:nodeId`          | Delete a node                                                                                                                          |
| PATCH  | `/learning-paths/:id/nodes/:nodeId/progress` | Update a node's progress                                                                                                               |
| PATCH  | `/learning-paths/:id/nodes/:nodeId/position` | Move a node on the graph canvas                                                                                                        |
| POST   | `/learning-paths/:id/edges`                  | Add an edge                                                                                                                            |
| DELETE | `/learning-paths/:id/edges/:edgeId`          | Delete an edge                                                                                                                         |
| GET    | `/recommendations`                           | Ranked recommendations; optional exclude list                                                                                          |
| GET    | `/recommendations/context`                   | Get the learner's calibration                                                                                                          |
| POST   | `/recommendations/context`                   | Save the learner's calibration                                                                                                         |
| GET    | `/pomodoro/sessions/active`                  | Get the current user's active session, for refresh recovery                                                                            |
| POST   | `/pomodoro/sessions`                         | Start a session                                                                                                                        |
| PATCH  | `/pomodoro/sessions/:id/target`              | Switch a session's target mid-session                                                                                                  |
| PATCH  | `/pomodoro/sessions/:id/attach`              | Attach an open segment to the session                                                                                                  |
| PATCH  | `/pomodoro/sessions/:id/attribute`           | Retroactively attribute a completed session to a resource/node                                                                         |
| POST   | `/pomodoro/sessions/:id/end`                 | End a session                                                                                                                          |
| POST   | `/pomodoro/sessions/:id/continue`            | Continue a session past its planned boundary                                                                                           |
| PATCH  | `/pomodoro/sessions/:id/extend`              | Extend a running session in place                                                                                                      |
| GET    | `/pomodoro/breaks/active`                    | Get the current user's active break                                                                                                    |
| POST   | `/pomodoro/breaks`                           | Start a break, ending the active session                                                                                               |
| PATCH  | `/pomodoro/breaks/:id/extend`                | Extend an active break                                                                                                                 |
| POST   | `/pomodoro/breaks/:id/end`                   | End a break                                                                                                                            |
| GET    | `/pomodoro/suggestion`                       | Get a scored suggestion for what to work on next                                                                                       |
| GET    | `/pomodoro/history`                          | Weekly summary: day-by-day session/break log and week-over-week delta                                                                  |
