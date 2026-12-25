"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

const field =
  "block min-h-12 w-full rounded-field border-2 border-transparent bg-input px-3 py-2.5 text-text placeholder:text-muted aria-invalid:border-peach";

function Field({ label, error, hint, id, children }: { label: string; error?: string; hint?: string; id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="text-small text-muted">{label}</label>
      {children}
      {hint && !error && <p className="text-small text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-small text-peach">{error}</p>}
    </div>
  );
}
type Extra = { label: string; error?: string; hint?: string };
const invalid = (id: string, error?: string) => (error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {});

/** Text, date, time or email box with its label. */
export function TextInput({ label, error, hint, className = "", ...props }: ComponentProps<"input"> & Extra) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <input id={id} className={`${field} ${className}`} {...invalid(id, error)} {...props} />
    </Field>
  );
}

/** Number box that opens the number keypad. Keep its value as text and turn it into a number when saving. */
export function NumberInput({ decimals = false, ...props }: Omit<ComponentProps<typeof TextInput>, "type" | "inputMode"> & { decimals?: boolean }) {
  return <TextInput type="number" step={decimals ? "any" : 1} min={0} inputMode={decimals ? "decimal" : "numeric"} {...props} />;
}

export function SelectInput({ label, error, hint, className = "", ...props }: ComponentProps<"select"> & Extra) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <select id={id} className={`${field} ${className}`} {...invalid(id, error)} {...props} />
    </Field>
  );
}

/** Several lines of text, sent with a form's Save button. */
export function TextArea({ label, error, hint, className = "", rows = 3, ...props }: ComponentProps<"textarea"> & Extra) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <textarea id={id} rows={rows} className={`${field} ${className}`} {...invalid(id, error)} {...props} />
    </Field>
  );
}

/** Several lines that save by themselves shortly after typing stops, and when leaving the box. */
export function AutoSaveTextArea({ label, initial, onSave, onChange, rows = 4, placeholder }: {
  label: string; initial: string; rows?: number; placeholder?: string;
  onSave: (text: string) => Promise<{ ok: boolean }>;
  onChange?: (text: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const saved = useRef(initial);
  const latest = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const queue = useRef(Promise.resolve());
  const save = useRef(onSave);
  useEffect(() => { save.current = onSave; });

  // One save at a time, always with the newest text, so an older save can never land last.
  const flush = useRef(() => {
    clearTimeout(timer.current);
    queue.current = queue.current.then(async () => {
      const value = latest.current;
      if (value === saved.current) return;
      setState("saving");
      const ok = await save.current(value).then((r) => r.ok, () => false);
      if (ok) saved.current = value;
      setState(ok ? "saved" : "failed");
    });
  });
  useEffect(() => {
    const run = flush.current;
    return () => run();
  }, []);

  return (
    <Field label={label} id={id}>
      <textarea id={id} rows={rows} className={field} placeholder={placeholder} value={text}
        onChange={(e) => {
          setText(e.target.value);
          latest.current = e.target.value;
          onChange?.(e.target.value);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => flush.current(), 800);
        }}
        onBlur={() => flush.current()} />
      <p role="status" className="min-h-[18px] text-small text-muted">
        {{ idle: "", saving: "Saving", saved: "Saved", failed: "Not saved yet. It tries again when you type or leave the box." }[state]}
      </p>
    </Field>
  );
}
