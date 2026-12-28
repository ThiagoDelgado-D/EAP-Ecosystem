export interface KnownSchemaMigrations {
  read(): readonly string[] | undefined;
}
