import "fake-indexeddb/auto";
import { beforeEach } from "vitest";
import { db } from "../../src/db/db";

beforeEach(async () => {
  await db.delete();
  await db.open();
});
