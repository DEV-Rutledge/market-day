import { useLiveQuery } from "dexie-react-hooks";
import { getMeta } from "../db/db";
import { BACKUP_REMINDER_EVERY } from "../services/days";
import { href } from "./router";

export function BackupReminder() {
  const n = useLiveQuery(() => getMeta<number>("daysSinceBackup", 0), []);
  if (n === undefined || n < BACKUP_REMINDER_EVERY) return null;
  return (
    <div role="status" className="rounded-2xl border-2 border-primary bg-[#efe9ff] p-4">
      <p className="font-semibold">Time for a backup</p>
      <p className="text-base">
        {n} market days since your last backup. Your sales live only on this phone.
      </p>
      <a
        href={href({ name: "settings" })}
        className="mt-2 inline-flex min-h-12 items-center font-semibold text-primary underline underline-offset-4"
      >
        Back up now
      </a>
    </div>
  );
}
