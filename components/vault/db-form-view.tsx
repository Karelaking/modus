"use client";

import * as React from "react";
import { Controller, type FieldValues, useForm, useWatch } from "react-hook-form";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckTickCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DownloadBarDownIcon,
  EyeOffIcon,
  EyeOnIcon,
  File02Icon,
  LockCloseIcon,
  MultipleCrossCancelIcon,
  PlusIcon,
  SearchIcon,
} from "@pikaicons/core-free";
import { cn } from "cn";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DbCellValue } from "@/components/vault/db-cell-renderer";
import {
  DB_PROP_LABELS,
  DB_READONLY_PROPS,
  type DbExternalDbMap,
  type DbFormAccent,
  type DbFormConfig,
  type DbFormField,
  type DbFormFieldConditionOp,
  type DbOptionColor,
  type DbProperty,
  type DbPropType,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  exportDatabaseToCsv,
  getPropDisplayText,
  isOptionProp,
  makeDbUid,
  type ModusDatabaseDoc,
} from "@/lib/modus-db";
import { sanitizeVaultUrl } from "@/lib/utils";
import type { VaultFileRecord } from "@/lib/modus-vault";

const NOTES_FIELD_KEY = "__form_notes__";

const ACCENT_OPTIONS: { value: DbFormAccent; label: string; colorVar: string }[] = [
  { value: "default", label: "Neutral", colorVar: "var(--border)" },
  { value: "purple", label: "Purple", colorVar: "var(--brand-purple)" },
  { value: "blue", label: "Blue", colorVar: "var(--notion-t-blue)" },
  { value: "green", label: "Green", colorVar: "var(--notion-t-green)" },
  { value: "orange", label: "Orange", colorVar: "var(--notion-t-orange)" },
  { value: "pink", label: "Pink", colorVar: "var(--notion-t-pink)" },
];

const CREATE_FIELD_OPTIONS: {
  value: string;
  label: string;
  type: DbPropType;
  multiline?: boolean;
}[] = [
  { value: "text", label: "Short text", type: "text" },
  { value: "long_text", label: "Long text (paragraph)", type: "text", multiline: true },
  { value: "number", label: "Number / rating", type: "number" },
  { value: "select", label: "Single choice (radio / dropdown)", type: "select" },
  { value: "multi_select", label: "Multiple choice (checkboxes)", type: "multi_select" },
  { value: "status", label: "Status", type: "status" },
  { value: "date", label: "Date", type: "date" },
  { value: "checkbox", label: "Yes / No checkbox", type: "checkbox" },
  { value: "email", label: "Email address", type: "email" },
  { value: "url", label: "Website URL", type: "url" },
  { value: "phone", label: "Phone number", type: "phone" },
  { value: "person", label: "Person", type: "person" },
  { value: "files", label: "Files & attachments", type: "files" },
  { value: "relation", label: "Relation", type: "relation" },
];

const CONDITION_OPS: { value: DbFormFieldConditionOp; label: string; needsValue: boolean }[] = [
  { value: "equals", label: "equals", needsValue: true },
  { value: "not_equals", label: "does not equal", needsValue: true },
  { value: "contains", label: "contains", needsValue: true },
  { value: "is_checked", label: "is checked", needsValue: false },
  { value: "not_empty", label: "is not empty", needsValue: false },
];

const OPTION_COLOR_CYCLE: DbOptionColor[] = [
  "purple",
  "blue",
  "green",
  "orange",
  "pink",
  "yellow",
  "gray",
  "red",
  "brown",
];

function isValueEmpty(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === "string") return val.trim().length === 0;
  if (typeof val === "boolean") return !val;
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function getFieldKey(prop: DbProperty): string {
  return prop.type === "title" ? "__title__" : prop.id;
}

function evaluateCondition(
  field: DbFormField,
  values: FieldValues,
  propsById: Map<string, DbProperty>,
): boolean {
  const cond = field.showIf;
  if (!cond) return true;
  const targetProp = propsById.get(cond.prop);
  if (!targetProp) return true;
  const raw = values[getFieldKey(targetProp)];
  const expected = (cond.value ?? "").trim().toLowerCase();

  switch (cond.op) {
    case "is_checked":
      return raw === true;
    case "not_empty":
      return !isValueEmpty(raw);
    case "equals": {
      if (Array.isArray(raw)) {
        return raw.some((entry) => String(entry).toLowerCase() === expected);
      }
      return (
        String(raw ?? "")
          .trim()
          .toLowerCase() === expected
      );
    }
    case "not_equals": {
      if (Array.isArray(raw)) {
        return !raw.some((entry) => String(entry).toLowerCase() === expected);
      }
      return (
        String(raw ?? "")
          .trim()
          .toLowerCase() !== expected
      );
    }
    case "contains": {
      if (Array.isArray(raw)) {
        return raw.some((entry) => String(entry).toLowerCase().includes(expected));
      }
      return String(raw ?? "")
        .toLowerCase()
        .includes(expected);
    }
    default:
      return true;
  }
}

function compileSafeRegex(raw?: string): RegExp | null {
  if (!raw || !raw.trim()) return null;
  try {
    return new RegExp(raw);
  } catch {
    return null;
  }
}

function buildDefaultValues(
  configuredFields: DbFormField[],
  propsById: Map<string, DbProperty>,
): Record<string, unknown> {
  const defaults: Record<string, unknown> = { [NOTES_FIELD_KEY]: "" };
  for (const field of configuredFields) {
    const prop = propsById.get(field.prop);
    if (!prop) continue;
    const key = getFieldKey(prop);
    const dv = field.defaultValue;
    if (prop.type === "checkbox") {
      defaults[key] = dv === "true";
    } else if (prop.type === "multi_select") {
      defaults[key] = dv
        ? dv
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    } else if (prop.type === "number") {
      defaults[key] = dv ?? "";
    } else if (prop.type === "person" || prop.type === "files" || prop.type === "relation") {
      defaults[key] = [];
    } else {
      defaults[key] = dv ?? "";
    }
  }
  return defaults;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function safeSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "form"
  );
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export interface DbFormViewProps {
  doc: ModusDatabaseDoc;
  view: DbView;
  externalDbs?: DbExternalDbMap;
  vaultFiles?: VaultFileRecord[];
  onUpdateView?: (patch: Partial<DbView>) => void;
  onUpdateProperty?: (propId: string, patch: Partial<DbProperty>) => void;
  onAddProperty?: (type: DbPropType, name?: string) => DbProperty | null;
  onSubmitNewRow: (
    title: string,
    preset: Record<string, DbPropValue>,
    body?: string,
  ) => DbRow | void;
  onOpenRow?: (rowId: string) => void;
}

