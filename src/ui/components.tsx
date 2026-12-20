import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-[#4c3390]",
  secondary: "bg-card text-foreground border-2 border-border hover:border-primary",
  ghost: "bg-transparent text-primary underline underline-offset-4",
  danger: "bg-card text-warn border-2 border-warn hover:bg-warn-bg",
};

export function Button({
  variant = "primary",
  big = false,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; big?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-colors disabled:opacity-50 ${
        big ? "min-h-16 text-xl" : "min-h-12 text-lg"
      } ${variants[variant]} ${className}`}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-card p-4 shadow-sm ${className}`}>{children}</section>;
}

export function PageTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-2xl font-semibold">{children}</h2>
      {aside}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-base text-muted-foreground">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-base font-medium text-warn">
          {error}
        </span>
      )}
    </label>
  );
}

export const inputClass =
  "block w-full min-h-12 rounded-xl border-2 border-border bg-card px-3 text-lg focus:border-primary focus:outline-none";

export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel: string;
  danger?: boolean;
}

/** In-app confirm dialog. Returns [ask, element]; render element once. */
export function useConfirm(): [(o: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(
    null,
  );
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (state && d && !d.open) d.showModal();
  }, [state]);

  const close = (v: boolean) => {
    ref.current?.close();
    state?.resolve(v);
    setState(null);
  };

  const ask = (o: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...o, resolve }));

  const element = state ? (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close(false);
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl bg-card p-5 text-foreground backdrop:bg-black/50"
      aria-labelledby="confirm-title"
    >
      <h2 id="confirm-title" className="text-xl font-semibold">
        {state.title}
      </h2>
      {state.body && <p className="mt-2 text-muted-foreground">{state.body}</p>}
      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={() => close(false)}>
          Cancel
        </Button>
        <Button variant={state.danger ? "danger" : "primary"} onClick={() => close(true)}>
          {state.confirmLabel}
        </Button>
      </div>
    </dialog>
  ) : null;

  return [ask, element];
}
