import { vi } from "vitest";
import type {
  DownloadedUpdate,
  UpdateSource,
} from "../updates/update-source.js";

export class FakeUpdateSource implements UpdateSource {
  readonly check = vi.fn<() => Promise<void>>(() => Promise.resolve());
  readonly installAndRestart = vi.fn<() => void>();
  readonly keepInstallOnQuit = vi.fn<(keep: boolean) => void>();

  private readonly availableListeners: ((version: string) => void)[] = [];
  private readonly upToDateListeners: (() => void)[] = [];
  private readonly downloadedListeners: ((update: DownloadedUpdate) => void)[] =
    [];
  private readonly failedListeners: (() => void)[] = [];

  onAvailable(listener: (version: string) => void): void {
    this.availableListeners.push(listener);
  }

  onUpToDate(listener: () => void): void {
    this.upToDateListeners.push(listener);
  }

  onDownloaded(listener: (update: DownloadedUpdate) => void): void {
    this.downloadedListeners.push(listener);
  }

  onFailed(listener: () => void): void {
    this.failedListeners.push(listener);
  }

  announce(version: string): void {
    this.availableListeners.forEach((listener) => listener(version));
  }

  findNothingNew(): void {
    this.upToDateListeners.forEach((listener) => listener());
  }

  finishDownload(update: DownloadedUpdate): void {
    this.downloadedListeners.forEach((listener) => listener(update));
  }

  fail(): void {
    this.failedListeners.forEach((listener) => listener());
  }
}
