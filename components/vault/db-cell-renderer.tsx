"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  CalendarIcon,
  CheckTickCircleIcon,
  ClockIcon,
  CodeIcon,
  DatabaseIcon,
  EnvelopeIcon,
  ExternalLinkSquareIcon,
  File02Icon,
  FilterHorizontalIcon,
  LinkChainHorizontalIcon,
  PlusIcon,
  SearchIcon,
  TagIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  addDaysToYmd,
  DB_COLOR_LABELS,
  DB_OPTION_COLORS,
  DB_READONLY_PROPS,
  type DbOptionColor,
  type DbProperty,
  type DbPropType,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  formatYmd,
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

export const QUICK_ROW_EMOJIS = [
  "🚀",
  "🎨",
  "✅",
  "🔥",
  "📌",
  "💡",
  "📊",
  "📝",
  "⚡",
  "🎯",
  "📅",
  "🧩",
  "📚",
  "🛠️",
  "🌿",
  "⭐",
] as const;

export function getNotionColorVars(color: DbOptionColor = "default"): {
  bg: string;
  fg: string;
} {
  return {
    bg: `var(--notion-b-${color})`,
    fg: `var(--notion-t-${color})`,
  };
}

export function DbPropTypeIcon({
  type,
  className = "size-3.5",
}: {
  type: DbPropType;
  className?: string;
}) {
  switch (type) {
    case "title":
    case "text":
      return <PikaIcon icon={File02Icon} className={className} aria-hidden="true" />;
    case "date":
      return <PikaIcon icon={CalendarIcon} className={className} aria-hidden="true" />;
    case "created_time":
    case "last_edited_time":
      return <PikaIcon icon={ClockIcon} className={className} aria-hidden="true" />;
    case "checkbox":
      return <PikaIcon icon={CheckTickCircleIcon} className={className} aria-hidden="true" />;
    case "url":
    case "relation":
      return <PikaIcon icon={LinkChainHorizontalIcon} className={className} aria-hidden="true" />;
    case "email":
      return <PikaIcon icon={EnvelopeIcon} className={className} aria-hidden="true" />;
    case "formula":
      return <PikaIcon icon={CodeIcon} className={className} aria-hidden="true" />;
    case "select":
    case "multi_select":
    case "status":
      return <PikaIcon icon={TagIcon} className={className} aria-hidden="true" />;
    default:
      return <PikaIcon icon={FilterHorizontalIcon} className={className} aria-hidden="true" />;
  }
}

