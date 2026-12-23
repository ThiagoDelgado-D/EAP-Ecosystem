import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from "typeorm";
import { columnTypes } from "infrastructure-lib";

@Entity("users")
export class UserEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ type: "varchar", unique: true, nullable: true })
  email!: string | null;

  @Column()
  firstName!: string;

  @Column({ type: "varchar", nullable: true })
  lastName!: string | null;

  @Column({ type: "varchar", nullable: true })
  userName!: string | null;

  @Column({ default: true })
  enabled!: boolean;

  @Column({ default: false })
  onboardingCompleted!: boolean;

  @Column(columnTypes.stringList(["learning-paths", "pomodoro", "recommendation"]))
  enabledModules!: string[];

  @Column(columnTypes.stringList([]))
  widgetConfig!: string[];

  @Column({ type: "varchar", length: 10, default: "en" })
  language!: string;

  @Column({ type: "varchar", length: 50, default: "UTC" })
  timezone!: string;

  @Column({ type: "varchar", length: 10, default: "monday" })
  startOfWeek!: string;

  @Column({ default: false })
  reduceMotion!: boolean;

  @Column({ default: false })
  compactMode!: boolean;

  @Column({ type: "integer", default: 600 })
  weeklyGoalMinutes!: number;

  @Column({ type: columnTypes.structured, nullable: true })
  intake!: { goals: string[]; studyStyle: string } | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  lastSeenVersion!: string | null;

  @Column({ type: "text", nullable: true })
  bio!: string | null;

  @Column({ type: "uuid", nullable: true })
  avatar!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
