import type { UUID } from "../types/uuid.js";

export interface Person {
  firstName: string;
  lastName?: string | null;

  email?: string | null;
  bio?: string | null;
  avatar?: UUID | null;
}
