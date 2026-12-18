import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import type { UUID } from "domain-lib";
import { IdentityProvider } from "@user/domain";

export const insertLocalIdentity = async (
  db: DataSource,
  learnerId: UUID,
): Promise<void> => {
  await db
    .createQueryBuilder()
    .insert()
    .into("identities")
    .values({
      id: randomUUID(),
      userId: learnerId,
      provider: IdentityProvider.LOCAL,
      providerSubject: learnerId,
      verified: true,
    })
    .execute();
};
