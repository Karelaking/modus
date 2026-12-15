"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ChevronDownIcon,
  File02Icon,
  LinkChainHorizontalIcon,
  PlusIcon,
} from "@pikaicons/core-free";

import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DB_OPTION_COLORS,
  DB_READONLY_PROPS,
  type DbOptionColor,
  type DbProperty,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  getPropDisplayText,
  getPropOption,
  getRowPropValue,
  makeDbUid,
  type ModusDatabaseDoc,
  parseDateRangeValue,
  sanitizeExternalCellUrl,
} from "@/lib/modus-db";
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultFileRecord } from "@/lib/modus-vault";

const PILL_COLOR_CLASSES: Record<DbOptionColor, string> = {
  default: "border-border/80 bg-surface text-foreground",
  purple: "border-brand-purple/30 bg-brand-purple-soft text-brand-purple",
  blue: "border-blue-500/25 bg-blue-500/12 text-blue-700 dark:text-blue-300",
  green: "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  amber: "border-amber-500/30 bg-amber-500/14 text-amber-800 dark:text-amber-300",
  red: "border-rose-500/25 bg-rose-500/12 text-rose-700 dark:text-rose-300",
  pink: "border-pink-500/25 bg-pink-500/12 text-pink-700 dark:text-pink-300",
};

