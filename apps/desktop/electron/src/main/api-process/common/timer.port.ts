export type CancelTimer = () => void;

export interface Timer {
  after(milliseconds: number, task: () => void): CancelTimer;
}
