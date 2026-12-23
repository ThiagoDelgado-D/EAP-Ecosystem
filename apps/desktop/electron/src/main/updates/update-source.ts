export interface DownloadedUpdate {
  version: string;
  file: string;
  sha512: string;
}

export interface UpdateSource {
  check(): Promise<void>;
  onAvailable(listener: (version: string) => void): void;
  onUpToDate(listener: () => void): void;
  onDownloaded(listener: (update: DownloadedUpdate) => void): void;
  onFailed(listener: () => void): void;
  installAndRestart(): void;
  keepInstallOnQuit(keep: boolean): void;
}
