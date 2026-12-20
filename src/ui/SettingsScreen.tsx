import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState, type ReactNode } from "react";
import { db, getMeta } from "../db/db";
import { formatDate } from "../lib/dates";
import {
  eraseEverything,
  exportBackup,
  markBackedUp,
  MAX_BACKUP_BYTES,
  parseBackup,
  restoreBackup,
} from "../services/backup";
import { salesCsv } from "../services/csv";
import { todayIso } from "../services/days";
import { Button, Card, PageTitle, useConfirm } from "./components";
import { saveText } from "./download";

export function SettingsScreen({ installCard }: { installCard?: ReactNode }) {
  const lastBackupAt = useLiveQuery(() => getMeta<number | null>("lastBackupAt", null), []);
  const [confirm, confirmEl] = useConfirm();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function backup() {
    const data = await exportBackup();
    await saveText(
      `market-day-backup-${todayIso()}.json`,
      JSON.stringify(data),
      "application/json",
    );
    await markBackedUp();
    setMessage({
      ok: true,
      text: "Backup saved. Keep it somewhere safe, like email or cloud storage.",
    });
  }

  async function restore(file: File) {
    if (file.size > MAX_BACKUP_BYTES) {
      setMessage({ ok: false, text: "That file is too big to be a Market Day backup." });
      return;
    }
    const result = parseBackup(await file.text());
    if (!result.ok) {
      setMessage({ ok: false, text: result.error });
      return;
    }
    const { products, days, sales } = result.data;
    const ok = await confirm({
      title: "Replace everything on this phone?",
      body: `The backup has ${products.length} products, ${days.length} days and ${sales.length} sales. What's on this phone now will be replaced.`,
      confirmLabel: "Restore backup",
      danger: true,
    });
    if (!ok) return;
    await restoreBackup(result.data);
    setMessage({ ok: true, text: "Backup restored." });
  }

  async function exportAll() {
    const days = (await db.days.orderBy("startedAt").toArray()).filter((d) => d.endedAt !== null);
    const entries = await Promise.all(
      days.map(async (day) => ({
        day,
        sales: await db.sales.where("dayId").equals(day.id).sortBy("at"),
      })),
    );
    await saveText(`market-day-all-sales-${todayIso()}.csv`, salesCsv(entries), "text/csv");
  }

  async function erase() {
    const first = await confirm({
      title: "Erase everything?",
      body: "All products, market days and sales on this phone will be deleted. This can't be undone.",
      confirmLabel: "Erase",
      danger: true,
    });
    if (!first) return;
    const second = await confirm({
      title: "Are you sure?",
      body: "Last chance. Make a backup first if you might want this later.",
      confirmLabel: "Yes, erase everything",
      danger: true,
    });
    if (!second) return;
    await eraseEverything();
    setMessage({ ok: true, text: "Everything was erased." });
  }

  return (
    <div className="space-y-4">
      <PageTitle>Settings</PageTitle>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`rounded-xl p-3 font-medium ${message.ok ? "bg-[#e3f5ea] text-ok" : "bg-warn-bg text-warn"}`}
        >
          {message.text}
        </p>
      )}

      {installCard}

      <Card className="space-y-3">
        <h3 className="text-xl font-semibold">Back up your sales</h3>
        <p className="text-muted-foreground">
          Your data lives only on this phone. If you lose the phone or clear the browser, it's gone.
          Save a backup now and then, and restore it on a new phone.
        </p>
        <p className="text-base">
          Last backup:{" "}
          <span className="font-semibold" data-testid="last-backup">
            {lastBackupAt ? formatDate(todayIso(new Date(lastBackupAt))) : "never"}
          </span>
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button onClick={backup}>Save backup</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            Restore from backup
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          aria-label="Backup file"
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void restore(f);
          }}
        />
      </Card>

      <Card className="space-y-3">
        <h3 className="text-xl font-semibold">Export for your books</h3>
        <p className="text-muted-foreground">
          Every sale from every ended day, as a spreadsheet file.
        </p>
        <Button variant="secondary" onClick={exportAll}>
          Export all sales (CSV)
        </Button>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-xl font-semibold">About</h3>
        <p>
          I'm Ryan. I built Market Day for vendors who want a simple tally without a monthly fee.
          It's free and open source, it works without signal, and your sales never leave your phone.
        </p>
        <p>
          Want help setting it up, or something built for your booth?{" "}
          <a className="font-semibold text-primary underline" href="https://rutledgelogic.com">
            Rutledge Logic
          </a>
          .
        </p>
        <p className="text-base text-muted-foreground">
          Version {__APP_VERSION__} ·{" "}
          <a className="underline" href="https://github.com/DEV-Rutledge/market-day">
            Source code
          </a>
        </p>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-xl font-semibold">Start over</h3>
        <Button variant="danger" onClick={erase}>
          Erase everything
        </Button>
      </Card>
      {confirmEl}
    </div>
  );
}
