"use client";

import type * as React from "react";
import { type CalendarOptions, useCalendarController } from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import listPlugin from "@fullcalendar/react/list";
import multiMonthPlugin from "@fullcalendar/react/multimonth";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import { cn } from "cn";

import { EventCalendarCloseIcon } from "@/components/calendar/event-calendar-icons";
import { EventCalendarToolbar } from "@/components/calendar/event-calendar-toolbar";
import { EventCalendarViews } from "@/components/ui/event-calendar-views";

const plugins = [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin, multiMonthPlugin];

const defaultAvailableViews = [
  "dayGridMonth",
  "timeGridWeek",
  "timeGridDay",
  "listWeek",
  "multiMonthYear",
];

const navLinkDayClick = "timeGridDay";
const navLinkWeekClick = "timeGridWeek";

export interface EventCalendarProps extends Omit<
  CalendarOptions,
  "class" | "className" | "headerToolbar" | "footerToolbar"
> {
  className?: string;
  availableViews?: string[];
  addButton?: {
    isPrimary?: boolean;
    text?: string;
    hint?: string;
    click?: (ev: React.MouseEvent<HTMLButtonElement>) => void;
  };
}

export function EventCalendar({
  availableViews = defaultAvailableViews,
  addButton,
  className,
  height,
  contentHeight,
  direction,
  plugins: userPlugins = [],
  ...restOptions
}: EventCalendarProps) {
  const controller = useCalendarController();

  const hasBorderX = !(restOptions.borderlessX ?? restOptions.borderless);
  const hasBorderTop = !(restOptions.borderlessTop ?? restOptions.borderless);
  const hasBorderBottom = !(restOptions.borderlessBottom ?? restOptions.borderless);
  const isHeightAuto = height === "auto" || contentHeight === "auto";

  return (
    <div
      className={cn(
        "flex flex-col bg-card/80",
        hasBorderX && "border-x border-border/80",
        hasBorderTop && "border-t border-border/80",
        hasBorderBottom && "border-b border-border/80",
        hasBorderTop && hasBorderX && "rounded-t-xl",
        hasBorderBottom && hasBorderX && "rounded-b-xl",
        !isHeightAuto && "overflow-hidden",
        className,
      )}
      style={{ height }}
      dir={direction === "rtl" ? "rtl" : undefined}
    >
      <EventCalendarToolbar
        className="border-b border-border/60 p-3.5"
        controller={controller}
        availableViews={availableViews}
        addButton={addButton}
      />
      <div className="min-h-0 grow">
        <EventCalendarViews
          controller={controller}
          height={isHeightAuto ? "auto" : height !== undefined ? "100%" : contentHeight}
          initialView={availableViews[0]}
          navLinkDayClick={navLinkDayClick}
          navLinkWeekClick={navLinkWeekClick}
          plugins={[...plugins, ...userPlugins]}
          popoverCloseContent={() => <EventCalendarCloseIcon />}
          {...restOptions}
        />
      </div>
    </div>
  );
}
