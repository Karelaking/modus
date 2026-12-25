"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ChatIcon,
  CheckTickCircleIcon,
  DeleteDustbin01Icon,
  MultipleCrossCancelIcon,
  PencilEditIcon,
  RefreshIcon,
  SendPlaneHorizontalIcon,
  ThreeDotsMenuHorizontalIcon,
} from "@pikaicons/core-free";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  formatCommentTime,
  type ModusCommentMessage,
  type ModusCommentThread,
} from "@/lib/modus-comments";
import { cn } from "@/lib/utils";

export interface PendingInlineComment {
  threadId: string;
  quote: string;
}

export interface CommentsPanelProps {
  open: boolean;
  threads: ModusCommentThread[];
  activeThreadId: string | null;
  pendingInline: PendingInlineComment | null;
  locked: boolean;
  onClose: () => void;
  onClearPendingInline: () => void;
  onSelectThread: (threadId: string) => void;
  onJumpToThread: (threadId: string) => void;
  onCreateThread: (body: string, pending?: PendingInlineComment | null) => void;
  onReply: (threadId: string, body: string) => void;
  onEditMessage: (threadId: string, messageId: string, body: string) => void;
  onDeleteMessage: (threadId: string, messageId: string) => void;
  onToggleResolve: (threadId: string) => void;
  onDeleteThread: (threadId: string) => void;
}

function useIsDesktop(): boolean {
  return React.useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") return () => {};
      const mq = window.matchMedia("(min-width: 64rem)");
      mq.addEventListener("change", onStoreChange);
      return () => mq.removeEventListener("change", onStoreChange);
    },
    () => (typeof window !== "undefined" ? window.matchMedia("(min-width: 64rem)").matches : true),
    () => true,
  );
}

interface MessageRowProps {
  message: ModusCommentMessage;
  locked: boolean;
  onSaveEdit: (nextBody: string) => void;
  onDelete: () => void;
}

function MessageRow({ message, locked, onSaveEdit, onDelete }: MessageRowProps) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(message.body);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const initial = (message.author.trim()[0] ?? "Y").toUpperCase();

  React.useEffect(() => {
    if (!editing) return;
    const frame = requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
    return () => cancelAnimationFrame(frame);
  }, [editing]);

  const commitEdit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== message.body) {
      onSaveEdit(trimmed);
    }
    setEditing(false);
  };

  return (
    <div className="group/msg flex items-start gap-2.5">
      <Avatar size="sm" className="mt-0.5">
        <AvatarFallback>{initial}</AvatarFallback>
      </Avatar>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate text-xs font-medium text-foreground">{message.author}</span>
            <time
              dateTime={message.createdAt}
              className="shrink-0 text-[11px] text-muted-foreground"
            >
              {formatCommentTime(message.createdAt)}
            </time>
            {message.updatedAt && (
              <span className="shrink-0 text-[11px] text-muted-foreground">(edited)</span>
            )}
          </div>

          {!locked && !editing && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Comment actions"
                    className="opacity-0 transition-opacity group-hover/msg:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 [@media(hover:none)]:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                  />
                }
              >
                <PikaIcon icon={ThreeDotsMenuHorizontalIcon} aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={4} className="w-36">
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      setDraft(message.body);
                      setEditing(true);
                    }}
                  >
                    <PikaIcon icon={PencilEditIcon} aria-hidden="true" />
                    <span>Edit</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete();
                    }}
                  >
                    <PikaIcon icon={DeleteDustbin01Icon} aria-hidden="true" />
                    <span>Delete</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitEdit();
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col gap-2"
          >
            <Textarea
              ref={textareaRef}
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  commitEdit();
                } else if (e.key === "Escape") {
                  e.stopPropagation();
                  setEditing(false);
                  setDraft(message.body);
                }
              }}
              aria-label="Edit comment message"
              className="min-h-14 text-[13px]"
            />
            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => {
                  setEditing(false);
                  setDraft(message.body);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" size="xs" disabled={!draft.trim()}>
                Save
              </Button>
            </div>
          </form>
        ) : (
          <p className="break-words whitespace-pre-wrap text-[13px] leading-relaxed text-foreground/90">
            {message.body}
          </p>
        )}
      </div>
    </div>
  );
}

