"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarIcon,
  ChevronDownIcon,
  ClipboardCheckIcon,
  ClockIcon,
  DatabaseIcon,
  DeleteDustbin01Icon,
  DownloadBarDownIcon,
  File02Icon,
  FilterFunnelIcon,
  FilterHorizontalIcon,
  GraphBarLineIcon,
  GridDashboard02Icon,
  LayoutGridStackLeftIcon,
  LockCloseIcon,
  MultipleCrossCancelIcon,
  PlusIcon,
  SearchIcon,
  Settings01Icon,
  SparkleAi01Icon,
  TagIcon,
  UploadBarUpIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DbChartView,
  DbFeedView,
  DbFormView,
  DbTimelineView,
} from "@/components/vault/db-advanced-views";
import { DbBoardView } from "@/components/vault/db-board-view";
import { createNewOptionObject, nextOptionColorForProp } from "@/components/vault/db-cell-renderer";
import { DbCalendarView, DbGalleryView, DbListView } from "@/components/vault/db-extra-views";
import { DbPropertiesSidebar } from "@/components/vault/db-property-editor";
import { DbRowPeek } from "@/components/vault/db-row-peek";
import { DbTableView } from "@/components/vault/db-table-view";
import {
  DbAutomationsDialog,
  DbCsvMergeDialog,
  DbFilterTreeBuilder,
  DbViewSettingsContent,
} from "@/components/vault/db-workspace-panels";
import {
  addDatabaseProperty,
  applyAutomationsToRow,
  convertDatabasePropertyType,
  createDatabaseRow,
  createPropertyDefinition,
  DB_VIEW_LABELS,
  type DbAutomation,
  type DbExternalDbMap,
  type DbFilterNode,
  type DbOptionColor,
  type DbProperty,
  type DbPropType,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  type DbViewType,
  deleteDatabaseProperty,
  deleteDatabasePropertyOption,
  duplicateDatabaseProperty,
  duplicateDatabaseView,
  exportDatabaseToCsv,
  getTemplateRows,
  getViewFilterNodes,
  isDatabaseFilePath,
  isFilterGroupNode,
  isOptionProp,
  makeDatabaseView,
  makeDbUid,
  type ModusDatabaseDoc,
  parseDatabaseMarkdown,
  queryDatabaseRows,
  renameDatabaseProperty,
  reorderDatabaseProperty,
  sanitizeExternalCellUrl,
  serializeDatabaseMarkdown,
  setViewFilterNodes,
  switchDatabaseViewType,
  toggleStatusDefaultOption,
} from "@/lib/modus-db";
import {
  applyCascadeDependencyShifts,
  applySelfRelationEdit,
  applyTemplateToExistingRow,
  depReaches,
  duplicateRowInDoc,
  executeButtonAction,
  exportDatabaseToHtml,
  exportDatabaseToMarkdown,
  pairSelfRelationProperty,
} from "@/lib/modus-db-features";
import type { VaultEditorSettings, VaultFileRecord } from "@/lib/modus-vault";

export interface DatabaseWorkspaceProps {
  doc: ModusDatabaseDoc;
  onChangeDoc: (updater: (prev: ModusDatabaseDoc) => ModusDatabaseDoc) => void;
  allFiles: VaultFileRecord[];
  settings: VaultEditorSettings;
  currentFilePath: string;
  variant?: "page" | "inline";
  onOpenWikiLink: (target: string) => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  onUpdateExternalFile?: (relPath: string, nextMarkdown: string) => Promise<void> | void;
  onRemoveInlineBlock?: () => void;
}

export function getDbViewIcon(type: DbViewType) {
  switch (type) {
    case "board":
      return GridDashboard02Icon;
    case "timeline":
      return ClockIcon;
    case "chart":
      return GraphBarLineIcon;
    case "calendar":
      return CalendarIcon;
    case "gallery":
      return LayoutGridStackLeftIcon;
    case "form":
      return ClipboardCheckIcon;
    case "feed":
    case "list":
      return File02Icon;
    default:
      return DatabaseIcon;
  }
}

function summarizeFilterNode(doc: ModusDatabaseDoc, node: DbFilterNode): string {
  if (isFilterGroupNode(node)) {
    const inner = node.items.map((n) => summarizeFilterNode(doc, n)).filter(Boolean);
    return inner.length ? `(${inner.join(` ${node.group.toUpperCase()} `)})` : "";
  }
  const p = doc.props.find((x) => x.id === node.prop);
  if (!p) return "";
  return `${p.name} ${node.op}${node.value ? ` ${node.value}` : ""}`;
}

