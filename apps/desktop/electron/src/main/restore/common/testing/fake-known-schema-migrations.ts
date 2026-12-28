import type { KnownSchemaMigrations } from "../known-schema-migrations.port.js";

export class FakeKnownSchemaMigrations implements KnownSchemaMigrations {
  constructor(private readonly migrations: readonly string[] | undefined) {}

  read(): readonly string[] | undefined {
    return this.migrations;
  }
}
