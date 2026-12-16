import { BaseError } from "domain-lib";

export class LocalProfileNotFoundError extends BaseError<"LOCAL_PROFILE_NOT_FOUND_ERROR"> {
  constructor() {
    super("LOCAL_PROFILE_NOT_FOUND_ERROR", 404);
  }
}
