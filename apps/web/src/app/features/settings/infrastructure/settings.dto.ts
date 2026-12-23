import type { Capabilities, OptionalModuleKey } from '@features/auth/domain/auth.model';
import type { WidgetKey } from '@features/settings/domain/settings.model';

export interface EnabledModulesDto {
  enabledModules: OptionalModuleKey[];
  capabilities: Capabilities;
}

export interface WidgetConfigDto {
  widgetConfig: WidgetKey[];
}

export interface AppearanceDto {
  appearance: {
    language: string;
    timezone: string;
    startOfWeek: string;
    reduceMotion: boolean;
    compactMode: boolean;
    weeklyGoalMinutes: number;
  };
}

export interface LastSeenVersionDto {
  lastSeenVersion: string | null;
}

export interface AccountStatsDto {
  resources: number;
  paths: number;
  sessions: number;
}

export interface SessionDto {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}
