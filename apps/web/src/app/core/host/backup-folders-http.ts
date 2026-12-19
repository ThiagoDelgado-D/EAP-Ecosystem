import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_CONFIG } from '@core/config/api.config';
import type { BackupFolders } from './backup-folders';

@Injectable({ providedIn: 'root' })
export class BackupFoldersHttp {
  private readonly http = inject(HttpClient);

  folders(): Promise<BackupFolders> {
    return firstValueFrom(this.http.get<BackupFolders>(`${API_CONFIG.baseUrl}/backups/folders`));
  }
}