interface ThreadCardProps {
  thread: ModusCommentThread;
  selected: boolean;
  locked: boolean;
  replyValue: string;
  onReplyDraftChange: (value: string) => void;
  onSelect: () => void;
  onJump: () => void;
  onSubmitReply: () => void;
  onEditMessage: (messageId: string, body: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onToggleResolve: () => void;
  onDeleteThread: () => void;
  cardRef: (node: HTMLDivElement | null) => void;
}

function ThreadCard({
  thread,
  selected,
  locked,
  replyValue,
  onReplyDraftChange,
  onSelect,
  onJump,
  onSubmitReply,
  onEditMessage,
  onDeleteMessage,
  onToggleResolve,
  onDeleteThread,
  cardRef,
}: ThreadCardProps) {
  return (
    <Card
      ref={cardRef}
      size="sm"
      onClick={onSelect}
      className={cn(
        "transition-colors",
        selected ? "ring-ring" : "hover:bg-muted/30",
        thread.resolved && "opacity-75",
      )}
    >
      <CardHeader className="items-center">
        {thread.quote ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onJump();
                  }}
                  className="line-clamp-2 min-w-0 cursor-pointer rounded-sm border-l-2 border-amber-500/80 bg-accent/60 px-2 py-1 text-left text-xs text-foreground/85 italic transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                />
              }
            >
              &ldquo;{thread.quote}&rdquo;
            </TooltipTrigger>
            <TooltipContent side="left">Jump to highlighted text</TooltipContent>
          </Tooltip>
        ) : (
          <Badge variant="outline" className="font-normal text-muted-foreground">
            Page comment
          </Badge>
        )}

        {!locked && (
          <CardAction className="flex items-center gap-0.5">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={thread.resolved ? "Reopen thread" : "Resolve thread"}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleResolve();
                    }}
                  />
                }
              >
                <PikaIcon
                  icon={thread.resolved ? RefreshIcon : CheckTickCircleIcon}
                  aria-hidden="true"
                />
              </TooltipTrigger>
              <TooltipContent>{thread.resolved ? "Reopen" : "Resolve"}</TooltipContent>
            </Tooltip>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Thread options"
                    onClick={(e) => e.stopPropagation()}
                  />
                }
              >
                <PikaIcon icon={ThreeDotsMenuHorizontalIcon} aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={4} className="w-40">
                <DropdownMenuGroup>
                  {thread.quote && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onJump();
                      }}
                    >
                      <PikaIcon icon={ChatIcon} aria-hidden="true" />
                      <span>Jump to highlight</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleResolve();
                    }}
                  >
                    <PikaIcon
                      icon={thread.resolved ? RefreshIcon : CheckTickCircleIcon}
                      aria-hidden="true"
                    />
                    <span>{thread.resolved ? "Reopen thread" : "Resolve thread"}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteThread();
                    }}
                  >
                    <PikaIcon icon={DeleteDustbin01Icon} aria-hidden="true" />
                    <span>Delete thread</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {thread.messages.map((msg) => (
          <MessageRow
            key={msg.id}
            message={msg}
            locked={locked}
            onSaveEdit={(nextBody) => onEditMessage(msg.id, nextBody)}
            onDelete={() => onDeleteMessage(msg.id)}
          />
        ))}
      </CardContent>

      {!locked && !thread.resolved && (
        <CardFooter className="bg-muted/35 p-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitReply();
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full"
          >
            <InputGroup className="h-8 bg-background">
              <InputGroupInput
                type="text"
                value={replyValue}
                onChange={(e) => onReplyDraftChange(e.target.value)}
                placeholder="Reply..."
                aria-label="Reply to comment thread"
                className="text-xs md:text-xs"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  type="submit"
                  size="icon-xs"
                  variant={replyValue.trim() ? "default" : "ghost"}
                  disabled={!replyValue.trim()}
                  aria-label="Send reply"
                >
                  <PikaIcon icon={SendPlaneHorizontalIcon} aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>
        </CardFooter>
      )}
    </Card>
  );
}

/**
 * Refined Notion-style Comments sidebar built with project shadcn/ui primitives:
 * docked panel on desktop (`lg+`), accessible Sheet drawer on mobile/tablet.
 */
