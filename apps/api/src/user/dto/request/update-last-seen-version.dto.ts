import { IsSemVer, MaxLength } from "class-validator";

export class UpdateLastSeenVersionDto {
  @IsSemVer()
  @MaxLength(50)
  lastSeenVersion: string;
}
