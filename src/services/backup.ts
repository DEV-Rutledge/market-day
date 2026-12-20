import { db, setMeta } from "../db/db";
import { backupFile, type BackupFile } from "../lib/schema";

export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

export async function exportBackup(): Promise<BackupFile> {
  const [products, days, sales] = await Promise.all([
    db.products.toArray(),
    db.days.toArray(),
    db.sales.toArray(),
  ]);
  return { app: "market-day", version: 1, exportedAt: Date.now(), products, days, sales };
}

export async function markBackedUp(): Promise<void> {
  await setMeta("daysSinceBackup", 0);
  await setMeta("lastBackupAt", Date.now());
}

export type ParseResult = { ok: true; data: BackupFile } | { ok: false; error: string };

/** Validates a backup file's text. Never throws. */
export function parseBackup(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't a Market Day backup (it isn't valid JSON)." };
  }
  const parsed = backupFile.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: "That file isn't a Market Day backup, or it's damaged." };
  }
  const data = parsed.data;
  const dayIds = new Set(data.days.map((d) => d.id));
  if (data.sales.some((s) => !dayIds.has(s.dayId))) {
    return { ok: false, error: "That backup is damaged: some sales belong to a missing day." };
  }
  if (data.days.filter((d) => d.endedAt === null).length > 1) {
    return { ok: false, error: "That backup is damaged: it has more than one open day." };
  }
  return { ok: true, data };
}

/** Replaces everything on this device with the backup. All or nothing. */
export async function restoreBackup(data: BackupFile): Promise<void> {
  await db.transaction("rw", db.products, db.days, db.sales, async () => {
    await Promise.all([db.products.clear(), db.days.clear(), db.sales.clear()]);
    await db.products.bulkAdd(data.products);
    await db.days.bulkAdd(data.days);
    await db.sales.bulkAdd(data.sales);
  });
  await markBackedUp();
}

export async function eraseEverything(): Promise<void> {
  await db.transaction("rw", db.products, db.days, db.sales, db.meta, async () => {
    await Promise.all([db.products.clear(), db.days.clear(), db.sales.clear(), db.meta.clear()]);
  });
}
