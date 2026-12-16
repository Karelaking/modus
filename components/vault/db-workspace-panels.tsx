"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
  CopyIcon,
  DeleteDustbin01Icon,
  GitBranchIcon,
  LightningThunderElectricOnIcon,
  LockCloseIcon,
  LockOpenIcon,
  MultipleCrossCancelIcon,
  PlusIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  DB_PERSON_PROPS,
  DB_READONLY_PROPS,
  DB_RELATIVE_DATES,
  DB_STATUS_GROUP_LABELS,
  DB_VIEW_LABELS,
  type DbAutomation,
  type DbAutomationAction,
  type DbExternalDbMap,
  type DbFilterGroupNode,
  type DbFilterNode,
  type DbFilterRule,
  type DbGroupConfig,
  type DbProperty,
  type DbStatusGroup,
  type DbView,
  type DbViewType,
  FILTER_OPS_BY_KIND,
  formatYmd,
  getFilterOpKindForProp,
  getOrderedProps,
  isFilterGroupNode,
  isOptionProp,
  makeDbUid,
  type ModusDatabaseDoc,
} from "@/lib/modus-db";
import {
  applyCsvMergePlan,
  buildCsvMergePlan,
  type CsvMergePlan,
  disableDatabaseHierarchyFeature,
  enableDatabaseHierarchyFeature,
} from "@/lib/modus-db-features";
import type { FxValue } from "@/lib/modus-db-formula";

const AUTO_SETTABLE_TYPES = new Set([
  "select",
  "status",
  "multi_select",
  "checkbox",
  "date",
  "text",
  "number",
  "url",
  "email",
  "phone",
]);

function updateNodeAtPath(
  items: DbFilterNode[],
  path: number[],
  updater: (list: DbFilterNode[], idx: number) => void,
): DbFilterNode[] {
  const clone = JSON.parse(JSON.stringify(items)) as DbFilterNode[];
  let cur: DbFilterNode[] = clone;
  for (let i = 0; i < path.length - 1; i++) {
    const child = cur[path[i]];
    if (!child || !isFilterGroupNode(child)) return clone;
    cur = child.items;
  }
  updater(cur, path[path.length - 1]);
  return clone;
}

