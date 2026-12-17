"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  CopyIcon,
  DeleteDustbin01Icon,
  EyeOffIcon,
  EyeOnIcon,
  MultipleCrossCancelIcon,
  PlusIcon,
  SearchIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  DbOptionPill,
  DbPropTypeIcon,
  getNotionColorVars,
  OptionColorSwatches,
} from "@/components/vault/db-cell-renderer";
import {
  DB_EDITABLE_PROP_TYPES,
  DB_NUMBER_FORMAT_LABELS,
  DB_OPTION_COLORS,
  DB_PERSON_PROPS,
  DB_PROP_LABELS,
  DB_READONLY_PROPS,
  DB_ROLLUP_CALC_LABELS,
  DB_STATUS_GROUP_LABELS,
  type DbButtonAction,
  type DbExternalDbMap,
  type DbNumberFormat,
  type DbOptionColor,
  type DbPerson,
  type DbProperty,
  type DbPropType,
  type DbRollupCalc,
  type DbSelectOption,
  type DbStatusGroup,
  type DbView,
  getLiveRows,
  getPropOption,
  getRelationTargetDoc,
  getRollupKind,
  getRowPropValue,
  isOptionProp,
  makeDbUid,
  type ModusDatabaseDoc,
  SELF_DB_TARGET,
} from "@/lib/modus-db";
import { FX_FUNCTION_HELP, type FxValue, validateFormula } from "@/lib/modus-db-formula";

const PROP_TYPE_HINTS: Record<Exclude<DbPropType, "title">, string> = {
  text: "Plain text, notes, or short descriptions",
  number: "Numeric values with currency or % format",
  select: "Single choice from colored tags",
  multi_select: "Multiple colored tags per row",
  status: "To-do, In progress, and Done workflow states",
  date: "Single date, range, or time of day",
  checkbox: "True or false toggle",
  url: "Clickable web link",
  email: "Clickable email address",
  phone: "Clickable phone number link",
  person: "Assign people or collaborators",
  files: "Upload images, attachments, or embed media URLs",
  relation: "Link rows from this or another database",
  rollup: "Aggregate values across linked relation rows",
  formula: "Calculated value using expressions & functions",
  button: "One-click button to update fields or open links",
  unique_id: "Auto-incrementing ID with custom prefix",
  created_time: "Automatic creation timestamp",
  last_edited_time: "Automatic last modified timestamp",
  created_by: "Person who created the row",
  last_edited_by: "Person who last edited the row",
};

