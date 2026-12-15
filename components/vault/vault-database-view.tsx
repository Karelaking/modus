"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckTickCircleIcon,
  CodeIcon,
  DatabaseIcon,
  DownloadBarDownIcon,
  File02Icon,
  FilterFunnelIcon,
  FilterHorizontalIcon,
  GridDashboard02Icon,
  LayoutGridStackLeftIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  StarIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DbBoardView } from "@/components/vault/db-board-view";
import { createNewOptionObject, nextOptionColorForProp } from "@/components/vault/db-cell-renderer";
import { DbCalendarView, DbGalleryView, DbListView } from "@/components/vault/db-extra-views";
import { DbRowPeek } from "@/components/vault/db-row-peek";
import { DbTableView } from "@/components/vault/db-table-view";
import {
  createDatabaseRow,
  DB_PROP_LABELS,
  DB_RELATIVE_DATES,
  DB_VIEW_LABELS,
  type DbOptionColor,
  type DbProperty,
  type DbPropType,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  type DbViewType,
  defaultStatusOptions,
  exportDatabaseToCsv,
  FILTER_OPS_BY_KIND,
  getFilterOpKind,
  isOptionProp,
  makeDatabaseView,
  makeDbUid,
  type ModusDatabaseDoc,
  parseDatabaseMarkdown,
  queryDatabaseRows,
  serializeDatabaseMarkdown,
} from "@/lib/modus-db";
import type { VaultEditorSettings, VaultFileRecord } from "@/lib/modus-vault";

export interface VaultDatabaseViewProps {
  file: VaultFileRecord;
  allFiles: VaultFileRecord[];
  settings: VaultEditorSettings;
  saveState: "saved" | "saving" | "dirty" | "error";
  onRetrySave?: () => void;
  onChangeMarkdown: (nextMarkdown: string) => void;
  onTogglePin: () => void;
  onOpenWikiLink: (target: string) => void;
  onDownloadMarkdown: () => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
}

function getViewIcon(type: DbViewType) {
  switch (type) {
    case "board":
      return GridDashboard02Icon;
    case "calendar":
      return CalendarIcon;
    case "gallery":
      return LayoutGridStackLeftIcon;
    case "list":
      return File02Icon;
    default:
      return DatabaseIcon;
  }
}

