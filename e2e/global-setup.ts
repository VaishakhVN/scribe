import { db, resetDatabase } from '../tests/helpers';

/** Starts from the seeded data, whatever an earlier run left behind. */
export default async function globalSetup() {
  await resetDatabase();
  await db.end();
}