export function DbAddPropertyPanel({
  onSelectType,
  autoFocus = true,
  compact = false,
}: {
  onSelectType: (type: DbPropType, name?: string) => void;
  autoFocus?: boolean;
  compact?: boolean;
}) {
  const [name, setName] = React.useState("");
  const [typeSearch, setTypeSearch] = React.useState("");
  const nameId = React.useId();
  const typeSearchId = React.useId();

  const filteredTypes = React.useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    if (!q) return DB_EDITABLE_PROP_TYPES;
    return DB_EDITABLE_PROP_TYPES.filter(
      (type) =>
        DB_PROP_LABELS[type].toLowerCase().includes(q) ||
        type.toLowerCase().includes(q) ||
        PROP_TYPE_HINTS[type].toLowerCase().includes(q),
    );
  }, [typeSearch]);

  return (
    <div className="flex flex-col gap-3">
      <div className="space-y-1">
        <label htmlFor={nameId} className="text-[11px] font-medium text-muted-foreground">
          Property name (optional)
        </label>
        <Input
          id={nameId}
          autoFocus={autoFocus}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Owner, Budget, Category…"
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={typeSearchId} className="text-[11px] font-medium text-muted-foreground">
            Choose property type
          </label>
        </div>
        <div className="relative">
          <PikaIcon
            icon={SearchIcon}
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id={typeSearchId}
            type="search"
            value={typeSearch}
            onChange={(e) => setTypeSearch(e.target.value)}
            placeholder="Search property types…"
            className="h-8 pl-8 text-xs"
          />
        </div>
        <div
          className={`grid gap-1 ${compact ? "max-h-72 grid-cols-1 overflow-y-auto pr-0.5" : "grid-cols-1"}`}
        >
          {filteredTypes.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No matching property types.
            </p>
          ) : (
            filteredTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  onSelectType(type, name.trim() || undefined);
                  setName("");
                  setTypeSearch("");
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border/60 bg-surface/40 px-2.5 py-2 text-left transition-colors hover:border-brand-purple/45 hover:bg-brand-purple-soft/50 focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-card text-muted-foreground shadow-2xs">
                  <DbPropTypeIcon type={type} className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-foreground">
                    {DB_PROP_LABELS[type]}
                  </span>
                  {!compact && (
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {PROP_TYPE_HINTS[type]}
                    </span>
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export interface DbPropertiesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doc: ModusDatabaseDoc;
  activeView?: DbView;
  formulaCache?: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  initialTarget: string | null; // null = list, "__add__" = add new, propId = edit prop
  onAddProperty: (type: DbPropType, name?: string) => DbProperty | null;
  onUpdateProperty: (propId: string, patch: Partial<DbProperty>) => void;
  onRenameProperty?: (propId: string, nextName: string) => void;
  onChangePropertyType: (propId: string, nextType: DbPropType) => void;
  onDeleteProperty: (propId: string) => void;
  onDuplicateProperty: (propId: string) => DbProperty | null;
  onReorderProperty: (propId: string, direction: "prev" | "next") => void;
  onTogglePropertyVisible?: (propId: string, visible: boolean) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onDeleteOption: (propId: string, optionId: string) => void;
  onToggleStatusDefault?: (propId: string, optionId: string) => void;
  onPairSelfRelation?: (propId: string) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
}

export function DbPropertiesDialog({
  open,
  onOpenChange,
  doc,
  activeView,
  formulaCache,
  externalDbs,
  initialTarget,
  onAddProperty,
  onUpdateProperty,
  onRenameProperty,
  onChangePropertyType,
  onDeleteProperty,
  onDuplicateProperty,
  onReorderProperty,
  onTogglePropertyVisible,
  onAddOption,
  onChangeOptionColor,
  onDeleteOption,
  onToggleStatusDefault,
  onPairSelfRelation,
  onUpdatePeople,
}: DbPropertiesDialogProps) {
  const isMobile = useIsMobile();
  const dialogSeed = `${open ? "1" : "0"}:${initialTarget ?? ""}`;
  type SessionState = {
    seed: string;
    target: string | null;
    propSearch: string;
    newOptionName: string;
    newPersonName: string;
    confirmDeleteId: string | null;
  };
  const makeSession = React.useCallback(
    (target: string | null): SessionState => ({
      seed: dialogSeed,
      target,
      propSearch: "",
      newOptionName: "",
      newPersonName: "",
      confirmDeleteId: null,
    }),
    [dialogSeed],
  );
  const [sessionState, setSessionState] = React.useState<SessionState>(() =>
    makeSession(initialTarget),
  );
  const curSession = sessionState.seed === dialogSeed ? sessionState : makeSession(initialTarget);
  const { target, propSearch, newOptionName, newPersonName, confirmDeleteId } = curSession;
  const patchSession = React.useCallback(
    (patch: Partial<Omit<SessionState, "seed">>) => {
      setSessionState((prev) => {
        const base = prev.seed === dialogSeed ? prev : makeSession(initialTarget);
        return { ...base, ...patch };
      });
    },
    [dialogSeed, initialTarget, makeSession],
  );
  const setTarget = (next: string | null) => patchSession({ target: next });
  const setPropSearch = (next: string) => patchSession({ propSearch: next });
  const setNewOptionName = (next: string) => patchSession({ newOptionName: next });
  const setNewPersonName = (next: string) => patchSession({ newPersonName: next });
  const setConfirmDeleteId = (next: string | null) => patchSession({ confirmDeleteId: next });

  const [showFxHelp, setShowFxHelp] = React.useState(false);
  const propNameInputId = React.useId();
  const propTypeSelectId = React.useId();
  const propFormatSelectId = React.useId();
  const propExprId = React.useId();
  const propPrefixId = React.useId();

  const filteredListProps = React.useMemo(() => {
    const q = propSearch.trim().toLowerCase();
    if (!q) return doc.props;
    return doc.props.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        DB_PROP_LABELS[p.type].toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q),
    );
  }, [doc.props, propSearch]);

  const selectedProp =
    target && target !== "__add__" ? (doc.props.find((p) => p.id === target) ?? null) : null;

  const [nameDraftState, setNameDraftState] = React.useState<{ id: string; value: string } | null>(
    null,
  );
  const nameDraft =
    selectedProp && nameDraftState?.id === selectedProp.id
      ? nameDraftState.value
      : (selectedProp?.name ?? "");
  const setNameDraft = (next: string) => {
    if (selectedProp) setNameDraftState({ id: selectedProp.id, value: next });
  };

  const isAdding = target === "__add__";

  const commitPropRename = () => {
    if (!selectedProp) return;
    const clean = nameDraft.trim();
    if (!clean || clean === selectedProp.name) {
      setNameDraft(selectedProp.name);
      return;
    }
    if (onRenameProperty) onRenameProperty(selectedProp.id, clean);
    else onUpdateProperty(selectedProp.id, { name: clean });
  };

  const handleUpdateOptionField = (
    prop: DbProperty,
    optionId: string,
    patch: Partial<DbSelectOption>,
  ) => {
    const nextOptions = (prop.options ?? []).map((o) =>
      o.id === optionId ? { ...o, ...patch } : o,
    );
    onUpdateProperty(prop.id, { options: nextOptions });
  };

  const handleMoveOption = (prop: DbProperty, optionId: string, dir: -1 | 1) => {
    const opts = [...(prop.options ?? [])];
    const idx = opts.findIndex((o) => o.id === optionId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= opts.length) return;
    [opts[idx], opts[swapIdx]] = [opts[swapIdx], opts[idx]];
    onUpdateProperty(prop.id, { options: opts });
  };

  const sampleRow = getLiveRows(doc)[0];
  const formulaValidation = React.useMemo(() => {
    if (selectedProp?.type !== "formula") return null;
    const propNames = doc.props.map((p) => p.name);
    if (!sampleRow) {
      return validateFormula(selectedProp.expr ?? "", propNames);
    }
    return validateFormula(selectedProp.expr ?? "", propNames, {
      rowId: sampleRow.id,
      hasProp: (key) =>
        doc.props.some((p) => p.id === key || p.name.toLowerCase() === key.toLowerCase()),
      getPropValue: (key) => {
        const p =
          doc.props.find((x) => x.id === key) ??
          doc.props.find((x) => x.name.toLowerCase() === key.toLowerCase());
        if (!p) return null;
        const v = getRowPropValue(doc, sampleRow, p, formulaCache, undefined, externalDbs);
        if (v == null) return null;
        if (p.type === "select" || p.type === "status") return getPropOption(p, v)?.name ?? "";
        if (p.type === "multi_select" && Array.isArray(v)) {
          return v.map((id) => getPropOption(p, id)?.name ?? "").filter(Boolean);
        }
        return Array.isArray(v) ? v.map(String) : v;
      },
    });
  }, [doc, externalDbs, formulaCache, sampleRow, selectedProp]);

  const relationProps = doc.props.filter((p) => p.type === "relation");
  const selectedRollupRel =
    selectedProp?.type === "rollup"
      ? relationProps.find((p) => p.id === selectedProp.relPropId)
      : undefined;
  const rollupTargetDoc = selectedRollupRel
    ? getRelationTargetDoc(doc, selectedRollupRel, externalDbs)
    : null;
  const externalDbEntries = Object.entries(externalDbs ?? {});

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "left"}
        className={
          isMobile
            ? "flex max-h-[86dvh] w-full flex-col gap-0 overflow-hidden rounded-t-2xl p-0"
            : "flex h-full w-full flex-col gap-0 overflow-hidden p-0 data-[side=left]:sm:w-[27rem] data-[side=left]:sm:max-w-[27rem]"
        }
      >
        {isMobile && (
          <div className="flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <span className="h-1 w-10 rounded-full bg-border" />
          </div>
        )}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
          {isAdding ? (
            <div className="flex flex-col gap-4">
              <SheetHeader className="p-0 pr-8">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Back to properties list"
                    onClick={() => setTarget(null)}
                  >
                    <PikaIcon icon={ArrowLeftIcon} className="size-3.5" aria-hidden="true" />
                  </Button>
                  <SheetTitle className="font-heading text-base">New property</SheetTitle>
                </div>
                <SheetDescription className="text-xs">
                  Add a column or field to <strong>{doc.title}</strong> across all views.
                </SheetDescription>
              </SheetHeader>
              <DbAddPropertyPanel
                onSelectType={(type, name) => {
                  const created = onAddProperty(type, name);
                  if (created) setTarget(created.id);
                  else setTarget(null);
                }}
              />
            </div>
          ) : selectedProp ? (
            <div className="flex flex-col gap-4">
              <SheetHeader className="p-0 pr-8">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Back to properties list"
                    onClick={() => {
                      setTarget(null);
                      setConfirmDeleteId(null);
                    }}
                  >
                    <PikaIcon icon={ArrowLeftIcon} className="size-3.5" aria-hidden="true" />
                  </Button>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface text-brand-purple">
                    <DbPropTypeIcon type={selectedProp.type} className="size-3.5" />
                  </span>
                  <SheetTitle className="truncate font-heading text-base">
                    {selectedProp.name}
                  </SheetTitle>
                </div>
                <SheetDescription className="text-xs">
                  Customize this property&apos;s name, type, options, and visibility.
                </SheetDescription>
              </SheetHeader>

              {/* Name + Type */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor={propNameInputId} className="text-xs font-medium text-foreground">
                    Name
                  </label>
                  <Input
                    id={propNameInputId}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onBlur={commitPropRename}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitPropRename();
                      }
                    }}
                    placeholder="Property name"
                    className="h-8 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor={propTypeSelectId} className="text-xs font-medium text-foreground">
                    Type
                  </label>
                  {selectedProp.type === "title" ? (
                    <div className="flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface/60 px-2.5 text-xs text-muted-foreground">
                      <DbPropTypeIcon type="title" className="size-3.5" />
                      <span>Title (primary)</span>
                    </div>
                  ) : (
                    <NativeSelect
                      id={propTypeSelectId}
                      size="sm"
                      value={selectedProp.type}
                      onChange={(e) =>
                        onChangePropertyType(selectedProp.id, e.target.value as DbPropType)
                      }
                      className="h-8 w-full text-xs"
                    >
                      {DB_EDITABLE_PROP_TYPES.map((t) => (
                        <NativeSelectOption key={t} value={t}>
                          {DB_PROP_LABELS[t]}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  )}
                </div>
              </div>

              {/* Select / Multi-select / Status Options Editor */}
              {isOptionProp(selectedProp.type) && (
                <div className="space-y-2.5 rounded-xl border border-border/80 bg-surface/35 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">
                      {selectedProp.type === "status" ? "Status options" : "Options"}
                    </span>
                    <span className="tabular-nums text-[11px] text-muted-foreground">
                      {(selectedProp.options ?? []).length} total
                    </span>
                  </div>

                  {(selectedProp.options ?? []).length === 0 ? (
                    <p className="py-2 text-center text-[11px] text-muted-foreground">
                      No options yet. Add one below.
                    </p>
                  ) : (
                    <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                      {(selectedProp.options ?? []).map((opt, idx) => {
                        const isDefault = selectedProp.defaultOption === opt.id;
                        const optVars = getNotionColorVars(opt.color);
                        return (
                          <div
                            key={opt.id}
                            className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/70 bg-card px-2 py-1.5"
                          >
                            <Popover>
                              <PopoverTrigger
                                aria-label={`Change color for ${opt.name}`}
                                title="Change color"
                                className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-purple"
                              >
                                <span
                                  style={{ backgroundColor: optVars.fg }}
                                  className="size-3 rounded-full ring-1 ring-border"
                                />
                              </PopoverTrigger>
                              <PopoverContent align="start" className="w-auto p-2">
                                <OptionColorSwatches
                                  option={opt}
                                  propId={selectedProp.id}
                                  onChangeOptionColor={onChangeOptionColor}
                                />
                              </PopoverContent>
                            </Popover>

                            <Input
                              value={opt.name}
                              aria-label={`Option ${idx + 1} name`}
                              onChange={(e) =>
                                handleUpdateOptionField(selectedProp, opt.id, {
                                  name: e.target.value,
                                })
                              }
                              className="h-7 min-w-28 flex-1 border-transparent bg-transparent px-1.5 text-xs shadow-none hover:border-border focus-visible:border-input focus-visible:bg-background"
                            />

                            {selectedProp.type === "status" && (
                              <>
                                <NativeSelect
                                  size="sm"
                                  aria-label={`Status group for ${opt.name}`}
                                  value={opt.group ?? "todo"}
                                  onChange={(e) =>
                                    handleUpdateOptionField(selectedProp, opt.id, {
                                      group: e.target.value as DbStatusGroup,
                                    })
                                  }
                                  className="h-7 text-[11px]"
                                >
                                  {(Object.keys(DB_STATUS_GROUP_LABELS) as DbStatusGroup[]).map(
                                    (g) => (
                                      <NativeSelectOption key={g} value={g}>
                                        {DB_STATUS_GROUP_LABELS[g]}
                                      </NativeSelectOption>
                                    ),
                                  )}
                                </NativeSelect>
                                <button
                                  type="button"
                                  aria-pressed={isDefault}
                                  onClick={() =>
                                    onToggleStatusDefault
                                      ? onToggleStatusDefault(selectedProp.id, opt.id)
                                      : onUpdateProperty(selectedProp.id, {
                                          defaultOption: isDefault ? undefined : opt.id,
                                        })
                                  }
                                  title="Set as default (backfills empty rows)"
                                  className={`cursor-pointer rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                                    isDefault
                                      ? "border-brand-purple/50 bg-brand-purple-soft text-brand-purple"
                                      : "border-border text-muted-foreground hover:text-foreground"
                                  }`}
                                >
                                  Default
                                </button>
                              </>
                            )}

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                aria-label={`Move ${opt.name} up`}
                                onClick={() => handleMoveOption(selectedProp, opt.id, -1)}
                                className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <PikaIcon
                                  icon={ArrowUpIcon}
                                  className="size-3"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                disabled={idx === (selectedProp.options?.length ?? 0) - 1}
                                aria-label={`Move ${opt.name} down`}
                                onClick={() => handleMoveOption(selectedProp, opt.id, 1)}
                                className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <PikaIcon
                                  icon={ArrowDownIcon}
                                  className="size-3"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  selectedProp.type === "status" &&
                                  (selectedProp.options?.length ?? 0) <= 1
                                }
                                aria-label={`Delete option ${opt.name}`}
                                onClick={() => onDeleteOption(selectedProp.id, opt.id)}
                                className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-destructive disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <PikaIcon
                                  icon={MultipleCrossCancelIcon}
                                  className="size-3"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = newOptionName.trim();
                      if (!clean) return;
                      onAddOption(selectedProp.id, clean);
                      setNewOptionName("");
                    }}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <Input
                      value={newOptionName}
                      onChange={(e) => setNewOptionName(e.target.value)}
                      placeholder="Add new option…"
                      aria-label="New option name"
                      className="h-8 flex-1 bg-card text-xs"
                    />
                    <Button type="submit" variant="outline" size="sm" className="h-8 gap-1 text-xs">
                      <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                      <span>Add</span>
                    </Button>
                  </form>
                </div>
              )}

              {/* Relation Target & Two-way Pair */}
              {selectedProp.type === "relation" && (
                <div className="space-y-2.5 rounded-xl border border-border/80 bg-surface/35 p-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Related source</label>
                    <NativeSelect
                      size="sm"
                      value={selectedProp.targetDbPath ?? ""}
                      onChange={(e) =>
                        onUpdateProperty(selectedProp.id, {
                          targetDbPath: e.target.value || undefined,
                          pairPropId: undefined,
                        })
                      }
                      className="h-8 w-full text-xs"
                    >
                      <NativeSelectOption value={SELF_DB_TARGET}>
                        This database ({doc.title})
                      </NativeSelectOption>
                      {externalDbEntries.map(([path, extDoc]) => (
                        <NativeSelectOption key={path} value={path}>
                          {extDoc.title} ({path})
                        </NativeSelectOption>
                      ))}
                      <NativeSelectOption value="">
                        Vault Markdown notes (legacy)
                      </NativeSelectOption>
                    </NativeSelect>
                  </div>

                  {selectedProp.targetDbPath === SELF_DB_TARGET && onPairSelfRelation && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-2 text-xs">
                      <span className="text-muted-foreground">
                        {selectedProp.pairPropId
                          ? `Synced 2-way with "${doc.props.find((p) => p.id === selectedProp.pairPropId)?.name ?? "paired property"}"`
                          : "Enable reverse relation property on this database"}
                      </span>
                      {!selectedProp.pairPropId && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onPairSelfRelation(selectedProp.id)}
                          className="h-7 text-[11px]"
                        >
                          Show 2-way link
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Rollup Configuration */}
              {selectedProp.type === "rollup" && (
                <div className="space-y-2.5 rounded-xl border border-border/80 bg-surface/35 p-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Relation</label>
                    <NativeSelect
                      size="sm"
                      value={selectedProp.relPropId ?? ""}
                      onChange={(e) =>
                        onUpdateProperty(selectedProp.id, {
                          relPropId: e.target.value,
                          targetPropId: "title",
                        })
                      }
                      className="h-8 w-full text-xs"
                    >
                      <NativeSelectOption value="">Select a relation property…</NativeSelectOption>
                      {relationProps.map((rel) => (
                        <NativeSelectOption key={rel.id} value={rel.id}>
                          {rel.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>

                  {rollupTargetDoc && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-foreground">Target property</label>
                      <NativeSelect
                        size="sm"
                        value={selectedProp.targetPropId ?? "title"}
                        onChange={(e) =>
                          onUpdateProperty(selectedProp.id, { targetPropId: e.target.value })
                        }
                        className="h-8 w-full text-xs"
                      >
                        {rollupTargetDoc.props.map((tp) => (
                          <NativeSelectOption key={tp.id} value={tp.id}>
                            {tp.name} ({DB_PROP_LABELS[tp.type]})
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-foreground">Calculate</label>
                    <NativeSelect
                      size="sm"
                      value={selectedProp.rollupCalc ?? "show"}
                      onChange={(e) =>
                        onUpdateProperty(selectedProp.id, {
                          rollupCalc: e.target.value as DbRollupCalc,
                        })
                      }
                      className="h-8 w-full text-xs"
                    >
                      {(Object.keys(DB_ROLLUP_CALC_LABELS) as DbRollupCalc[]).map((c) => (
                        <NativeSelectOption key={c} value={c}>
                          {DB_ROLLUP_CALC_LABELS[c]}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              )}

              {/* Number / Formula / Numeric Rollup Display Format */}
              {(selectedProp.type === "number" ||
                selectedProp.type === "formula" ||
                (selectedProp.type === "rollup" &&
                  getRollupKind(selectedProp) === "number" &&
                  !selectedProp.rollupCalc?.startsWith("percent"))) && (
                <div className="space-y-1">
                  <label
                    htmlFor={propFormatSelectId}
                    className="text-xs font-medium text-foreground"
                  >
                    Number format
                  </label>
                  <NativeSelect
                    id={propFormatSelectId}
                    size="sm"
                    value={selectedProp.format ?? "number"}
                    onChange={(e) =>
                      onUpdateProperty(selectedProp.id, {
                        format: e.target.value as DbNumberFormat,
                      })
                    }
                    className="h-8 w-full text-xs"
                  >
                    {(Object.keys(DB_NUMBER_FORMAT_LABELS) as DbNumberFormat[]).map((fmt) => (
                      <NativeSelectOption key={fmt} value={fmt}>
                        {DB_NUMBER_FORMAT_LABELS[fmt]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              )}

              {/* Formula Expression Editor + Validator + Reference */}
              {selectedProp.type === "formula" && (
                <div className="space-y-2 rounded-xl border border-border/80 bg-surface/35 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={propExprId} className="text-xs font-semibold text-foreground">
                      Formula expression
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowFxHelp((v) => !v)}
                      className="cursor-pointer text-[11px] font-medium text-brand-purple hover:underline"
                    >
                      {showFxHelp ? "Hide functions" : "Function guide"}
                    </button>
                  </div>
                  <textarea
                    id={propExprId}
                    rows={3}
                    value={selectedProp.expr ?? ""}
                    onChange={(e) => onUpdateProperty(selectedProp.id, { expr: e.target.value })}
                    placeholder='if(prop("Estimate") > 4, "Large", "Small")'
                    className="w-full rounded-lg border border-input bg-card px-3 py-2 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                  {formulaValidation?.error ? (
                    <p className="rounded-md bg-destructive/10 px-2 py-1 text-[11px] text-destructive">
                      {formulaValidation.error}
                    </p>
                  ) : formulaValidation?.sample ? (
                    <p className="truncate text-[11px] text-muted-foreground">
                      {formulaValidation.sample}
                    </p>
                  ) : null}

                  <div className="space-y-1">
                    <span className="block text-[11px] text-muted-foreground">
                      Click a property to insert:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {doc.props
                        .filter((p) => p.id !== selectedProp.id)
                        .map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              onUpdateProperty(selectedProp.id, {
                                expr: `${selectedProp.expr ?? ""}${selectedProp.expr ? " " : ""}prop("${p.name.replace(/"/g, '\\"')}")`,
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-foreground hover:border-brand-purple/50 hover:text-brand-purple"
                          >
                            <DbPropTypeIcon
                              type={p.type}
                              className="size-3 text-muted-foreground"
                            />
                            <span>{p.name}</span>
                          </button>
                        ))}
                    </div>
                  </div>

                  {showFxHelp && (
                    <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border/70 bg-card p-2">
                      {FX_FUNCTION_HELP.map((item) => (
                        <button
                          key={item.signature}
                          type="button"
                          onClick={() =>
                            onUpdateProperty(selectedProp.id, {
                              expr: `${selectedProp.expr ?? ""}${item.insert}`,
                            })
                          }
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-[11px] hover:bg-surface"
                        >
                          <code className="font-mono font-medium text-brand-purple">
                            {item.signature}
                          </code>
                          <span className="truncate text-muted-foreground">{item.description}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Button Configuration */}
              {selectedProp.type === "button" &&
                (() => {
                  const action: DbButtonAction = selectedProp.buttonAction ?? {
                    kind: "set",
                    sets: [],
                  };
                  const editableTargets = doc.props.filter(
                    (p) => p.type !== "title" && !DB_READONLY_PROPS.has(p.type),
                  );
                  const sets = action.sets ?? [];
                  const updateAction = (patch: Partial<DbButtonAction>) =>
                    onUpdateProperty(selectedProp.id, {
                      buttonAction: { ...action, ...patch },
                    });

                  return (
                    <div className="space-y-2.5 rounded-xl border border-border/80 bg-surface/35 p-3">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-foreground">
                            Button label
                          </label>
                          <Input
                            value={selectedProp.buttonLabel ?? ""}
                            onChange={(e) =>
                              onUpdateProperty(selectedProp.id, { buttonLabel: e.target.value })
                            }
                            placeholder={selectedProp.name}
                            className="h-8 bg-card text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-foreground">Action</label>
                          <NativeSelect
                            size="sm"
                            value={action.kind}
                            onChange={(e) =>
                              updateAction({ kind: e.target.value as DbButtonAction["kind"] })
                            }
                            className="h-8 w-full text-xs"
                          >
                            <NativeSelectOption value="set">
                              Update row properties
                            </NativeSelectOption>
                            <NativeSelectOption value="open">Open row details</NativeSelectOption>
                            <NativeSelectOption value="url">Open URL template</NativeSelectOption>
                          </NativeSelect>
                        </div>
                      </div>

                      {action.kind === "url" && (
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-foreground">
                            URL (supports {"{{Property Name}}"})
                          </label>
                          <Input
                            value={action.url ?? ""}
                            onChange={(e) => updateAction({ url: e.target.value })}
                            placeholder="https://example.com/search?q={{Task}}"
                            className="h-8 bg-card font-mono text-xs"
                          />
                        </div>
                      )}

                      {action.kind === "set" && (
                        <div className="space-y-1.5">
                          {sets.map((s, idx) => {
                            const tp = doc.props.find((p) => p.id === s.prop);
                            return (
                              <div key={`${s.prop}-${idx}`} className="flex items-center gap-1.5">
                                <NativeSelect
                                  size="sm"
                                  value={s.prop}
                                  onChange={(e) =>
                                    updateAction({
                                      sets: sets.map((item, i) =>
                                        i === idx ? { prop: e.target.value, value: "" } : item,
                                      ),
                                    })
                                  }
                                  className="h-7 flex-1 text-xs"
                                >
                                  {editableTargets.map((ep) => (
                                    <NativeSelectOption key={ep.id} value={ep.id}>
                                      {ep.name}
                                    </NativeSelectOption>
                                  ))}
                                </NativeSelect>
                                {tp && isOptionProp(tp.type) ? (
                                  <NativeSelect
                                    size="sm"
                                    value={s.value}
                                    onChange={(e) =>
                                      updateAction({
                                        sets: sets.map((item, i) =>
                                          i === idx ? { ...item, value: e.target.value } : item,
                                        ),
                                      })
                                    }
                                    className="h-7 flex-1 text-xs"
                                  >
                                    <NativeSelectOption value="">Clear</NativeSelectOption>
                                    {(tp.options ?? []).map((o) => (
                                      <NativeSelectOption key={o.id} value={o.id}>
                                        {o.name}
                                      </NativeSelectOption>
                                    ))}
                                  </NativeSelect>
                                ) : tp?.type === "checkbox" ? (
                                  <NativeSelect
                                    size="sm"
                                    value={s.value}
                                    onChange={(e) =>
                                      updateAction({
                                        sets: sets.map((item, i) =>
                                          i === idx ? { ...item, value: e.target.value } : item,
                                        ),
                                      })
                                    }
                                    className="h-7 flex-1 text-xs"
                                  >
                                    <NativeSelectOption value="__toggle__">
                                      Toggle
                                    </NativeSelectOption>
                                    <NativeSelectOption value="true">Checked</NativeSelectOption>
                                    <NativeSelectOption value="false">Unchecked</NativeSelectOption>
                                  </NativeSelect>
                                ) : (
                                  <Input
                                    value={s.value}
                                    onChange={(e) =>
                                      updateAction({
                                        sets: sets.map((item, i) =>
                                          i === idx ? { ...item, value: e.target.value } : item,
                                        ),
                                      })
                                    }
                                    placeholder={
                                      tp?.type === "date" ? "YYYY-MM-DD or __now__" : "Value"
                                    }
                                    className="h-7 flex-1 bg-card text-xs"
                                  />
                                )}
                                <button
                                  type="button"
                                  aria-label="Remove step"
                                  onClick={() =>
                                    updateAction({ sets: sets.filter((_, i) => i !== idx) })
                                  }
                                  className="inline-flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-destructive"
                                >
                                  <PikaIcon icon={MultipleCrossCancelIcon} className="size-3" />
                                </button>
                              </div>
                            );
                          })}
                          {editableTargets.length > 0 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                updateAction({
                                  sets: [...sets, { prop: editableTargets[0].id, value: "" }],
                                })
                              }
                              className="h-7 gap-1 text-[11px]"
                            >
                              <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
                              <span>Add field update</span>
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* Workspace People Manager (Person / Created by / Last edited by) */}
              {DB_PERSON_PROPS.has(selectedProp.type) && onUpdatePeople && (
                <div className="space-y-2 rounded-xl border border-border/80 bg-surface/35 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Workspace people</span>
                    <span className="text-[11px] text-muted-foreground">
                      {(doc.people ?? []).length} people
                    </span>
                  </div>
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {(doc.people ?? []).map((person) => {
                      const isMe = doc.defaultPersonId === person.id;
                      return (
                        <div
                          key={person.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-1.5 text-xs"
                        >
                          <span className="truncate font-medium text-foreground">
                            {person.name}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onUpdatePeople(doc.people ?? [], person.id)}
                              className={`cursor-pointer rounded border px-1.5 py-0.5 text-[10px] ${
                                isMe
                                  ? "border-brand-purple/50 bg-brand-purple-soft text-brand-purple"
                                  : "border-border text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {isMe ? "Current user" : "Set as me"}
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${person.name}`}
                              onClick={() =>
                                onUpdatePeople(
                                  (doc.people ?? []).filter((p) => p.id !== person.id),
                                  doc.defaultPersonId === person.id
                                    ? undefined
                                    : doc.defaultPersonId,
                                )
                              }
                              className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-destructive"
                            >
                              <PikaIcon icon={MultipleCrossCancelIcon} className="size-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = newPersonName.trim();
                      if (!clean) return;
                      const people = doc.people ?? [];
                      const created: DbPerson = {
                        id: makeDbUid("u"),
                        name: clean,
                        color: DB_OPTION_COLORS[(people.length + 2) % DB_OPTION_COLORS.length],
                      };
                      onUpdatePeople([...people, created], doc.defaultPersonId ?? created.id);
                      setNewPersonName("");
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <Input
                      value={newPersonName}
                      onChange={(e) => setNewPersonName(e.target.value)}
                      placeholder="Add teammate or author name…"
                      className="h-8 flex-1 bg-card text-xs"
                    />
                    <Button type="submit" variant="outline" size="sm" className="h-8 text-xs">
                      Add
                    </Button>
                  </form>
                </div>
              )}

              {/* Unique ID Prefix */}
              {selectedProp.type === "unique_id" && (
                <div className="space-y-1.5 rounded-xl border border-border/80 bg-surface/35 p-3">
                  <label htmlFor={propPrefixId} className="text-xs font-medium text-foreground">
                    ID prefix
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      id={propPrefixId}
                      maxLength={12}
                      value={selectedProp.prefix ?? ""}
                      onChange={(e) =>
                        onUpdateProperty(selectedProp.id, {
                          prefix: e.target.value.slice(0, 12),
                        })
                      }
                      placeholder="e.g. TSK"
                      className="h-8 w-36 font-mono text-xs"
                    />
                    <span className="rounded-md bg-card px-2 py-1 font-mono text-xs text-muted-foreground">
                      Preview: {selectedProp.prefix ? `${selectedProp.prefix}-` : ""}
                      {selectedProp.next ?? 1}
                    </span>
                  </div>
                </div>
              )}

              {/* Visibility & Property Actions */}
              {selectedProp.type !== "title" && (
                <div className="flex flex-col gap-2.5 border-t border-border/70 pt-3">
                  {activeView && onTogglePropertyVisible && (
                    <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border/60 bg-surface/40 px-3 py-2 text-xs">
                      <span>Show in &ldquo;{activeView.name}&rdquo; view</span>
                      <Checkbox
                        checked={!activeView.hidden.includes(selectedProp.id)}
                        onCheckedChange={(checked) =>
                          onTogglePropertyVisible(selectedProp.id, Boolean(checked))
                        }
                        className="data-checked:border-brand-purple data-checked:bg-brand-purple data-checked:text-brand-purple-foreground"
                      />
                    </label>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const cloned = onDuplicateProperty(selectedProp.id);
                        if (cloned) setTarget(cloned.id);
                      }}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <PikaIcon icon={CopyIcon} className="size-3.5" aria-hidden="true" />
                      <span>Duplicate</span>
                    </Button>

                    {confirmDeleteId === selectedProp.id ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 text-xs"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            onDeleteProperty(selectedProp.id);
                            setConfirmDeleteId(null);
                            setTarget(null);
                          }}
                          className="h-8 text-xs"
                        >
                          Confirm delete
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmDeleteId(selectedProp.id)}
                        className="h-8 gap-1.5 border-destructive/30 text-xs text-destructive hover:bg-destructive/10"
                      >
                        <PikaIcon
                          icon={DeleteDustbin01Icon}
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        <span>Delete property</span>
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              <SheetHeader className="p-0 pr-8">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <SheetTitle className="font-heading text-base">Properties</SheetTitle>
                    <SheetDescription className="text-xs">
                      {`Search, select, add, or customize fields in "${doc.title}".`}
                    </SheetDescription>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setTarget("__add__")}
                    className="h-8 gap-1.5 bg-brand-purple px-3 text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
                  >
                    <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </Button>
                </div>
              </SheetHeader>

              <div className="relative">
                <PikaIcon
                  icon={SearchIcon}
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  autoFocus
                  value={propSearch}
                  onChange={(e) => setPropSearch(e.target.value)}
                  placeholder="Search properties to select or edit…"
                  aria-label="Search database properties"
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5 pb-2">
                {filteredListProps.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No matching properties.
                  </p>
                ) : (
                  filteredListProps.map((prop) => {
                    const idx = doc.props.findIndex((p) => p.id === prop.id);
                    const isTitle = prop.type === "title";
                    const visibleInActiveView = !activeView?.hidden.includes(prop.id);
                    const firstOpt = prop.options?.[0];
                    return (
                      <div
                        key={prop.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-surface/40 px-2.5 py-2 transition-colors hover:border-border hover:bg-surface/75"
                      >
                        <button
                          type="button"
                          onClick={() => setTarget(prop.id)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded text-left focus-visible:outline-2 focus-visible:outline-brand-purple"
                        >
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-card text-muted-foreground shadow-2xs">
                            <DbPropTypeIcon type={prop.type} className="size-3.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-foreground">
                              {prop.name}
                            </span>
                            <span className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                              <span className="shrink-0">{DB_PROP_LABELS[prop.type]}</span>
                              {isOptionProp(prop.type) && (
                                <span className="shrink-0">
                                  · {(prop.options ?? []).length} opts
                                </span>
                              )}
                              {prop.type === "number" &&
                                prop.format &&
                                prop.format !== "number" && (
                                  <span className="shrink-0">· {prop.format}</span>
                                )}
                              {prop.type === "rollup" && prop.rollupCalc && (
                                <span className="truncate">
                                  · {DB_ROLLUP_CALC_LABELS[prop.rollupCalc]}
                                </span>
                              )}
                            </span>
                          </span>
                          {firstOpt && isOptionProp(prop.type) && (
                            <span className="hidden shrink-0 xl:inline-flex">
                              <DbOptionPill option={firstOpt} isStatus={prop.type === "status"} />
                            </span>
                          )}
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5">
                          {!isTitle && activeView && onTogglePropertyVisible && (
                            <button
                              type="button"
                              aria-label={
                                visibleInActiveView
                                  ? `Hide ${prop.name} in ${activeView.name}`
                                  : `Show ${prop.name} in ${activeView.name}`
                              }
                              title={visibleInActiveView ? "Visible in view" : "Hidden in view"}
                              onClick={() => onTogglePropertyVisible(prop.id, !visibleInActiveView)}
                              className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-brand-purple ${
                                visibleInActiveView ? "text-foreground" : "text-muted-foreground/50"
                              }`}
                            >
                              <PikaIcon
                                icon={visibleInActiveView ? EyeOnIcon : EyeOffIcon}
                                className="size-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          )}
                          {!isTitle && !propSearch.trim() && (
                            <>
                              <button
                                type="button"
                                disabled={idx <= 1}
                                aria-label={`Move ${prop.name} up`}
                                onClick={() => onReorderProperty(prop.id, "prev")}
                                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <PikaIcon
                                  icon={ArrowUpIcon}
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                disabled={idx >= doc.props.length - 1}
                                aria-label={`Move ${prop.name} down`}
                                onClick={() => onReorderProperty(prop.id, "next")}
                                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <PikaIcon
                                  icon={ArrowDownIcon}
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            aria-label={`Edit ${prop.name}`}
                            onClick={() => setTarget(prop.id)}
                            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
                          >
                            <PikaIcon
                              icon={ChevronRightIcon}
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export const DbPropertiesSidebar = DbPropertiesDialog;
