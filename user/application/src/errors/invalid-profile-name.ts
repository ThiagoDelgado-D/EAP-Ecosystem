import { BaseError } from "domain-lib";

export class InvalidProfileNameError extends BaseError<"INVALID_PROFILE_NAME_ERROR"> {
  constructor() {
    super("INVALID_PROFILE_NAME_ERROR", 400);
  }
}
