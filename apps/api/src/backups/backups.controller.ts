import { Controller, Get, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { BackupService, type FolderState } from "./backup-service.js";

export interface BackupFolders {
  localFolder: FolderState;
  secondFolder: FolderState | null;
}

@UseGuards(JwtAuthGuard)
@Controller("api/v1/backups")
export class BackupsController {
  constructor(private readonly backups: BackupService) {}

  @Get("folders")
  folders(): BackupFolders {
    const [localFolder, secondFolder] = this.backups.lastBackups();
    return { localFolder, secondFolder: secondFolder ?? null };
  }
}
