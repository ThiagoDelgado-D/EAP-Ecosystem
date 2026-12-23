import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_CONFIG } from '@core/config/api.config';

interface LastSeenVersionDto {
  lastSeenVersion: string | null;
}

@Injectable({ providedIn: 'root' })
export class LastSeenVersionHttp {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_CONFIG.baseUrl}/preferences/last-seen-version`;

  async lastSeenVersion(): Promise<string | null> {
    const dto = await firstValueFrom(this.http.get<LastSeenVersionDto>(this.url));
    return dto.lastSeenVersion;
  }

  async remember(lastSeenVersion: string): Promise<void> {
    await firstValueFrom(this.http.patch<LastSeenVersionDto>(this.url, { lastSeenVersion }));
  }
}
