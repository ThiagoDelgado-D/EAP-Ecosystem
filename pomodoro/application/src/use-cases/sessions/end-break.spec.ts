import { beforeEach, describe, expect, test } from "vitest";
import { BaseError, mockCurrentUser } from "domain-lib";
import {
  createBreakLifecycleFixture,
  type BreakLifecycleFixture,
} from "../../mocks/index.js";
import { endBreak } from "./end-break.js";
import { getActiveBreak } from "./get-active-break.js";
import { BreakNotFoundError } from "../../errors/break-not-found.js";
import { BreakForbiddenError } from "../../errors/break-forbidden.js";
import { BreakNotActiveError } from "../../errors/break-not-active.js";

describe("endBreak", () => {
  let fixture: BreakLifecycleFixture;

  beforeEach(async () => {
    fixture = await createBreakLifecycleFixture();
  });

  test("should set endedAt and clear the active break", async () => {
    const { breakRepository, currentUser, startActiveBreak } = fixture;
    const activeBreak = await startActiveBreak();

    const result = await endBreak(
      { breakRepository, currentUser },
      { breakId: activeBreak.id },
    );
    if (result instanceof BaseError) throw result;

    expect(result.id).toBe(activeBreak.id);
    expect(result.endedAt).toBeInstanceOf(Date);

    const activeAfterEnd = await getActiveBreak({
      breakRepository,
      currentUser,
    });
    expect(activeAfterEnd).toBeNull();
  });

  test("should record the planned end when the break ran past its duration", async () => {
    const { breakRepository, currentUser, startBreakPlannedToEndIn } = fixture;
    const overrunSec = 600;
    const overdueBreak = await startBreakPlannedToEndIn(-overrunSec);
    const plannedEndAt = new Date(
      overdueBreak.startedAt.getTime() + overdueBreak.durationSec * 1000,
    );

    const result = await endBreak(
      { breakRepository, currentUser },
      { breakId: overdueBreak.id },
    );
    if (result instanceof BaseError) throw result;

    expect(result.endedAt).toEqual(plannedEndAt);
  });

  test("should record the current time when the break ends before its planned end", async () => {
    const { breakRepository, currentUser, startBreakPlannedToEndIn } = fixture;
    const remainingSec = 120;
    const earlyBreak = await startBreakPlannedToEndIn(remainingSec);
    const plannedEndAt = new Date(
      earlyBreak.startedAt.getTime() + earlyBreak.durationSec * 1000,
    );
    const endRequestedAt = new Date();

    const result = await endBreak(
      { breakRepository, currentUser },
      { breakId: earlyBreak.id },
    );
    if (result instanceof BaseError) throw result;
    if (!result.endedAt) throw new Error("expected the break to be ended");

    expect(result.endedAt.getTime()).toBeGreaterThanOrEqual(
      endRequestedAt.getTime(),
    );
    expect(result.endedAt.getTime()).toBeLessThan(plannedEndAt.getTime());
  });

  test("should return BreakNotFoundError when the break does not exist", async () => {
    const { breakRepository, cryptoService, currentUser } = fixture;
    const nonExistentBreakId = await cryptoService.generateUUID();

    const result = await endBreak(
      { breakRepository, currentUser },
      { breakId: nonExistentBreakId },
    );

    expect(result).toBeInstanceOf(BreakNotFoundError);
  });

  test("should return BreakForbiddenError when the break belongs to another user", async () => {
    const { breakRepository, cryptoService, startActiveBreak } = fixture;
    const activeBreak = await startActiveBreak();
    const intruder = await mockCurrentUser(cryptoService);

    const result = await endBreak(
      { breakRepository, currentUser: intruder },
      { breakId: activeBreak.id },
    );

    expect(result).toBeInstanceOf(BreakForbiddenError);
  });

  test("should return BreakNotActiveError when the break already ended", async () => {
    const { breakRepository, currentUser, startActiveBreak } = fixture;
    const activeBreak = await startActiveBreak();
    await endBreak(
      { breakRepository, currentUser },
      { breakId: activeBreak.id },
    );

    const result = await endBreak(
      { breakRepository, currentUser },
      { breakId: activeBreak.id },
    );

    expect(result).toBeInstanceOf(BreakNotActiveError);
  });
});
