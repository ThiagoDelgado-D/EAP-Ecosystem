import type { CancelTimer, Timer } from "../timer.port.js";

interface ScheduledTask {
  dueAt: number;
  task: () => void;
}

export class FakeTimer implements Timer {
  private elapsed = 0;
  private readonly scheduled = new Set<ScheduledTask>();

  after(milliseconds: number, task: () => void): CancelTimer {
    const scheduledTask = { dueAt: this.elapsed + milliseconds, task };
    this.scheduled.add(scheduledTask);
    return () => {
      this.scheduled.delete(scheduledTask);
    };
  }

  advance(milliseconds: number): void {
    this.elapsed += milliseconds;
    [...this.scheduled]
      .filter((scheduledTask) => scheduledTask.dueAt <= this.elapsed)
      .forEach((scheduledTask) => {
        this.scheduled.delete(scheduledTask);
        scheduledTask.task();
      });
  }

  pending(): number {
    return this.scheduled.size;
  }
}
