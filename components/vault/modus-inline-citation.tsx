"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { DeleteDustbin01Icon, PencilEditIcon } from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import {
  getCitationHostname,
  hasCitationDetails,
  type ModusCitationProps,
  normalizeCitationData,
  normalizeSafeExternalUrl,
} from "@/lib/modus-citation";
import { cn } from "@/lib/utils";

export interface ModusInlineCitationViewProps {
  value: ModusCitationProps;
  editable: boolean;
  onUpdate: (next: ModusCitationProps) => void;
  onUnwrap: () => void;
}

export function ModusInlineCitationView({
  value,
  editable,
  onUpdate,
  onUnwrap,
}: ModusInlineCitationViewProps) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [hoverOpen, setHoverOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<ModusCitationProps>(value);
  const [urlError, setUrlError] = React.useState<string | null>(null);
  const autoOpenedRef = React.useRef(false);
  const titleInputRef = React.useRef<HTMLInputElement | null>(null);
  const textInputRef = React.useRef<HTMLInputElement | null>(null);

  const [prevEditOpen, setPrevEditOpen] = React.useState(editOpen);
  const [prevValue, setPrevValue] = React.useState(value);
  if (editOpen !== prevEditOpen || value !== prevValue) {
    setPrevEditOpen(editOpen);
    setPrevValue(value);
    if (!editOpen) {
      setDraft(value);
      setUrlError(null);
    }
  }

  // Auto-open the popover once when a fresh empty citation is inserted via toolbar or `/` menu
  React.useEffect(() => {
    if (autoOpenedRef.current || !editable) return;
    if (!hasCitationDetails(value)) {
      autoOpenedRef.current = true;
      const frame = requestAnimationFrame(() => setEditOpen(true));
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [editable, value]);

  React.useEffect(() => {
    if (!editOpen) return;
    const frame = requestAnimationFrame(() => {
      if (!draft.text.trim()) {
        textInputRef.current?.focus();
      } else {
        titleInputRef.current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
    // Focus only when popover opens, not on every keystroke
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editOpen]);

  const stopEditorEvents = (ev: React.SyntheticEvent) => {
    ev.stopPropagation();
  };

  const handleSave = () => {
    const rawUrl = draft.url.trim();
    const safeUrl = rawUrl ? normalizeSafeExternalUrl(rawUrl) : "";
    if (rawUrl && !safeUrl) {
      setUrlError("Enter a valid http(s) URL");
      return;
    }
    const cleanText = draft.text.trim() || value.text || "citation";
    const normalized = normalizeCitationData({
      label: draft.label,
      title: draft.title,
      note: draft.note,
      url: safeUrl,
    });
    onUpdate({ text: cleanText, ...normalized });
    setUrlError(null);
    setEditOpen(false);
  };

  const handleCancel = () => {
    setDraft(value);
    setUrlError(null);
    setEditOpen(false);
  };

  const displayText = value.text.trim() || "citation";
  const chipLabel = value.label.trim() || "note";
  const safeUrl = normalizeSafeExternalUrl(value.url);
  const hostname = safeUrl ? getCitationHostname(safeUrl) : "";
  const hasDetails = hasCitationDetails(value);

  const chipElement = (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 align-baseline",
        "rounded-sm decoration-brand-purple/60 decoration-dotted underline-offset-4 hover:underline",
      )}
    >
      <span className="underline decoration-brand-purple/55 decoration-dotted underline-offset-4">
        {displayText}
      </span>
      <Button
        type="button"
        variant="secondary"
        size="xs"
        tabIndex={0}
        className="relative -top-0.5 inline-flex h-4.5 min-w-4.5 cursor-pointer items-center rounded-sm bg-brand-purple-soft px-1 py-0 text-[10px] leading-none font-medium text-brand-purple hover:bg-brand-purple/20 focus-visible:outline-2 focus-visible:outline-brand-purple"
        aria-label={`Citation for ${displayText}${value.title ? `: ${value.title}` : ""}`}
      >
        {chipLabel}
      </Button>
    </span>
  );

  const hoverCardBody = (
    <HoverCardContent
      side="top"
      sideOffset={6}
      className="flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-1.5 p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-medium text-foreground">
              {value.title.trim() || displayText}
            </span>
            {value.label.trim() && (
              <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                {value.label.trim()}
              </span>
            )}
          </div>
          {value.title.trim() && value.title.trim() !== displayText && (
            <p className="truncate text-[11px] text-muted-foreground">{displayText}</p>
          )}
        </div>
        {editable && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Edit citation"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              setHoverOpen(false);
              setEditOpen(true);
            }}
            className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <PikaIcon icon={PencilEditIcon} />
          </Button>
        )}
      </div>

      {value.note.trim() ? (
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
          {value.note.trim()}
        </p>
      ) : (
        <p className="text-xs italic text-muted-foreground">
          {editable ? "Click to add extra info for this word." : "No additional info."}
        </p>
      )}

      {safeUrl && hostname && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="mt-0.5 inline-flex w-fit items-center gap-1 rounded text-xs font-medium text-brand-purple underline-offset-2 hover:underline"
        >
          <span>{hostname}</span>
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </HoverCardContent>
  );

  if (!editable) {
    return (
      <span contentEditable={false} className="inline whitespace-normal" data-modus-citation="">
        <HoverCard open={hoverOpen} onOpenChange={setHoverOpen}>
          <HoverCardTrigger delay={80} closeDelay={120} render={<span className="cursor-help" />}>
            {chipElement}
          </HoverCardTrigger>
          {hoverCardBody}
        </HoverCard>
      </span>
    );
  }

  return (
    <span
      contentEditable={false}
      className="inline whitespace-normal"
      data-modus-citation=""
      onKeyDown={stopEditorEvents}
      onKeyUp={stopEditorEvents}
    >
      <Popover
        open={editOpen}
        onOpenChange={(nextOpen) => {
          setEditOpen(nextOpen);
          if (nextOpen) setHoverOpen(false);
        }}
      >
        <HoverCard
          open={!editOpen && hoverOpen}
          onOpenChange={(nextOpen) => {
            if (!editOpen) setHoverOpen(nextOpen);
          }}
        >
          <HoverCardTrigger
            delay={80}
            closeDelay={120}
            render={
              <PopoverTrigger
                nativeButton={false}
                render={
                  <span
                    className="inline cursor-pointer"
                    onMouseDown={(e) => e.stopPropagation()}
                  />
                }
              />
            }
          >
            {chipElement}
          </HoverCardTrigger>
          {hoverCardBody}
        </HoverCard>

        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={8}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              e.preventDefault();
              handleCancel();
            }
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              handleSave();
            }
          }}
          onKeyUp={stopEditorEvents}
          onKeyPress={stopEditorEvents}
          onMouseDown={stopEditorEvents}
          className="w-80 max-w-[calc(100vw-2rem)] gap-3 p-3.5"
        >
          <PopoverHeader>
            <PopoverTitle className="text-sm font-semibold">
              {hasDetails ? "Edit inline citation" : "Add inline citation"}
            </PopoverTitle>
          </PopoverHeader>

          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-[1fr_5.5rem] gap-2">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium text-muted-foreground">Word / phrase</span>
                <Input
                  ref={textInputRef}
                  value={draft.text}
                  placeholder="Term"
                  onChange={(e) => setDraft((prev) => ({ ...prev, text: e.target.value }))}
                  className="h-8 text-xs"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium text-muted-foreground">Chip label</span>
                <Input
                  value={draft.label}
                  placeholder="note"
                  maxLength={24}
                  onChange={(e) => setDraft((prev) => ({ ...prev, label: e.target.value }))}
                  className="h-8 text-xs"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium text-muted-foreground">Heading (optional)</span>
              <Input
                ref={titleInputRef}
                value={draft.title}
                placeholder="e.g. Definition, Source, Context"
                onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                className="h-8 text-xs"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium text-muted-foreground">Extra info / note</span>
              <Textarea
                value={draft.note}
                placeholder="Write extra info that appears when hovering this word…"
                onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                className="min-h-20 resize-y text-xs leading-relaxed"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium text-muted-foreground">Source URL (optional)</span>
              <Input
                value={draft.url}
                placeholder="https://example.com"
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, url: e.target.value }));
                  if (urlError) setUrlError(null);
                }}
                aria-invalid={Boolean(urlError) || undefined}
                className="h-8 text-xs"
              />
              {urlError && <span className="text-[11px] text-destructive">{urlError}</span>}
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                setEditOpen(false);
                onUnwrap();
              }}
              className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
            >
              <PikaIcon icon={DeleteDustbin01Icon} />
              Unwrap
            </Button>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleCancel}
                className="h-7 px-2.5 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="default"
                size="xs"
                onClick={handleSave}
                className="h-7 px-3 text-xs"
              >
                Save
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </span>
  );
}
