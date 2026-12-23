import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/auth/password";
import { e2eDatabaseUrl } from "./env";
import { unique } from "./helpers";

export const prisma = new PrismaClient({ datasourceUrl: e2eDatabaseUrl() });

export const PASSWORD = "password123";

/** Creates the user directly in the database, so specs do not use up the registration rate limit. */
export async function createUser(role: "CANDIDATE" | "RECRUITER" = "CANDIDATE"): Promise<{ id: string; email: string }> {
  return prisma.user.create({
    data: {
      email: `${unique()}@e2e.test`,
      name: "E2E Auth User",
      role,
      passwordHash: await hashPassword(PASSWORD),
      emailVerified: new Date(),
    },
    select: { id: true, email: true },
  });
}
