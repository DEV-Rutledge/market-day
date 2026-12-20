import type { ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getMeta, setMeta } from "../db/db";
import { useInstall } from "../pwa/install";
import { Button, Card, PageTitle } from "./components";
import { href } from "./router";

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-7 w-7 align-middle" aria-hidden>
      <path
        d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"
        fill="none"
        stroke="#0a64d6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AddIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-7 w-7 align-middle" aria-hidden>
      <rect
        x="4"
        y="4"
        width="16"
        height="16"
        rx="4"
        fill="none"
        stroke="#232326"
        strokeWidth="2"
      />
      <path d="M12 8v8M8 12h8" stroke="#232326" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground">
        {n}
      </span>
      <div className="pt-1">{children}</div>
    </li>
  );
}

function IosSteps({ safari }: { safari: boolean }) {
  return (
    <ol className="space-y-4" aria-label="How to add Market Day to your home screen">
      <Step n={1}>
        Tap the <strong>Share</strong> button <ShareIcon />
        <span className="block text-base text-muted-foreground">
          {safari
            ? "It's at the bottom of Safari (at the top on iPad)."
            : "In Chrome it's at the top right. In other apps, open this page in Safari first."}
        </span>
      </Step>
      <Step n={2}>
        Scroll down and tap <strong>Add to Home Screen</strong> <AddIcon />
      </Step>
      <Step n={3}>
        Tap <strong>Add</strong>. Market Day is now on your home screen and works without signal.
      </Step>
    </ol>
  );
}

/** Explains or triggers installing. `compact` is the dismissible version shown on the Products screen. */
export function InstallCard({ compact = false }: { compact?: boolean }) {
  const install = useInstall();
  const dismissed = useLiveQuery(() => getMeta("installDismissed", false), []);

  if (install.installed) {
    return compact ? null : (
      <Card>
        <p className="text-lg font-semibold text-ok">✓ Market Day is on your home screen.</p>
      </Card>
    );
  }
  if (compact && dismissed !== false) return null;

  return (
    <Card className="space-y-3 border-2 border-primary">
      <h3 className="text-xl font-semibold">Put Market Day on your phone</h3>
      <p className="text-muted-foreground">
        One icon on your home screen. Opens like an app and works with no signal at the market.
      </p>

      {install.canPrompt ? (
        <Button big className="w-full" onClick={() => install.prompt()}>
          Install Market Day
        </Button>
      ) : install.platform === "ios" ? (
        <IosSteps safari={install.iosSafari} />
      ) : install.platform === "android" ? (
        <p>
          Open your browser menu <strong>⋮</strong> and tap <strong>Install app</strong> or{" "}
          <strong>Add to Home screen</strong>.
        </p>
      ) : (
        <p>
          Open <strong>{window.location.host}</strong> on your phone to install it there. On this
          computer you can use it right here in the browser.
        </p>
      )}

      {compact && (
        <div className="flex flex-wrap gap-2">
          <a
            className="inline-flex min-h-12 items-center font-semibold text-primary underline underline-offset-4"
            href={href({ name: "install" })}
          >
            More help
          </a>
          <Button variant="ghost" onClick={() => setMeta("installDismissed", true)}>
            Not now
          </Button>
        </div>
      )}
    </Card>
  );
}

export function InstallScreen() {
  return (
    <div className="space-y-4">
      <PageTitle>Install Market Day</PageTitle>
      <InstallCard />
      <Card className="space-y-2">
        <h3 className="text-xl font-semibold">Good to know</h3>
        <ul className="list-disc space-y-1 pl-6">
          <li>It's free. No account, no app store, no card needed.</li>
          <li>After you open it once with signal, it works offline.</li>
          <li>Your sales stay on this phone. Use Settings → Save backup now and then.</li>
          <li>Updates arrive by themselves the next time you open it with signal.</li>
        </ul>
      </Card>
    </div>
  );
}