export function DatabaseWorkspace({
  doc: hostDoc,
  onChangeDoc: onChangeHostDoc,
  allFiles,
  settings,
  currentFilePath,
  variant = "page",
  onOpenWikiLink,
  onCreateStandaloneNote,
  onUpdateExternalFile,
  onRemoveInlineBlock,
}: DatabaseWorkspaceProps) {
  const [activeViewId, setActiveViewId] = React.useState<string>(() => hostDoc.views[0]?.id ?? "");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [peekRowId, setPeekRowId] = React.useState<string | null>(null);
  const [propertiesDialog, setPropertiesDialog] = React.useState<{
    open: boolean;
    target: string | null;
  }>({ open: false, target: null });
  const [automationsOpen, setAutomationsOpen] = React.useState(false);
  const [viewSettingsOpen, setViewSettingsOpen] = React.useState(false);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [csvMergeState, setCsvMergeState] = React.useState<{ open: boolean; text: string | null }>({
    open: false,
    text: null,
  });
  const [notice, setNotice] = React.useState<{ kind: "success" | "error"; text: string } | null>(
    null,
  );
  const [liveAnnouncement, setLiveAnnouncement] = React.useState("");
  const workspaceRef = React.useRef<HTMLDivElement | null>(null);
  const csvInputRef = React.useRef<HTMLInputElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  React.useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const lastPathRef = React.useRef(currentFilePath);
  React.useEffect(() => {
    if (lastPathRef.current !== currentFilePath) {
      lastPathRef.current = currentFilePath;
      setActiveViewId(hostDoc.views[0]?.id ?? "");
      setSearchQuery("");
      setPeekRowId(null);
    }
  }, [currentFilePath, hostDoc.views]);

  // Parse other .db.md files in the vault for cross-DB relations, rollups, and Linked DBs
  const externalDbs = React.useMemo<DbExternalDbMap>(() => {
    const map: DbExternalDbMap = {};
    for (const f of allFiles) {
      if (f.path === currentFilePath || !isDatabaseFilePath(f.path)) continue;
      map[f.path] = parseDatabaseMarkdown(f.content, f.title);
    }
    return map;
  }, [allFiles, currentFilePath]);

  const linkedSourceDoc = hostDoc.linkedSourcePath
    ? (externalDbs[hostDoc.linkedSourcePath] ?? null)
    : null;
  const isLinkedView = Boolean(linkedSourceDoc);

  // Merge host views with source DB schema & rows when viewing a Linked Database
  const doc = React.useMemo<ModusDatabaseDoc>(() => {
    if (!linkedSourceDoc) return hostDoc;
    return {
      ...linkedSourceDoc,
      title: hostDoc.title || linkedSourceDoc.title,
      views: hostDoc.views,
      linkedSourcePath: hostDoc.linkedSourcePath,
    };
  }, [hostDoc, linkedSourceDoc]);

  const onChangeDoc = React.useCallback(
    (updater: (prev: ModusDatabaseDoc) => ModusDatabaseDoc) => {
      if (isLinkedView && hostDoc.linkedSourcePath && linkedSourceDoc) {
        const nextMerged = updater(doc);
        // Split local views back to hostDoc, push source data to linkedSourceDoc if callback exists
        onChangeHostDoc((prev) => ({
          ...prev,
          title: nextMerged.title,
          views: nextMerged.views,
        }));
        if (onUpdateExternalFile) {
          const nextSource: ModusDatabaseDoc = {
            ...linkedSourceDoc,
            props: nextMerged.props,
            rows: nextMerged.rows,
            people: nextMerged.people,
            defaultPersonId: nextMerged.defaultPersonId,
            subitems: nextMerged.subitems,
            deps: nextMerged.deps,
            automations: nextMerged.automations,
            defaultTemplateId: nextMerged.defaultTemplateId,
            locked: nextMerged.locked,
          };
          void onUpdateExternalFile(
            hostDoc.linkedSourcePath,
            serializeDatabaseMarkdown(nextSource),
          );
        }
        return;
      }
      onChangeHostDoc(updater);
    },
    [
      doc,
      hostDoc.linkedSourcePath,
      isLinkedView,
      linkedSourceDoc,
      onChangeHostDoc,
      onUpdateExternalFile,
    ],
  );

  const activeView = React.useMemo(
    () => doc.views.find((v) => v.id === activeViewId) ?? doc.views[0],
    [activeViewId, doc.views],
  );

  const readOnlyMode = Boolean(
    doc.locked || activeView?.locked || (isLinkedView && !onUpdateExternalFile),
  );

  const deferredSearch = React.useDeferredValue(searchQuery);
  const { rows: filteredRows, formulaCache } = React.useMemo(
    () => queryDatabaseRows(doc, activeView, deferredSearch, externalDbs),
    [activeView, deferredSearch, doc, externalDbs],
  );

  const templates = React.useMemo(() => getTemplateRows(doc), [doc]);

  const handleUpdateValue = React.useCallback(
    (rowId: string, propId: string, nextVal: DbPropValue) => {
      if (readOnlyMode) return;
      const now = new Date().toISOString();
      onChangeDoc((prev) => {
        const targetProp = prev.props.find((p) => p.id === propId);
        // Handle self/paired relation updates atomically
        if (
          targetProp?.type === "relation" &&
          Array.isArray(nextVal) &&
          targetProp.targetDbPath === "__self__"
        ) {
          const syncedDoc = applySelfRelationEdit(prev, rowId, propId, nextVal.map(String));
          return {
            ...syncedDoc,
            rows: syncedDoc.rows.map((r) => {
              if (r.id !== rowId) return r;
              const withEditor = prev.defaultPersonId
                ? { ...r, lastEditedBy: prev.defaultPersonId }
                : r;
              return applyAutomationsToRow(syncedDoc, withEditor, {
                type: "edit",
                propId,
                newVal: r.props[propId],
              });
            }),
          };
        }

        const nextRows = prev.rows.map((r) => {
          if (r.id !== rowId) return r;
          if (propId === "title") {
            return {
              ...r,
              title: typeof nextVal === "string" ? nextVal : "",
              ...(prev.defaultPersonId ? { lastEditedBy: prev.defaultPersonId } : {}),
              updatedAt: now,
            };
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
          const updated: DbRow = {
            ...r,
            props: nextProps,
            ...(prev.defaultPersonId ? { lastEditedBy: prev.defaultPersonId } : {}),
            updatedAt: now,
          };
          return applyAutomationsToRow(prev, updated, { type: "edit", propId, newVal: nextVal });
        });

        return { ...prev, rows: nextRows };
      });
    },
    [onChangeDoc, readOnlyMode],
  );

  const handleUpdateTimelineSpan = React.useCallback(
    (rowId: string, startYmd: string, endYmd: string) => {
      if (readOnlyMode || !activeView) return;
      onChangeDoc((prev) => {
        const dp =
          prev.props.find((p) => p.id === activeView.dateProp && p.type === "date") ??
          prev.props.find((p) => p.type === "date");
        if (!dp) return prev;
        const epId =
          activeView.timeline?.endProp && activeView.timeline.endProp !== dp.id
            ? activeView.timeline.endProp
            : undefined;
        const now = new Date().toISOString();
        const updatedDoc: ModusDatabaseDoc = {
          ...prev,
          rows: prev.rows.map((r) => {
            if (r.id !== rowId) return r;
            const props = { ...r.props };
            if (epId) {
              props[dp.id] = startYmd;
              props[epId] = endYmd;
            } else {
              props[dp.id] = endYmd !== startYmd ? `${startYmd}/${endYmd}` : startYmd;
            }
            return { ...r, props, updatedAt: now };
          }),
        };
        const cascaded = applyCascadeDependencyShifts(updatedDoc, [rowId], dp.id, epId);
        if (cascaded.shiftedCount > 0) {
          setNotice({
            kind: "success",
            text: `Shifted ${cascaded.shiftedCount} dependent item${cascaded.shiftedCount === 1 ? "" : "s"}.`,
          });
        }
        return cascaded.nextDoc;
      });
    },
    [activeView, onChangeDoc, readOnlyMode],
  );

  const handleLinkDependency = React.useCallback(
    (predId: string, succId: string) => {
      if (readOnlyMode) return;
      onChangeDoc((prev) => {
        if (!prev.deps || predId === succId) return prev;
        if (depReaches(prev, prev.deps.blockingProp, succId, predId)) {
          setNotice({ kind: "error", text: "Circular dependency is not allowed." });
          return prev;
        }
        const succ = prev.rows.find((r) => r.id === succId);
        const curBlockedBy = Array.isArray(succ?.props[prev.deps.blockedByProp])
          ? (succ!.props[prev.deps.blockedByProp] as string[])
          : [];
        if (curBlockedBy.includes(predId)) return prev;
        const linkedDoc = applySelfRelationEdit(prev, succId, prev.deps.blockedByProp, [
          ...curBlockedBy,
          predId,
        ]);
        const dpId =
          activeView?.dateProp ??
          prev.deps.dateProp ??
          prev.props.find((p) => p.type === "date")?.id;
        if (!dpId) return linkedDoc;
        const epId =
          activeView?.timeline?.endProp && activeView.timeline.endProp !== dpId
            ? activeView.timeline.endProp
            : undefined;
        return applyCascadeDependencyShifts(linkedDoc, [predId], dpId, epId).nextDoc;
      });
    },
    [activeView, onChangeDoc, readOnlyMode],
  );

  const handleUnlinkDependency = React.useCallback(
    (predId: string, succId: string) => {
      if (readOnlyMode) return;
      onChangeDoc((prev) => {
        if (!prev.deps) return prev;
        const succ = prev.rows.find((r) => r.id === succId);
        const curBlockedBy = Array.isArray(succ?.props[prev.deps.blockedByProp])
          ? (succ!.props[prev.deps.blockedByProp] as string[])
          : [];
        return applySelfRelationEdit(
          prev,
          succId,
          prev.deps.blockedByProp,
          curBlockedBy.filter((id) => id !== predId),
        );
      });
    },
    [onChangeDoc, readOnlyMode],
  );

  const handleUpdateRowIcon = React.useCallback(
    (rowId: string, nextIcon: string) => {
      if (readOnlyMode) return;
      const now = new Date().toISOString();
      onChangeDoc((prev) => ({
        ...prev,
        rows: prev.rows.map((r) =>
          r.id === rowId ? { ...r, icon: nextIcon || undefined, updatedAt: now } : r,
        ),
      }));
    },
    [onChangeDoc, readOnlyMode],
  );

  const handleUpdateRowCover = React.useCallback(
    (rowId: string, cover?: string, coverPos?: number) => {
      if (readOnlyMode) return;
      const now = new Date().toISOString();
      onChangeDoc((prev) => ({
        ...prev,
        rows: prev.rows.map((r) =>
          r.id === rowId ? { ...r, cover, coverPos, updatedAt: now } : r,
        ),
      }));
    },
    [onChangeDoc, readOnlyMode],
  );

  const handleAddOption = React.useCallback(
    (propId: string, name: string, color?: DbOptionColor): DbSelectOption | null => {
      let created: DbSelectOption | null = null;
      onChangeDoc((prev) => ({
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
    [onChangeDoc],
  );

  const handleChangeOptionColor = React.useCallback(
    (propId: string, optionId: string, color: DbOptionColor) => {
      onChangeDoc((prev) => ({
        ...prev,
        props: prev.props.map((p) =>
          p.id !== propId || !p.options
            ? p
            : {
                ...p,
                options: p.options.map((o) => (o.id === optionId ? { ...o, color } : o)),
              },
        ),
      }));
    },
    [onChangeDoc],
  );

  const handleAddRow = React.useCallback(
    (
      preset?: Record<string, DbPropValue>,
      openPeek = false,
      title?: string,
      templateId?: string,
    ): DbRow | undefined => {
      let created: DbRow | undefined;
      onChangeDoc((prev) => {
        const res = createDatabaseRow(prev, activeView, { preset, title, templateId });
        created = res.row;
        return res.nextDoc;
      });
      if (openPeek && created) {
        setPeekRowId(created.id);
      }
      return created;
    },
    [activeView, onChangeDoc],
  );

  const handleDeleteRows = React.useCallback(
    (rowIds: string[]) => {
      if (readOnlyMode) return;
      const targetSet = new Set(rowIds);
      onChangeDoc((prev) => {
        const remaining = prev.rows.filter((r) => !targetSet.has(r.id));
        const cleaned = remaining.map((r) => {
          let changed = false;
          const nextProps = { ...r.props };
          for (const p of prev.props) {
            if (p.type !== "relation") continue;
            const raw = nextProps[p.id];
            if (Array.isArray(raw) && raw.some((id) => targetSet.has(String(id)))) {
              const filtered = raw.map(String).filter((id) => !targetSet.has(id));
              if (filtered.length > 0) nextProps[p.id] = filtered;
              else delete nextProps[p.id];
              changed = true;
            }
          }
          return changed ? { ...r, props: nextProps } : r;
        });
        return {
          ...prev,
          rows: cleaned,
          ...(prev.defaultTemplateId && targetSet.has(prev.defaultTemplateId)
            ? { defaultTemplateId: undefined }
            : {}),
        };
      });
    },
    [onChangeDoc, readOnlyMode],
  );

  const handleDuplicateRows = React.useCallback(
    (rowIds: string[]) => {
      if (readOnlyMode) return;
      onChangeDoc((prev) => {
        let next = prev;
        for (const id of rowIds) {
          next = duplicateRowInDoc(next, id).nextDoc;
        }
        return next;
      });
    },
    [onChangeDoc, readOnlyMode],
  );

  const handleAddSubitem = React.useCallback(
    (parentRowId: string, title = "") => {
      if (readOnlyMode || !doc.subitems) return;
      let createdId = "";
      const now = new Date().toISOString();
      onChangeDoc((prev) => {
        if (!prev.subitems) return prev;
        const res = createDatabaseRow(prev, activeView, {
          title,
          preset: { [prev.subitems.parentProp]: [parentRowId] },
        });
        createdId = res.row.id;
        // Sync parent's childrenProp + expand parent in view
        const withPair = applySelfRelationEdit(res.nextDoc, res.row.id, prev.subitems.parentProp, [
          parentRowId,
        ]);
        return {
          ...withPair,
          views: withPair.views.map((v) =>
            v.id === activeView?.id
              ? { ...v, subOpen: Array.from(new Set([...(v.subOpen ?? []), parentRowId])) }
              : v,
          ),
          rows: withPair.rows.map((r) => (r.id === res.row.id ? { ...r, updatedAt: now } : r)),
        };
      });
      if (!title && createdId) setPeekRowId(createdId);
    },
    [activeView, doc.subitems, onChangeDoc, readOnlyMode],
  );

  const handleMakeTopLevel = React.useCallback(
    (rowId: string) => {
      if (readOnlyMode || !doc.subitems) return;
      onChangeDoc((prev) =>
        prev.subitems ? applySelfRelationEdit(prev, rowId, prev.subitems.parentProp, []) : prev,
      );
    },
    [doc.subitems, onChangeDoc, readOnlyMode],
  );

  const handleToggleSubOpen = React.useCallback(
    (rowId: string) => {
      if (!activeView) return;
      const cur = new Set(activeView.subOpen ?? []);
      if (cur.has(rowId)) cur.delete(rowId);
      else cur.add(rowId);
      onChangeDoc((prev) => ({
        ...prev,
        views: prev.views.map((v) =>
          v.id === activeView.id ? { ...v, subOpen: Array.from(cur) } : v,
        ),
      }));
    },
    [activeView, onChangeDoc],
  );

  const handleReorderRows = React.useCallback(
    (
      draggedRowId: string,
      targetRowId: string,
      position: "before" | "after" | "into",
      groupPatch?: Record<string, DbPropValue>,
    ) => {
      if (readOnlyMode) return;
      onChangeDoc((prev) => {
        let next = prev;
        if (groupPatch) {
          next = {
            ...next,
            rows: next.rows.map((r) =>
              r.id === draggedRowId ? { ...r, props: { ...r.props, ...groupPatch } } : r,
            ),
          };
        }
        if (next.subitems) {
          if (position === "into") {
            next = applySelfRelationEdit(next, draggedRowId, next.subitems.parentProp, [
              targetRowId,
            ]);
          } else {
            const targetRow = next.rows.find((r) => r.id === targetRowId);
            const targetParent = targetRow?.props[next.subitems.parentProp];
            const parentIds = Array.isArray(targetParent) ? targetParent.map(String) : [];
            next = applySelfRelationEdit(next, draggedRowId, next.subitems.parentProp, parentIds);
          }
        }
        const dragged = next.rows.find((r) => r.id === draggedRowId);
        if (!dragged) return next;
        const without = next.rows.filter((r) => r.id !== draggedRowId);
        const refIdx = without.findIndex((r) => r.id === targetRowId);
        if (refIdx < 0) return next;
        const insertAt = position === "before" ? refIdx : refIdx + 1;
        return {
          ...next,
          rows: [...without.slice(0, insertAt), dragged, ...without.slice(insertAt)],
        };
      });
    },
    [onChangeDoc, readOnlyMode],
  );

  const handleCreateTemplate = React.useCallback(() => {
    if (readOnlyMode) return;
    const now = new Date().toISOString();
    const id = makeDbUid("tpl");
    const tplRow: DbRow = {
      id,
      title: "New template",
      isTemplate: true,
      props: {},
      body: "",
      createdAt: now,
      updatedAt: now,
    };
    onChangeDoc((prev) => ({
      ...prev,
      rows: [...prev.rows, tplRow],
    }));
    setPeekRowId(id);
  }, [onChangeDoc, readOnlyMode]);

  const handleExecuteButton = React.useCallback(
    (rowId: string, prop: DbProperty) => {
      if (readOnlyMode || !prop.buttonAction) return;
      const result = executeButtonAction(doc, rowId, prop.buttonAction, externalDbs);
      if (result.nextDoc !== doc) {
        onChangeDoc(() => result.nextDoc);
      }
      if (result.openRowId) setPeekRowId(result.openRowId);
      if (result.openUrl) {
        const safeUrl = sanitizeExternalCellUrl(result.openUrl);
        if (safeUrl) window.open(safeUrl, "_blank", "noopener,noreferrer");
      }
    },
    [doc, externalDbs, onChangeDoc, readOnlyMode],
  );

  const handleUpdateView = React.useCallback(
    (patch: Partial<DbView>) => {
      if (!activeView) return;
      onChangeDoc((prev) => ({
        ...prev,
        views: prev.views.map((v) => (v.id === activeView.id ? { ...v, ...patch } : v)),
      }));
    },
    [activeView, onChangeDoc],
  );

  const handleAddView = React.useCallback(
    (type: DbViewType) => {
      const view = makeDatabaseView(type, doc.props);
      onChangeDoc((prev) => ({
        ...prev,
        views: [...prev.views, view],
      }));
      setActiveViewId(view.id);
    },
    [doc.props, onChangeDoc],
  );

  const handleDeleteActiveView = React.useCallback(() => {
    if (!activeView || doc.views.length <= 1) return;
    const nextViews = doc.views.filter((v) => v.id !== activeView.id);
    onChangeDoc((prev) => ({
      ...prev,
      views: prev.views.filter((v) => v.id !== activeView.id),
    }));
    setActiveViewId(nextViews[0]?.id ?? "");
  }, [activeView, doc.views, onChangeDoc]);

  const handleAddProperty = React.useCallback(
    (type: DbPropType, name?: string, afterPropId?: string): DbProperty => {
      const id = makeDbUid("p");
      const preview = createPropertyDefinition(type, name, id, doc.props);
      onChangeDoc((prev) => addDatabaseProperty(prev, { id, type, name, afterPropId }).nextDoc);
      return preview;
    },
    [doc.props, onChangeDoc],
  );

  const handleInsertPropertyRelative = React.useCallback(
    (anchorPropId: string, side: "left" | "right", type: DbPropType) => {
      const id = makeDbUid("p");
      onChangeDoc(
        (prev) =>
          addDatabaseProperty(prev, {
            id,
            type,
            ...(side === "left" ? { beforePropId: anchorPropId } : { afterPropId: anchorPropId }),
          }).nextDoc,
      );
      setPropertiesDialog({ open: true, target: id });
    },
    [onChangeDoc],
  );

  const handleReorderColumnTo = React.useCallback(
    (propId: string, targetPropId: string) => {
      if (!activeView || propId === targetPropId) return;
      const base = Array.from(new Set([...activeView.order, ...doc.props.map((p) => p.id)])).filter(
        (id) => doc.props.some((p) => p.id === id),
      );
      const fromIdx = base.indexOf(propId);
      const toIdx = base.indexOf(targetPropId);
      if (fromIdx < 1 || toIdx < 1) return;
      base.splice(fromIdx, 1);
      base.splice(toIdx, 0, propId);
      handleUpdateView({ order: base });
    },
    [activeView, doc.props, handleUpdateView],
  );

  const handleUpdateProperty = React.useCallback(
    (propId: string, patch: Partial<DbProperty>) => {
      onChangeDoc((prev) => ({
        ...prev,
        props: prev.props.map((p) => (p.id === propId ? { ...p, ...patch } : p)),
      }));
    },
    [onChangeDoc],
  );

  const handleRenameProperty = React.useCallback(
    (propId: string, nextName: string) => {
      onChangeDoc((prev) => renameDatabaseProperty(prev, propId, nextName));
    },
    [onChangeDoc],
  );

  const handleChangePropertyType = React.useCallback(
    (propId: string, nextType: DbPropType) => {
      onChangeDoc((prev) => convertDatabasePropertyType(prev, propId, nextType));
    },
    [onChangeDoc],
  );

  const handleDeleteProperty = React.useCallback(
    (propId: string) => {
      onChangeDoc((prev) => deleteDatabaseProperty(prev, propId));
    },
    [onChangeDoc],
  );

  const handleDuplicateProperty = React.useCallback(
    (propId: string): DbProperty | null => {
      const cloneId = makeDbUid("p");
      const preview = duplicateDatabaseProperty(doc, propId, cloneId).prop;
      onChangeDoc((prev) => duplicateDatabaseProperty(prev, propId, cloneId).nextDoc);
      return preview;
    },
    [doc, onChangeDoc],
  );

  const handleReorderProperty = React.useCallback(
    (propId: string, direction: "prev" | "next", viewId?: string) => {
      onChangeDoc((prev) => reorderDatabaseProperty(prev, propId, direction, viewId));
    },
    [onChangeDoc],
  );

  const handleDeleteOption = React.useCallback(
    (propId: string, optionId: string) => {
      onChangeDoc((prev) => deleteDatabasePropertyOption(prev, propId, optionId));
    },
    [onChangeDoc],
  );

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = exportDatabaseToCsv(doc, filteredRows, doc.props, externalDbs);
    downloadFile(`${doc.title || "database"}.csv`, `\uFEFF${csv}`, "text/csv;charset=utf-8");
  };

  const handleExportMarkdown = () => {
    if (!activeView) return;
    const md = exportDatabaseToMarkdown(doc, activeView, filteredRows, doc.props, externalDbs);
    void navigator.clipboard?.writeText(md);
    setNotice({ kind: "success", text: "Copied Markdown table to clipboard." });
  };

  const handleExportHtml = () => {
    if (!activeView) return;
    const html = exportDatabaseToHtml(doc, activeView, filteredRows, doc.props, externalDbs);
    downloadFile(`${doc.title || "database"}.html`, html, "text/html;charset=utf-8");
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const text = await f.text();
      if (!text.trim()) {
        setNotice({ kind: "error", text: `"${f.name}" is empty.` });
        return;
      }
      setCsvMergeState({ open: true, text });
    } catch {
      setNotice({ kind: "error", text: `Could not read "${f.name}".` });
    }
  };

  const filterNodes = activeView ? getViewFilterNodes(activeView) : [];
  const hasActiveFilter = searchQuery.trim().length > 0 || filterNodes.length > 0;

  const handleClearFilters = React.useCallback(() => {
    setSearchQuery("");
    setSearchOpen(false);
    if (activeView && (activeView.filters.length > 0 || (activeView.filterTree?.length ?? 0) > 0)) {
      handleUpdateView({ filters: [], filterTree: undefined });
    }
  }, [activeView, handleUpdateView]);

  const handlePromoteToNote = React.useCallback(
    async (row: DbRow) => {
      if (!onCreateStandaloneNote) return;
      const folder = currentFilePath.includes("/")
        ? currentFilePath.slice(0, currentFilePath.lastIndexOf("/"))
        : "";
      const body = `# ${row.title || "Untitled"}\n\n${row.body || ""}\n`;
      const createdPath = await onCreateStandaloneNote(
        row.title || "Untitled Row Note",
        body,
        folder,
      );
      if (createdPath) {
        onChangeDoc((prev) => ({
          ...prev,
          rows: prev.rows.map((r) => (r.id === row.id ? { ...r, linkedNotePath: createdPath } : r)),
        }));
      }
    },
    [currentFilePath, onChangeDoc, onCreateStandaloneNote],
  );

  const otherDatabaseFiles = React.useMemo(
    () => allFiles.filter((f) => isDatabaseFilePath(f.path) && f.path !== currentFilePath),
    [allFiles, currentFilePath],
  );

  // Scoped workspace keyboard bindings (/, n, Alt+1..9, Alt+[ / ], Escape)
  React.useEffect(() => {
    const root = workspaceRef.current;
    if (!root) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable = Boolean(
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable),
      );

      if (e.key === "Escape" && searchOpen && target === searchInputRef.current) {
        e.preventDefault();
        setSearchQuery("");
        setSearchOpen(false);
        setLiveAnnouncement("Closed row search");
        return;
      }

      if (inEditable) return;

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (/^[1-9]$/.test(e.key)) {
          const idx = Number(e.key) - 1;
          const v = doc.views[idx];
          if (v) {
            e.preventDefault();
            setActiveViewId(v.id);
            setLiveAnnouncement(`Switched to ${v.name} view`);
          }
          return;
        }
        if ((e.key === "[" || e.key === "]") && doc.views.length > 1) {
          e.preventDefault();
          const curIdx = Math.max(
            0,
            doc.views.findIndex((v) => v.id === activeView?.id),
          );
          const nextIdx =
            e.key === "]"
              ? (curIdx + 1) % doc.views.length
              : (curIdx - 1 + doc.views.length) % doc.views.length;
          const v = doc.views[nextIdx];
          if (v) {
            setActiveViewId(v.id);
            setLiveAnnouncement(`Switched to ${v.name} view`);
          }
          return;
        }
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "/") {
        e.preventDefault();
        setSearchOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
        return;
      }

      if (
        (e.key === "n" || e.key === "N") &&
        !readOnlyMode &&
        activeView?.type !== "form" &&
        activeView?.type !== "timeline"
      ) {
        e.preventDefault();
        const created = handleAddRow(undefined, activeView?.type !== "table");
        if (created) setLiveAnnouncement("Created new database row");
      }
    };

    root.addEventListener("keydown", onKeyDown);
    return () => root.removeEventListener("keydown", onKeyDown);
  }, [activeView?.id, activeView?.type, doc.views, handleAddRow, readOnlyMode, searchOpen]);

  return (
    <div ref={workspaceRef} className="flex w-full flex-col gap-3">
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => void handleImportCsvFile(e)}
        className="hidden"
      />

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            notice.kind === "error"
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-success/30 bg-success/10 text-foreground"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice(null)}
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            <PikaIcon icon={MultipleCrossCancelIcon} className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Header */}
      {variant === "page" ? (
        <header className="space-y-1">
          <Input
            value={doc.title}
            readOnly={readOnlyMode}
            onChange={(e) => onChangeDoc((prev) => ({ ...prev, title: e.target.value }))}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            aria-label="Database title"
            placeholder="Untitled database"
            className="-mx-1 h-auto rounded-md border-0 bg-transparent px-1 font-heading text-2xl font-semibold tracking-tight shadow-none transition-colors hover:bg-surface/60 focus-visible:bg-surface/70 focus-visible:ring-2 focus-visible:ring-brand-purple/40 sm:text-3xl"
          />
          {doc.description && <p className="text-xs text-muted-foreground">{doc.description}</p>}
        </header>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Input
              value={doc.title}
              readOnly={readOnlyMode && !isLinkedView}
              onChange={(e) => onChangeDoc((prev) => ({ ...prev, title: e.target.value }))}
              aria-label="Inline database title"
              placeholder="New database"
              className="-mx-1 h-auto min-w-0 flex-1 rounded-md border-0 bg-transparent px-1 py-0.5 font-heading text-xl font-semibold tracking-tight text-foreground shadow-none placeholder:text-muted-foreground/45 focus-visible:bg-surface/40 focus-visible:ring-0"
            />
            {isLinkedView && (
              <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                Linked: {linkedSourceDoc?.title}
              </span>
            )}
            {otherDatabaseFiles.length > 0 && (
              <NativeSelect
                size="sm"
                aria-label="Link source database"
                value={hostDoc.linkedSourcePath ?? ""}
                onChange={(e) =>
                  onChangeHostDoc((prev) => ({
                    ...prev,
                    linkedSourcePath: e.target.value || undefined,
                  }))
                }
                className="h-7 text-[11px]"
              >
                <NativeSelectOption value="">Inline data</NativeSelectOption>
                {otherDatabaseFiles.map((f) => (
                  <NativeSelectOption key={f.path} value={f.path}>
                    Link: {f.title}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </div>
          <div className="flex items-center gap-0.5 opacity-80 transition-opacity hover:opacity-100">
            {!readOnlyMode && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Import CSV"
                title="Import CSV"
                onClick={() => csvInputRef.current?.click()}
                className="size-7 text-muted-foreground hover:text-foreground"
              >
                <PikaIcon icon={UploadBarUpIcon} className="size-3.5" aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Export CSV"
              title="Export CSV"
              onClick={handleExportCsv}
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <PikaIcon icon={DownloadBarDownIcon} className="size-3.5" aria-hidden="true" />
            </Button>
            {onRemoveInlineBlock && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove inline database"
                title="Remove inline database block"
                onClick={onRemoveInlineBlock}
                className="size-7 text-muted-foreground hover:text-destructive"
              >
                <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Main Toolbar: Views Strip + Action Controls */}
      <div className="flex flex-col gap-1.5 border-b border-border/55 pb-2">
        <div className="flex min-w-0 items-center gap-1">
          <div
            role="tablist"
            aria-label="Database views"
            className="modus-scroll-fade-x flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            {doc.views.map((view, idx) => {
              const active = view.id === activeView?.id;
              const Icon = getDbViewIcon(view.type);
              return (
                <button
                  key={view.id}
                  ref={(el) => {
                    tabRefs.current[view.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={(e) => {
                    if (active) setViewSettingsOpen((v) => !v);
                    else setActiveViewId(view.id);
                    e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                  }}
                  onKeyDown={(e) => {
                    let targetIdx: number | null = null;
                    if (e.key === "ArrowRight") targetIdx = (idx + 1) % doc.views.length;
                    else if (e.key === "ArrowLeft")
                      targetIdx = (idx - 1 + doc.views.length) % doc.views.length;
                    else if (e.key === "Home") targetIdx = 0;
                    else if (e.key === "End") targetIdx = doc.views.length - 1;
                    if (targetIdx !== null) {
                      e.preventDefault();
                      const nextView = doc.views[targetIdx];
                      if (nextView) {
                        setActiveViewId(nextView.id);
                        tabRefs.current[nextView.id]?.focus();
                      }
                    }
                  }}
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-purple ${
                    active
                      ? "border-border bg-card text-foreground shadow-xs"
                      : "border-transparent text-muted-foreground hover:bg-surface/75 hover:text-foreground"
                  }`}
                >
                  <PikaIcon
                    icon={Icon}
                    className={`size-3.5 ${active ? "text-brand-purple" : "opacity-75"}`}
                    aria-hidden="true"
                  />
                  <span>{view.name}</span>
                  {view.locked && (
                    <PikaIcon
                      icon={LockCloseIcon}
                      className="size-3 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Add database view"
              title="Add view"
              className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-40">
              {(Object.keys(DB_VIEW_LABELS) as DbViewType[]).map((vt) => (
                <DropdownMenuItem key={vt} onClick={() => handleAddView(vt)}>
                  <PikaIcon icon={getDbViewIcon(vt)} className="size-3.5 text-muted-foreground" />
                  <span>{DB_VIEW_LABELS[vt]}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Action Controls */}
        <div
          role="toolbar"
          aria-label="Database actions"
          {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}
          className="flex flex-wrap items-center justify-between gap-1.5"
        >
          <div role="group" aria-label="View tools" className="flex flex-wrap items-center gap-1.5">
            {searchOpen && (
              <Input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rows…"
                aria-label="Search database rows"
                className="h-8 w-44 text-xs"
              />
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={searchOpen}
              aria-label="Toggle row search"
              title="Search"
              onClick={() => {
                setSearchOpen((prev) => {
                  const next = !prev;
                  if (next) requestAnimationFrame(() => searchInputRef.current?.focus());
                  else setSearchQuery("");
                  return next;
                });
              }}
              className={`size-8 px-0 pointer-coarse:min-h-10 pointer-coarse:min-w-10 ${searchOpen ? "bg-surface text-brand-purple" : "text-muted-foreground"}`}
            >
              <PikaIcon icon={SearchIcon} className="size-3.5" aria-hidden="true" />
            </Button>

            {/* Nested Filter Popover */}
            {activeView && (
              <Popover open={filterOpen} onOpenChange={setFilterOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`h-8 gap-1 px-2 text-xs ${
                        filterNodes.length > 0
                          ? "bg-brand-purple-soft text-brand-purple"
                          : "text-muted-foreground"
                      }`}
                    />
                  }
                >
                  <PikaIcon icon={FilterFunnelIcon} className="size-3.5" aria-hidden="true" />
                  <span>Filter{filterNodes.length > 0 ? ` (${filterNodes.length})` : ""}</span>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-[min(30rem,calc(100vw-2rem))] p-3">
                  <DbFilterTreeBuilder
                    doc={doc}
                    view={activeView}
                    formulaCache={formulaCache}
                    externalDbs={externalDbs}
                    onUpdateNodes={(nodes, rootOp) => {
                      const updated = setViewFilterNodes(
                        { ...activeView, ...(rootOp ? { filterOp: rootOp } : {}) },
                        nodes,
                      );
                      handleUpdateView(updated);
                    }}
                    onClearAll={() => handleUpdateView({ filters: [], filterTree: undefined })}
                  />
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
                  <PikaIcon icon={FilterHorizontalIcon} className="size-3.5" aria-hidden="true" />
                  <span>
                    Sort{activeView.sorts.length > 0 ? ` (${activeView.sorts.length})` : ""}
                  </span>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 space-y-2 p-3">
                  <span className="block text-xs font-semibold text-foreground">Sort rules</span>
                  {activeView.sorts.map((sort, idx) => (
                    <div key={`${sort.prop}-${idx}`} className="flex items-center gap-1.5">
                      <NativeSelect
                        size="sm"
                        value={sort.prop}
                        onChange={(e) =>
                          handleUpdateView({
                            sorts: activeView.sorts.map((s, i) =>
                              i === idx ? { ...s, prop: e.target.value } : s,
                            ),
                          })
                        }
                        className="flex-1 text-xs"
                      >
                        {doc.props.map((p) => (
                          <NativeSelectOption key={p.id} value={p.id}>
                            {p.name}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateView({
                            sorts: activeView.sorts.map((s, i) =>
                              i === idx ? { ...s, desc: !s.desc } : s,
                            ),
                          })
                        }
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border px-2 text-xs hover:bg-surface"
                      >
                        <PikaIcon
                          icon={sort.desc ? ArrowDownIcon : ArrowUpIcon}
                          className="size-3"
                          aria-hidden="true"
                        />
                        <span>{sort.desc ? "Desc" : "Asc"}</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Remove sort"
                        onClick={() =>
                          handleUpdateView({
                            sorts: activeView.sorts.filter((_, i) => i !== idx),
                          })
                        }
                        className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-destructive"
                      >
                        <PikaIcon icon={MultipleCrossCancelIcon} className="size-3.5" />
                      </button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleUpdateView({
                        sorts: [
                          ...activeView.sorts,
                          { prop: doc.props[0]?.id ?? "title", desc: false },
                        ],
                      })
                    }
                    className="h-7 w-full text-xs"
                  >
                    + Add sort
                  </Button>
                </PopoverContent>
              </Popover>
            )}

            {/* Properties Sidebar Trigger */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPropertiesDialog({ open: true, target: null })}
              aria-label={`Properties ${doc.props.length}`}
              title="Search, select, add, or edit database properties"
              className="h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground pointer-coarse:min-h-10"
            >
              <PikaIcon icon={TagIcon} className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Properties</span>
              <span className="rounded bg-surface px-1 py-0.25 tabular-nums text-[10px] text-muted-foreground">
                {doc.props.length}
              </span>
            </Button>

            {/* Automations Dialog Trigger */}
            {!readOnlyMode && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Database automations"
                title="Automations"
                onClick={() => setAutomationsOpen(true)}
                className={`size-8 px-0 pointer-coarse:min-h-10 pointer-coarse:min-w-10 ${
                  (doc.automations?.filter((a) => a.enabled).length ?? 0) > 0
                    ? "text-brand-purple"
                    : "text-muted-foreground"
                }`}
              >
                <PikaIcon icon={SparkleAi01Icon} className="size-3.5" aria-hidden="true" />
              </Button>
            )}

            {/* View Settings Popover */}
            {activeView && (
              <Popover open={viewSettingsOpen} onOpenChange={setViewSettingsOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="View settings"
                      title="View settings"
                      className="size-8 px-0 text-muted-foreground pointer-coarse:min-h-10 pointer-coarse:min-w-10"
                    />
                  }
                >
                  <PikaIcon icon={Settings01Icon} className="size-3.5" aria-hidden="true" />
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 p-3">
                  <DbViewSettingsContent
                    doc={doc}
                    view={activeView}
                    onUpdateView={handleUpdateView}
                    onSwitchLayout={(nextType) =>
                      onChangeDoc((prev) => switchDatabaseViewType(prev, activeView.id, nextType))
                    }
                    onDuplicateView={() => {
                      const res = duplicateDatabaseView(doc, activeView.id);
                      onChangeDoc(() => res.nextDoc);
                      setActiveViewId(res.viewId);
                    }}
                    onDeleteView={doc.views.length > 1 ? handleDeleteActiveView : undefined}
                    onUpdateDoc={(nextDoc) => onChangeDoc(() => nextDoc)}
                    onClose={() => setViewSettingsOpen(false)}
                  />
                </PopoverContent>
              </Popover>
            )}

            {/* Keyboard Shortcuts Reference */}
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Database keyboard shortcuts"
                    title="Keyboard shortcuts"
                    className="size-8 px-0 text-muted-foreground pointer-coarse:min-h-10 pointer-coarse:min-w-10"
                  />
                }
              >
                <span aria-hidden="true" className="font-mono text-xs font-semibold">
                  ?
                </span>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 space-y-2 p-3 text-xs">
                <div className="font-semibold text-foreground">
                  Database Keyboard &amp; Mouse Shortcuts
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[11px]">
                  <dt className="font-mono text-foreground">/</dt>
                  <dd className="text-muted-foreground">Search rows</dd>
                  <dt className="font-mono text-foreground">N</dt>
                  <dd className="text-muted-foreground">New row</dd>
                  <dt className="font-mono text-foreground">Alt + 1–9</dt>
                  <dd className="text-muted-foreground">Switch database view (or Alt + [ / ])</dd>
                  <dt className="font-mono text-foreground">← / → Tabs</dt>
                  <dd className="text-muted-foreground">Move between view tabs</dd>
                  <dt className="font-mono text-foreground">Mouse Wheel</dt>
                  <dd className="text-muted-foreground">
                    Pan Timeline left/right (Shift+Wheel anywhere)
                  </dd>
                  <dt className="font-mono text-foreground">Timeline + / − / T</dt>
                  <dd className="text-muted-foreground">
                    Zoom scale or jump to Today; ←/→ on bars
                  </dd>
                  <dt className="font-mono text-foreground">Table ↑ / ↓</dt>
                  <dd className="text-muted-foreground">Move across rows; ←/→ on column divider</dd>
                  <dt className="font-mono text-foreground">Board Space + ←/→</dt>
                  <dd className="text-muted-foreground">Pick up &amp; move card via handle</dd>
                  <dt className="font-mono text-foreground">Alt + ↑ / ↓</dt>
                  <dd className="text-muted-foreground">Previous / next row inside Side Peek</dd>
                </dl>
              </PopoverContent>
            </Popover>
          </div>
          <span
            role="separator"
            aria-orientation="vertical"
            className="hidden h-4 w-px border-r border-border sm:inline-block"
          />
          <div
            role="group"
            aria-label="Import, export, and create"
            className="flex flex-wrap items-center gap-1.5"
          >
            {/* CSV / Markdown / HTML Export & Import */}
            {variant === "page" && (
              <div className="flex items-center gap-0.5">
                {!readOnlyMode && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Import or merge CSV"
                    title="Import / Merge CSV"
                    onClick={() => csvInputRef.current?.click()}
                    className="size-8 px-0 text-muted-foreground pointer-coarse:min-h-10 pointer-coarse:min-w-10"
                  >
                    <PikaIcon icon={UploadBarUpIcon} className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label="Export database"
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
                  >
                    <PikaIcon icon={DownloadBarDownIcon} className="size-3.5" aria-hidden="true" />
                    <span>Export</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={handleExportCsv}>Download CSV</DropdownMenuItem>
                    <DropdownMenuItem onClick={handleExportMarkdown}>
                      Copy Markdown table
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleExportHtml}>
                      Download HTML table
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}

            {/* Split + New & Templates Button */}
            {!readOnlyMode && (
              <div className="flex items-center">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleAddRow(undefined, activeView?.type !== "table")}
                  className="h-8 gap-1 rounded-l-lg rounded-r-none bg-brand-purple px-2.5 text-xs font-medium text-brand-purple-foreground hover:bg-brand-purple/90"
                >
                  <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                  <span>New</span>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label="Row templates"
                    className="inline-flex h-8 cursor-pointer items-center justify-center rounded-r-lg border-l border-white/20 bg-brand-purple px-1.5 text-brand-purple-foreground hover:bg-brand-purple/90 focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2"
                  >
                    <PikaIcon icon={ChevronDownIcon} className="size-3" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem
                      onClick={() => handleAddRow(undefined, true, undefined, "none")}
                    >
                      📄 Empty row
                    </DropdownMenuItem>
                    {templates.length > 0 && <DropdownMenuSeparator />}
                    {templates.map((tpl) => (
                      <DropdownMenuItem
                        key={tpl.id}
                        onClick={() => handleAddRow(undefined, true, undefined, tpl.id)}
                      >
                        <span className="mr-1.5">{tpl.icon || "📝"}</span>
                        <span className="flex-1 truncate">{tpl.title || "Untitled template"}</span>
                        {doc.defaultTemplateId === tpl.id && (
                          <span className="ml-1 text-[10px] text-brand-purple">Default</span>
                        )}
                      </DropdownMenuItem>
                    ))}
                    {templates.length > 0 && (
                      <>
                        <DropdownMenuSeparator />
                        {templates.map((tpl) => (
                          <DropdownMenuItem
                            key={`edit-${tpl.id}`}
                            onClick={() => setPeekRowId(tpl.id)}
                          >
                            Edit template: {tpl.title || "Untitled"}
                          </DropdownMenuItem>
                        ))}
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleCreateTemplate}>
                      + New template
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Filter & Sort Summary Chips Bar */}
      {(filterNodes.length > 0 || (activeView?.sorts.length ?? 0) > 0) && activeView && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {filterNodes.map((n, idx) => {
            const label = summarizeFilterNode(doc, n);
            if (!label) return null;
            return (
              <button
                key={`${n.id}-${idx}`}
                type="button"
                onClick={() => setFilterOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-brand-purple/30 bg-brand-purple-soft/60 px-2 py-0.5 font-medium text-brand-purple hover:bg-brand-purple-soft"
              >
                <PikaIcon icon={FilterFunnelIcon} className="size-3" />
                <span>{label}</span>
              </button>
            );
          })}
          {activeView.sorts.map((s) => {
            const prop = doc.props.find((p) => p.id === s.prop);
            if (!prop) return null;
            return (
              <button
                key={`chip-sort-${s.prop}`}
                type="button"
                onClick={() =>
                  handleUpdateView({
                    sorts: activeView.sorts.map((x) =>
                      x.prop === s.prop ? { ...x, desc: !x.desc } : x,
                    ),
                  })
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 font-medium text-foreground hover:border-brand-purple/40"
              >
                <PikaIcon icon={s.desc ? ArrowDownIcon : ArrowUpIcon} className="size-3" />
                <span>{prop.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* View Content */}
      {activeView?.type === "table" && (
        <DbTableView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          hasActiveFilter={hasActiveFilter}
          searchActive={searchQuery.trim().length > 0}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          vaultFiles={allFiles}
          readOnlyMode={readOnlyMode}
          onUpdateValue={handleUpdateValue}
          onUpdateRowIcon={handleUpdateRowIcon}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRow={() => handleAddRow()}
          onAddRowWithPreset={(preset) => handleAddRow(preset, false)}
          onDeleteRows={handleDeleteRows}
          onDuplicateRows={handleDuplicateRows}
          onReorderRows={handleReorderRows}
          onAddSubitem={handleAddSubitem}
          onMakeTopLevel={handleMakeTopLevel}
          onToggleSubOpen={handleToggleSubOpen}
          onBulkUpdateDoc={(next) => onChangeDoc(() => next)}
          onOpenRow={(id) => setPeekRowId(id)}
          onOpenVaultNote={onOpenWikiLink}
          onResizeColumn={(propId, width) =>
            handleUpdateView({ widths: { ...activeView.widths, [propId]: width } })
          }
          onUpdateView={handleUpdateView}
          onAddProperty={(type, name) => handleAddProperty(type, name)}
          onInsertPropertyRelative={handleInsertPropertyRelative}
          onReorderColumnTo={handleReorderColumnTo}
          onUpdateProperty={handleUpdateProperty}
          onRenameProperty={handleRenameProperty}
          onDeleteProperty={handleDeleteProperty}
          onEditProperty={(propId) => setPropertiesDialog({ open: true, target: propId })}
          onDuplicateProperty={(propId) => handleDuplicateProperty(propId)}
          onMoveProperty={(propId, direction) =>
            handleReorderProperty(propId, direction, activeView.id)
          }
          onManageProperties={() => setPropertiesDialog({ open: true, target: null })}
          onOpenAddPropertySidebar={() => setPropertiesDialog({ open: true, target: "__add__" })}
          onExecuteButton={handleExecuteButton}
          onUpdatePeople={(people, defaultPersonId) =>
            onChangeDoc((prev) => ({ ...prev, people, defaultPersonId }))
          }
          onClearFilters={handleClearFilters}
        />
      )}

      {activeView?.type === "board" && (
        <DbBoardView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          hasActiveFilter={hasActiveFilter}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          vaultFiles={allFiles}
          readOnlyMode={readOnlyMode}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRowWithPreset={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onDuplicateRow={(id) => handleDuplicateRows([id])}
          onDeleteRow={(id) => handleDeleteRows([id])}
          onAddSubitem={handleAddSubitem}
          onOpenVaultNote={onOpenWikiLink}
          onUpdateView={handleUpdateView}
          onExecuteButton={handleExecuteButton}
          onUpdatePeople={(people, defaultPersonId) =>
            onChangeDoc((prev) => ({ ...prev, people, defaultPersonId }))
          }
          onClearFilters={handleClearFilters}
        />
      )}

      {activeView?.type === "timeline" && (
        <DbTimelineView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          hasActiveFilter={hasActiveFilter}
          searchActive={searchQuery.trim().length > 0}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          vaultFiles={allFiles}
          readOnlyMode={readOnlyMode}
          onUpdateValue={handleUpdateValue}
          onUpdateTimelineSpan={handleUpdateTimelineSpan}
          onLinkDependency={handleLinkDependency}
          onUnlinkDependency={handleUnlinkDependency}
          onToggleSubOpen={handleToggleSubOpen}
          onUpdateView={handleUpdateView}
          onAddRowWithPreset={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onClearFilters={handleClearFilters}
        />
      )}

      {activeView?.type === "chart" && (
        <DbChartView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          hasActiveFilter={hasActiveFilter}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          onUpdateView={handleUpdateView}
          onOpenRow={(id) => setPeekRowId(id)}
          onClearFilters={handleClearFilters}
        />
      )}

      {activeView?.type === "list" && (
        <DbListView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          hasActiveFilter={hasActiveFilter}
          searchActive={searchQuery.trim().length > 0}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          vaultFiles={allFiles}
          readOnlyMode={readOnlyMode}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRow={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onDuplicateRow={(id) => handleDuplicateRows([id])}
          onDeleteRow={(id) => handleDeleteRows([id])}
          onAddSubitem={handleAddSubitem}
          onMakeTopLevel={handleMakeTopLevel}
          onToggleSubOpen={handleToggleSubOpen}
          onUpdateView={handleUpdateView}
          onOpenVaultNote={onOpenWikiLink}
          onExecuteButton={handleExecuteButton}
          onUpdatePeople={(people, defaultPersonId) =>
            onChangeDoc((prev) => ({ ...prev, people, defaultPersonId }))
          }
          onClearFilters={handleClearFilters}
        />
      )}

      {activeView?.type === "gallery" && (
        <DbGalleryView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          hasActiveFilter={hasActiveFilter}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          vaultFiles={allFiles}
          readOnlyMode={readOnlyMode}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRow={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onDuplicateRow={(id) => handleDuplicateRows([id])}
          onDeleteRow={(id) => handleDeleteRows([id])}
          onAddSubitem={handleAddSubitem}
          onMakeTopLevel={handleMakeTopLevel}
          onUpdateView={handleUpdateView}
          onOpenVaultNote={onOpenWikiLink}
          onExecuteButton={handleExecuteButton}
          onUpdatePeople={(people, defaultPersonId) =>
            onChangeDoc((prev) => ({ ...prev, people, defaultPersonId }))
          }
          onClearFilters={handleClearFilters}
        />
      )}

      {activeView?.type === "calendar" && (
        <DbCalendarView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          hasActiveFilter={hasActiveFilter}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          vaultFiles={allFiles}
          readOnlyMode={readOnlyMode}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onAddRow={(preset) => handleAddRow(preset, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onUpdateView={handleUpdateView}
          onOpenVaultNote={onOpenWikiLink}
          onClearFilters={handleClearFilters}
        />
      )}

      {activeView?.type === "feed" && (
        <DbFeedView
          doc={doc}
          view={activeView}
          rows={filteredRows}
          hasActiveFilter={hasActiveFilter}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          vaultFiles={allFiles}
          readOnlyMode={readOnlyMode}
          onUpdateValue={handleUpdateValue}
          onAddOption={handleAddOption}
          onChangeOptionColor={handleChangeOptionColor}
          onAddRow={() => handleAddRow(undefined, true)}
          onOpenRow={(id) => setPeekRowId(id)}
          onDuplicateRow={(id) => handleDuplicateRows([id])}
          onDeleteRow={(id) => handleDeleteRows([id])}
          onOpenVaultNote={onOpenWikiLink}
          onExecuteButton={handleExecuteButton}
          onUpdatePeople={(people, defaultPersonId) =>
            onChangeDoc((prev) => ({ ...prev, people, defaultPersonId }))
          }
          onClearFilters={handleClearFilters}
        />
      )}

      {activeView?.type === "form" && (
        <DbFormView
          doc={doc}
          view={activeView}
          externalDbs={externalDbs}
          vaultFiles={allFiles}
          onUpdateView={handleUpdateView}
          onAddProperty={(type, name) => handleAddProperty(type, name)}
          onSubmitNewRow={(title, preset) => handleAddRow(preset, false, title)}
          onOpenRow={(id) => setPeekRowId(id)}
        />
      )}

      {/* Row Peek (Side / Center / Full) */}
      <DbRowPeek
        doc={doc}
        rows={filteredRows}
        activeRowId={peekRowId}
        openMode={activeView?.openMode ?? "side"}
        formulaCache={formulaCache}
        externalDbs={externalDbs}
        vaultFiles={allFiles}
        settings={settings}
        currentFilePath={currentFilePath}
        readOnlyMode={readOnlyMode}
        onClose={() => setPeekRowId(null)}
        onChangeOpenMode={(mode) => handleUpdateView({ openMode: mode })}
        onSelectRow={(id) => setPeekRowId(id)}
        onUpdateRowTitle={(rowId, nextTitle) => handleUpdateValue(rowId, "title", nextTitle)}
        onUpdateRowIcon={handleUpdateRowIcon}
        onUpdateRowCover={handleUpdateRowCover}
        onUpdateValue={handleUpdateValue}
        onUpdateRowBody={(rowId, nextBody) => {
          if (readOnlyMode) return;
          const now = new Date().toISOString();
          onChangeDoc((prev) => ({
            ...prev,
            rows: prev.rows.map((r) =>
              r.id === rowId ? { ...r, body: nextBody, updatedAt: now } : r,
            ),
          }));
        }}
        onAddOption={handleAddOption}
        onChangeOptionColor={handleChangeOptionColor}
        onDeleteRow={(rowId) => handleDeleteRows([rowId])}
        onDuplicateRow={(rowId) => handleDuplicateRows([rowId])}
        onAddSubitem={handleAddSubitem}
        onApplyTemplate={(rowId, tplId) =>
          onChangeDoc((prev) => applyTemplateToExistingRow(prev, rowId, tplId))
        }
        onSetDefaultTemplate={(templateId) =>
          onChangeDoc((prev) => ({ ...prev, defaultTemplateId: templateId }))
        }
        onPromoteToNote={handlePromoteToNote}
        onOpenVaultNote={onOpenWikiLink}
        onExecuteButton={handleExecuteButton}
        onUpdatePeople={(people, defaultPersonId) =>
          onChangeDoc((prev) => ({ ...prev, people, defaultPersonId }))
        }
        onAddProperty={(type, name) => handleAddProperty(type, name)}
        onEditProperty={(propId) => setPropertiesDialog({ open: true, target: propId })}
        onDeleteProperty={handleDeleteProperty}
        onManageProperties={() => setPropertiesDialog({ open: true, target: null })}
        onOpenAddPropertySidebar={() => setPropertiesDialog({ open: true, target: "__add__" })}
      />

      {/* Searchable Slide Sidebar for Properties (Left on Desktop, Bottom on Mobile) */}
      <DbPropertiesSidebar
        open={propertiesDialog.open}
        onOpenChange={(open) => setPropertiesDialog((prev) => ({ ...prev, open }))}
        doc={doc}
        activeView={activeView}
        formulaCache={formulaCache}
        externalDbs={externalDbs}
        initialTarget={propertiesDialog.target}
        onAddProperty={(type, name) => handleAddProperty(type, name)}
        onUpdateProperty={handleUpdateProperty}
        onRenameProperty={handleRenameProperty}
        onChangePropertyType={handleChangePropertyType}
        onDeleteProperty={handleDeleteProperty}
        onDuplicateProperty={handleDuplicateProperty}
        onReorderProperty={(propId, direction) => handleReorderProperty(propId, direction)}
        onTogglePropertyVisible={
          activeView
            ? (propId, visible) =>
                handleUpdateView({
                  hidden: visible
                    ? activeView.hidden.filter((id) => id !== propId)
                    : Array.from(new Set([...activeView.hidden, propId])),
                })
            : undefined
        }
        onAddOption={handleAddOption}
        onChangeOptionColor={handleChangeOptionColor}
        onDeleteOption={handleDeleteOption}
        onToggleStatusDefault={(propId, optionId) =>
          onChangeDoc((prev) => toggleStatusDefaultOption(prev, propId, optionId))
        }
        onPairSelfRelation={(propId) =>
          onChangeDoc((prev) => pairSelfRelationProperty(prev, propId))
        }
        onUpdatePeople={(people, defaultPersonId) =>
          onChangeDoc((prev) => ({ ...prev, people, defaultPersonId }))
        }
      />

      {/* Automations Modal */}
      <DbAutomationsDialog
        open={automationsOpen}
        onOpenChange={setAutomationsOpen}
        doc={doc}
        onUpdateAutomations={(automations: DbAutomation[]) =>
          onChangeDoc((prev) => ({ ...prev, automations }))
        }
      />

      {/* CSV Merge / Upsert Dialog */}
      <DbCsvMergeDialog
        open={csvMergeState.open}
        csvText={csvMergeState.text}
        doc={doc}
        onOpenChange={(open) => setCsvMergeState((prev) => ({ ...prev, open }))}
        onApply={(nextDoc, summary) => {
          onChangeDoc(() => nextDoc);
          setNotice({ kind: "success", text: summary });
        }}
      />
    </div>
  );
}