export function DbFilterTreeBuilder({
  doc,
  view,
  formulaCache,
  externalDbs,
  onUpdateNodes,
  onClearAll,
}: {
  doc: ModusDatabaseDoc;
  view: DbView;
  formulaCache: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  onUpdateNodes: (nodes: DbFilterNode[], rootOp?: "and" | "or") => void;
  onClearAll: () => void;
}) {
  const rootNodes: DbFilterNode[] =
    view.filterTree && view.filterTree.length > 0 ? view.filterTree : view.filters;

  const makeRuleForProp = (prop: DbProperty): DbFilterRule => {
    const kind = getFilterOpKindForProp(doc, prop, formulaCache, externalDbs);
    return {
      id: makeDbUid("f"),
      prop: prop.id,
      op: FILTER_OPS_BY_KIND[kind][0].op,
      value: "",
    };
  };

  const renderRuleValue = (
    prop: DbProperty,
    rule: DbFilterRule,
    updateVal: (val: string) => void,
  ) => {
    const noVal = ["empty", "not_empty", "checked", "unchecked"].includes(rule.op);
    if (noVal) return null;
    const kind = getFilterOpKindForProp(doc, prop, formulaCache, externalDbs);

    if (kind === "option" || (kind === "multi" && isOptionProp(prop.type))) {
      return (
        <NativeSelect
          size="sm"
          value={rule.value}
          onChange={(e) => updateVal(e.target.value)}
          className="h-7 min-w-28 text-xs"
        >
          <NativeSelectOption value="">Any</NativeSelectOption>
          {prop.type === "status" &&
            (Object.keys(DB_STATUS_GROUP_LABELS) as DbStatusGroup[]).map((gk) => (
              <NativeSelectOption key={`g:${gk}`} value={`g:${gk}`}>
                Group: {DB_STATUS_GROUP_LABELS[gk]}
              </NativeSelectOption>
            ))}
          {(prop.options ?? []).map((opt) => (
            <NativeSelectOption key={opt.id} value={opt.id}>
              {opt.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      );
    }

    if (DB_PERSON_PROPS.has(prop.type)) {
      return (
        <NativeSelect
          size="sm"
          value={rule.value}
          onChange={(e) => updateVal(e.target.value)}
          className="h-7 min-w-28 text-xs"
        >
          <NativeSelectOption value="">Any person</NativeSelectOption>
          {(doc.people ?? []).map((person) => (
            <NativeSelectOption key={person.id} value={person.id}>
              {person.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      );
    }

    if (kind === "date") {
      const isExact = /^\d{4}-\d{2}-\d{2}/.test(rule.value);
      return (
        <div className="flex items-center gap-1">
          <NativeSelect
            size="sm"
            value={isExact ? "__exact__" : rule.value}
            onChange={(e) =>
              updateVal(e.target.value === "__exact__" ? formatYmd(new Date()) : e.target.value)
            }
            className="h-7 min-w-28 text-xs"
          >
            <NativeSelectOption value="">Pick date…</NativeSelectOption>
            {Object.entries(DB_RELATIVE_DATES).map(([k, spec]) => (
              <NativeSelectOption key={k} value={k}>
                {spec.label}
              </NativeSelectOption>
            ))}
            <NativeSelectOption value="__exact__">Exact date…</NativeSelectOption>
          </NativeSelect>
          {isExact && (
            <Input
              type="date"
              value={rule.value.slice(0, 10)}
              onChange={(e) => updateVal(e.target.value)}
              className="h-7 w-32 text-xs"
            />
          )}
        </div>
      );
    }

    return (
      <Input
        type={kind === "number" ? "number" : "text"}
        value={rule.value}
        onChange={(e) => updateVal(e.target.value)}
        placeholder="Value…"
        className="h-7 min-w-24 flex-1 text-xs"
      />
    );
  };

  const renderGroupList = (
    nodes: DbFilterNode[],
    path: number[],
    joinOp: "and" | "or",
    depth: number,
  ) => {
    const canNest = depth < 3;
    return (
      <div className="space-y-1.5">
        {nodes.map((node, i) => {
          const itemPath = [...path, i];
          const prefix =
            i === 0 ? (
              <span className="w-12 text-right text-[11px] font-medium text-muted-foreground">
                Where
              </span>
            ) : i === 1 ? (
              <NativeSelect
                size="sm"
                value={joinOp}
                onChange={(e) => {
                  const nextJoin = e.target.value as "and" | "or";
                  if (path.length === 0) {
                    onUpdateNodes(rootNodes, nextJoin);
                  } else {
                    const updated = updateNodeAtPath(rootNodes, path, (list, idx) => {
                      const g = list[idx];
                      if (g && isFilterGroupNode(g)) g.group = nextJoin;
                    });
                    onUpdateNodes(updated, view.filterOp);
                  }
                }}
                className="h-7 w-14 text-[11px]"
              >
                <NativeSelectOption value="and">And</NativeSelectOption>
                <NativeSelectOption value="or">Or</NativeSelectOption>
              </NativeSelect>
            ) : (
              <span className="w-12 text-right text-[11px] font-medium text-muted-foreground">
                {joinOp === "or" ? "Or" : "And"}
              </span>
            );

          if (isFilterGroupNode(node)) {
            return (
              <div key={node.id} className="flex items-start gap-1.5">
                <div className="pt-1">{prefix}</div>
                <div className="flex-1 rounded-lg border border-border bg-surface/40 p-2">
                  {renderGroupList(node.items, itemPath, node.group, depth + 1)}
                  <div className="mt-1.5 flex items-center justify-between gap-2 pt-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        const updated = updateNodeAtPath(rootNodes, itemPath, (list, idx) => {
                          const g = list[idx];
                          if (g && isFilterGroupNode(g)) {
                            list.splice(idx, 1, ...g.items);
                          }
                        });
                        onUpdateNodes(updated, view.filterOp);
                      }}
                      className="cursor-pointer text-muted-foreground hover:text-foreground"
                    >
                      Ungroup
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = updateNodeAtPath(rootNodes, itemPath, (list, idx) => {
                          list.splice(idx, 1);
                        });
                        onUpdateNodes(updated, view.filterOp);
                      }}
                      className="cursor-pointer text-muted-foreground hover:text-destructive"
                    >
                      Remove group
                    </button>
                  </div>
                </div>
              </div>
            );
          }

          const prop = doc.props.find((p) => p.id === node.prop) ?? doc.props[0];
          if (!prop) return null;
          const kind = getFilterOpKindForProp(doc, prop, formulaCache, externalDbs);
          const ops = FILTER_OPS_BY_KIND[kind];

          return (
            <div key={node.id} className="flex flex-wrap items-center gap-1.5">
              {prefix}
              <NativeSelect
                size="sm"
                value={prop.id}
                onChange={(e) => {
                  const nextProp = doc.props.find((p) => p.id === e.target.value);
                  if (!nextProp) return;
                  const updated = updateNodeAtPath(rootNodes, itemPath, (list, idx) => {
                    list[idx] = makeRuleForProp(nextProp);
                  });
                  onUpdateNodes(updated, view.filterOp);
                }}
                className="h-7 min-w-28 text-xs"
              >
                {doc.props.map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {p.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>

              <NativeSelect
                size="sm"
                value={node.op}
                onChange={(e) => {
                  const nextOp = e.target.value;
                  const updated = updateNodeAtPath(rootNodes, itemPath, (list, idx) => {
                    const r = list[idx];
                    if (r && !isFilterGroupNode(r)) r.op = nextOp;
                  });
                  onUpdateNodes(updated, view.filterOp);
                }}
                className="h-7 min-w-28 text-xs"
              >
                {ops.map((o) => (
                  <NativeSelectOption key={o.op} value={o.op}>
                    {o.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>

              {renderRuleValue(prop, node, (nextVal) => {
                const updated = updateNodeAtPath(rootNodes, itemPath, (list, idx) => {
                  const r = list[idx];
                  if (r && !isFilterGroupNode(r)) r.value = nextVal;
                });
                onUpdateNodes(updated, view.filterOp);
              })}

              {canNest && (
                <button
                  type="button"
                  title="Turn into nested filter group"
                  onClick={() => {
                    const updated = updateNodeAtPath(rootNodes, itemPath, (list, idx) => {
                      const wrapped: DbFilterGroupNode = {
                        id: makeDbUid("fg"),
                        group: joinOp === "or" ? "and" : "or",
                        items: [list[idx]],
                      };
                      list[idx] = wrapped;
                    });
                    onUpdateNodes(updated, view.filterOp);
                  }}
                  className="inline-flex h-7 cursor-pointer items-center rounded border border-border px-1.5 text-[10px] text-muted-foreground hover:bg-surface hover:text-foreground"
                >
                  Group
                </button>
              )}

              <button
                type="button"
                aria-label="Remove rule"
                onClick={() => {
                  const updated = updateNodeAtPath(rootNodes, itemPath, (list, idx) => {
                    list.splice(idx, 1);
                  });
                  onUpdateNodes(updated, view.filterOp);
                }}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-destructive"
              >
                <PikaIcon icon={MultipleCrossCancelIcon} className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              const targetProp = doc.props[1] ?? doc.props[0];
              if (!targetProp) return;
              const newRule = makeRuleForProp(targetProp);
              if (path.length === 0) {
                onUpdateNodes([...rootNodes, newRule], view.filterOp);
              } else {
                const updated = updateNodeAtPath(rootNodes, path, (list, idx) => {
                  const g = list[idx];
                  if (g && isFilterGroupNode(g)) g.items.push(newRule);
                });
                onUpdateNodes(updated, view.filterOp);
              }
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-brand-purple hover:bg-brand-purple-soft"
          >
            <PikaIcon icon={PlusIcon} className="size-3" />
            <span>Add rule</span>
          </button>

          {canNest && (
            <button
              type="button"
              onClick={() => {
                const targetProp = doc.props[1] ?? doc.props[0];
                if (!targetProp) return;
                const grp: DbFilterGroupNode = {
                  id: makeDbUid("fg"),
                  group: joinOp === "or" ? "and" : "or",
                  items: [makeRuleForProp(targetProp)],
                };
                if (path.length === 0) {
                  onUpdateNodes([...rootNodes, grp], view.filterOp);
                } else {
                  const updated = updateNodeAtPath(rootNodes, path, (list, idx) => {
                    const g = list[idx];
                    if (g && isFilterGroupNode(g)) g.items.push(grp);
                  });
                  onUpdateNodes(updated, view.filterOp);
                }
              }}
              className="cursor-pointer rounded px-1.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-surface hover:text-foreground"
            >
              + Add filter group
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground">
          Filters (supports nested AND/OR groups)
        </span>
        {rootNodes.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="cursor-pointer text-[11px] text-muted-foreground hover:text-destructive"
          >
            Clear all
          </button>
        )}
      </div>
      {renderGroupList(rootNodes, [], view.filterOp, 1)}
    </div>
  );
}

export function DbAutomationsDialog({
  open,
  onOpenChange,
  doc,
  onUpdateAutomations,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doc: ModusDatabaseDoc;
  onUpdateAutomations: (automations: DbAutomation[]) => void;
}) {
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const list = doc.automations ?? [];
  const editing = editingId ? (list.find((a) => a.id === editingId) ?? null) : null;
  const actionProps = doc.props.filter((p) => AUTO_SETTABLE_TYPES.has(p.type));
  const triggerProps = doc.props.filter((p) => !DB_READONLY_PROPS.has(p.type));

  const defaultActionFor = (p: DbProperty): DbAutomationAction => {
    if (p.type === "select" || p.type === "status") {
      return p.options?.length
        ? { prop: p.id, value: p.options[0].id }
        : { prop: p.id, clear: true };
    }
    if (p.type === "multi_select") {
      return p.options?.length
        ? { prop: p.id, value: [p.options[0].id] }
        : { prop: p.id, clear: true };
    }
    if (p.type === "checkbox") return { prop: p.id, value: true };
    if (p.type === "date") return { prop: p.id, now: true };
    return { prop: p.id, clear: true };
  };

  const patchAutomation = (id: string, patch: Partial<DbAutomation>) => {
    onUpdateAutomations(list.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(42rem,calc(100dvh-2rem))] overflow-y-auto sm:max-w-lg">
        {editing ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-surface hover:text-foreground"
                >
                  ← Back
                </button>
                <span>Edit automation</span>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <Input
                value={editing.name}
                onChange={(e) => patchAutomation(editing.id, { name: e.target.value })}
                placeholder="Automation name…"
                className="h-8 text-xs font-medium"
              />

              <div className="space-y-2 rounded-xl border border-border/75 bg-surface/40 p-3">
                <span className="block text-[11px] font-semibold text-foreground uppercase tracking-wide">
                  When
                </span>
                <NativeSelect
                  size="sm"
                  value={editing.trigger.type}
                  onChange={(e) => {
                    const kind = e.target.value;
                    if (kind === "add") {
                      patchAutomation(editing.id, { trigger: { type: "add" } });
                    } else {
                      const firstProp =
                        triggerProps.find((p) => p.type !== "title") ?? triggerProps[0];
                      if (firstProp) {
                        patchAutomation(editing.id, {
                          trigger: { type: "edit", prop: firstProp.id },
                        });
                      }
                    }
                  }}
                  className="h-8 w-full text-xs"
                >
                  <NativeSelectOption value="add">A new row is created</NativeSelectOption>
                  <NativeSelectOption value="edit">A property value is edited</NativeSelectOption>
                </NativeSelect>

                {editing.trigger.type === "edit" &&
                  (() => {
                    const editTrigger = editing.trigger;
                    const trigProp = doc.props.find((p) => p.id === editTrigger.prop);
                    return (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <NativeSelect
                          size="sm"
                          value={editTrigger.prop}
                          onChange={(e) =>
                            patchAutomation(editing.id, {
                              trigger: { type: "edit", prop: e.target.value },
                            })
                          }
                          className="h-8 text-xs"
                        >
                          {triggerProps.map((p) => (
                            <NativeSelectOption key={p.id} value={p.id}>
                              {p.name}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>

                        {trigProp &&
                          (isOptionProp(trigProp.type) || trigProp.type === "checkbox") && (
                            <NativeSelect
                              size="sm"
                              value={editTrigger.to ?? ""}
                              onChange={(e) =>
                                patchAutomation(editing.id, {
                                  trigger: {
                                    type: "edit",
                                    prop: trigProp.id,
                                    ...(e.target.value ? { to: e.target.value } : {}),
                                  },
                                })
                              }
                              className="h-8 text-xs"
                            >
                              <NativeSelectOption value="">Any value</NativeSelectOption>
                              {trigProp.type === "checkbox" ? (
                                <>
                                  <NativeSelectOption value="true">Checked</NativeSelectOption>
                                  <NativeSelectOption value="false">Unchecked</NativeSelectOption>
                                </>
                              ) : (
                                (trigProp.options ?? []).map((o) => (
                                  <NativeSelectOption key={o.id} value={o.id}>
                                    {o.name}
                                  </NativeSelectOption>
                                ))
                              )}
                            </NativeSelect>
                          )}
                      </div>
                    );
                  })()}
              </div>

              <div className="space-y-2 rounded-xl border border-border/75 bg-surface/40 p-3">
                <span className="block text-[11px] font-semibold text-foreground uppercase tracking-wide">
                  Then do these updates
                </span>
                {editing.actions.map((act, idx) => {
                  const p = doc.props.find((x) => x.id === act.prop);
                  const setAct = (next: DbAutomationAction) =>
                    patchAutomation(editing.id, {
                      actions: editing.actions.map((x, i) => (i === idx ? next : x)),
                    });

                  return (
                    <div key={`${act.prop}-${idx}`} className="flex flex-wrap items-center gap-1.5">
                      <NativeSelect
                        size="sm"
                        value={act.prop}
                        onChange={(e) => {
                          const target = actionProps.find((q) => q.id === e.target.value);
                          if (target) setAct(defaultActionFor(target));
                        }}
                        className="h-7 min-w-28 text-xs"
                      >
                        {actionProps.map((ap) => (
                          <NativeSelectOption key={ap.id} value={ap.id}>
                            {ap.name}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>

                      {p && isOptionProp(p.type) ? (
                        <NativeSelect
                          size="sm"
                          value={
                            act.clear
                              ? ""
                              : Array.isArray(act.value)
                                ? String(act.value[0] ?? "")
                                : String(act.value ?? "")
                          }
                          onChange={(e) =>
                            setAct(
                              e.target.value
                                ? {
                                    prop: p.id,
                                    value:
                                      p.type === "multi_select" ? [e.target.value] : e.target.value,
                                  }
                                : { prop: p.id, clear: true },
                            )
                          }
                          className="h-7 flex-1 text-xs"
                        >
                          <NativeSelectOption value="">Clear value</NativeSelectOption>
                          {(p.options ?? []).map((o) => (
                            <NativeSelectOption key={o.id} value={o.id}>
                              {o.name}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      ) : p?.type === "checkbox" ? (
                        <NativeSelect
                          size="sm"
                          value={act.value ? "true" : "false"}
                          onChange={(e) => setAct({ prop: p.id, value: e.target.value === "true" })}
                          className="h-7 flex-1 text-xs"
                        >
                          <NativeSelectOption value="true">Checked</NativeSelectOption>
                          <NativeSelectOption value="false">Unchecked</NativeSelectOption>
                        </NativeSelect>
                      ) : p?.type === "date" ? (
                        <div className="flex flex-1 items-center gap-1">
                          <NativeSelect
                            size="sm"
                            value={act.now ? "now" : act.clear ? "clear" : "fixed"}
                            onChange={(e) => {
                              if (e.target.value === "now") setAct({ prop: p.id, now: true });
                              else if (e.target.value === "clear")
                                setAct({ prop: p.id, clear: true });
                              else setAct({ prop: p.id, value: formatYmd(new Date()) });
                            }}
                            className="h-7 text-xs"
                          >
                            <NativeSelectOption value="now">
                              Today (trigger date)
                            </NativeSelectOption>
                            <NativeSelectOption value="fixed">Fixed date</NativeSelectOption>
                            <NativeSelectOption value="clear">Clear date</NativeSelectOption>
                          </NativeSelect>
                          {!act.now && !act.clear && (
                            <Input
                              type="date"
                              value={String(act.value ?? "").slice(0, 10)}
                              onChange={(e) => setAct({ prop: p.id, value: e.target.value })}
                              className="h-7 w-32 bg-card text-xs"
                            />
                          )}
                        </div>
                      ) : p ? (
                        <Input
                          value={act.clear ? "" : String(act.value ?? "")}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) setAct({ prop: p.id, clear: true });
                            else if (p.type === "number") {
                              const n = Number(val);
                              if (Number.isFinite(n)) setAct({ prop: p.id, value: n });
                            } else setAct({ prop: p.id, value: val });
                          }}
                          placeholder="Value (or leave blank to clear)"
                          className="h-7 flex-1 bg-card text-xs"
                        />
                      ) : null}

                      {editing.actions.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            patchAutomation(editing.id, {
                              actions: editing.actions.filter((_, i) => i !== idx),
                            })
                          }
                          className="inline-flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-destructive"
                        >
                          <PikaIcon icon={MultipleCrossCancelIcon} className="size-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {actionProps.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      patchAutomation(editing.id, {
                        actions: [...editing.actions, defaultActionFor(actionProps[0])],
                      })
                    }
                    className="h-7 gap-1 text-[11px]"
                  >
                    <PikaIcon icon={PlusIcon} className="size-3" />
                    <span>Add action</span>
                  </Button>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <PikaIcon
                  icon={LightningThunderElectricOnIcon}
                  className="size-4 text-brand-purple"
                />
                <span>Database automations</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                Automatically update properties when rows are created or edited.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              {list.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                  No automations yet. Add one below to automate status, tags, or dates.
                </p>
              ) : (
                list.map((auto) => (
                  <div
                    key={auto.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-surface/40 px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <Checkbox
                        checked={auto.enabled}
                        onCheckedChange={(c) => patchAutomation(auto.id, { enabled: Boolean(c) })}
                      />
                      <button
                        type="button"
                        onClick={() => setEditingId(auto.id)}
                        className="min-w-0 flex-1 cursor-pointer text-left hover:text-brand-purple"
                      >
                        <div className="truncate font-semibold text-foreground">
                          {auto.name || "Untitled automation"}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {auto.trigger.type === "add" ? "On row created" : "On property edit"} →{" "}
                          {auto.actions.length} action{auto.actions.length === 1 ? "" : "s"}
                        </div>
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete automation"
                      onClick={() => onUpdateAutomations(list.filter((a) => a.id !== auto.id))}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-destructive"
                    >
                      <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                disabled={actionProps.length === 0}
                onClick={() => {
                  const created: DbAutomation = {
                    id: makeDbUid("auto"),
                    name: `Automation ${list.length + 1}`,
                    enabled: true,
                    trigger: { type: "add" },
                    actions: [defaultActionFor(actionProps[0])],
                  };
                  onUpdateAutomations([...list, created]);
                  setEditingId(created.id);
                }}
                className="gap-1.5 bg-brand-purple text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
              >
                <PikaIcon icon={PlusIcon} className="size-3.5" />
                <span>New automation</span>
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DbCsvMergeDialog({
  open,
  csvText,
  doc,
  onOpenChange,
  onApply,
}: {
  open: boolean;
  csvText: string | null;
  doc: ModusDatabaseDoc;
  onOpenChange: (open: boolean) => void;
  onApply: (nextDoc: ModusDatabaseDoc, summary: string) => void;
}) {
  const seed = `${open ? "1" : "0"}:${csvText ?? ""}`;
  const [mergeState, setMergeState] = React.useState<{
    seed: string;
    mappings: string[] | undefined;
    mode: "append" | "upsert";
    keyPropId: string;
  }>(() => ({
    seed,
    mappings: undefined,
    mode: "upsert",
    keyPropId: "title",
  }));
  const curMerge =
    mergeState.seed === seed
      ? mergeState
      : { seed, mappings: undefined, mode: "upsert" as const, keyPropId: "title" };
  const { mappings, mode, keyPropId } = curMerge;
  const setMappings = (nextMappings: string[] | undefined) =>
    setMergeState({ ...curMerge, mappings: nextMappings });
  const setMode = (nextMode: "append" | "upsert") => setMergeState({ ...curMerge, mode: nextMode });
  const setKeyPropId = (nextKeyPropId: string) =>
    setMergeState({ ...curMerge, keyPropId: nextKeyPropId });

  const plan: CsvMergePlan | null = React.useMemo(() => {
    if (!csvText) return null;
    return buildCsvMergePlan(doc, csvText, mappings, mode, keyPropId);
  }, [csvText, doc, keyPropId, mappings, mode]);

  const editableTargets = React.useMemo(
    () => doc.props.filter((p) => p.type === "title" || !DB_READONLY_PROPS.has(p.type)),
    [doc.props],
  );

  const keyOptions = React.useMemo(() => {
    if (!plan) return [];
    return Array.from(
      new Set(plan.colMappings.map((c) => c.targetPropId).filter((id) => id && id !== "+")),
    )
      .map((id) => doc.props.find((p) => p.id === id))
      .filter((p): p is DbProperty => Boolean(p));
  }, [doc.props, plan]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(44rem,calc(100dvh-2rem))] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">Merge CSV into {doc.title}</DialogTitle>
          <DialogDescription className="text-xs">
            Map CSV columns to existing or new properties, then append or update rows by key.
          </DialogDescription>
        </DialogHeader>

        {!plan ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            CSV must have a header row and at least one data row.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
              {plan.colMappings.map((col) => (
                <div
                  key={col.colIndex}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface/40 px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-foreground">{col.header}</div>
                    {col.sample && (
                      <div className="truncate text-[11px] text-muted-foreground">{col.sample}</div>
                    )}
                  </div>
                  <PikaIcon
                    icon={ArrowRightIcon}
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                  <NativeSelect
                    size="sm"
                    value={col.targetPropId}
                    onChange={(e) => {
                      const nextMap = plan.colMappings.map((c) =>
                        c.colIndex === col.colIndex ? e.target.value : c.targetPropId,
                      );
                      setMappings(nextMap);
                    }}
                    className="h-7 w-44 text-xs"
                  >
                    <NativeSelectOption value="">— Skip column —</NativeSelectOption>
                    <NativeSelectOption value="+">+ Create new property</NativeSelectOption>
                    {editableTargets.map((p) => (
                      <NativeSelectOption key={p.id} value={p.id}>
                        {p.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-xl border border-border/75 bg-surface/40 p-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="csv-merge-mode"
                    checked={mode === "append"}
                    onChange={() => setMode("append")}
                    className="accent-brand-purple"
                  />
                  <span>Append all as new rows</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="csv-merge-mode"
                    checked={mode === "upsert"}
                    onChange={() => setMode("upsert")}
                    className="accent-brand-purple"
                  />
                  <span>Upsert matching rows by:</span>
                </label>
                {mode === "upsert" && keyOptions.length > 0 && (
                  <NativeSelect
                    size="sm"
                    value={plan.keyPropId}
                    onChange={(e) => setKeyPropId(e.target.value)}
                    className="h-7 text-xs"
                  >
                    {keyOptions.map((p) => (
                      <NativeSelectOption key={p.id} value={p.id}>
                        {p.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </div>

              <p className="text-[11px] font-medium text-brand-purple">
                Plan: Add {plan.addCount} · Update {plan.updateCount}
                {plan.newPropsCount > 0 ? ` · Create ${plan.newPropsCount} properties` : ""}
                {plan.skippedCount > 0 ? ` · Skip ${plan.skippedCount}` : ""}
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!plan}
            onClick={() => {
              if (!plan) return;
              const { nextDoc, added, updated } = applyCsvMergePlan(doc, plan);
              onApply(nextDoc, `Merged CSV: ${added} added, ${updated} updated.`);
              onOpenChange(false);
            }}
            className="bg-brand-purple text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
          >
            Apply merge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DbViewSettingsContent({
  doc,
  view,
  onUpdateView,
  onSwitchLayout,
  onDuplicateView,
  onDeleteView,
  onUpdateDoc,
  onClose,
}: {
  doc: ModusDatabaseDoc;
  view: DbView;
  onUpdateView: (patch: Partial<DbView>) => void;
  onSwitchLayout: (nextType: DbViewType) => void;
  onDuplicateView: () => void;
  onDeleteView?: () => void;
  onUpdateDoc: (nextDoc: ModusDatabaseDoc) => void;
  onClose: () => void;
}) {
  const orderedProps = React.useMemo(() => getOrderedProps(doc, view), [doc, view]);
  const isLocked = Boolean(doc.locked || view.locked);
  const groupProp = view.group ? doc.props.find((p) => p.id === view.group) : undefined;
  const subEligible =
    view.type === "table" ||
    view.type === "list" ||
    view.type === "gallery" ||
    view.type === "board";

  return (
    <div className="max-h-[75vh] space-y-3 overflow-y-auto p-0.5 text-xs">
      {/* Name & Layout Switcher */}
      <div className="space-y-1.5 border-b border-border/60 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-foreground">View settings</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => {
                onDuplicateView();
                onClose();
              }}
              title="Duplicate view"
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-40"
            >
              <PikaIcon icon={CopyIcon} className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateView({ locked: !view.locked })}
              title={view.locked ? "Unlock view" : "Lock view"}
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground"
            >
              <PikaIcon
                icon={view.locked ? LockCloseIcon : LockOpenIcon}
                className="size-3.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Input
            disabled={isLocked}
            value={view.name}
            onChange={(e) => onUpdateView({ name: e.target.value })}
            aria-label="View name"
            className="h-7 text-xs"
          />
          <NativeSelect
            size="sm"
            disabled={isLocked}
            value={view.type}
            onChange={(e) => onSwitchLayout(e.target.value as DbViewType)}
            aria-label="View layout"
            className="h-7 text-xs"
          >
            {(Object.keys(DB_VIEW_LABELS) as DbViewType[]).map((vt) => (
              <NativeSelectOption key={vt} value={vt}>
                {DB_VIEW_LABELS[vt]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      {/* Locks & Open Mode */}
      <div className="space-y-1.5 border-b border-border/60 pb-2.5">
        <label className="flex cursor-pointer items-center justify-between">
          <span className="text-muted-foreground">Lock entire database</span>
          <Checkbox
            checked={Boolean(doc.locked)}
            onCheckedChange={(c) => onUpdateDoc({ ...doc, locked: Boolean(c) })}
          />
        </label>

        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Open pages in</span>
          <NativeSelect
            size="sm"
            disabled={isLocked}
            value={view.openMode ?? "side"}
            onChange={(e) =>
              onUpdateView({ openMode: e.target.value as "side" | "center" | "full" })
            }
            className="h-7 text-xs"
          >
            <NativeSelectOption value="side">Side peek</NativeSelectOption>
            <NativeSelectOption value="center">Center peek</NativeSelectOption>
            <NativeSelectOption value="full">Full page overlay</NativeSelectOption>
          </NativeSelect>
        </div>
      </div>

      {/* Grouping & Sub-grouping */}
      {subEligible && (
        <div className="space-y-1.5 border-b border-border/60 pb-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Group by</span>
            <NativeSelect
              size="sm"
              disabled={isLocked}
              value={view.group ?? ""}
              onChange={(e) =>
                onUpdateView({
                  group: e.target.value || undefined,
                  groupCfg: undefined,
                })
              }
              className="h-7 w-36 text-xs"
            >
              {view.type !== "board" && <NativeSelectOption value="">None</NativeSelectOption>}
              {doc.props.map((p) => (
                <NativeSelectOption key={p.id} value={p.id}>
                  {p.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>

          {groupProp && groupProp.type === "status" && (
            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-muted-foreground">Group by Status group</span>
              <Checkbox
                disabled={isLocked}
                checked={view.groupCfg?.by === "group" || Boolean(view.groupByStatusGroup)}
                onCheckedChange={(c) =>
                  onUpdateView({
                    groupByStatusGroup: Boolean(c),
                    groupCfg: { ...view.groupCfg, by: c ? "group" : "exact" },
                  })
                }
              />
            </label>
          )}

          {groupProp && groupProp.type === "date" && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Date grouping</span>
              <NativeSelect
                size="sm"
                disabled={isLocked}
                value={view.groupCfg?.by ?? "relative"}
                onChange={(e) =>
                  onUpdateView({
                    groupCfg: { ...view.groupCfg, by: e.target.value as DbGroupConfig["by"] },
                  })
                }
                className="h-7 w-36 text-xs"
              >
                <NativeSelectOption value="relative">Relative</NativeSelectOption>
                <NativeSelectOption value="day">Day</NativeSelectOption>
                <NativeSelectOption value="week">Week</NativeSelectOption>
                <NativeSelectOption value="month">Month</NativeSelectOption>
                <NativeSelectOption value="year">Year</NativeSelectOption>
              </NativeSelect>
            </div>
          )}

          {groupProp && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Sub-group by</span>
              <NativeSelect
                size="sm"
                disabled={isLocked}
                value={view.subGroup ?? ""}
                onChange={(e) =>
                  onUpdateView({ subGroup: e.target.value || undefined, subGroupCfg: undefined })
                }
                className="h-7 w-36 text-xs"
              >
                <NativeSelectOption value="">None</NativeSelectOption>
                {doc.props
                  .filter((p) => p.id !== groupProp.id)
                  .map((p) => (
                    <NativeSelectOption key={p.id} value={p.id}>
                      {p.name}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
            </div>
          )}
        </div>
      )}

      {/* Layout Specifics */}
      {(view.type === "calendar" || view.type === "timeline") && (
        <div className="space-y-1.5 border-b border-border/60 pb-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Date property</span>
            <NativeSelect
              size="sm"
              disabled={isLocked}
              value={view.dateProp ?? ""}
              onChange={(e) => onUpdateView({ dateProp: e.target.value || undefined })}
              className="h-7 w-36 text-xs"
            >
              {doc.props
                .filter(
                  (p) =>
                    p.type === "date" ||
                    p.type === "created_time" ||
                    p.type === "last_edited_time" ||
                    p.type === "formula" ||
                    p.type === "rollup",
                )
                .map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {p.name}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          </div>
          {view.type === "timeline" && doc.deps && (
            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-muted-foreground">Show dependency arrows</span>
              <Checkbox
                disabled={isLocked}
                checked={view.timeline?.showDeps !== false}
                onCheckedChange={(c) =>
                  onUpdateView({
                    timeline: {
                      unit: view.timeline?.unit ?? "month",
                      ...view.timeline,
                      showDeps: Boolean(c),
                    },
                  })
                }
              />
            </label>
          )}
        </div>
      )}

      {view.type === "gallery" && (
        <div className="space-y-1.5 border-b border-border/60 pb-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Card size</span>
            <NativeSelect
              size="sm"
              disabled={isLocked}
              value={view.cardSize ?? "medium"}
              onChange={(e) =>
                onUpdateView({ cardSize: e.target.value as "small" | "medium" | "large" })
              }
              className="h-7 w-32 text-xs"
            >
              <NativeSelectOption value="small">Small</NativeSelectOption>
              <NativeSelectOption value="medium">Medium</NativeSelectOption>
              <NativeSelectOption value="large">Large</NativeSelectOption>
            </NativeSelect>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Card preview</span>
            <NativeSelect
              size="sm"
              disabled={isLocked}
              value={view.coverProp ?? "body"}
              onChange={(e) => onUpdateView({ coverProp: e.target.value })}
              className="h-7 w-36 text-xs"
            >
              <NativeSelectOption value="body">Page cover & content</NativeSelectOption>
              <NativeSelectOption value="none">None</NativeSelectOption>
              {doc.props
                .filter((p) => p.type === "files")
                .map((fp) => (
                  <NativeSelectOption key={fp.id} value={fp.id}>
                    Files: {fp.name}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          </div>
        </div>
      )}

      {view.type === "feed" && (
        <label className="flex cursor-pointer items-center justify-between border-b border-border/60 pb-2.5">
          <span className="text-muted-foreground">Show page body preview</span>
          <Checkbox
            disabled={isLocked}
            checked={view.feed?.showBody !== false}
            onCheckedChange={(c) => onUpdateView({ feed: { showBody: Boolean(c) } })}
          />
        </label>
      )}

      {/* Sub-items & Dependencies */}
      <div className="space-y-2 border-b border-border/60 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-muted-foreground">
            <PikaIcon icon={GitBranchIcon} className="size-3" />
            <span>Sub-items</span>
          </span>
          {doc.subitems ? (
            <div className="flex items-center gap-1">
              <NativeSelect
                size="sm"
                disabled={isLocked}
                value={view.subMode ?? "nested"}
                onChange={(e) =>
                  onUpdateView({ subMode: e.target.value as "nested" | "parents" | "flat" })
                }
                className="h-7 text-xs"
              >
                <NativeSelectOption value="nested">Nested tree</NativeSelectOption>
                <NativeSelectOption value="parents">Parents only</NativeSelectOption>
                <NativeSelectOption value="flat">Flat</NativeSelectOption>
              </NativeSelect>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDoc(disableDatabaseHierarchyFeature(doc, "subitems", false))
                  }
                  className="cursor-pointer rounded px-1.5 py-0.5 text-[10px] text-destructive hover:bg-destructive/10"
                >
                  Off
                </button>
              )}
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isLocked}
              onClick={() => onUpdateDoc(enableDatabaseHierarchyFeature(doc, "subitems"))}
              className="h-6 px-2 text-[11px]"
            >
              Turn on
            </Button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Dependencies</span>
          {doc.deps ? (
            <div className="flex items-center gap-1">
              <NativeSelect
                size="sm"
                disabled={isLocked}
                value={doc.deps.shift}
                onChange={(e) =>
                  onUpdateDoc({
                    ...doc,
                    deps: { ...doc.deps!, shift: e.target.value as "overlap" | "gap" | "none" },
                  })
                }
                className="h-7 text-xs"
              >
                <NativeSelectOption value="overlap">Shift overlapping</NativeSelectOption>
                <NativeSelectOption value="gap">Preserve gap</NativeSelectOption>
                <NativeSelectOption value="none">Manual dates</NativeSelectOption>
              </NativeSelect>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => onUpdateDoc(disableDatabaseHierarchyFeature(doc, "deps", false))}
                  className="cursor-pointer rounded px-1.5 py-0.5 text-[10px] text-destructive hover:bg-destructive/10"
                >
                  Off
                </button>
              )}
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isLocked}
              onClick={() => onUpdateDoc(enableDatabaseHierarchyFeature(doc, "deps"))}
              className="h-6 px-2 text-[11px]"
            >
              Turn on
            </Button>
          )}
        </div>
      </div>

      {/* Visible Fields Checklist */}
      <div className="space-y-1">
        <span className="block text-[11px] font-medium text-muted-foreground">
          Visible properties
        </span>
        <div className="max-h-36 space-y-1 overflow-y-auto">
          {orderedProps
            .filter((p) => p.type !== "title")
            .map((p) => {
              const hidden = view.hidden.includes(p.id);
              return (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center justify-between rounded px-1.5 py-1 hover:bg-surface"
                >
                  <span className="truncate">{p.name}</span>
                  <Checkbox
                    disabled={isLocked}
                    checked={!hidden}
                    onCheckedChange={(checked) => {
                      const nextHidden = checked
                        ? view.hidden.filter((id) => id !== p.id)
                        : [...view.hidden, p.id];
                      onUpdateView({ hidden: nextHidden });
                    }}
                  />
                </label>
              );
            })}
        </div>
      </div>

      {onDeleteView && doc.views.length > 1 && !isLocked && (
        <div className="border-t border-border/60 pt-2">
          <button
            type="button"
            onClick={() => {
              onDeleteView();
              onClose();
            }}
            className="w-full cursor-pointer rounded-md border border-destructive/30 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/10"
          >
            Delete view
          </button>
        </div>
      )}
    </div>
  );
}