export function DbFormView({
  doc,
  view,
  externalDbs,
  vaultFiles = [],
  onUpdateView,
  onUpdateProperty,
  onAddProperty,
  onSubmitNewRow,
  onOpenRow,
}: DbFormViewProps) {
  const [activeTab, setActiveTab] = React.useState<"fill" | "build" | "responses">("fill");
  const [expandedFieldId, setExpandedFieldId] = React.useState<string | null>(null);
  const [newFieldTypeKey, setNewFieldTypeKey] = React.useState("text");
  const [newFieldName, setNewFieldName] = React.useState("");
  const [optionDrafts, setOptionDrafts] = React.useState<Record<string, string>>({});
  const [responseQuery, setResponseQuery] = React.useState("");
  const [submittedRow, setSubmittedRow] = React.useState<DbRow | null | "ok">(null);
  const [liveStatus, setLiveStatus] = React.useState("");
  const [draftTimestamp] = React.useState(() => new Date().toISOString());
  const errorSummaryRef = React.useRef<HTMLDivElement | null>(null);

  const formConfig: DbFormConfig = React.useMemo(() => view.form ?? {}, [view.form]);
  const accent = formConfig.accent ?? "purple";
  const accentColorVar =
    ACCENT_OPTIONS.find((opt) => opt.value === accent)?.colorVar ?? "var(--brand-purple)";
  const accentIndicatorVar = accent === "default" ? "var(--primary)" : accentColorVar;

  const candidateProps = React.useMemo(
    () => doc.props.filter((p) => p.type === "title" || !DB_READONLY_PROPS.has(p.type)),
    [doc.props],
  );

  const propsById = React.useMemo(() => new Map(doc.props.map((p) => [p.id, p])), [doc.props]);

  const configuredFields = React.useMemo<DbFormField[]>(() => {
    const fields = formConfig.fields;
    if (fields && fields.length > 0) {
      return fields.filter((f) => candidateProps.some((p) => p.id === f.prop));
    }
    return candidateProps.map((p) => ({ prop: p.id, required: p.type === "title" }));
  }, [candidateProps, formConfig.fields]);

  const visibleConfiguredFields = React.useMemo(
    () => configuredFields.filter((f) => !f.hidden),
    [configuredFields],
  );

  const includedPropIds = React.useMemo(
    () => new Set(configuredFields.map((f) => f.prop)),
    [configuredFields],
  );
  const missingCandidateProps = React.useMemo(
    () => candidateProps.filter((p) => !includedPropIds.has(p.id)),
    [candidateProps, includedPropIds],
  );

  const submittedRows = React.useMemo(
    () =>
      doc.rows
        .filter((r) => !r.isTemplate)
        .toSorted((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [doc.rows],
  );

  const responseLimit = formConfig.responseLimit;
  const isLimitReached =
    typeof responseLimit === "number" && responseLimit > 0 && submittedRows.length >= responseLimit;
  const isClosed = formConfig.acceptingResponses === false || isLimitReached;

  const defaultValues = React.useMemo(
    () => buildDefaultValues(configuredFields, propsById),
    [configuredFields, propsById],
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, submitCount },
  } = useForm<FieldValues>({
    defaultValues,
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: false,
    shouldUnregister: false,
  });

  // Reset form defaults cleanly when a field's configured default changes while untouched
  const defaultSignature = React.useMemo(() => JSON.stringify(defaultValues), [defaultValues]);
  const prevDefaultSigRef = React.useRef(defaultSignature);
  React.useEffect(() => {
    if (prevDefaultSigRef.current !== defaultSignature) {
      prevDefaultSigRef.current = defaultSignature;
      reset(defaultValues, { keepValues: true, keepErrors: true, keepTouched: true });
    }
  }, [defaultSignature, defaultValues, reset]);

  const watchedValues = useWatch({ control }) as FieldValues;

  const activeFields = React.useMemo(
    () => visibleConfiguredFields.filter((f) => evaluateCondition(f, watchedValues, propsById)),
    [visibleConfiguredFields, watchedValues, propsById],
  );

  const progressStats = React.useMemo(() => {
    const required = activeFields.filter((f) => f.required);
    const pool = required.length > 0 ? required : activeFields;
    const total = pool.length;
    if (total === 0) return { total: 0, filled: 0, pct: 0, isRequiredPool: false };
    const filled = pool.filter((f) => {
      const prop = propsById.get(f.prop);
      if (!prop) return false;
      return !isValueEmpty(watchedValues[getFieldKey(prop)]);
    }).length;
    return {
      total,
      filled,
      pct: Math.round((filled / total) * 100),
      isRequiredPool: required.length > 0,
    };
  }, [activeFields, propsById, watchedValues]);

  const updateFormConfig = React.useCallback(
    (patch: Partial<DbFormConfig>) => {
      onUpdateView?.({ form: { ...formConfig, ...patch } });
    },
    [formConfig, onUpdateView],
  );

  const updateFields = React.useCallback(
    (fields: DbFormField[]) => {
      updateFormConfig({ fields });
    },
    [updateFormConfig],
  );

  const updateField = React.useCallback(
    (propId: string, patch: Partial<DbFormField>) => {
      updateFields(configuredFields.map((f) => (f.prop === propId ? { ...f, ...patch } : f)));
    },
    [configuredFields, updateFields],
  );

  const onValidSubmit = (data: FieldValues) => {
    if (isClosed) return;
    const preset: Record<string, DbPropValue> = {};
    let title = "";
    const activeIds = new Set(activeFields.map((f) => f.prop));

    for (const field of configuredFields) {
      if (field.hidden || !activeIds.has(field.prop)) continue;
      const prop = propsById.get(field.prop);
      if (!prop) continue;
      const raw = data[getFieldKey(prop)];

      if (prop.type === "title") {
        title = typeof raw === "string" ? raw.trim() : "";
        continue;
      }
      if (prop.type === "number") {
        if (raw !== "" && raw !== null && raw !== undefined) {
          const parsed = Number(raw);
          if (Number.isFinite(parsed)) preset[prop.id] = parsed;
        }
        continue;
      }
      if (prop.type === "checkbox") {
        preset[prop.id] = Boolean(raw);
        continue;
      }
      if (prop.type === "multi_select") {
        if (Array.isArray(raw) && raw.length > 0) {
          preset[prop.id] = raw.map(String);
        }
        continue;
      }
      if (prop.type === "person" || prop.type === "files" || prop.type === "relation") {
        if (Array.isArray(raw) && raw.length > 0) {
          preset[prop.id] = raw as DbPropValue;
        }
        continue;
      }
      if (typeof raw === "string" && raw.trim().length > 0) {
        preset[prop.id] = raw.trim();
      }
    }

    const notesRaw = formConfig.includeNotes ? data[NOTES_FIELD_KEY] : "";
    const body = typeof notesRaw === "string" ? notesRaw.trim() : "";
    const created = onSubmitNewRow(title || "Untitled submission", preset, body || undefined);
    reset(defaultValues);
    setSubmittedRow(created ?? "ok");
    setLiveStatus(`Response recorded in ${doc.title}.`);
  };

  const onInvalidSubmit = (errs: Record<string, unknown>) => {
    const count = Object.keys(errs).length;
    setLiveStatus(
      count === 1
        ? "1 field needs attention before submitting."
        : `${count} fields need attention before submitting.`,
    );
  };

  const handleClearForm = () => {
    reset(defaultValues);
    setLiveStatus("Form cleared.");
  };

  const handleCreateField = () => {
    if (!onAddProperty) return;
    const spec = CREATE_FIELD_OPTIONS.find((item) => item.value === newFieldTypeKey);
    if (!spec) return;
    const trimmedName = newFieldName.trim();
    const created = onAddProperty(spec.type, trimmedName || undefined);
    if (!created) return;
    const nextField: DbFormField = {
      prop: created.id,
      ...(spec.multiline ? { multiline: true } : {}),
    };
    updateFields([...configuredFields, nextField]);
    setExpandedFieldId(created.id);
    setNewFieldName("");
    setLiveStatus(`Added ${created.name} field.`);
  };

  const handleAddOption = (prop: DbProperty) => {
    if (!onUpdateProperty) return;
    const draft = (optionDrafts[prop.id] ?? "").trim();
    if (!draft) return;
    const existing = prop.options ?? [];
    const nextOption: DbSelectOption = {
      id: makeDbUid("opt"),
      name: draft,
      color: OPTION_COLOR_CYCLE[existing.length % OPTION_COLOR_CYCLE.length] ?? "purple",
      ...(prop.type === "status" ? { group: "todo" as const } : {}),
    };
    onUpdateProperty(prop.id, { options: [...existing, nextOption] });
    setOptionDrafts((prev) => ({ ...prev, [prop.id]: "" }));
  };

  const handleRenameOption = (prop: DbProperty, optionId: string, name: string) => {
    if (!onUpdateProperty) return;
    onUpdateProperty(prop.id, {
      options: (prop.options ?? []).map((opt) => (opt.id === optionId ? { ...opt, name } : opt)),
    });
  };

  const handleRemoveOption = (prop: DbProperty, optionId: string) => {
    if (!onUpdateProperty) return;
    onUpdateProperty(prop.id, {
      options: (prop.options ?? []).filter((opt) => opt.id !== optionId),
    });
  };

  const filteredResponses = React.useMemo(() => {
    const q = responseQuery.trim().toLowerCase();
    if (!q) return submittedRows;
    return submittedRows.filter((row) => {
      if (row.title.toLowerCase().includes(q)) return true;
      if (row.body.toLowerCase().includes(q)) return true;
      return configuredFields.some((f) => {
        const p = propsById.get(f.prop);
        if (!p || p.type === "title") return false;
        return getPropDisplayText(doc, row, p, undefined, externalDbs).toLowerCase().includes(q);
      });
    });
  }, [configuredFields, doc, externalDbs, propsById, responseQuery, submittedRows]);

  const handleExportCsv = () => {
    const orderedProps = configuredFields
      .map((f) => propsById.get(f.prop))
      .filter((p): p is DbProperty => Boolean(p));
    const exportProps = orderedProps.length > 0 ? orderedProps : doc.props;
    const csv = exportDatabaseToCsv(doc, filteredResponses, exportProps, externalDbs);
    downloadTextFile(
      `${safeSlug(formConfig.title || doc.title)}-responses.csv`,
      csv,
      "text/csv;charset=utf-8",
    );
  };

  const handleExportJson = () => {
    const orderedProps = configuredFields
      .map((f) => propsById.get(f.prop))
      .filter((p): p is DbProperty => Boolean(p));
    const payload = {
      formTitle: formConfig.title || `${doc.title} Form`,
      database: doc.title,
      exportedAt: new Date().toISOString(),
      count: filteredResponses.length,
      responses: filteredResponses.map((row) => {
        const entry: Record<string, unknown> = {
          id: row.id,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        };
        for (const prop of orderedProps) {
          const key = prop.name;
          entry[key] =
            prop.type === "title"
              ? row.title
              : getPropDisplayText(doc, row, prop, undefined, externalDbs);
        }
        if (row.body) entry.notes = row.body;
        return entry;
      }),
    };
    downloadTextFile(
      `${safeSlug(formConfig.title || doc.title)}-responses.json`,
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8",
    );
  };

  const visibleErrorEntries = Object.entries(errors).filter(([key]) => {
    if (key === NOTES_FIELD_KEY) return Boolean(formConfig.includeNotes);
    return activeFields.some((f) => {
      const p = propsById.get(f.prop);
      return p ? getFieldKey(p) === key : false;
    });
  });

  const errorSummaryItems = visibleErrorEntries
    .map(([key, err]) => {
      const message = typeof err?.message === "string" ? err.message : "Needs attention.";
      if (key === NOTES_FIELD_KEY) {
        return {
          key,
          inputId: "db-form-extra-notes",
          label: formConfig.notesLabel?.trim() || "Additional notes",
          message,
        };
      }
      const matched = activeFields.find((f) => {
        const p = propsById.get(f.prop);
        return p ? getFieldKey(p) === key : false;
      });
      const prop = matched ? propsById.get(matched.prop) : undefined;
      if (!matched || !prop) return null;
      return {
        key,
        inputId: `db-form-${prop.id}`,
        label: matched.label?.trim() || prop.name,
        message,
      };
    })
    .filter(
      (item): item is { key: string; inputId: string; label: string; message: string } =>
        item !== null,
    );

  const prevSubmitCountRef = React.useRef(submitCount);
  React.useEffect(() => {
    if (submitCount > prevSubmitCountRef.current && errorSummaryItems.length > 0) {
      errorSummaryRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      errorSummaryRef.current?.focus({ preventScroll: true });
    }
    prevSubmitCountRef.current = submitCount;
  }, [errorSummaryItems.length, submitCount]);

  const safeRedirectUrl = formConfig.redirectUrl ? sanitizeVaultUrl(formConfig.redirectUrl) : null;
  const formHeadingId = React.useId();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-8">
      <output aria-live="polite" className="sr-only">
        {liveStatus}
      </output>

      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          if (next === "fill" || next === "build" || next === "responses") {
            setActiveTab(next);
          }
        }}
        className="w-full"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="fill" className="px-2.5">
              Fill
            </TabsTrigger>
            {onUpdateView && (
              <TabsTrigger value="build" className="px-2.5">
                Build
              </TabsTrigger>
            )}
            <TabsTrigger value="responses" className="px-2.5">
              Responses
              <Badge variant="secondary" className="ms-1 px-1.5 py-0 text-[10px] tabular-nums">
                {submittedRows.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {isClosed ? (
              <Badge variant="outline" className="gap-1.5 text-muted-foreground">
                <PikaIcon icon={LockCloseIcon} className="size-3" aria-hidden="true" />
                Closed
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="gap-1.5 border-transparent bg-[color-mix(in_oklab,var(--success)_12%,transparent)] text-success"
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: "var(--notion-t-green)" }}
                />
                Accepting
              </Badge>
            )}
            {typeof responseLimit === "number" && responseLimit > 0 && (
              <span className="tabular-nums">
                {submittedRows.length}/{responseLimit}
              </span>
            )}
          </div>
        </div>

        {/* ==================== FILL TAB ==================== */}
        <TabsContent value="fill" className="pt-2">
          {submittedRow ? (
            <Card className="gap-0 pt-0 [--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(6)]">
              <div
                aria-hidden="true"
                className="h-1.5 w-full shrink-0"
                style={{ backgroundColor: accentColorVar }}
              />
              <CardHeader className="items-center py-8 text-center">
                <span className="mx-auto mb-1 flex size-11 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--success)_12%,transparent)] text-success">
                  <PikaIcon icon={CheckTickCircleIcon} className="size-6" aria-hidden="true" />
                </span>
                <CardTitle className="font-heading text-xl">
                  {formConfig.successTitle?.trim() || "Response recorded"}
                </CardTitle>
                <CardDescription>
                  {formConfig.successMessage?.trim() ||
                    `Your response was saved as a new row inside ${doc.title}.`}
                </CardDescription>
              </CardHeader>
              <CardFooter className="flex flex-wrap justify-center gap-2 py-4">
                {typeof submittedRow === "object" && onOpenRow && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenRow(submittedRow.id)}
                  >
                    Open created row
                  </Button>
                )}
                {safeRedirectUrl && (
                  <a
                    href={safeRedirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Continue
                  </a>
                )}
                {formConfig.allowAnother !== false && !isClosed && (
                  <Button type="button" size="sm" onClick={() => setSubmittedRow(null)}>
                    Submit another response
                  </Button>
                )}
              </CardFooter>
            </Card>
          ) : isClosed ? (
            <Card className="gap-0 pt-0 [--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(6)]">
              <div
                aria-hidden="true"
                className="h-1.5 w-full shrink-0"
                style={{ backgroundColor: accentColorVar }}
              />
              <CardContent className="py-12">
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <PikaIcon icon={LockCloseIcon} aria-hidden="true" />
                    </EmptyMedia>
                    <EmptyTitle>
                      {isLimitReached ? "Response limit reached" : "This form is closed"}
                    </EmptyTitle>
                    <EmptyDescription>
                      {formConfig.closedMessage?.trim() ||
                        (isLimitReached
                          ? `This form has reached its maximum of ${responseLimit} responses.`
                          : "Responses are currently paused for this form.")}
                    </EmptyDescription>
                  </EmptyHeader>
                  {onUpdateView && (
                    <EmptyContent>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveTab("build")}
                      >
                        Manage in Build
                      </Button>
                    </EmptyContent>
                  )}
                </Empty>
              </CardContent>
            </Card>
          ) : (
            <Card className="gap-0 pt-0 [--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(6)]">
              <div
                aria-hidden="true"
                className="h-1.5 w-full shrink-0"
                style={{ backgroundColor: accentColorVar }}
              />
              <form
                onSubmit={(e) => {
                  void handleSubmit(onValidSubmit, onInvalidSubmit)(e);
                }}
                noValidate
                aria-labelledby={formHeadingId}
                className="flex flex-col"
              >
                <CardHeader className="gap-2 border-b border-border/70 pt-5 pb-4">
                  <CardTitle id={formHeadingId} className="font-heading text-xl tracking-tight">
                    {formConfig.title?.trim() || `${doc.title} Form`}
                  </CardTitle>
                  <CardDescription className="text-pretty">
                    {formConfig.description?.trim() ||
                      "Fill out the fields below to add a new row directly into this database."}
                  </CardDescription>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                    {activeFields.some((f) => f.required) ? (
                      <span>
                        Fields marked <span className="text-destructive">*</span> are required.
                      </span>
                    ) : (
                      <span>All fields are optional.</span>
                    )}
                    {formConfig.showProgress !== false && progressStats.total > 0 && (
                      <span className="tabular-nums">
                        {progressStats.filled}/{progressStats.total}{" "}
                        {progressStats.isRequiredPool ? "required" : "completed"} (
                        {progressStats.pct}%)
                      </span>
                    )}
                  </div>
                  {formConfig.showProgress !== false && progressStats.total > 0 && (
                    <Progress
                      value={progressStats.pct}
                      aria-label="Form completion progress"
                      style={{ "--primary": accentIndicatorVar } as React.CSSProperties}
                      className="**:data-[slot=progress-track]:h-1.5"
                    />
                  )}
                </CardHeader>

                <CardContent className="flex flex-col gap-5 py-6">
                  {submitCount > 0 && errorSummaryItems.length > 0 && (
                    <div
                      ref={errorSummaryRef}
                      tabIndex={-1}
                      className="scroll-mt-4 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-destructive/40"
                    >
                      <Alert variant="destructive" className="py-3">
                        <PikaIcon icon={AlertCircleIcon} aria-hidden="true" />
                        <AlertTitle>
                          {errorSummaryItems.length === 1
                            ? "Please fix 1 issue before submitting"
                            : `Please fix ${errorSummaryItems.length} issues before submitting`}
                        </AlertTitle>
                        <AlertDescription>
                          <ul className="mt-1 flex flex-col gap-1 text-xs">
                            {errorSummaryItems.map((item) => (
                              <li key={item.key}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const target = document.getElementById(item.inputId);
                                    target?.scrollIntoView({ behavior: "smooth", block: "center" });
                                    target?.focus({ preventScroll: true });
                                  }}
                                  className="cursor-pointer text-left underline underline-offset-2 hover:text-destructive"
                                >
                                  {item.message}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </AlertDescription>
                      </Alert>
                    </div>
                  )}

                  {activeFields.length === 0 ? (
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <PikaIcon icon={File02Icon} aria-hidden="true" />
                        </EmptyMedia>
                        <EmptyTitle>No visible fields yet</EmptyTitle>
                        <EmptyDescription>
                          Open the Build tab to add or unhide fields for this form.
                        </EmptyDescription>
                      </EmptyHeader>
                      {onUpdateView && (
                        <EmptyContent>
                          <Button type="button" size="sm" onClick={() => setActiveTab("build")}>
                            Open Build tab
                          </Button>
                        </EmptyContent>
                      )}
                    </Empty>
                  ) : (
                    <FieldGroup className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      {activeFields.map((field) => {
                        const prop = propsById.get(field.prop);
                        if (!prop) return null;
                        const fieldKey = getFieldKey(prop);
                        const inputId = `db-form-${prop.id}`;
                        const descId = `${inputId}-desc`;
                        const errId = `${inputId}-err`;
                        const displayLabel = field.label?.trim() || prop.name;
                        const compiledPattern = compileSafeRegex(field.pattern);
                        const colSpan = field.width === "half" ? "sm:col-span-1" : "sm:col-span-2";

                        const rules: Record<string, unknown> = {};
                        if (field.required) {
                          rules.validate = (val: unknown) =>
                            !isValueEmpty(val) || `${displayLabel} is required.`;
                        }
                        if (
                          prop.type === "title" ||
                          prop.type === "text" ||
                          prop.type === "email" ||
                          prop.type === "url" ||
                          prop.type === "phone"
                        ) {
                          if (typeof field.minLength === "number" && field.minLength > 0) {
                            rules.minLength = {
                              value: field.minLength,
                              message: `Enter at least ${field.minLength} characters.`,
                            };
                          }
                          if (typeof field.maxLength === "number" && field.maxLength > 0) {
                            rules.maxLength = {
                              value: field.maxLength,
                              message: `Keep this under ${field.maxLength} characters.`,
                            };
                          }
                          if (prop.type === "email") {
                            rules.pattern = {
                              value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                              message: "Enter an email address in the format you@example.com.",
                            };
                          } else if (prop.type === "url") {
                            const prevValidate = rules.validate as
                              | ((val: unknown) => true | string)
                              | undefined;
                            rules.validate = (val: unknown) => {
                              if (prevValidate) {
                                const res = prevValidate(val);
                                if (res !== true) return res;
                              }
                              const s = typeof val === "string" ? val.trim() : "";
                              if (!s) return true;
                              return sanitizeVaultUrl(s)
                                ? true
                                : "Enter a valid URL starting with https:// or http://.";
                            };
                          } else if (compiledPattern) {
                            rules.pattern = {
                              value: compiledPattern,
                              message:
                                field.patternMessage?.trim() ||
                                `${displayLabel} does not match the required format.`,
                            };
                          }
                        }
                        if (prop.type === "number") {
                          const prevValidate = rules.validate as
                            | ((val: unknown) => true | string)
                            | undefined;
                          rules.validate = (val: unknown) => {
                            if (prevValidate) {
                              const res = prevValidate(val);
                              if (res !== true) return res;
                            }
                            if (val === "" || val === null || val === undefined) return true;
                            const num = Number(val);
                            if (!Number.isFinite(num)) return "Enter a valid number.";
                            if (typeof field.min === "number" && num < field.min) {
                              return `Value must be at least ${field.min}.`;
                            }
                            if (typeof field.max === "number" && num > field.max) {
                              return `Value must be at most ${field.max}.`;
                            }
                            return true;
                          };
                        }

                        const rawError = errors[fieldKey];
                        const errorMessage =
                          typeof rawError?.message === "string" ? rawError.message : undefined;
                        const isInvalid = Boolean(errorMessage);
                        const describedBy =
                          [field.description ? descId : null, isInvalid ? errId : null]
                            .filter(Boolean)
                            .join(" ") || undefined;

                        // Checkbox single toggle
                        if (prop.type === "checkbox") {
                          return (
                            <Controller
                              key={prop.id}
                              name={fieldKey}
                              control={control}
                              rules={rules}
                              render={({ field: rhf }) => (
                                <Field
                                  orientation="horizontal"
                                  data-invalid={isInvalid || undefined}
                                  className={cn(
                                    "items-start rounded-lg border border-border/75 bg-surface/35 p-3 transition-colors hover:bg-surface/65 has-data-checked:border-foreground/20 has-data-checked:bg-muted/45",
                                    colSpan,
                                  )}
                                >
                                  <Checkbox
                                    id={inputId}
                                    name={rhf.name}
                                    checked={Boolean(rhf.value)}
                                    onCheckedChange={(checked) => rhf.onChange(Boolean(checked))}
                                    onBlur={rhf.onBlur}
                                    aria-invalid={isInvalid || undefined}
                                    aria-describedby={describedBy}
                                    className="mt-0.5"
                                  />
                                  <div className="flex flex-1 flex-col gap-0.5">
                                    <FieldLabel htmlFor={inputId} className="cursor-pointer">
                                      {displayLabel}
                                      {field.required && (
                                        <span className="text-destructive" aria-hidden="true">
                                          *
                                        </span>
                                      )}
                                    </FieldLabel>
                                    {field.description && (
                                      <FieldDescription id={descId}>
                                        {field.description}
                                      </FieldDescription>
                                    )}
                                    {errorMessage && (
                                      <FieldError id={errId}>{errorMessage}</FieldError>
                                    )}
                                  </div>
                                </Field>
                              )}
                            />
                          );
                        }

                        // Select / Status: radio buttons for 2–5 options, native select for 6+
                        if (prop.type === "select" || prop.type === "status") {
                          const options = prop.options ?? [];
                          const useRadio = options.length >= 2 && options.length <= 5;
                          return (
                            <Controller
                              key={prop.id}
                              name={fieldKey}
                              control={control}
                              rules={rules}
                              render={({ field: rhf }) =>
                                useRadio ? (
                                  <FieldSet className={cn("gap-2", colSpan)}>
                                    <FieldLegend
                                      variant="label"
                                      className={cn("mb-0", isInvalid && "text-destructive")}
                                    >
                                      {displayLabel}
                                      {field.required && (
                                        <span className="ms-1 text-destructive" aria-hidden="true">
                                          *
                                        </span>
                                      )}
                                    </FieldLegend>
                                    {field.description && (
                                      <FieldDescription id={descId}>
                                        {field.description}
                                      </FieldDescription>
                                    )}
                                    <RadioGroup
                                      name={rhf.name}
                                      value={typeof rhf.value === "string" ? rhf.value : ""}
                                      onValueChange={(next) => {
                                        rhf.onChange(next);
                                        rhf.onBlur();
                                      }}
                                      aria-invalid={isInvalid || undefined}
                                      aria-describedby={describedBy}
                                    >
                                      {options.map((opt) => {
                                        const optId = `${inputId}-${opt.id}`;
                                        return (
                                          <Field
                                            key={opt.id}
                                            orientation="horizontal"
                                            className="items-center gap-2.5"
                                          >
                                            <RadioGroupItem id={optId} value={opt.id} />
                                            <FieldLabel
                                              htmlFor={optId}
                                              className="cursor-pointer font-normal"
                                            >
                                              {opt.name}
                                            </FieldLabel>
                                          </Field>
                                        );
                                      })}
                                    </RadioGroup>
                                    {errorMessage && (
                                      <FieldError id={errId}>{errorMessage}</FieldError>
                                    )}
                                  </FieldSet>
                                ) : (
                                  <Field data-invalid={isInvalid || undefined} className={colSpan}>
                                    <FieldLabel htmlFor={inputId}>
                                      {displayLabel}
                                      {field.required && (
                                        <span className="text-destructive" aria-hidden="true">
                                          *
                                        </span>
                                      )}
                                    </FieldLabel>
                                    {field.description && (
                                      <FieldDescription id={descId}>
                                        {field.description}
                                      </FieldDescription>
                                    )}
                                    <NativeSelect
                                      id={inputId}
                                      name={rhf.name}
                                      ref={rhf.ref}
                                      value={typeof rhf.value === "string" ? rhf.value : ""}
                                      onChange={(e) => rhf.onChange(e.target.value)}
                                      onBlur={rhf.onBlur}
                                      required={field.required}
                                      aria-invalid={isInvalid || undefined}
                                      aria-describedby={describedBy}
                                      className="w-full"
                                    >
                                      <NativeSelectOption value="">
                                        {field.placeholder?.trim() || "Choose an option…"}
                                      </NativeSelectOption>
                                      {options.map((opt) => (
                                        <NativeSelectOption key={opt.id} value={opt.id}>
                                          {opt.name}
                                        </NativeSelectOption>
                                      ))}
                                    </NativeSelect>
                                    {errorMessage && (
                                      <FieldError id={errId}>{errorMessage}</FieldError>
                                    )}
                                  </Field>
                                )
                              }
                            />
                          );
                        }

                        // Multi-select checkbox group
                        if (prop.type === "multi_select") {
                          const options = prop.options ?? [];
                          return (
                            <Controller
                              key={prop.id}
                              name={fieldKey}
                              control={control}
                              rules={rules}
                              render={({ field: rhf }) => {
                                const selected = Array.isArray(rhf.value)
                                  ? rhf.value.map(String)
                                  : [];
                                return (
                                  <FieldSet className={cn("gap-2", colSpan)}>
                                    <FieldLegend
                                      variant="label"
                                      className={cn("mb-0", isInvalid && "text-destructive")}
                                    >
                                      {displayLabel}
                                      {field.required && (
                                        <span className="ms-1 text-destructive" aria-hidden="true">
                                          *
                                        </span>
                                      )}
                                    </FieldLegend>
                                    {field.description && (
                                      <FieldDescription id={descId}>
                                        {field.description}
                                      </FieldDescription>
                                    )}
                                    {options.length === 0 ? (
                                      <p className="text-xs text-muted-foreground">
                                        No options yet. Add choices in the Build tab.
                                      </p>
                                    ) : (
                                      <div className="flex flex-col gap-2">
                                        {options.map((opt) => {
                                          const optId = `${inputId}-${opt.id}`;
                                          const checked = selected.includes(opt.id);
                                          return (
                                            <Field
                                              key={opt.id}
                                              orientation="horizontal"
                                              className="items-center gap-2.5"
                                            >
                                              <Checkbox
                                                id={optId}
                                                checked={checked}
                                                onCheckedChange={(next) => {
                                                  const nextArr = next
                                                    ? Array.from(new Set([...selected, opt.id]))
                                                    : selected.filter((id) => id !== opt.id);
                                                  rhf.onChange(nextArr);
                                                  rhf.onBlur();
                                                }}
                                              />
                                              <FieldLabel
                                                htmlFor={optId}
                                                className="cursor-pointer font-normal"
                                              >
                                                {opt.name}
                                              </FieldLabel>
                                            </Field>
                                          );
                                        })}
                                      </div>
                                    )}
                                    {errorMessage && (
                                      <FieldError id={errId}>{errorMessage}</FieldError>
                                    )}
                                  </FieldSet>
                                );
                              }}
                            />
                          );
                        }

                        // Complex DB controls: person / files / relation reuse DbCellValue
                        if (
                          prop.type === "person" ||
                          prop.type === "files" ||
                          prop.type === "relation"
                        ) {
                          return (
                            <Controller
                              key={prop.id}
                              name={fieldKey}
                              control={control}
                              rules={rules}
                              render={({ field: rhf }) => {
                                const draftRow: DbRow = {
                                  id: "__form_draft__",
                                  title: "",
                                  props: { [prop.id]: rhf.value as DbPropValue },
                                  body: "",
                                  createdAt: draftTimestamp,
                                  updatedAt: draftTimestamp,
                                };
                                return (
                                  <Field data-invalid={isInvalid || undefined} className={colSpan}>
                                    <FieldLabel htmlFor={inputId}>
                                      {displayLabel}
                                      {field.required && (
                                        <span className="text-destructive" aria-hidden="true">
                                          *
                                        </span>
                                      )}
                                    </FieldLabel>
                                    {field.description && (
                                      <FieldDescription id={descId}>
                                        {field.description}
                                      </FieldDescription>
                                    )}
                                    <div className="min-h-9 rounded-lg border border-input bg-background px-2.5 py-1.5">
                                      <DbCellValue
                                        doc={doc}
                                        row={draftRow}
                                        prop={prop}
                                        externalDbs={externalDbs}
                                        vaultFiles={vaultFiles}
                                        onUpdateValue={(_rid, _pid, nextVal) => {
                                          rhf.onChange(nextVal);
                                          rhf.onBlur();
                                        }}
                                        onOpenVaultNote={() => {}}
                                      />
                                    </div>
                                    {errorMessage && (
                                      <FieldError id={errId}>{errorMessage}</FieldError>
                                    )}
                                  </Field>
                                );
                              }}
                            />
                          );
                        }

                        // Standard inputs: title, text, email, url, phone, number, date
                        const hasRangeSlider =
                          prop.type === "number" &&
                          typeof field.min === "number" &&
                          typeof field.max === "number" &&
                          field.max > field.min &&
                          field.max - field.min <= 1000;

                        return (
                          <Controller
                            key={prop.id}
                            name={fieldKey}
                            control={control}
                            rules={rules}
                            render={({ field: rhf }) => {
                              const strVal =
                                rhf.value === undefined || rhf.value === null
                                  ? ""
                                  : String(rhf.value);
                              const inputType =
                                prop.type === "email"
                                  ? "email"
                                  : prop.type === "url"
                                    ? "url"
                                    : prop.type === "phone"
                                      ? "tel"
                                      : prop.type === "number"
                                        ? "number"
                                        : prop.type === "date"
                                          ? "date"
                                          : "text";
                              const isIdentifier =
                                prop.type === "email" ||
                                prop.type === "url" ||
                                prop.type === "phone";

                              return (
                                <Field data-invalid={isInvalid || undefined} className={colSpan}>
                                  <div className="flex items-center justify-between gap-2">
                                    <FieldLabel htmlFor={inputId}>
                                      {displayLabel}
                                      {field.required && (
                                        <span className="text-destructive" aria-hidden="true">
                                          *
                                        </span>
                                      )}
                                    </FieldLabel>
                                    {typeof field.maxLength === "number" &&
                                      field.maxLength > 0 &&
                                      (prop.type === "text" || prop.type === "title") && (
                                        <span className="text-[11px] text-muted-foreground tabular-nums">
                                          {strVal.length}/{field.maxLength}
                                        </span>
                                      )}
                                  </div>
                                  {field.description && (
                                    <FieldDescription id={descId}>
                                      {field.description}
                                    </FieldDescription>
                                  )}
                                  {field.multiline &&
                                  (prop.type === "text" || prop.type === "title") ? (
                                    <Textarea
                                      id={inputId}
                                      name={rhf.name}
                                      ref={rhf.ref}
                                      value={strVal}
                                      onChange={rhf.onChange}
                                      onBlur={rhf.onBlur}
                                      placeholder={
                                        field.placeholder || `Enter ${displayLabel.toLowerCase()}…`
                                      }
                                      required={field.required}
                                      maxLength={field.maxLength}
                                      aria-invalid={isInvalid || undefined}
                                      aria-describedby={describedBy}
                                      className="min-h-24"
                                    />
                                  ) : (
                                    <Input
                                      id={inputId}
                                      name={rhf.name}
                                      ref={rhf.ref}
                                      type={inputType}
                                      value={strVal}
                                      onChange={rhf.onChange}
                                      onBlur={rhf.onBlur}
                                      placeholder={
                                        field.placeholder ||
                                        (prop.type === "email"
                                          ? "you@example.com"
                                          : prop.type === "url"
                                            ? "https://example.com"
                                            : prop.type === "phone"
                                              ? "+1 555 0100"
                                              : `Enter ${displayLabel.toLowerCase()}…`)
                                      }
                                      autoComplete={
                                        prop.type === "email"
                                          ? "email"
                                          : prop.type === "url"
                                            ? "url"
                                            : prop.type === "phone"
                                              ? "tel"
                                              : undefined
                                      }
                                      inputMode={
                                        prop.type === "number"
                                          ? "decimal"
                                          : prop.type === "phone"
                                            ? "tel"
                                            : prop.type === "url"
                                              ? "url"
                                              : undefined
                                      }
                                      autoCorrect={isIdentifier ? "off" : undefined}
                                      autoCapitalize={isIdentifier ? "none" : undefined}
                                      spellCheck={isIdentifier ? false : undefined}
                                      min={prop.type === "number" ? field.min : undefined}
                                      max={prop.type === "number" ? field.max : undefined}
                                      step={prop.type === "number" ? field.step : undefined}
                                      maxLength={
                                        prop.type === "text" || prop.type === "title"
                                          ? field.maxLength
                                          : undefined
                                      }
                                      required={field.required}
                                      aria-invalid={isInvalid || undefined}
                                      aria-describedby={describedBy}
                                    />
                                  )}
                                  {hasRangeSlider && (
                                    <Slider
                                      min={field.min}
                                      max={field.max}
                                      step={field.step ?? 1}
                                      value={[
                                        strVal !== "" && Number.isFinite(Number(strVal))
                                          ? Number(strVal)
                                          : (field.min ?? 0),
                                      ]}
                                      onValueChange={(vals) => {
                                        const picked = Array.isArray(vals) ? vals[0] : vals;
                                        if (typeof picked === "number") {
                                          rhf.onChange(String(picked));
                                        }
                                      }}
                                      aria-label={`${displayLabel} slider`}
                                      className="pt-1"
                                    />
                                  )}
                                  {errorMessage && (
                                    <FieldError id={errId}>{errorMessage}</FieldError>
                                  )}
                                </Field>
                              );
                            }}
                          />
                        );
                      })}

                      {formConfig.includeNotes && (
                        <Controller
                          name={NOTES_FIELD_KEY}
                          control={control}
                          render={({ field: rhf }) => (
                            <Field className="sm:col-span-2">
                              <FieldLabel htmlFor="db-form-extra-notes">
                                {formConfig.notesLabel?.trim() || "Additional notes"}
                              </FieldLabel>
                              <FieldDescription id="db-form-extra-notes-desc">
                                Saved directly into the created page body in Markdown.
                              </FieldDescription>
                              <Textarea
                                id="db-form-extra-notes"
                                name={rhf.name}
                                ref={rhf.ref}
                                value={typeof rhf.value === "string" ? rhf.value : ""}
                                onChange={rhf.onChange}
                                onBlur={rhf.onBlur}
                                placeholder="Add context, links, or details…"
                                aria-describedby="db-form-extra-notes-desc"
                                className="min-h-24"
                              />
                            </Field>
                          )}
                        />
                      )}
                    </FieldGroup>
                  )}
                </CardContent>

                {activeFields.length > 0 && (
                  <CardFooter className="flex flex-wrap items-center justify-between gap-2 py-4">
                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleClearForm}
                        className="text-muted-foreground"
                      >
                        Clear form
                      </Button>
                      {submitCount > 0 && errorSummaryItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            errorSummaryRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "nearest",
                            });
                            errorSummaryRef.current?.focus({ preventScroll: true });
                          }}
                          className="cursor-pointer text-xs font-medium text-destructive underline underline-offset-2 hover:text-destructive/80"
                        >
                          {errorSummaryItems.length === 1
                            ? "1 issue to fix"
                            : `${errorSummaryItems.length} issues to fix`}
                        </button>
                      )}
                    </div>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting
                        ? "Submitting…"
                        : formConfig.submitLabel?.trim() || "Submit response"}
                    </Button>
                  </CardFooter>
                )}
              </form>
            </Card>
          )}
        </TabsContent>

        {/* ==================== BUILD TAB ==================== */}
        {onUpdateView && (
          <TabsContent value="build" className="flex flex-col gap-4 pt-2">
            {/* Header & Theme */}
            <Card className="[--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="border-b border-border/70">
                <CardTitle className="text-base">Form header</CardTitle>
                <CardDescription>Customize the heading, intro, and accent bar.</CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup className="gap-4">
                  <Field>
                    <FieldLabel htmlFor="builder-form-title">Title</FieldLabel>
                    <Input
                      id="builder-form-title"
                      value={formConfig.title ?? ""}
                      onChange={(e) => updateFormConfig({ title: e.target.value })}
                      placeholder={`${doc.title} Form`}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="builder-form-desc">Description</FieldLabel>
                    <Textarea
                      id="builder-form-desc"
                      value={formConfig.description ?? ""}
                      onChange={(e) => updateFormConfig({ description: e.target.value })}
                      placeholder="Explain what this form collects and how responses are used…"
                      className="min-h-16"
                    />
                  </Field>
                  <Field orientation="horizontal" className="flex-wrap justify-between gap-2">
                    <FieldLabel>Accent color</FieldLabel>
                    <ToggleGroup
                      value={[accent]}
                      onValueChange={(next) => {
                        const chosen = next[0] as DbFormAccent | undefined;
                        if (chosen) updateFormConfig({ accent: chosen });
                      }}
                      spacing={1}
                      aria-label="Form accent color"
                    >
                      {ACCENT_OPTIONS.map((opt) => (
                        <ToggleGroupItem
                          key={opt.value}
                          value={opt.value}
                          size="sm"
                          title={opt.label}
                          aria-label={opt.label}
                          className="gap-1.5 text-xs aria-pressed:ring-1 aria-pressed:ring-border"
                        >
                          <span
                            aria-hidden="true"
                            className="size-2.5 rounded-full ring-1 ring-foreground/15"
                            style={{ backgroundColor: opt.colorVar }}
                          />
                          <span className="hidden sm:inline">{opt.label}</span>
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </Field>
                </FieldGroup>
              </CardContent>
            </Card>

            {/* Fields Builder */}
            <Card className="gap-0 pb-0 [--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="border-b border-border/70 pb-(--card-spacing)">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base">Fields</CardTitle>
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px] tabular-nums">
                    {configuredFields.length}
                  </Badge>
                </div>
                <CardDescription>
                  Reorder, customize validation, edit choices, and add conditional visibility.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col p-0">
                <div className="divide-y divide-border/70">
                  {configuredFields.map((field, idx) => {
                    const prop = propsById.get(field.prop);
                    if (!prop) return null;
                    const isExpanded = expandedFieldId === field.prop;
                    const otherProps = candidateProps.filter((p) => p.id !== prop.id);
                    const invalidRegex =
                      Boolean(field.pattern?.trim()) && compileSafeRegex(field.pattern) === null;
                    const supportsLength =
                      prop.type === "title" ||
                      prop.type === "text" ||
                      prop.type === "email" ||
                      prop.type === "url" ||
                      prop.type === "phone";
                    const supportsOptions = isOptionProp(prop.type);

                    return (
                      <div
                        key={field.prop}
                        className={cn(
                          "flex flex-col transition-colors",
                          isExpanded && "bg-muted/20",
                          field.hidden && "opacity-70",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 px-(--card-spacing) py-2.5">
                          <button
                            type="button"
                            onClick={() => setExpandedFieldId(isExpanded ? null : field.prop)}
                            aria-expanded={isExpanded}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            <PikaIcon
                              icon={isExpanded ? ChevronUpIcon : ChevronDownIcon}
                              className="size-4 shrink-0 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span className="truncate font-medium text-foreground">
                              {field.label?.trim() || prop.name}
                            </span>
                            <Badge variant="outline" className="hidden text-[10px] sm:inline-flex">
                              {DB_PROP_LABELS[prop.type]}
                            </Badge>
                            {field.required && (
                              <Badge variant="secondary" className="text-[10px]">
                                Required
                              </Badge>
                            )}
                            {field.hidden && (
                              <Badge variant="outline" className="text-[10px]">
                                Hidden
                              </Badge>
                            )}
                            {field.showIf && (
                              <Badge variant="outline" className="text-[10px]">
                                Conditional
                              </Badge>
                            )}
                          </button>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Move ${prop.name} up`}
                              disabled={idx === 0}
                              onClick={() => {
                                const next = [...configuredFields];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                updateFields(next);
                              }}
                            >
                              <PikaIcon icon={ArrowUpIcon} aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Move ${prop.name} down`}
                              disabled={idx === configuredFields.length - 1}
                              onClick={() => {
                                const next = [...configuredFields];
                                [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                updateFields(next);
                              }}
                            >
                              <PikaIcon icon={ArrowDownIcon} aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={field.hidden ? `Show ${prop.name}` : `Hide ${prop.name}`}
                              onClick={() => updateField(field.prop, { hidden: !field.hidden })}
                            >
                              <PikaIcon
                                icon={field.hidden ? EyeOffIcon : EyeOnIcon}
                                aria-hidden="true"
                              />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Remove ${prop.name} from form`}
                              onClick={() =>
                                updateFields(configuredFields.filter((f) => f.prop !== field.prop))
                              }
                              className="hover:text-destructive"
                            >
                              <PikaIcon icon={MultipleCrossCancelIcon} aria-hidden="true" />
                            </Button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="flex flex-col gap-4 border-t border-border/60 bg-background/60 px-(--card-spacing) py-4">
                            <FieldGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <Field>
                                <FieldLabel htmlFor={`b-label-${prop.id}`}>Custom label</FieldLabel>
                                <Input
                                  id={`b-label-${prop.id}`}
                                  value={field.label ?? ""}
                                  onChange={(e) =>
                                    updateField(field.prop, { label: e.target.value })
                                  }
                                  placeholder={prop.name}
                                />
                              </Field>
                              <Field>
                                <FieldLabel htmlFor={`b-ph-${prop.id}`}>Placeholder</FieldLabel>
                                <Input
                                  id={`b-ph-${prop.id}`}
                                  value={field.placeholder ?? ""}
                                  onChange={(e) =>
                                    updateField(field.prop, { placeholder: e.target.value })
                                  }
                                  placeholder="Example text…"
                                />
                              </Field>
                              <Field className="sm:col-span-2">
                                <FieldLabel htmlFor={`b-desc-${prop.id}`}>Helper text</FieldLabel>
                                <Input
                                  id={`b-desc-${prop.id}`}
                                  value={field.description ?? ""}
                                  onChange={(e) =>
                                    updateField(field.prop, { description: e.target.value })
                                  }
                                  placeholder="Guidance shown above the input…"
                                />
                              </Field>
                              {prop.type !== "person" &&
                                prop.type !== "files" &&
                                prop.type !== "relation" && (
                                  <Field className="sm:col-span-2">
                                    <FieldLabel htmlFor={`b-def-${prop.id}`}>
                                      Default value
                                    </FieldLabel>
                                    {prop.type === "checkbox" ? (
                                      <NativeSelect
                                        id={`b-def-${prop.id}`}
                                        value={field.defaultValue ?? "false"}
                                        onChange={(e) =>
                                          updateField(field.prop, { defaultValue: e.target.value })
                                        }
                                        className="w-full"
                                      >
                                        <NativeSelectOption value="false">
                                          Unchecked
                                        </NativeSelectOption>
                                        <NativeSelectOption value="true">
                                          Checked
                                        </NativeSelectOption>
                                      </NativeSelect>
                                    ) : prop.type === "select" || prop.type === "status" ? (
                                      <NativeSelect
                                        id={`b-def-${prop.id}`}
                                        value={field.defaultValue ?? ""}
                                        onChange={(e) =>
                                          updateField(field.prop, { defaultValue: e.target.value })
                                        }
                                        className="w-full"
                                      >
                                        <NativeSelectOption value="">None</NativeSelectOption>
                                        {(prop.options ?? []).map((opt) => (
                                          <NativeSelectOption key={opt.id} value={opt.id}>
                                            {opt.name}
                                          </NativeSelectOption>
                                        ))}
                                      </NativeSelect>
                                    ) : (
                                      <Input
                                        id={`b-def-${prop.id}`}
                                        value={field.defaultValue ?? ""}
                                        onChange={(e) =>
                                          updateField(field.prop, { defaultValue: e.target.value })
                                        }
                                        placeholder={
                                          prop.type === "multi_select"
                                            ? "Comma-separated option IDs"
                                            : "Pre-filled value…"
                                        }
                                      />
                                    )}
                                  </Field>
                                )}
                            </FieldGroup>

                            {/* Switches & Layout */}
                            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border/60 pt-3">
                              <Field orientation="horizontal" className="w-fit items-center gap-2">
                                <Switch
                                  id={`b-req-${prop.id}`}
                                  size="sm"
                                  checked={Boolean(field.required)}
                                  onCheckedChange={(c) =>
                                    updateField(field.prop, { required: Boolean(c) })
                                  }
                                />
                                <FieldLabel htmlFor={`b-req-${prop.id}`} className="cursor-pointer">
                                  Required
                                </FieldLabel>
                              </Field>

                              {(prop.type === "text" || prop.type === "title") && (
                                <Field
                                  orientation="horizontal"
                                  className="w-fit items-center gap-2"
                                >
                                  <Switch
                                    id={`b-ml-${prop.id}`}
                                    size="sm"
                                    checked={Boolean(field.multiline)}
                                    onCheckedChange={(c) =>
                                      updateField(field.prop, { multiline: Boolean(c) })
                                    }
                                  />
                                  <FieldLabel
                                    htmlFor={`b-ml-${prop.id}`}
                                    className="cursor-pointer"
                                  >
                                    Multi-line
                                  </FieldLabel>
                                </Field>
                              )}

                              <div className="ms-auto flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground">Width</span>
                                <ToggleGroup
                                  value={[field.width ?? "full"]}
                                  onValueChange={(next) => {
                                    const w = next[0] as "full" | "half" | undefined;
                                    if (w) updateField(field.prop, { width: w });
                                  }}
                                  spacing={1}
                                  aria-label={`${prop.name} field width`}
                                >
                                  <ToggleGroupItem value="full" size="sm" className="text-xs">
                                    Full
                                  </ToggleGroupItem>
                                  <ToggleGroupItem value="half" size="sm" className="text-xs">
                                    Half
                                  </ToggleGroupItem>
                                </ToggleGroup>
                              </div>
                            </div>

                            {/* Validation constraints */}
                            {(supportsLength || prop.type === "number") && (
                              <FieldGroup className="grid grid-cols-1 gap-3 border-t border-border/60 pt-3 sm:grid-cols-3">
                                {supportsLength && (
                                  <>
                                    <Field>
                                      <FieldLabel htmlFor={`b-minl-${prop.id}`}>
                                        Min length
                                      </FieldLabel>
                                      <Input
                                        id={`b-minl-${prop.id}`}
                                        type="number"
                                        min={0}
                                        value={field.minLength ?? ""}
                                        onChange={(e) =>
                                          updateField(field.prop, {
                                            minLength: e.target.value
                                              ? Math.max(0, Number(e.target.value))
                                              : undefined,
                                          })
                                        }
                                      />
                                    </Field>
                                    <Field>
                                      <FieldLabel htmlFor={`b-maxl-${prop.id}`}>
                                        Max length
                                      </FieldLabel>
                                      <Input
                                        id={`b-maxl-${prop.id}`}
                                        type="number"
                                        min={1}
                                        value={field.maxLength ?? ""}
                                        onChange={(e) =>
                                          updateField(field.prop, {
                                            maxLength: e.target.value
                                              ? Math.max(1, Number(e.target.value))
                                              : undefined,
                                          })
                                        }
                                      />
                                    </Field>
                                    <Field data-invalid={invalidRegex || undefined}>
                                      <FieldLabel htmlFor={`b-pat-${prop.id}`}>
                                        Regex pattern
                                      </FieldLabel>
                                      <Input
                                        id={`b-pat-${prop.id}`}
                                        value={field.pattern ?? ""}
                                        onChange={(e) =>
                                          updateField(field.prop, { pattern: e.target.value })
                                        }
                                        placeholder="e.g. ^[A-Z]{2}\\d+$"
                                        aria-invalid={invalidRegex || undefined}
                                      />
                                      {invalidRegex && (
                                        <FieldError>Invalid regular expression.</FieldError>
                                      )}
                                    </Field>
                                    {field.pattern && (
                                      <Field className="sm:col-span-3">
                                        <FieldLabel htmlFor={`b-patm-${prop.id}`}>
                                          Pattern error message
                                        </FieldLabel>
                                        <Input
                                          id={`b-patm-${prop.id}`}
                                          value={field.patternMessage ?? ""}
                                          onChange={(e) =>
                                            updateField(field.prop, {
                                              patternMessage: e.target.value,
                                            })
                                          }
                                          placeholder="Explain the expected format…"
                                        />
                                      </Field>
                                    )}
                                  </>
                                )}
                                {prop.type === "number" && (
                                  <>
                                    <Field>
                                      <FieldLabel htmlFor={`b-min-${prop.id}`}>
                                        Min value
                                      </FieldLabel>
                                      <Input
                                        id={`b-min-${prop.id}`}
                                        type="number"
                                        value={field.min ?? ""}
                                        onChange={(e) =>
                                          updateField(field.prop, {
                                            min:
                                              e.target.value !== ""
                                                ? Number(e.target.value)
                                                : undefined,
                                          })
                                        }
                                      />
                                    </Field>
                                    <Field>
                                      <FieldLabel htmlFor={`b-max-${prop.id}`}>
                                        Max value
                                      </FieldLabel>
                                      <Input
                                        id={`b-max-${prop.id}`}
                                        type="number"
                                        value={field.max ?? ""}
                                        onChange={(e) =>
                                          updateField(field.prop, {
                                            max:
                                              e.target.value !== ""
                                                ? Number(e.target.value)
                                                : undefined,
                                          })
                                        }
                                      />
                                    </Field>
                                    <Field>
                                      <FieldLabel htmlFor={`b-step-${prop.id}`}>Step</FieldLabel>
                                      <Input
                                        id={`b-step-${prop.id}`}
                                        type="number"
                                        min={0.001}
                                        step="any"
                                        value={field.step ?? ""}
                                        onChange={(e) =>
                                          updateField(field.prop, {
                                            step:
                                              e.target.value !== "" && Number(e.target.value) > 0
                                                ? Number(e.target.value)
                                                : undefined,
                                          })
                                        }
                                        placeholder="1"
                                      />
                                    </Field>
                                  </>
                                )}
                              </FieldGroup>
                            )}

                            {/* Inline Options Editor for select / multi_select / status */}
                            {supportsOptions && onUpdateProperty && (
                              <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
                                <span className="text-xs font-medium text-foreground">Choices</span>
                                <div className="flex flex-col gap-1.5">
                                  {(prop.options ?? []).map((opt) => (
                                    <div key={opt.id} className="flex items-center gap-2">
                                      <Input
                                        value={opt.name}
                                        aria-label={`Option ${opt.name}`}
                                        onChange={(e) =>
                                          handleRenameOption(prop, opt.id, e.target.value)
                                        }
                                        className="h-8 text-xs"
                                      />
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        aria-label={`Delete option ${opt.name}`}
                                        onClick={() => handleRemoveOption(prop, opt.id)}
                                        className="hover:text-destructive"
                                      >
                                        <PikaIcon
                                          icon={MultipleCrossCancelIcon}
                                          aria-hidden="true"
                                        />
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                                <div className="flex items-center gap-2">
                                  <Input
                                    value={optionDrafts[prop.id] ?? ""}
                                    onChange={(e) =>
                                      setOptionDrafts((prev) => ({
                                        ...prev,
                                        [prop.id]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        if (e.nativeEvent.isComposing) return;
                                        handleAddOption(prop);
                                      }
                                    }}
                                    placeholder="Add new choice…"
                                    aria-label={`New choice for ${prop.name}`}
                                    className="h-8 text-xs"
                                  />
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="default"
                                    onClick={() => handleAddOption(prop)}
                                  >
                                    <PikaIcon icon={PlusIcon} data-icon="inline-start" />
                                    Add
                                  </Button>
                                </div>
                              </div>
                            )}

                            {/* Conditional Logic */}
                            {otherProps.length > 0 && (
                              <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-medium text-foreground">
                                    Conditional visibility
                                  </span>
                                  {field.showIf && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="xs"
                                      onClick={() => updateField(field.prop, { showIf: undefined })}
                                    >
                                      Clear rule
                                    </Button>
                                  )}
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                  <NativeSelect
                                    value={field.showIf?.prop ?? ""}
                                    aria-label={`Show ${prop.name} when field`}
                                    onChange={(e) => {
                                      if (!e.target.value) {
                                        updateField(field.prop, { showIf: undefined });
                                        return;
                                      }
                                      updateField(field.prop, {
                                        showIf: {
                                          prop: e.target.value,
                                          op: field.showIf?.op ?? "equals",
                                          value: field.showIf?.value ?? "",
                                        },
                                      });
                                    }}
                                    className="w-full text-xs"
                                  >
                                    <NativeSelectOption value="">Always show</NativeSelectOption>
                                    {otherProps.map((op) => (
                                      <NativeSelectOption key={op.id} value={op.id}>
                                        When {op.name}…
                                      </NativeSelectOption>
                                    ))}
                                  </NativeSelect>
                                  {field.showIf && (
                                    <>
                                      <NativeSelect
                                        value={field.showIf.op}
                                        aria-label={`Condition operator for ${prop.name}`}
                                        onChange={(e) =>
                                          updateField(field.prop, {
                                            showIf: {
                                              ...field.showIf!,
                                              op: e.target.value as DbFormFieldConditionOp,
                                            },
                                          })
                                        }
                                        className="w-full text-xs"
                                      >
                                        {CONDITION_OPS.map((c) => (
                                          <NativeSelectOption key={c.value} value={c.value}>
                                            {c.label}
                                          </NativeSelectOption>
                                        ))}
                                      </NativeSelect>
                                      {CONDITION_OPS.find((c) => c.value === field.showIf?.op)
                                        ?.needsValue && (
                                        <Input
                                          value={field.showIf.value ?? ""}
                                          aria-label={`Condition value for ${prop.name}`}
                                          onChange={(e) =>
                                            updateField(field.prop, {
                                              showIf: {
                                                ...field.showIf!,
                                                value: e.target.value,
                                              },
                                            })
                                          }
                                          placeholder="Value or option ID"
                                          className="h-8 text-xs"
                                        />
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add existing or create new field */}
                <div className="flex flex-col gap-3 border-t border-border/70 bg-muted/25 p-(--card-spacing)">
                  {missingCandidateProps.length > 0 && (
                    <NativeSelect
                      value=""
                      aria-label="Add existing database field"
                      onChange={(e) => {
                        if (!e.target.value) return;
                        updateFields([...configuredFields, { prop: e.target.value }]);
                        setExpandedFieldId(e.target.value);
                      }}
                      className="w-full text-xs"
                    >
                      <NativeSelectOption value="">
                        + Add existing database field…
                      </NativeSelectOption>
                      {missingCandidateProps.map((p) => (
                        <NativeSelectOption key={p.id} value={p.id}>
                          {p.name} ({DB_PROP_LABELS[p.type]})
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  )}

                  {onAddProperty && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                      <NativeSelect
                        value={newFieldTypeKey}
                        onChange={(e) => setNewFieldTypeKey(e.target.value)}
                        aria-label="New field type"
                        className="w-full text-xs"
                      >
                        {CREATE_FIELD_OPTIONS.map((opt) => (
                          <NativeSelectOption key={opt.value} value={opt.value}>
                            {opt.label}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                      <Input
                        value={newFieldName}
                        aria-label="New field name"
                        onChange={(e) => setNewFieldName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (e.nativeEvent.isComposing) return;
                            handleCreateField();
                          }
                        }}
                        placeholder="Field name (optional)"
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="default"
                        onClick={handleCreateField}
                      >
                        <PikaIcon icon={PlusIcon} data-icon="inline-start" />
                        Add field
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Form Settings */}
            <Card className="[--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="border-b border-border/70">
                <CardTitle className="text-base">Form settings</CardTitle>
                <CardDescription>
                  Control access, limits, progress bar, notes body, and submission confirmation.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup className="gap-4">
                  <div className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-2">
                    <Field orientation="horizontal" className="items-center justify-between gap-3">
                      <FieldLabel htmlFor="set-accepting" className="cursor-pointer">
                        Accepting responses
                      </FieldLabel>
                      <Switch
                        id="set-accepting"
                        checked={formConfig.acceptingResponses !== false}
                        onCheckedChange={(c) =>
                          updateFormConfig({ acceptingResponses: Boolean(c) })
                        }
                      />
                    </Field>
                    <Field orientation="horizontal" className="items-center justify-between gap-3">
                      <FieldLabel htmlFor="set-progress" className="cursor-pointer">
                        Show progress bar
                      </FieldLabel>
                      <Switch
                        id="set-progress"
                        checked={formConfig.showProgress !== false}
                        onCheckedChange={(c) => updateFormConfig({ showProgress: Boolean(c) })}
                      />
                    </Field>
                    <Field orientation="horizontal" className="items-center justify-between gap-3">
                      <FieldLabel htmlFor="set-notes" className="cursor-pointer">
                        Include notes field
                      </FieldLabel>
                      <Switch
                        id="set-notes"
                        checked={Boolean(formConfig.includeNotes)}
                        onCheckedChange={(c) => updateFormConfig({ includeNotes: Boolean(c) })}
                      />
                    </Field>
                    <Field orientation="horizontal" className="items-center justify-between gap-3">
                      <FieldLabel htmlFor="set-another" className="cursor-pointer">
                        Allow another response
                      </FieldLabel>
                      <Switch
                        id="set-another"
                        checked={formConfig.allowAnother !== false}
                        onCheckedChange={(c) => updateFormConfig({ allowAnother: Boolean(c) })}
                      />
                    </Field>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="set-submit-label">Submit button label</FieldLabel>
                      <Input
                        id="set-submit-label"
                        value={formConfig.submitLabel ?? ""}
                        onChange={(e) => updateFormConfig({ submitLabel: e.target.value })}
                        placeholder="Submit response"
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="set-limit">Max responses (optional)</FieldLabel>
                      <Input
                        id="set-limit"
                        type="number"
                        min={1}
                        value={formConfig.responseLimit ?? ""}
                        onChange={(e) =>
                          updateFormConfig({
                            responseLimit:
                              e.target.value && Number(e.target.value) > 0
                                ? Math.floor(Number(e.target.value))
                                : undefined,
                          })
                        }
                        placeholder="Unlimited"
                      />
                    </Field>
                    {formConfig.includeNotes && (
                      <Field className="sm:col-span-2">
                        <FieldLabel htmlFor="set-notes-label">Notes field label</FieldLabel>
                        <Input
                          id="set-notes-label"
                          value={formConfig.notesLabel ?? ""}
                          onChange={(e) => updateFormConfig({ notesLabel: e.target.value })}
                          placeholder="Additional notes"
                        />
                      </Field>
                    )}
                    {formConfig.acceptingResponses === false && (
                      <Field className="sm:col-span-2">
                        <FieldLabel htmlFor="set-closed-msg">Closed form message</FieldLabel>
                        <Input
                          id="set-closed-msg"
                          value={formConfig.closedMessage ?? ""}
                          onChange={(e) => updateFormConfig({ closedMessage: e.target.value })}
                          placeholder="Responses are currently paused for this form."
                        />
                      </Field>
                    )}
                    <Field>
                      <FieldLabel htmlFor="set-success-title">Confirmation heading</FieldLabel>
                      <Input
                        id="set-success-title"
                        value={formConfig.successTitle ?? ""}
                        onChange={(e) => updateFormConfig({ successTitle: e.target.value })}
                        placeholder="Response recorded"
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="set-redirect">
                        Post-submit link URL (optional)
                      </FieldLabel>
                      <Input
                        id="set-redirect"
                        type="url"
                        value={formConfig.redirectUrl ?? ""}
                        onChange={(e) => updateFormConfig({ redirectUrl: e.target.value })}
                        placeholder="https://example.com/thank-you"
                      />
                    </Field>
                    <Field className="sm:col-span-2">
                      <FieldLabel htmlFor="set-success-msg">Confirmation message</FieldLabel>
                      <Textarea
                        id="set-success-msg"
                        value={formConfig.successMessage ?? ""}
                        onChange={(e) => updateFormConfig({ successMessage: e.target.value })}
                        placeholder={`Your response was saved as a new row inside ${doc.title}.`}
                        className="min-h-16"
                      />
                    </Field>
                  </div>
                </FieldGroup>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ==================== RESPONSES TAB ==================== */}
        <TabsContent value="responses" className="flex flex-col gap-4 pt-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card size="sm" className="h-full justify-between">
              <CardHeader>
                <CardDescription className="text-xs">Total responses</CardDescription>
                <CardTitle className="text-2xl tabular-nums">{submittedRows.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card size="sm" className="h-full justify-between">
              <CardHeader>
                <CardDescription className="text-xs">Fields in form</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {visibleConfiguredFields.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card size="sm" className="col-span-2 h-full justify-between sm:col-span-1">
              <CardHeader>
                <CardDescription className="text-xs">Latest response</CardDescription>
                <CardTitle className="truncate text-base leading-8 font-medium tabular-nums">
                  {submittedRows[0] ? formatShortDate(submittedRows[0].createdAt) : "None yet"}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card className="gap-0 pb-0 [--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(5)]">
            <CardHeader className="flex flex-col gap-3 border-b border-border/70 pb-(--card-spacing) sm:flex-row sm:items-center sm:justify-between">
              <search className="relative flex-1">
                <label htmlFor="form-responses-search" className="sr-only">
                  Search responses
                </label>
                <PikaIcon
                  icon={SearchIcon}
                  className="pointer-events-none absolute top-1/2 left-2.5 z-10 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="form-responses-search"
                  type="search"
                  value={responseQuery}
                  onChange={(e) => setResponseQuery(e.target.value)}
                  placeholder="Search responses…"
                  className="pl-8 pr-2.5 text-xs"
                />
              </search>
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={filteredResponses.length === 0}
                  onClick={handleExportCsv}
                >
                  <PikaIcon icon={DownloadBarDownIcon} data-icon="inline-start" />
                  Export CSV
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={filteredResponses.length === 0}
                  onClick={handleExportJson}
                >
                  <PikaIcon icon={DownloadBarDownIcon} data-icon="inline-start" />
                  Export JSON
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {filteredResponses.length === 0 ? (
                <div className="px-(--card-spacing) py-10">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <PikaIcon icon={File02Icon} aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle>
                        {submittedRows.length === 0 ? "No responses yet" : "No matching responses"}
                      </EmptyTitle>
                      <EmptyDescription>
                        {submittedRows.length === 0
                          ? "Submissions saved from the Fill tab appear here and inside this database."
                          : "Try clearing your search query."}
                      </EmptyDescription>
                    </EmptyHeader>
                    {submittedRows.length === 0 && (
                      <EmptyContent>
                        <Button type="button" size="sm" onClick={() => setActiveTab("fill")}>
                          Open Fill tab
                        </Button>
                      </EmptyContent>
                    )}
                  </Empty>
                </div>
              ) : (
                <div className="divide-y divide-border/70">
                  {filteredResponses.map((row) => {
                    const summaryProps = configuredFields
                      .map((f) => propsById.get(f.prop))
                      .filter((p): p is DbProperty => p !== undefined && p.type !== "title")
                      .slice(0, 3);
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => onOpenRow?.(row.id)}
                        className="flex w-full cursor-pointer flex-col gap-1.5 px-(--card-spacing) py-3 text-left transition-colors hover:bg-muted/40 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-foreground">
                            {row.title.trim() || "Untitled submission"}
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                            {formatShortDate(row.createdAt)}
                          </span>
                        </div>
                        {summaryProps.length > 0 && (
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            {summaryProps.map((prop) => {
                              const text = getPropDisplayText(
                                doc,
                                row,
                                prop,
                                undefined,
                                externalDbs,
                              );
                              if (!text || text === "—") return null;
                              return (
                                <span key={prop.id} className="truncate">
                                  <span className="font-medium text-foreground/80">
                                    {prop.name}:
                                  </span>{" "}
                                  {text}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
