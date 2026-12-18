export class BackupQueue {
  private lastTask: Promise<unknown> = Promise.resolve();

  run<Result>(task: () => Promise<Result>): Promise<Result> {
    const next = this.lastTask.then(task, task);
    this.lastTask = next.catch(() => undefined);
    return next;
  }
}