function CheckGlyph({ className = "size-3 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  );
}

function OptionColorSwatches({
  option,
  propId,
  onChangeOptionColor,
}: {
  option: DbSelectOption;
  propId: string;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-0.5">
      {DB_OPTION_COLORS.slice(1).map((c) => {
        const active = optColorEquals(option.color, c);
        return (
          <button
            key={c}
            type="button"
            title={DB_COLOR_LABELS[c]}
            aria-label={`Set ${option.name} color to ${DB_COLOR_LABELS[c]}`}
            aria-pressed={active}
            onClick={() => onChangeOptionColor(propId, option.id, c)}
            className="inline-flex size-4 cursor-pointer items-center justify-center rounded-sm hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            <span
              style={{ backgroundColor: getNotionColorVars(c).fg }}
              className={`size-2.5 rounded-full transition-transform ${
                active
                  ? "scale-110 ring-1 ring-foreground ring-offset-1 ring-offset-popover"
                  : "opacity-70"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}

function optColorEquals(current: DbOptionColor | undefined, target: DbOptionColor): boolean {
  return (current ?? "default") === target;
}

export function RowIconPicker({
  icon,
  onSelect,
  size = "sm",
}: {
  icon?: string;
  onSelect: (nextIcon: string) => void;
  size?: "sm" | "lg";
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        onClick={(e) => e.stopPropagation()}
        aria-label={icon ? `Change row icon (${icon})` : "Add row icon"}
        title="Pick row icon"
        className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-purple ${
          size === "lg" ? "size-9 text-2xl" : "size-5 text-xs"
        }`}
      >
        {icon || (
          <PikaIcon
            icon={File02Icon}
            className={
              size === "lg" ? "size-5 text-muted-foreground" : "size-3.5 text-muted-foreground"
            }
            aria-hidden="true"
          />
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-48 p-2" onClick={(e) => e.stopPropagation()}>
        <div className="grid grid-cols-4 gap-1">
          {QUICK_ROW_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => {
                onSelect(em);
                setOpen(false);
              }}
              className={`flex h-8 cursor-pointer items-center justify-center rounded-md text-base transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-purple ${
                icon === em ? "bg-brand-purple-soft" : ""
              }`}
            >
              {em}
            </button>
          ))}
        </div>
        {icon && (
          <button
            type="button"
            onClick={() => {
              onSelect("");
              setOpen(false);
            }}
            className="mt-1.5 w-full cursor-pointer rounded-md border border-border py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            Remove icon
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function DbEmptyState({
  hasActiveFilter,
  itemLabel = "row",
  onAddRow,
  onClearFilters,
  className = "",
}: {
  hasActiveFilter?: boolean;
  itemLabel?: string;
  onAddRow?: () => void;
  onClearFilters?: () => void;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2.5 px-6 py-10 text-center ${className}`}
    >
      <span className="flex size-9 items-center justify-center rounded-lg bg-surface text-muted-foreground">
        <PikaIcon
          icon={hasActiveFilter ? SearchIcon : DatabaseIcon}
          className="size-4"
          aria-hidden="true"
        />
      </span>
      <div className="space-y-1">
        <p className="text-xs font-medium text-foreground">
          {hasActiveFilter ? `No matching ${itemLabel}s` : `No ${itemLabel}s yet`}
        </p>
        <p className="max-w-xs text-[11px] leading-relaxed text-muted-foreground">
          {hasActiveFilter
            ? "Adjust your search or active filters, or add a new entry matching the current view."
            : `Create your first ${itemLabel} to start organizing structured items in this database.`}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
        {hasActiveFilter && onClearFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearFilters}
            className="h-7 text-xs"
          >
            Clear filters
          </Button>
        )}
        {onAddRow && (
          <Button
            type="button"
            size="sm"
            onClick={onAddRow}
            className="h-7 gap-1 bg-brand-purple px-2.5 text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
          >
            <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
            <span>New {itemLabel}</span>
          </Button>
        )}
      </div>
    </div>
  );
}

export function DbOptionPill({
  option,
  isStatus = false,
}: {
  option: DbSelectOption;
  isStatus?: boolean;
}) {
  const vars = getNotionColorVars(option.color);
  return (
    <span
      style={{
        backgroundColor: vars.bg,
        color: vars.fg,
      }}
      className="inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium leading-tight"
    >
      {isStatus &&
        (option.group === "done" ? (
          <CheckGlyph className="size-2.5 shrink-0" />
        ) : (
          <span
            aria-hidden="true"
            style={{ backgroundColor: vars.fg }}
            className="size-1.5 shrink-0 rounded-full opacity-85"
          />
        ))}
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
  onUpdateRowIcon?: (rowId: string, nextIcon: string) => void;
  onAddOption?: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor?: (propId: string, optionId: string, color: DbOptionColor) => void;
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
  onUpdateRowIcon,
  onAddOption,
  onChangeOptionColor,
  onOpenRow,
  onOpenVaultNote,
}: DbCellValueProps) {
  const [editingText, setEditingText] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [popoverOpen, setPopoverOpen] = React.useState(false);
  const [newOptName, setNewOptName] = React.useState("");
  const [relationQuery, setRelationQuery] = React.useState("");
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
            <span className="text-xs text-muted-foreground/50">—</span>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-60 p-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-col gap-0.5">
            {(prop.options ?? []).map((opt) => {
              const active = opt.id === val;
              return (
                <div
                  key={opt.id}
                  className={`flex items-center justify-between gap-1 rounded-md px-1.5 py-1 ${
                    active ? "bg-brand-purple-soft/80" : "hover:bg-surface"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateValue(row.id, prop.id, active ? "" : opt.id);
                      setPopoverOpen(false);
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left text-xs"
                  >
                    <DbOptionPill option={opt} isStatus={prop.type === "status"} />
                  </button>
                  {onChangeOptionColor && (
                    <OptionColorSwatches
                      option={opt}
                      propId={prop.id}
                      onChangeOptionColor={onChangeOptionColor}
                    />
                  )}
                </div>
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
                  DB_OPTION_COLORS[((prop.options?.length ?? 0) + 1) % DB_OPTION_COLORS.length];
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
            <span className="text-xs text-muted-foreground/50">—</span>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-60 p-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-col gap-0.5">
            {(prop.options ?? []).map((opt) => {
              const active = selectedSet.has(opt.id);
              return (
                <div
                  key={opt.id}
                  className={`flex items-center justify-between gap-1 rounded-md px-1.5 py-1 ${
                    active ? "bg-brand-purple-soft/80" : "hover:bg-surface"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const next = active
                        ? selectedIds.filter((id) => id !== opt.id)
                        : [...selectedIds, opt.id];
                      onUpdateValue(row.id, prop.id, next);
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-1.5 text-left text-xs"
                  >
                    <DbOptionPill option={opt} />
                    {active && <CheckGlyph className="size-3 shrink-0 text-brand-purple" />}
                  </button>
                  {onChangeOptionColor && (
                    <OptionColorSwatches
                      option={opt}
                      propId={prop.id}
                      onChangeOptionColor={onChangeOptionColor}
                    />
                  )}
                </div>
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
                  DB_OPTION_COLORS[((prop.options?.length ?? 0) + 1) % DB_OPTION_COLORS.length];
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
          className="inline-flex min-h-6 max-w-full cursor-pointer items-center gap-1 rounded px-0.5 text-left text-xs transition-colors hover:bg-surface/80 focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          {display ? (
            <span
              style={{
                backgroundColor: getNotionColorVars("blue").bg,
                color: getNotionColorVars("blue").fg,
              }}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums"
            >
              <PikaIcon icon={CalendarIcon} className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{display}</span>
            </span>
          ) : (
            <span className="text-muted-foreground/50">—</span>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-64 space-y-2.5 p-3"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1">
            {(
              [
                { label: "Today", offset: 0 },
                { label: "Tomorrow", offset: 1 },
                { label: "+7 days", offset: 7 },
              ] as const
            ).map((preset) => {
              const ymd = addDaysToYmd(formatYmd(new Date()), preset.offset);
              const isSelected = parsed?.start.slice(0, 10) === ymd && !parsed?.end;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    onUpdateValue(row.id, prop.id, ymd);
                    setPopoverOpen(false);
                  }}
                  className={`flex-1 cursor-pointer rounded-md border px-1.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple ${
                    isSelected
                      ? "border-brand-purple/50 bg-brand-purple-soft text-brand-purple"
                      : "border-border bg-surface/60 text-muted-foreground hover:bg-surface hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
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
    const q = relationQuery.trim().toLowerCase();
    const matchingFiles = q
      ? vaultFiles.filter(
          (f) => f.title.toLowerCase().includes(q) || f.path.toLowerCase().includes(q),
        )
      : vaultFiles;

    return (
      <div className="flex min-h-6 max-w-full flex-wrap items-center gap-1">
        {linked.map((target) => (
          <span
            key={target}
            style={{
              backgroundColor: getNotionColorVars("purple").bg,
              color: getNotionColorVars("purple").fg,
            }}
            className="inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium"
          >
            <PikaIcon icon={File02Icon} className="size-3 shrink-0" aria-hidden="true" />
            {onOpenVaultNote ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenVaultNote(target);
                }}
                className="cursor-pointer truncate hover:underline focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                {target.replace(/\.md$/i, "")}
              </button>
            ) : (
              <span className="truncate">{target.replace(/\.md$/i, "")}</span>
            )}
          </span>
        ))}
        <Popover
          open={popoverOpen}
          onOpenChange={(open) => {
            setPopoverOpen(open);
            if (!open) setRelationQuery("");
          }}
        >
          <PopoverTrigger
            onClick={(e) => e.stopPropagation()}
            aria-label={linked.length > 0 ? "Edit linked notes" : "Link note"}
            className="inline-flex min-h-6 cursor-pointer items-center gap-1 rounded px-1 text-left text-xs text-muted-foreground transition-colors hover:bg-surface/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            <PikaIcon
              icon={LinkChainHorizontalIcon}
              className="size-3 shrink-0"
              aria-hidden="true"
            />
            {linked.length === 0 && <span className="text-muted-foreground/70">Link note</span>}
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={6}
            className="w-64 space-y-1.5 p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-1 text-[11px] font-semibold text-foreground">Link vault notes</div>
            {vaultFiles.length > 6 && (
              <Input
                type="search"
                value={relationQuery}
                onChange={(e) => setRelationQuery(e.target.value)}
                placeholder="Filter notes…"
                aria-label="Filter vault notes"
                className="h-7 text-xs"
              />
            )}
            <div className="max-h-52 space-y-0.5 overflow-y-auto">
              {matchingFiles.length === 0 ? (
                <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                  No matching notes
                </p>
              ) : (
                matchingFiles.map((f) => {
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
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                        active ? "bg-brand-purple-soft text-brand-purple" : "hover:bg-surface"
                      }`}
                    >
                      <span className="truncate">{f.title}</span>
                      {active && <CheckGlyph className="size-3 shrink-0 text-brand-purple" />}
                    </button>
                  );
                })
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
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
    <div className="group/cell flex min-h-6 w-full items-center justify-between gap-1.5 rounded px-0.5">
      {prop.type === "title" && onUpdateRowIcon && !compact && (
        <RowIconPicker icon={row.icon} onSelect={(em) => onUpdateRowIcon(row.id, em)} />
      )}

      {prop.type === "url" && safeUrl ? (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          style={{
            backgroundColor: getNotionColorVars("blue").bg,
            color: getNotionColorVars("blue").fg,
          }}
          className="inline-flex min-w-0 items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium underline-offset-2 hover:underline"
        >
          <PikaIcon icon={LinkChainHorizontalIcon} className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{displayText}</span>
        </a>
      ) : prop.type === "email" && displayText ? (
        <a
          href={`mailto:${displayText}`}
          onClick={(e) => e.stopPropagation()}
          style={{
            backgroundColor: getNotionColorVars("green").bg,
            color: getNotionColorVars("green").fg,
          }}
          className="inline-flex min-w-0 items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium underline-offset-2 hover:underline"
        >
          <PikaIcon icon={EnvelopeIcon} className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{displayText}</span>
        </a>
      ) : readOnly ? (
        <span
          className={`min-w-0 flex-1 truncate text-xs tabular-nums ${
            prop.type === "unique_id"
              ? "inline-flex w-fit rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
              : prop.type === "formula"
                ? "font-medium text-brand-purple"
                : "text-muted-foreground"
          }`}
        >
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
          className="min-w-0 flex-1 cursor-text truncate rounded px-1 py-0.5 text-left text-xs hover:bg-surface/75 focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          <span
            className={
              prop.type === "title"
                ? "font-medium text-foreground"
                : prop.type === "number"
                  ? "inline-block rounded bg-surface/80 px-1.5 py-0.5 font-medium tabular-nums text-foreground"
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
          aria-label={`Open ${row.title || "Untitled"} in side peek`}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/80 bg-card px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase opacity-0 shadow-2xs transition-opacity group-hover/cell:opacity-100 group-focus-within/cell:opacity-100 pointer-coarse:opacity-85 hover:border-brand-purple/40 hover:text-brand-purple focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          <PikaIcon icon={ExternalLinkSquareIcon} className="size-2.5" aria-hidden="true" />
          <span>Open</span>
        </button>
      )}
    </div>
  );
}

export function nextOptionColorForProp(prop: DbProperty): DbOptionColor {
  return DB_OPTION_COLORS[((prop.options?.length ?? 0) + 1) % DB_OPTION_COLORS.length];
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
