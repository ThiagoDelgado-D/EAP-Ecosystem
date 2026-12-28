import type { RandomPosition } from "../random-position.port.js";

export class FakeRandomPosition implements RandomPosition {
  private next = 0;

  constructor(private readonly drawn: readonly number[]) {}

  among(): number {
    const position = this.drawn[this.next % this.drawn.length];
    this.next++;
    return position;
  }
}