export function CommentsPanel({
  open,
  threads,
  activeThreadId,
  pendingInline,
  locked,
  onClose,
  onClearPendingInline,
  onSelectThread,
  onJumpToThread,
  onCreateThread,
  onReply,
  onEditMessage,
  onDeleteMessage,
  onToggleResolve,
  onDeleteThread,
}: CommentsPanelProps) {
  const isDesktop = useIsDesktop();
  const [filter, setFilter] = React.useState<"open" | "resolved">("open");
  const [newComment, setNewComment] = React.useState("");
  const [replyDrafts, setReplyDrafts] = React.useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = React.useState("");
  const composerRef = React.useRef<HTMLTextAreaElement | null>(null);
  const threadRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

  const openThreads = React.useMemo(() => threads.filter((t) => !t.resolved), [threads]);
  const resolvedThreads = React.useMemo(() => threads.filter((t) => t.resolved), [threads]);

  // Switch filter tab & scroll target card into view when clicking an inline highlight
  React.useEffect(() => {
    if (!open || !activeThreadId) return;
    const match = threads.find((t) => t.id === activeThreadId);
    if (!match) return;
    const nextFilter = match.resolved ? "resolved" : "open";
    const frame = requestAnimationFrame(() => {
      setFilter(nextFilter);
      threadRefs.current[activeThreadId]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeThreadId, open, threads]);

  // Focus composer when creating an inline comment from selected text
  React.useEffect(() => {
    if (!open || !pendingInline) return;
    const frame = requestAnimationFrame(() => {
      setFilter("open");
      composerRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, pendingInline]);

  // Escape closes docked desktop panel (mobile Sheet handles Escape natively)
  React.useEffect(() => {
    if (!open || !isDesktop) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDesktop, onClose, open]);

  const submitNewComment = () => {
    const trimmed = newComment.trim();
    if (!trimmed) return;
    onCreateThread(trimmed, pendingInline);
    setNewComment("");
    setFilter("open");
    setAnnouncement("Comment posted");
  };

  const submitReply = (threadId: string) => {
    const trimmed = (replyDrafts[threadId] ?? "").trim();
    if (!trimmed) return;
    onReply(threadId, trimmed);
    setReplyDrafts((prev) => ({ ...prev, [threadId]: "" }));
    setAnnouncement("Reply added");
  };

  const renderThreadList = (list: ModusCommentThread[], mode: "open" | "resolved") => {
    if (list.length === 0) {
      return (
        <Empty className="min-h-56 border border-dashed border-border/80 bg-muted/20 p-6">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PikaIcon icon={ChatIcon} aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{mode === "open" ? "No open comments" : "No resolved comments"}</EmptyTitle>
            <EmptyDescription>
              {mode === "open"
                ? "Select text in the note and click Comment, or add a page comment above."
                : "Resolved threads stay saved inside this note's Markdown frontmatter."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <div className="flex flex-col gap-3">
        {list.map((thread) => (
          <ThreadCard
            key={thread.id}
            thread={thread}
            selected={thread.id === activeThreadId}
            locked={locked}
            replyValue={replyDrafts[thread.id] ?? ""}
            onReplyDraftChange={(val) => setReplyDrafts((prev) => ({ ...prev, [thread.id]: val }))}
            onSelect={() => onSelectThread(thread.id)}
            onJump={() => onJumpToThread(thread.id)}
            onSubmitReply={() => submitReply(thread.id)}
            onEditMessage={(msgId, body) => onEditMessage(thread.id, msgId, body)}
            onDeleteMessage={(msgId) => onDeleteMessage(thread.id, msgId)}
            onToggleResolve={() => {
              onToggleResolve(thread.id);
              setAnnouncement(thread.resolved ? "Thread reopened" : "Thread resolved");
            }}
            onDeleteThread={() => {
              onDeleteThread(thread.id);
              setAnnouncement("Thread deleted");
            }}
            cardRef={(node) => {
              threadRefs.current[thread.id] = node;
            }}
          />
        ))}
      </div>
    );
  };

  const panelBody = (
    <TooltipProvider delay={250}>
      <div className="flex min-h-0 flex-1 flex-col">
        <span role="status" aria-live="polite" className="sr-only">
          {announcement}
        </span>

        {/* Composer */}
        {!locked && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitNewComment();
              }}
              className="flex shrink-0 flex-col gap-2.5 bg-muted/25 p-3.5"
            >
              {pendingInline && (
                <div className="flex items-start justify-between gap-2 rounded-md border-l-2 border-amber-500/80 bg-accent/60 px-2.5 py-1.5 text-xs text-foreground/85">
                  <span className="line-clamp-2 italic">&ldquo;{pendingInline.quote}&rdquo;</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Cancel inline quote"
                    onClick={onClearPendingInline}
                    className="shrink-0"
                  >
                    <PikaIcon icon={MultipleCrossCancelIcon} aria-hidden="true" />
                  </Button>
                </div>
              )}

              <div className="flex items-start gap-2.5">
                <Avatar size="sm" className="mt-1">
                  <AvatarFallback>Y</AvatarFallback>
                </Avatar>
                <InputGroup className="flex-1 bg-background">
                  <InputGroupTextarea
                    ref={composerRef}
                    rows={2}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        submitNewComment();
                      }
                    }}
                    placeholder={pendingInline ? "Comment on selected text..." : "Add a comment..."}
                    aria-label="Write a comment"
                    className="min-h-14 text-[13px] md:text-[13px]"
                  />
                  <InputGroupAddon align="block-end" className="justify-between border-t">
                    <span className="flex items-center gap-1 text-[11px] font-normal text-muted-foreground">
                      <Kbd>Enter</Kbd>
                      <span>to post</span>
                    </span>
                    <InputGroupButton
                      type="submit"
                      variant="default"
                      size="xs"
                      disabled={!newComment.trim()}
                    >
                      <PikaIcon
                        icon={SendPlaneHorizontalIcon}
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                      <span>Post</span>
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </div>
            </form>
            <Separator />
          </>
        )}

        {/* Filter Tabs + Thread List */}
        <Tabs
          value={filter}
          onValueChange={(val) => setFilter(val as "open" | "resolved")}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <div className="flex shrink-0 items-center px-3.5 pt-2.5 pb-2">
            <TabsList className="w-full">
              <TabsTrigger value="open" className="text-xs">
                <span>Open</span>
                {openThreads.length > 0 && (
                  <Badge variant="secondary" className="h-4 min-w-4 px-1 font-mono text-[10px]">
                    {openThreads.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="resolved" className="text-xs">
                <span>Resolved</span>
                {resolvedThreads.length > 0 && (
                  <Badge variant="secondary" className="h-4 min-w-4 px-1 font-mono text-[10px]">
                    {resolvedThreads.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
          </div>

          <ScrollArea className="min-h-0 flex-1">
            <div className="px-3.5 pt-1 pb-4">
              <TabsContent value="open">{renderThreadList(openThreads, "open")}</TabsContent>
              <TabsContent value="resolved">
                {renderThreadList(resolvedThreads, "resolved")}
              </TabsContent>
            </div>
          </ScrollArea>
        </Tabs>
      </div>
    </TooltipProvider>
  );

  // Mobile / tablet: accessible shadcn Sheet drawer
  if (!isDesktop) {
    return (
      <Sheet
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onClose();
        }}
      >
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-sm">
          <SheetHeader className="border-b px-4 py-3">
            <div className="flex items-center gap-2 pr-8">
              <PikaIcon
                icon={ChatIcon}
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <SheetTitle className="text-sm font-semibold">Comments</SheetTitle>
              {openThreads.length > 0 && (
                <Badge variant="secondary" className="font-mono text-[10px]">
                  {openThreads.length} open
                </Badge>
              )}
            </div>
            <SheetDescription className="sr-only">
              View, add, reply to, and resolve comments saved inside this note.
            </SheetDescription>
          </SheetHeader>
          {panelBody}
        </SheetContent>
      </Sheet>
    );
  }

  // Desktop: docked calm right sidebar
  if (!open) return null;

  return (
    <aside
      aria-label="Page comments"
      className="flex w-84 shrink-0 flex-col border-l border-border bg-background"
    >
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <PikaIcon icon={ChatIcon} className="size-4 text-muted-foreground" aria-hidden="true" />
          <h2 className="truncate text-[13px] font-semibold text-foreground">Comments</h2>
          {openThreads.length > 0 && (
            <Badge variant="secondary" className="font-mono text-[10px]">
              {openThreads.length}
            </Badge>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Close comments"
          onClick={onClose}
        >
          <PikaIcon icon={MultipleCrossCancelIcon} aria-hidden="true" />
        </Button>
      </div>
      <Separator />
      {panelBody}
    </aside>
  );
}
