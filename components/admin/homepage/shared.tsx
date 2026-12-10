"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const CARD = "flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-xs";

export const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

export function move<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Up/down (and optional remove) controls — the same reliable ordering controls the footer and page-section editors use. */
export function RowTools({
  index,
  count,
  disabled,
  onMove,
  onRemove,
  label = "item",
}: {
  index: number;
  count: number;
  disabled: boolean;
  onMove: (delta: number) => void;
  onRemove?: () => void;
  label?: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button type="button" variant="ghost" size="icon" aria-label={`Move ${label} up`} disabled={disabled || index === 0} onClick={() => onMove(-1)}>
        <ArrowUp className="size-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" aria-label={`Move ${label} down`} disabled={disabled || index === count - 1} onClick={() => onMove(1)}>
        <ArrowDown className="size-4" />
      </Button>
      {onRemove && (
        <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${label}`} disabled={disabled} onClick={onRemove}>
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}

type BaseFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  max?: number;
  hint?: ReactNode;
  placeholder?: string;
};

export function TextField({ id, label, value, onChange, disabled, max, hint, placeholder }: BaseFieldProps) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} value={value} maxLength={max} placeholder={placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  );
}

export function AreaField({ id, label, value, onChange, disabled, max, hint, placeholder, rows = 3 }: BaseFieldProps & { rows?: number }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} value={value} rows={rows} maxLength={max} placeholder={placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  );
}

/** Optional link: empty = the section's built-in destination. */
export function LinkField({ id, label, value, onChange, disabled, hint }: Omit<BaseFieldProps, "max" | "placeholder">) {
  return (
    <TextField
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      disabled={disabled}
      max={500}
      placeholder="Leave empty for the default"
      hint={hint ?? <>/path, #anchor, https://…, <code>{"{home}"}</code> or <code>{"{contact}"}</code>. Empty = the built-in destination.</>}
    />
  );
}

/** Display limit: empty = the section's original built-in count. */
export function LimitField({ id, value, onChange, disabled, max, defaultCount }: { id: string; value: number | null; onChange: (value: number | null) => void; disabled: boolean; max: number; defaultCount: string }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>Items to show</FieldLabel>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value ?? ""}
        placeholder={`Default (${defaultCount})`}
        disabled={disabled}
        onChange={(e) => {
          const raw = e.target.value.trim();
          onChange(raw === "" ? null : Number(raw));
        }}
      />
      <FieldDescription>1–{max}. Leave empty for the default. Which items appear is decided by the module that manages them.</FieldDescription>
    </Field>
  );
}
