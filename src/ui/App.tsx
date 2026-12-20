import { BringScreen } from "./BringScreen";
import { PostScreen } from "./PostScreen";
import { ProductsScreen } from "./ProductsScreen";
import { SellScreen } from "./SellScreen";
import { CompareScreen } from "./CompareScreen";
import { DayScreen } from "./DayScreen";
import { HistoryScreen } from "./HistoryScreen";
import { SettingsScreen } from "./SettingsScreen";
import { InstallCard, InstallScreen } from "./Install";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import { href, useRoute, type Route } from "./router";

const tabs: { route: Route["name"]; label: string; icon: string }[] = [
  { route: "sell", label: "Sell", icon: "🛒" },
  { route: "products", label: "Products", icon: "🏷️" },
  { route: "history", label: "History", icon: "📅" },
  { route: "settings", label: "Settings", icon: "⚙️" },
];

export function App() {
  const route = useRoute();
  const activeTab =
    route.name === "day" || route.name === "compare"
      ? "history"
      : route.name === "install"
        ? "settings"
        : route.name === "post" || route.name === "bring"
          ? "sell"
          : route.name;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-charcoal px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <h1 className="text-xl font-semibold">Market Day</h1>
        </div>
      </header>
      <div className="prism-rule" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4 pb-28">
        <Screen route={route} />
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-3xl grid-cols-4">
          {tabs.map((t) => (
            <li key={t.route}>
              <a
                href={href({ name: t.route } as Route)}
                aria-current={activeTab === t.route ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center text-base font-medium ${
                  activeTab === t.route ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <span aria-hidden className="text-xl leading-none">
                  {t.icon}
                </span>
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case "sell":
      return <SellScreen />;
    case "products":
      return <ProductsWithInstall />;
    case "history":
      return <HistoryScreen />;
    case "day":
      return <DayScreen id={route.id} />;
    case "compare":
      return <CompareScreen a={route.a} b={route.b} />;
    case "settings":
      return <SettingsScreen installCard={<InstallLink />} />;
    case "install":
      return <InstallScreen />;
    case "post":
      return <PostScreen />;
    case "bring":
      return <BringScreen />;
  }
}

/** The install card appears once the vendor has added a first product, not on first load. */
function ProductsWithInstall() {
  const count = useLiveQuery(() => db.products.count(), []);
  return <ProductsScreen afterList={count ? <InstallCard compact /> : null} />;
}

function InstallLink() {
  return (
    <a
      href={href({ name: "install" })}
      className="flex min-h-16 items-center justify-between rounded-2xl bg-card p-4 text-lg font-semibold shadow-sm"
    >
      Put Market Day on your phone <span aria-hidden>→</span>
    </a>
  );
}
