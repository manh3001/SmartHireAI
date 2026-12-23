// Settings shared by the Playwright config, global setup and specs.
export const E2E_BASE_URL = "http://localhost:3100";

const DEFAULT_DATABASE_URL = "postgresql://e2e:e2e@localhost:55432/e2e";

/** The suite pushes the schema and writes users, so it must never reach a hosted database. */
export function e2eDatabaseUrl(): string {
  const url = process.env.E2E_DATABASE_URL || DEFAULT_DATABASE_URL;
  const { hostname } = new URL(url);
  if (hostname !== "localhost" && hostname !== "127.0.0.1") {
    throw new Error(`E2E_DATABASE_URL must point to a local database, got host "${hostname}"`);
  }
  return url;
}
