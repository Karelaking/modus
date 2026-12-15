"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { PikaIcon } from "@pikaicons/react";
import { ArrowDownIcon, ArrowUpIcon, DeleteDustbin01Icon, File02Icon } from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DbCellValue, DbPropTypeIcon } from "@/components/vault/db-cell-renderer";
import {
  type DbOptionColor,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type ModusDatabaseDoc,
} from "@/lib/modus-db";
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultEditorSettings, VaultFileRecord } from "@/lib/modus-vault";

const BlockNoteSurface = dynamic(
  () => import("@/components/vault/blocknote-surface").then((mod) => mod.BlockNoteSurface),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-2 py-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-surface" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-surface/70" />
      </div>
    ),
  },
);

export interface DbRowPeekProps {
  doc: ModusDatabaseDoc;
  rows: DbRow[];
  activeRowId: string | null;
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  settings: VaultEditorSettings;
  currentFilePath: string;
  onClose: () => void;
  onSelectRow: (rowId: string) => void;
  onUpdateRowTitle: (rowId: string, nextTitle: string) => void;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onUpdateRowBody: (rowId: string, nextBody: string) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onDeleteRow: (rowId: string) => void;
  onPromoteToNote: (row: DbRow) => void;
  onOpenVaultNote: (target: string) => void;
}

export function DbRowPeek({
  doc,
  rows,
  activeRowId,
  formulaCache,
  vaultFiles,
  settings,
  currentFilePath,
  onClose,
  onSelectRow,
  onUpdateRowTitle,
  onUpdateValue,
  onUpdateRowBody,
  onAddOption,
  onChangeOptionColor,
  onDeleteRow,
  onPromoteToNote,
  onOpenVaultNote,
}: DbRowPeekProps) {
  const rowIndex = activeRowId ? rows.findIndex((r) => r.id === activeRowId) : -1;
  const row = rowIndex >= 0 ? rows[rowIndex] : (doc.rows.find((r) => r.id === activeRowId) ?? null);

  const [revision, setRevision] = React.useState(0);
  const prevRowIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (row && prevRowIdRef.current !== row.id) {
      prevRowIdRef.current = row.id;
      setRevision((n) => n + 1);
    }
  }, [row]);

  const nonTitleProps = React.useMemo(
    () => doc.props.filter((p) => p.type !== "title"),
    [doc.props],
  );

  return (
    <Sheet
      open={row !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
      >
        {row && (
          <>
            {/* Top Peek Navigation Bar */}
            <SheetHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/80 px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={rowIndex <= 0}
                  aria-label="Previous row"
                  onClick={() => {
                    if (rowIndex > 0) onSelectRow(rows[rowIndex - 1].id);
                  }}
                >
                  <PikaIcon icon={ArrowUpIcon} className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={rowIndex < 0 || rowIndex >= rows.length - 1}
                  aria-label="Next row"
                  onClick={() => {
                    if (rowIndex >= 0 && rowIndex < rows.length - 1) {
                      onSelectRow(rows[rowIndex + 1].id);
                    }
                  }}
                >
                  <PikaIcon icon={ArrowDownIcon} className="size-3.5" aria-hidden="true" />
                </Button>
                {rowIndex >= 0 && (
                  <span className="tabular-nums text-[11px] text-muted-foreground">
                    {rowIndex + 1} / {rows.length}
                  </span>
                )}
              </div>

              <SheetTitle className="sr-only">{row.title || "Untitled Row"}</SheetTitle>

              <div className="flex items-center gap-1.5 pr-7">
                {row.linkedNotePath ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenVaultNote(row.linkedNotePath!)}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <PikaIcon
                      icon={File02Icon}
                      className="size-3.5 text-brand-purple"
                      aria-hidden="true"
                    />
                    <span>Open .md Note</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onPromoteToNote(row)}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <PikaIcon
                      icon={File02Icon}
                      className="size-3.5 text-brand-purple"
                      aria-hidden="true"
                    />
                    <span>Save as .md Note</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Delete row"
                  onClick={() => {
                    onDeleteRow(row.id);
                    onClose();
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </SheetHeader>

            {/* Scrollable Body: Title + Properties + Rich BlockNote Editor */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <div className="mb-5 flex items-center gap-2.5">
                {row.icon && <span className="text-2xl">{row.icon}</span>}
                <Input
                  value={row.title}
                  onChange={(e) => onUpdateRowTitle(row.id, e.target.value)}
                  placeholder="Untitled"
                  aria-label="Row title"
                  className="h-auto flex-1 border-0 bg-transparent px-0 font-heading text-2xl font-semibold tracking-tight shadow-none focus-visible:ring-0"
                />
              </div>

              {/* Property Table */}
              <div className="mb-6 divide-y divide-border/50 rounded-xl border border-border/75 bg-surface/40">
                {nonTitleProps.map((prop) => (
                  <div
                    key={prop.id}
                    className="grid grid-cols-[9.5rem_1fr] items-center gap-3 px-3.5 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <DbPropTypeIcon type={prop.type} className="size-3.5 shrink-0 opacity-80" />
                      <span className="truncate font-medium">{prop.name}</span>
                    </div>
                    <div className="min-w-0">
                      <DbCellValue
                        doc={doc}
                        row={row}
                        prop={prop}
                        formulaCache={formulaCache}
                        vaultFiles={vaultFiles}
                        onUpdateValue={onUpdateValue}
                        onAddOption={onAddOption}
                        onChangeOptionColor={onChangeOptionColor}
                        onOpenVaultNote={onOpenVaultNote}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-border/60 pt-4">
                <BlockNoteSurface
                  key={row.id}
                  markdownBody={row.body}
                  externalRevision={revision}
                  fontStyle={settings.fontStyle}
                  fontSize={settings.fontSize}
                  vaultFiles={vaultFiles}
                  currentFilePath={currentFilePath}
                  onChangeBody={(nextBody) => onUpdateRowBody(row.id, nextBody)}
                />
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
