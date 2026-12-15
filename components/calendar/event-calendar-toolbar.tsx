"use client";

import type { CalendarController } from "@fullcalendar/react";
import { cn } from "cn";

import {
  EventCalendarNextIcon,
  EventCalendarPrevIcon,
} from "@/components/calendar/event-calendar-icons";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface EventCalendarToolbarProps {
  className?: string;
  controller: CalendarController;
  availableViews: string[];
  addButton?: {
    isPrimary?: boolean;
    text?: string;
    hint?: string;
    click?: (ev: React.MouseEvent<HTMLButtonElement>) => void;
  };
}

export function EventCalendarToolbar({
  className,
  controller,
  availableViews,
  addButton,
}: EventCalendarToolbarProps) {
  const buttons = controller.getButtonState();

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      <div className="flex shrink-0 items-center gap-2">
        {addButton && (
          <Button
            type="button"
            size="sm"
            onClick={addButton.click}
            aria-label={addButton.hint}
            className="h-8 rounded-lg bg-brand-purple px-3 text-xs font-medium text-brand-purple-foreground hover:bg-brand-purple/90"
          >
            {addButton.text}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          onClick={() => controller.today()}
          aria-label={buttons.today.hint}
          variant="outline"
          className="h-8 text-xs"
        >
          {buttons.today.text}
        </Button>
        <div className="flex items-center">
          <Button
            type="button"
            onClick={() => controller.prev()}
            disabled={buttons.prev.isDisabled}
            aria-label={buttons.prev.hint}
            variant="ghost"
            size="icon-sm"
          >
            <EventCalendarPrevIcon />
          </Button>
          <Button
            type="button"
            onClick={() => controller.next()}
            disabled={buttons.next.isDisabled}
            aria-label={buttons.next.hint}
            variant="ghost"
            size="icon-sm"
          >
            <EventCalendarNextIcon />
          </Button>
        </div>
        <div className="font-heading text-base font-semibold tracking-tight text-foreground sm:text-lg">
          {controller.view?.title}
        </div>
      </div>
      <Tabs
        value={controller.view?.type ?? availableViews[0]}
        onValueChange={(nextView) => {
          if (typeof nextView === "string") {
            controller.changeView(nextView);
          }
        }}
      >
        <TabsList>
          {availableViews.map((availableView) => (
            <TabsTrigger
              key={availableView}
              value={availableView}
              aria-label={buttons[availableView]?.hint}
              className="text-xs"
            >
              {buttons[availableView]?.text}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}