export function DbOptionPill({
  option,
  isStatus = false,
}: {
  option: DbSelectOption;
  isStatus?: boolean;
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight ${PILL_COLOR_CLASSES[option.color] ?? PILL_COLOR_CLASSES.default}`}
    >
      {isStatus && (
        <span
          aria-hidden="true"
          className={`size-1.5 shrink-0 rounded-full ${
            option.group === "done"
              ? "bg-emerald-500"
              : option.group === "doing"
                ? "bg-blue-500"
                : "bg-muted-foreground/60"
          }`}
        />
      )}
      <span className="truncate">{option.name || "Untitled"}</span>
    </span>
  );
}

export interface DbCellValueProps {
  doc: ModusDatabaseDoc;
  row: DbRow;
  prop: DbProperty;
  formulaCache?: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  compact?: boolean;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption?: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onOpenRow?: (rowId: string) => void;
  onOpenVaultNote?: (target: string) => void;
}

export function DbCellValue({
  doc,
  row,
  prop,
  formulaCache,
  vaultFiles,
  compact = false,
  onUpdateValue,
  onAddOption,
  onOpenRow,
  onOpenVaultNote,
}: DbCellValueProps) {
  const [editingText, setEditingText] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [popoverOpen, setPopoverOpen] = React.useState(false);
  const [newOptName, setNewOptName] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const startDateId = React.useId();
  const endDateId = React.useId();

  const val = getRowPropValue(doc, row, prop, formulaCache);
  const readOnly = DB_READONLY_PROPS.has(prop.type);

  React.useEffect(() => {
    if (editingText) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingText]);

  if (prop.type === "checkbox") {
    const checked = Boolean(val);
    return (
      <input
        type="checkbox"
        aria-label={prop.name}
        checked={checked}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onUpdateValue(row.id, prop.id, e.target.checked)}
        className="size-4 cursor-pointer rounded accent-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
      />
    );
  }

  if (prop.type === "select" || prop.type === "status") {
    const current = getPropOption(prop, val);
    return (
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger
          onClick={(e) => e.stopPropagation()}
          className="inline-flex min-h-6 max-w-full cursor-pointer items-center gap-1 rounded px-0.5 text-left transition-colors hover:bg-surface/80 focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          {current ? (
            <DbOptionPill option={current} isStatus={prop.type === "status"} />
          ) : (
            <span className="text-xs text-muted-foreground/60">—</span>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-56 p-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-col gap-0.5">
            {(prop.options ?? []).map((opt) => {
              const active = opt.id === val;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onUpdateValue(row.id, prop.id, active ? "" : opt.id);
                    setPopoverOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                    active ? "bg-brand-purple-soft" : "hover:bg-surface"
                  }`}
                >
                  <DbOptionPill option={opt} isStatus={prop.type === "status"} />
                  {active && <span className="text-xs text-brand-purple">✓</span>}
                </button>
              );
            })}
          </div>
          {onAddOption && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = newOptName.trim();
                if (!clean) return;
                const color =
                  DB_OPTION_COLORS[(prop.options?.length ?? 0) % DB_OPTION_COLORS.length];
                const created = onAddOption(prop.id, clean, color);
                if (created) {
                  onUpdateValue(row.id, prop.id, created.id);
                  setNewOptName("");
                  setPopoverOpen(false);
                }
              }}
              className="mt-1.5 flex items-center gap-1 border-t border-border/70 pt-1.5"
            >
              <Input
                value={newOptName}
                onChange={(e) => setNewOptName(e.target.value)}
                placeholder="New option..."
                className="h-7 text-xs"
              />
              <button
                type="submit"
                aria-label="Add option"
                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-surface hover:text-brand-purple"
              >
                <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
              </button>
            </form>
          )}
        </PopoverContent>
      </Popover>
    );
  }

  if (prop.type === "multi_select") {
    const selectedIds = Array.isArray(val) ? val : [];
    const selectedSet = new Set(selectedIds);
    const selectedOpts = selectedIds
      .map((id) => getPropOption(prop, id))
      .filter((o): o is DbSelectOption => Boolean(o));

    return (
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger
          onClick={(e) => e.stopPropagation()}
          className="inline-flex min-h-6 max-w-full cursor-pointer flex-wrap items-center gap-1 rounded px-0.5 text-left transition-colors hover:bg-surface/80 focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          {selectedOpts.length > 0 ? (
            selectedOpts.map((opt) => <DbOptionPill key={opt.id} option={opt} />)
          ) : (
            <span className="text-xs text-muted-foreground/60">—</span>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-56 p-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-col gap-0.5">
            {(prop.options ?? []).map((opt) => {
              const active = selectedSet.has(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    const next = active
                      ? selectedIds.filter((id) => id !== opt.id)
                      : [...selectedIds, opt.id];
                    onUpdateValue(row.id, prop.id, next);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                    active ? "bg-brand-purple-soft" : "hover:bg-surface"
                  }`}
                >
                  <DbOptionPill option={opt} />
                  {active && <span className="text-xs text-brand-purple">✓</span>}
                </button>
              );
            })}
          </div>
          {onAddOption && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = newOptName.trim();
                if (!clean) return;
                const color =
                  DB_OPTION_COLORS[(prop.options?.length ?? 0) % DB_OPTION_COLORS.length];
                const created = onAddOption(prop.id, clean, color);
                if (created) {
                  onUpdateValue(row.id, prop.id, [...selectedIds, created.id]);
                  setNewOptName("");
                }
              }}
              className="mt-1.5 flex items-center gap-1 border-t border-border/70 pt-1.5"
            >
              <Input
                value={newOptName}
                onChange={(e) => setNewOptName(e.target.value)}
                placeholder="Add tag..."
                className="h-7 text-xs"
              />
              <button
                type="submit"
                aria-label="Add tag"
                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-surface hover:text-brand-purple"
              >
                <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
              </button>
            </form>
          )}
        </PopoverContent>
      </Popover>
    );
  }

  if (prop.type === "date") {
    const parsed = parseDateRangeValue(val);
    const display = getPropDisplayText(doc, row, prop, formulaCache);
    return (
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger
          onClick={(e) => e.stopPropagation()}
          className="inline-flex min-h-6 max-w-full cursor-pointer items-center gap-1 rounded px-1 text-left text-xs text-foreground transition-colors hover:bg-surface/80 focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          {display ? (
            <span className="truncate tabular-nums">{display}</span>
          ) : (
            <span className="text-muted-foreground/60">—</span>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-64 space-y-2.5 p-3"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="space-y-1">
            <label htmlFor={startDateId} className="text-[11px] font-medium text-muted-foreground">
              Start date
            </label>
            <Input
              id={startDateId}
              type="date"
              value={parsed?.start.slice(0, 10) ?? ""}
              onChange={(e) => {
                const start = e.target.value;
                if (!start) {
                  onUpdateValue(row.id, prop.id, "");
                } else {
                  const end = parsed?.end ? parsed.end.slice(0, 10) : "";
                  onUpdateValue(row.id, prop.id, end && end >= start ? `${start}/${end}` : start);
                }
              }}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={endDateId} className="text-[11px] font-medium text-muted-foreground">
              End date (optional range)
            </label>
            <Input
              id={endDateId}
              type="date"
              value={parsed?.end.slice(0, 10) ?? ""}
              onChange={(e) => {
                const end = e.target.value;
                const start = parsed?.start.slice(0, 10) || end;
                if (!start) return;
                onUpdateValue(row.id, prop.id, end && end > start ? `${start}/${end}` : start);
              }}
              className="h-8 text-xs"
            />
          </div>
          {parsed && (
            <button
              type="button"
              onClick={() => {
                onUpdateValue(row.id, prop.id, "");
                setPopoverOpen(false);
              }}
              className="w-full cursor-pointer rounded-md border border-border py-1 text-xs text-muted-foreground hover:bg-surface hover:text-foreground"
            >
              Clear date
            </button>
          )}
        </PopoverContent>
      </Popover>
    );
  }

  if (prop.type === "relation") {
    const linked = Array.isArray(val) ? val : [];
    const linkedSet = new Set(linked);
    return (
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger
          onClick={(e) => e.stopPropagation()}
          className="inline-flex min-h-6 max-w-full cursor-pointer flex-wrap items-center gap-1 rounded px-0.5 text-left focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          {linked.length > 0 ? (
            linked.map((target) => (
              <span
                key={target}
                className="inline-flex max-w-full items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-brand-purple hover:border-brand-purple/50"
              >
                <PikaIcon icon={File02Icon} className="size-3 shrink-0" aria-hidden="true" />
                {onOpenVaultNote ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenVaultNote(target);
                    }}
                    className="cursor-pointer truncate hover:underline"
                  >
                    {target.replace(/\.md$/i, "")}
                  </button>
                ) : (
                  <span className="truncate">{target.replace(/\.md$/i, "")}</span>
                )}
              </span>
            ))
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground/60">
              <PikaIcon icon={LinkChainHorizontalIcon} className="size-3" aria-hidden="true" />
              <span>Link note</span>
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="max-h-64 w-64 overflow-y-auto p-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
            Link vault notes
          </div>
          {vaultFiles.map((f) => {
            const active = linkedSet.has(f.path);
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => {
                  const next = active
                    ? linked.filter((item) => item !== f.path)
                    : [...linked, f.path];
                  onUpdateValue(row.id, prop.id, next);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs ${
                  active ? "bg-brand-purple-soft text-brand-purple" : "hover:bg-surface"
                }`}
              >
                <span className="truncate">{f.title}</span>
                {active && <span>✓</span>}
              </button>
            );
          })}
        </PopoverContent>
      </Popover>
    );
  }

  if (editingText && !readOnly) {
    const commitDraft = () => {
      setEditingText(false);
      if (prop.type === "number") {
        const clean = draft.trim();
        if (!clean) {
          onUpdateValue(row.id, prop.id, null);
        } else {
          const num = parseFloat(clean.replace(/[,₹$%\s]/g, ""));
          if (Number.isFinite(num)) onUpdateValue(row.id, prop.id, num);
        }
      } else {
        onUpdateValue(row.id, prop.id, draft);
      }
    };

    return (
      <Input
        ref={inputRef}
        type={prop.type === "number" ? "text" : prop.type === "email" ? "email" : "text"}
        value={draft}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commitDraft();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setEditingText(false);
          }
        }}
        className="h-7 w-full rounded border-brand-purple/50 bg-background px-1.5 text-xs shadow-none"
      />
    );
  }

  const displayText = getPropDisplayText(doc, row, prop, formulaCache);
  const safeUrl =
    prop.type === "url" && typeof val === "string" ? sanitizeExternalCellUrl(val) : null;

  return (
    <div className="group/cell flex min-h-6 w-full items-center justify-between gap-1.5 rounded px-1">
      {prop.type === "url" && safeUrl ? (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="min-w-0 flex-1 truncate text-xs text-brand-purple underline underline-offset-2"
        >
          {displayText}
        </a>
      ) : prop.type === "email" && displayText ? (
        <a
          href={`mailto:${displayText}`}
          onClick={(e) => e.stopPropagation()}
          className="min-w-0 flex-1 truncate text-xs text-brand-purple underline underline-offset-2"
        >
          {displayText}
        </a>
      ) : readOnly ? (
        <span className="min-w-0 flex-1 truncate text-xs tabular-nums text-muted-foreground">
          {displayText || <span className="text-muted-foreground/50">—</span>}
        </span>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDraft(val == null ? "" : String(val));
            setEditingText(true);
          }}
          className="min-w-0 flex-1 cursor-text truncate rounded text-left text-xs hover:bg-surface/65 focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          <span
            className={
              prop.type === "title"
                ? "font-medium text-foreground"
                : prop.type === "number"
                  ? "tabular-nums text-foreground"
                  : "text-foreground"
            }
          >
            {displayText || (
              <span className="text-muted-foreground/50">
                {prop.type === "title" ? "Untitled" : "—"}
              </span>
            )}
          </span>
        </button>
      )}

      {prop.type === "title" && onOpenRow && !compact && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenRow(row.id);
          }}
          className="shrink-0 cursor-pointer rounded border border-border/80 bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground opacity-0 transition-opacity group-hover/cell:opacity-100 hover:border-brand-purple/40 hover:text-brand-purple focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          Open
        </button>
      )}
    </div>
  );
}

export function nextOptionColorForProp(prop: DbProperty): DbOptionColor {
  return DB_OPTION_COLORS[(prop.options?.length ?? 0) % DB_OPTION_COLORS.length];
}

export function createNewOptionObject(
  name: string,
  color: DbOptionColor,
  isStatus: boolean,
): DbSelectOption {
  return {
    id: makeDbUid("opt"),
    name,
    color,
    ...(isStatus ? { group: "todo" as const } : {}),
  };
}

export function PropMenuButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-surface hover:text-foreground"
    >
      <span>{label}</span>
      <PikaIcon icon={ChevronDownIcon} className="size-3" aria-hidden="true" />
    </button>
  );
}