export function VaultDatabaseView({
  file,
  allFiles,
  settings,
  saveState,
  onRetrySave,
  onChangeMarkdown,
  onTogglePin,
  onOpenWikiLink,
  onDownloadMarkdown,
  onCreateStandaloneNote,
}: VaultDatabaseViewProps) {
  const [doc, setDoc] = React.useState<ModusDatabaseDoc>(() =>
    parseDatabaseMarkdown(file.content, file.title),
  );
  const [sourceMode, setSourceMode] = React.useState(false);
  const [rawSource, setRawSource] = React.useState(file.content);

  // Ephemeral UI state (never marks the file dirty)
  const [activeViewId, setActiveViewId] = React.useState<string>(() => doc.views[0]?.id ?? "");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [peekRowId, setPeekRowId] = React.useState<string | null>(null);

  const lastFilePathRef = React.useRef(file.path);
  const lastSerializedRef = React.useRef(file.content);

  React.useEffect(() => {
    if (lastFilePathRef.current !== file.path) {
      lastFilePathRef.current = file.path;
      lastSerializedRef.current = file.content;
      const next = parseDatabaseMarkdown(file.content, file.title);
      setDoc(next);
      setRawSource(file.content);
      setActiveViewId(next.views[0]?.id ?? "");
      setSearchQuery("");
      setPeekRowId(null);
    }
  }, [file.content, file.path, file.title]);

  const commitDoc = React.useCallback(
    (updater: (prev: ModusDatabaseDoc) => ModusDatabaseDoc) => {
      setDoc((prev) => {
        const next = updater(prev);
        const serialized = serializeDatabaseMarkdown(next);
        lastSerializedRef.current = serialized;
        setRawSource(serialized);
        onChangeMarkdown(serialized);
        return next;
      });
    },
    [onChangeMarkdown],
  );

  const activeView = React.useMemo(
    () => doc.views.find((v) => v.id === activeViewId) ?? doc.views[0],
    [activeViewId, doc.views],
  );

  const deferredSearch = React.useDeferredValue(searchQuery);
  const { rows: filteredRows, formulaCache } = React.useMemo(
    () => queryDatabaseRows(doc, activeView, deferredSearch),
    [activeView, deferredSearch, doc],
  );

  const handleUpdateValue = React.useCallback(
    (rowId: string, propId: string, nextVal: DbPropValue) => {
      const now = new Date().toISOString();
      commitDoc((prev) => ({
        ...prev,
        rows: prev.rows.map((r) => {
          if (r.id !== rowId) return r;
          if (propId === "title") {
            return { ...r, title: typeof nextVal === "string" ? nextVal : "", updatedAt: now };
          }
          const nextProps = { ...r.props };
          if (
            nextVal === null ||
            nextVal === undefined ||
            nextVal === "" ||
            nextVal === false ||
            (Array.isArray(nextVal) && nextVal.length === 0)
          ) {
            delete nextProps[propId];
          } else {
            nextProps[propId] = nextVal;
          }
          return { ...r, props: nextProps, updatedAt: now };
        }),
      }));
    },
    [commitDoc],
  );

  const handleAddOption = React.useCallback(
    (propId: string, name: string, color?: DbOptionColor): DbSelectOption | null => {
      let created: DbSelectOption | null = null;
      commitDoc((prev) => ({
        ...prev,
        props: prev.props.map((p) => {
          if (p.id !== propId || !isOptionProp(p.type)) return p;
          const opt = createNewOptionObject(
            name,
            color ?? nextOptionColorForProp(p),
            p.type === "status",
          );
          created = opt;
          return { ...p, options: [...(p.options ?? []), opt] };
        }),
      }));
      return created;
    },
    [commitDoc],
  );

  const handleAddRow = React.useCallback(
    (preset?: Record<string, DbPropValue>, openPeek = false) => {
      let createdId = "";
      commitDoc((prev) => {
        const res = createDatabaseRow(prev, activeView, { preset });
        createdId = res.row.id;
        return res.nextDoc;
      });
      if (openPeek && createdId) {
        setPeekRowId(createdId);
      }
    },
    [activeView, commitDoc],
  );

  const handleDeleteRows = React.useCallback(
    (rowIds: string[]) => {
      const targetSet = new Set(rowIds);
      commitDoc((prev) => ({
        ...prev,
        rows: prev.rows.filter((r) => !targetSet.has(r.id)),
      }));
    },
    [commitDoc],
  );

  const handleUpdateView = React.useCallback(
    (patch: Partial<DbView>) => {
      if (!activeView) return;
      commitDoc((prev) => ({
        ...prev,
        views: prev.views.map((v) => (v.id === activeView.id ? { ...v, ...patch } : v)),
      }));
    },
    [activeView, commitDoc],
  );

  const handleAddView = React.useCallback(
    (type: DbViewType) => {
      const view = makeDatabaseView(type, doc.props);
      commitDoc((prev) => ({
        ...prev,
        views: [...prev.views, view],
      }));
      setActiveViewId(view.id);
    },
    [commitDoc, doc.props],
  );

  const handleAddProperty = React.useCallback(
    (type: DbPropType) => {
      const id = makeDbUid("p");
      const newProp: DbProperty = {
        id,
        name: DB_PROP_LABELS[type],
        type,
        ...(type === "status"
          ? { options: defaultStatusOptions(), defaultOption: "st_todo" }
          : type === "select" || type === "multi_select"
            ? { options: [] }
            : {}),
        ...(type === "number" || type === "formula" ? { format: "number" } : {}),
        ...(type === "formula" ? { expr: "" } : {}),
        ...(type === "unique_id" ? { prefix: "ID", next: 1 } : {}),
      };

      commitDoc((prev) => ({
        ...prev,
        props: [...prev.props, newProp],
        views: prev.views.map((v) => ({
          ...v,
          order: v.order.includes(id) ? v.order : [...v.order, id],
        })),
      }));
    },
    [commitDoc],
  );

  const handleUpdateProperty = React.useCallback(
    (propId: string, patch: Partial<DbProperty>) => {
      commitDoc((prev) => ({
        ...prev,
        props: prev.props.map((p) => (p.id === propId ? { ...p, ...patch } : p)),
      }));
    },
    [commitDoc],
  );

  const handleDeleteProperty = React.useCallback(
    (propId: string) => {
      if (propId === "title") return;
      commitDoc((prev) => ({
        ...prev,
        props: prev.props.filter((p) => p.id !== propId),
        views: prev.views.map((v) => ({
          ...v,
          order: v.order.filter((id) => id !== propId),
          hidden: v.hidden.filter((id) => id !== propId),
          filters: v.filters.filter((f) => f.prop !== propId),
          sorts: v.sorts.filter((s) => s.prop !== propId),
          freezeCol: v.freezeCol === propId ? undefined : v.freezeCol,
          group: v.group === propId ? undefined : v.group,
          dateProp: v.dateProp === propId ? undefined : v.dateProp,
        })),
      }));
    },
    [commitDoc],
  );

  const handleExportCsv = () => {
    const csv = exportDatabaseToCsv(doc, filteredRows, doc.props);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${doc.title || "database"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePromoteToNote = React.useCallback(
    async (row: DbRow) => {
      if (!onCreateStandaloneNote) return;
      const body = `# ${row.title || "Untitled"}\n\n${row.body || ""}\n`;
      const createdPath = await onCreateStandaloneNote(
        row.title || "Untitled Row Note",
        body,
        file.folder,
      );
      if (createdPath) {
        commitDoc((prev) => ({
          ...prev,
          rows: prev.rows.map((r) => (r.id === row.id ? { ...r, linkedNotePath: createdPath } : r)),
        }));
      }
    },
    [commitDoc, file.folder, onCreateStandaloneNote],
  );

  const noValueOps = new Set(["empty", "not_empty", "checked", "unchecked"]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Top Utility Bar */}
      <div className="sticky top-12 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur-md sm:px-6 md:top-0">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <PikaIcon
            icon={DatabaseIcon}
            className="size-3.5 shrink-0 text-brand-purple"
            aria-hidden="true"
          />
          {file.folder && (
            <span className="hidden truncate text-muted-foreground sm:inline">{file.folder} /</span>
          )}
          <h1 className="truncate text-xs font-medium text-foreground">{doc.title}</h1>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            {saveState === "saved" && (
              <>
                <PikaIcon
                  icon={CheckTickCircleIcon}
                  className="size-3 text-success"
                  aria-hidden="true"
                />
                <span>Saved</span>
              </>
            )}
            {saveState === "saving" && (
              <>
                <PikaIcon
                  icon={RefreshIcon}
                  className="size-3 animate-spin text-brand-purple"
                  aria-hidden="true"
                />
                <span>Saving...</span>
              </>
            )}
            {saveState === "dirty" && <span>Unsaved</span>}
            {saveState === "error" && (
              <span className="inline-flex items-center gap-1 text-destructive">
                <PikaIcon icon={AlertCircleIcon} className="size-3" aria-hidden="true" />
                <span>Save failed</span>
                {onRetrySave && (
                  <button type="button" onClick={onRetrySave} className="underline">
                    Retry
                  </button>
                )}
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSourceMode((prev) => !prev)}
            className={`h-8 gap-1.5 px-2.5 text-xs ${sourceMode ? "border-brand-purple/50 bg-brand-purple-soft text-brand-purple" : ""}`}
          >
            <PikaIcon icon={CodeIcon} className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{sourceMode ? "Views" : ".db.md"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            title="Export CSV"
            className="h-8 gap-1.5 px-2.5 text-xs"
          >
            <PikaIcon icon={DownloadBarDownIcon} className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">CSV</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={file.pinned ? "Unpin database" : "Pin database"}
            onClick={onTogglePin}
            className={file.pinned ? "text-brand-purple" : "text-muted-foreground"}
          >
            <PikaIcon icon={StarIcon} className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Download .db.md file"
            onClick={onDownloadMarkdown}
            className="text-muted-foreground"
          >
            <PikaIcon icon={DownloadBarDownIcon} className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
          {/* Header Title & Description */}
          <header className="space-y-1">
            <Input
              value={doc.title}
              onChange={(e) => commitDoc((prev) => ({ ...prev, title: e.target.value }))}
              aria-label="Database title"
              className="h-auto border-0 bg-transparent px-0 font-heading text-2xl font-semibold tracking-tight shadow-none focus-visible:ring-0 sm:text-3xl"
            />
            {doc.description && <p className="text-xs text-muted-foreground">{doc.description}</p>}
          </header>

          {sourceMode ? (
            <textarea
              value={rawSource}
              onChange={(e) => {
                const nextRaw = e.target.value;
                setRawSource(nextRaw);
                setDoc(parseDatabaseMarkdown(nextRaw, file.title));
                onChangeMarkdown(nextRaw);
              }}
              aria-label="Raw .db.md Markdown source"
              className="min-h-[28rem] w-full rounded-xl border border-border bg-card p-4 font-mono text-xs leading-relaxed text-foreground outline-none focus-visible:border-brand-purple"
            />
          ) : (
            <>
              {/* View Switcher Tabs + Filter / Sort / Search / New Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 pb-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                  {doc.views.map((view) => {
                    const active = view.id === activeView?.id;
                    const Icon = getViewIcon(view.type);
                    return (
                      <button
                        key={view.id}
                        type="button"
                        onClick={() => setActiveViewId(view.id)}
                        className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-border bg-card text-foreground shadow-xs"
                            : "border-transparent text-muted-foreground hover:bg-surface hover:text-foreground"
                        }`}
                      >
                        <PikaIcon
                          icon={Icon}
                          className={`size-3.5 ${active ? "text-brand-purple" : ""}`}
                          aria-hidden="true"
                        />
                        <span>{view.name}</span>
                      </button>
                    );
                  })}

                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label="Add view"
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground hover:bg-surface hover:text-foreground"
                    >
                      <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Add view</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-40">
                      {(Object.keys(DB_VIEW_LABELS) as DbViewType[]).map((type) => (
                        <DropdownMenuItem key={type} onClick={() => handleAddView(type)}>
                          {DB_VIEW_LABELS[type]}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Right Toolbar: Filter, Sort, Search, + New */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {searchOpen && (
                    <Input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter rows..."
                      aria-label="Search database rows"
                      className="h-8 w-40 text-xs"
                    />
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Search rows"
                    onClick={() => {
                      if (searchOpen) setSearchQuery("");
                      setSearchOpen((prev) => !prev);
                    }}
                    className={searchOpen ? "bg-surface text-foreground" : "text-muted-foreground"}
                  >
                    <PikaIcon icon={SearchIcon} className="size-3.5" aria-hidden="true" />
                  </Button>

                  {/* Filter Popover */}
                  {activeView && (
                    <Popover>
                      <PopoverTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className={`h-8 gap-1 px-2 text-xs ${
                              activeView.filters.length > 0
                                ? "bg-brand-purple-soft text-brand-purple"
                                : "text-muted-foreground"
                            }`}
                          />
                        }
                      >
                        <PikaIcon icon={FilterFunnelIcon} className="size-3.5" aria-hidden="true" />
                        <span>
                          Filter
                          {activeView.filters.length > 0 ? ` (${activeView.filters.length})` : ""}
                        </span>
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        className="w-[min(26rem,calc(100vw-2rem))] space-y-2.5 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">Filters</span>
                          {activeView.filters.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateView({
                                  filterOp: activeView.filterOp === "and" ? "or" : "and",
                                })
                              }
                              className="cursor-pointer rounded border border-border px-2 py-0.5 text-[11px] font-medium hover:bg-surface"
                            >
                              Match: {activeView.filterOp.toUpperCase()}
                            </button>
                          )}
                        </div>

                        {activeView.filters.map((rule) => {
                          const prop = doc.props.find((p) => p.id === rule.prop) ?? doc.props[0];
                          const kind = getFilterOpKind(prop.type);
                          const ops = FILTER_OPS_BY_KIND[kind];
                          return (
                            <div key={rule.id} className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={rule.prop}
                                onChange={(e) => {
                                  const nextProp = doc.props.find((p) => p.id === e.target.value);
                                  const nextOps =
                                    FILTER_OPS_BY_KIND[getFilterOpKind(nextProp?.type ?? "text")];
                                  handleUpdateView({
                                    filters: activeView.filters.map((f) =>
                                      f.id === rule.id
                                        ? {
                                            ...f,
                                            prop: e.target.value,
                                            op: nextOps[0]?.op ?? "contains",
                                            value: "",
                                          }
                                        : f,
                                    ),
                                  });
                                }}
                                className="h-7 rounded border border-border bg-background px-1.5 text-xs"
                              >
                                {doc.props.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>

                              <select
                                value={rule.op}
                                onChange={(e) =>
                                  handleUpdateView({
                                    filters: activeView.filters.map((f) =>
                                      f.id === rule.id ? { ...f, op: e.target.value } : f,
                                    ),
                                  })
                                }
                                className="h-7 rounded border border-border bg-background px-1.5 text-xs"
                              >
                                {ops.map((item) => (
                                  <option key={item.op} value={item.op}>
                                    {item.label}
                                  </option>
                                ))}
                              </select>

                              {!noValueOps.has(rule.op) &&
                                (isOptionProp(prop.type) ? (
                                  <select
                                    value={rule.value}
                                    onChange={(e) =>
                                      handleUpdateView({
                                        filters: activeView.filters.map((f) =>
                                          f.id === rule.id ? { ...f, value: e.target.value } : f,
                                        ),
                                      })
                                    }
                                    className="h-7 flex-1 rounded border border-border bg-background px-1.5 text-xs"
                                  >
                                    <option value="">Any</option>
                                    {(prop.options ?? []).map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.name}
                                      </option>
                                    ))}
                                  </select>
                                ) : kind === "date" ? (
                                  <select
                                    value={rule.value}
                                    onChange={(e) =>
                                      handleUpdateView({
                                        filters: activeView.filters.map((f) =>
                                          f.id === rule.id ? { ...f, value: e.target.value } : f,
                                        ),
                                      })
                                    }
                                    className="h-7 flex-1 rounded border border-border bg-background px-1.5 text-xs"
                                  >
                                    <option value="">Choose date…</option>
                                    {Object.entries(DB_RELATIVE_DATES).map(([k, spec]) => (
                                      <option key={k} value={k}>
                                        {spec.label}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <Input
                                    value={rule.value}
                                    onChange={(e) =>
                                      handleUpdateView({
                                        filters: activeView.filters.map((f) =>
                                          f.id === rule.id ? { ...f, value: e.target.value } : f,
                                        ),
                                      })
                                    }
                                    placeholder="Value…"
                                    className="h-7 flex-1 text-xs"
                                  />
                                ))}

                              <button
                                type="button"
                                aria-label="Remove filter"
                                onClick={() =>
                                  handleUpdateView({
                                    filters: activeView.filters.filter((f) => f.id !== rule.id),
                                  })
                                }
                                className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:text-destructive"
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleUpdateView({
                              filters: [
                                ...activeView.filters,
                                { id: makeDbUid("flt"), prop: "title", op: "contains", value: "" },
                              ],
                            })
                          }
                          className="h-7 w-full text-xs"
                        >
                          + Add filter rule
                        </Button>
                      </PopoverContent>
                    </Popover>
                  )}

                  {/* Sort Popover */}
                  {activeView && (
                    <Popover>
                      <PopoverTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className={`h-8 gap-1 px-2 text-xs ${
                              activeView.sorts.length > 0
                                ? "bg-brand-purple-soft text-brand-purple"
                                : "text-muted-foreground"
                            }`}
                          />
                        }
                      >
                        <PikaIcon
                          icon={FilterHorizontalIcon}
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        <span>
                          Sort{activeView.sorts.length > 0 ? ` (${activeView.sorts.length})` : ""}
                        </span>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="w-72 space-y-2.5 p-3">
                        <div className="text-xs font-semibold text-foreground">Sort</div>
                        {activeView.sorts.map((sort, idx) => (
                          <div key={`${sort.prop}-${idx}`} className="flex items-center gap-1.5">
                            <select
                              value={sort.prop}
                              onChange={(e) =>
                                handleUpdateView({
                                  sorts: activeView.sorts.map((s, i) =>
                                    i === idx ? { ...s, prop: e.target.value } : s,
                                  ),
                                })
                              }
                              className="h-7 flex-1 rounded border border-border bg-background px-1.5 text-xs"
                            >
                              {doc.props.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateView({
                                  sorts: activeView.sorts.map((s, i) =>
                                    i === idx ? { ...s, desc: !s.desc } : s,
                                  ),
                                })
                              }
                              className="h-7 cursor-pointer rounded border border-border px-2 text-xs hover:bg-surface"
                            >
                              {sort.desc ? "Desc" : "Asc"}
                            </button>
                            <button
                              type="button"
                              aria-label="Remove sort"
                              onClick={() =>
                                handleUpdateView({
                                  sorts: activeView.sorts.filter((_, i) => i !== idx),
                                })
                              }
                              className="cursor-pointer rounded px-1.5 text-xs text-muted-foreground hover:text-destructive"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleUpdateView({
                              sorts: [...activeView.sorts, { prop: "title", desc: false }],
                            })
                          }
                          className="h-7 w-full text-xs"
                        >
                          + Add sort
                        </Button>
                      </PopoverContent>
                    </Popover>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleAddRow(undefined, activeView?.type !== "table")}
                    className="h-8 gap-1.5 rounded-lg bg-brand-purple px-3 text-xs font-medium text-brand-purple-foreground hover:bg-brand-purple/90"
                  >
                    <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                    <span>New</span>
                  </Button>
                </div>
              </div>

              {/* Active View Body */}
              {activeView?.type === "table" && (
                <DbTableView
                  doc={doc}
                  view={activeView}
                  rows={filteredRows}
                  formulaCache={formulaCache}
                  vaultFiles={allFiles}
                  onUpdateValue={handleUpdateValue}
                  onAddOption={handleAddOption}
                  onAddRow={() => handleAddRow()}
                  onDeleteRows={handleDeleteRows}
                  onOpenRow={(id) => setPeekRowId(id)}
                  onOpenVaultNote={onOpenWikiLink}
                  onResizeColumn={(propId, width) =>
                    handleUpdateView({ widths: { ...activeView.widths, [propId]: width } })
                  }
                  onUpdateView={handleUpdateView}
                  onAddProperty={handleAddProperty}
                  onUpdateProperty={handleUpdateProperty}
                  onDeleteProperty={handleDeleteProperty}
                />
              )}

              {activeView?.type === "board" && (
                <DbBoardView
                  doc={doc}
                  view={activeView}
                  rows={filteredRows}
                  formulaCache={formulaCache}
                  vaultFiles={allFiles}
                  onUpdateValue={handleUpdateValue}
                  onAddOption={handleAddOption}
                  onAddRowWithPreset={(preset) => handleAddRow(preset, true)}
                  onOpenRow={(id) => setPeekRowId(id)}
                  onOpenVaultNote={onOpenWikiLink}
                />
              )}

              {activeView?.type === "list" && (
                <DbListView
                  doc={doc}
                  view={activeView}
                  rows={filteredRows}
                  formulaCache={formulaCache}
                  vaultFiles={allFiles}
                  onUpdateValue={handleUpdateValue}
                  onAddOption={handleAddOption}
                  onAddRow={(preset) => handleAddRow(preset, true)}
                  onOpenRow={(id) => setPeekRowId(id)}
                  onOpenVaultNote={onOpenWikiLink}
                />
              )}

              {activeView?.type === "gallery" && (
                <DbGalleryView
                  doc={doc}
                  view={activeView}
                  rows={filteredRows}
                  formulaCache={formulaCache}
                  vaultFiles={allFiles}
                  onUpdateValue={handleUpdateValue}
                  onAddOption={handleAddOption}
                  onAddRow={(preset) => handleAddRow(preset, true)}
                  onOpenRow={(id) => setPeekRowId(id)}
                  onOpenVaultNote={onOpenWikiLink}
                />
              )}

              {activeView?.type === "calendar" && (
                <DbCalendarView
                  doc={doc}
                  view={activeView}
                  rows={filteredRows}
                  formulaCache={formulaCache}
                  vaultFiles={allFiles}
                  onUpdateValue={handleUpdateValue}
                  onAddOption={handleAddOption}
                  onAddRow={(preset) => handleAddRow(preset, true)}
                  onOpenRow={(id) => setPeekRowId(id)}
                  onOpenVaultNote={onOpenWikiLink}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Row Side Peek Drawer */}
      <DbRowPeek
        doc={doc}
        rows={filteredRows}
        activeRowId={peekRowId}
        formulaCache={formulaCache}
        vaultFiles={allFiles}
        settings={settings}
        currentFilePath={file.path}
        onClose={() => setPeekRowId(null)}
        onSelectRow={(id) => setPeekRowId(id)}
        onUpdateRowTitle={(rowId, nextTitle) => handleUpdateValue(rowId, "title", nextTitle)}
        onUpdateValue={handleUpdateValue}
        onUpdateRowBody={(rowId, nextBody) => {
          const now = new Date().toISOString();
          commitDoc((prev) => ({
            ...prev,
            rows: prev.rows.map((r) =>
              r.id === rowId ? { ...r, body: nextBody, updatedAt: now } : r,
            ),
          }));
        }}
        onAddOption={handleAddOption}
        onDeleteRow={(rowId) => handleDeleteRows([rowId])}
        onPromoteToNote={handlePromoteToNote}
        onOpenVaultNote={onOpenWikiLink}
      />
    </div>
  );
}
