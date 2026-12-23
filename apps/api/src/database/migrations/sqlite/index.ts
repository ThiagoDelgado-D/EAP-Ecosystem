import { SqliteBaseline1780400000000 } from "./1780400000000-sqlite-baseline.js";
import { AddResourceTypeCatalog1780500000000 } from "./1780500000000-add-resource-type-catalog.js";
import { MakeEmailAndLastNameOptional1780700000000 } from "./1780700000000-make-email-and-last-name-optional.js";
import { AddLastSeenVersion1780800000000 } from "./1780800000000-add-last-seen-version.js";

export const sqliteMigrations = [
  SqliteBaseline1780400000000,
  AddResourceTypeCatalog1780500000000,
  MakeEmailAndLastNameOptional1780700000000,
  AddLastSeenVersion1780800000000,
];
