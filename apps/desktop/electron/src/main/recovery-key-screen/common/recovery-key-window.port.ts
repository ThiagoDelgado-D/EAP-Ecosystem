export interface RecoveryKeyWindow {
  focus(): void;
  close(): void;
  onClosed(listener: () => void): void;
}
