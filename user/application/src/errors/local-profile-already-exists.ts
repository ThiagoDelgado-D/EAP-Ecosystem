import { BaseError } from "domain-lib";

export class LocalProfileAlreadyExistsError extends BaseError<"LOCAL_PROFILE_ALREADY_EXISTS_ERROR"> {
  constructor() {
    super("LOCAL_PROFILE_ALREADY_EXISTS_ERROR", 409);
  }
}
