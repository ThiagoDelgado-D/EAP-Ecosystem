import { Column, Entity, PrimaryColumn } from "typeorm";
import { columnTypes } from "infrastructure-lib";

@Entity("pomodoro_breaks")
export class BreakEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column("uuid")
  userId!: string;

  @Column({ type: columnTypes.instant })
  startedAt!: Date;

  @Column("int")
  durationSec!: number;

  @Column({ type: columnTypes.instant, nullable: true })
  endedAt!: Date | null;
}
