import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { db, getMeta, setMeta, type Product } from "../db/db";
import { formatPrice } from "../lib/money";
import { getOpenDay, todayIso } from "../services/days";
import { availableToday, caption, MAX_PHOTOS, type PostItem } from "../services/post";
import { Button, Card, Field, inputClass, PageTitle } from "./components";
import { downloadFile } from "./download";
import { drawPost, toPng } from "./drawPost";
import { href } from "./router";

export function PostScreen() {
  const data = useLiveQuery(async () => {
    const day = (await getOpenDay()) ?? null;
    const products = await db.products
      .orderBy("sortOrder")
      .filter((p) => p.active)
      .toArray();
    const sales = day ? await db.sales.where("dayId").equals(day.id).toArray() : [];
    return {
      products,
      available: availableToday(products, day, sales).map((p) => p.id),
      market: day?.marketName || (await getMeta("lastMarketName", "")),
      note: await getMeta("postNote", ""),
    };
  }, []);

  if (!data) return null;
  if (data.products.length === 0) {
    return (
      <div>
        <PageTitle>Make a post</PageTitle>
        <p className="mb-2 text-muted-foreground">Add what you sell first, then come back.</p>
        <a
          className="inline-flex min-h-12 items-center text-primary underline"
          href={href({ name: "products" })}
        >
          Add products
        </a>
      </div>
    );
  }
  return <PostEditor {...data} />;
}

function PostEditor({
  products,
  available,
  market: savedMarket,
  note: savedNote,
}: {
  products: Product[];
  available: string[];
  market: string;
  note: string;
}) {
  const [headline, setHeadline] = useState("Fresh today");
  const [market, setMarket] = useState(savedMarket);
  const [note, setNote] = useState(savedNote);
  const [picked, setPicked] = useState(() => new Set(available));
  const [photos, setPhotos] = useState<ImageBitmap[]>([]);
  const [words, setWords] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);

  // Keyed by content: saving the note re-reads the products, and that must not redraw the picture
  // (the buttons would go dead just as they're tapped).
  const itemsKey = JSON.stringify(
    products.filter((p) => picked.has(p.id)).map(({ name, priceCents }) => ({ name, priceCents })),
  );
  const items = useMemo(() => JSON.parse(itemsKey) as PostItem[], [itemsKey]);
  const post = caption({ headline, market, note }, items);
  const text = words ?? post;

  // The picture is ready before the Share tap: phones only open the share sheet straight from a tap.
  useEffect(() => {
    let stale = false;
    const work = document.createElement("canvas");
    const timer = setTimeout(async () => {
      try {
        await drawPost(work, { headline, market, note }, items, photos);
        const blob = await toPng(work);
        if (stale || !canvas.current) return;
        canvas.current.width = work.width;
        canvas.current.height = work.height;
        canvas.current.getContext("2d")?.drawImage(work, 0, 0);
        setFile(new File([blob], `fresh-today-${todayIso()}.png`, { type: "image/png" }));
      } catch {
        if (!stale) setError("Couldn't make the picture on this phone.");
      }
    }, 150);
    return () => {
      stale = true;
      clearTimeout(timer);
      setFile(null);
    };
  }, [headline, market, note, items, photos]);

  async function addPhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    setError("");
    const room = MAX_PHOTOS - photos.length;
    const loaded = await Promise.all(
      files.slice(0, room).map((f) => createImageBitmap(f).catch(() => null)),
    );
    const good = loaded.filter((b) => b !== null);
    if (good.length < loaded.length) setError("One of those files isn't a photo I can read.");
    else if (files.length > room) setError(`The picture holds ${MAX_PHOTOS} photos.`);
    setPhotos((p) => [...p, ...good].slice(0, MAX_PHOTOS));
  }

  async function copy(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  async function share() {
    if (!file) return;
    setStatus("");
    setError("");
    // Started, not awaited, so the share sheet still counts as coming from this tap.
    const copied = copy();
    try {
      await navigator.share({ files: [file], text });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setError("Sharing didn't work here. Save the picture and copy the words instead.");
      }
      return;
    }
    if (await copied) setStatus("If the words didn't come along, paste them. They're copied.");
  }

  const canShare = !!file && !!navigator.canShare?.({ files: [file] });

  return (
    <div className="space-y-4">
      <PageTitle>Make a post</PageTitle>
      <p className="text-muted-foreground">
        A picture and the words for Facebook or Instagram. It's made on your phone, and nothing is
        posted until you post it.
      </p>

      <Card className="space-y-3">
        <h3 className="text-xl font-semibold">Photos</h3>
        <p className="text-muted-foreground">Optional. Add up to {MAX_PHOTOS}.</p>
        <div className="flex flex-wrap gap-2">
          {photos.length < MAX_PHOTOS && (
            <label className="inline-flex min-h-12 cursor-pointer items-center rounded-xl border-2 border-border bg-card px-4 text-lg font-semibold focus-within:outline-3 focus-within:outline-ring">
              Add photos
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={addPhotos}
              />
            </label>
          )}
          {photos.length > 0 && (
            <Button variant="secondary" onClick={() => setPhotos([])}>
              Remove {photos.length === 1 ? "photo" : `${photos.length} photos`}
            </Button>
          )}
        </div>
      </Card>

      <Card>
        <fieldset>
          <legend className="mb-1 text-xl font-semibold">What's on the table?</legend>
          <ul>
            {products.map((p) => (
              <li key={p.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-6 w-6 shrink-0 accent-primary"
                    checked={picked.has(p.id)}
                    onChange={() =>
                      setPicked((s) => {
                        const next = new Set(s);
                        if (!next.delete(p.id)) next.add(p.id);
                        return next;
                      })
                    }
                  />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-muted-foreground">{formatPrice(p.priceCents)}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </Card>

      <Card className="space-y-3">
        <Field label="Headline">
          <input
            className={inputClass}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            maxLength={40}
          />
        </Field>
        <Field label="Where">
          <input
            className={inputClass}
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            maxLength={60}
            placeholder="Downtown Saturday Market"
          />
        </Field>
        <Field label="When, or a note" hint="Optional. It's kept for next time.">
          <input
            className={inputClass}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => void setMeta("postNote", note.trim())}
            maxLength={80}
            placeholder="8 to 1, by the fountain"
          />
        </Field>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-xl font-semibold">Your post</h3>
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Picture for your post: ${headline || "Fresh today"}, ${items.length} products`}
          className="mx-auto block w-full max-w-sm rounded-xl border border-border"
          data-testid="post-picture"
        />
        <Field label="Words">
          <textarea
            className={`${inputClass} py-2`}
            rows={Math.min(12, text.split("\n").length + 1)}
            value={text}
            onChange={(e) => setWords(e.target.value)}
          />
        </Field>
        {words !== null && words !== post && (
          <Button variant="ghost" onClick={() => setWords(null)}>
            Start the words over
          </Button>
        )}
        {error && (
          <p role="alert" className="font-medium text-warn">
            {error}
          </p>
        )}
        {canShare && (
          <Button big className="w-full" onClick={share}>
            Share
          </Button>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            disabled={!file}
            onClick={() => {
              if (!file) return;
              downloadFile(file);
              setStatus("Picture saved.");
            }}
          >
            Save picture
          </Button>
          <Button
            variant="secondary"
            onClick={async () =>
              setStatus((await copy()) ? "Words copied." : "Couldn't copy. Select the words above.")
            }
          >
            Copy words
          </Button>
        </div>
        <p role="status" className="text-base text-muted-foreground">
          {status}
        </p>
      </Card>
    </div>
  );
}
