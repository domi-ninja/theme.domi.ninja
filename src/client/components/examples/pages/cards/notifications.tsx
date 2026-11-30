"use client";

import { useId } from "react";

import { Button } from "@/client/components/customizable/button";
import { Card, CardTitle } from "@/client/components/customizable/card";
import { Switch } from "@/client/components/customizable/switch";
import { usePreviewControl } from "@/client/lib/workspace-state";

import { Bell } from "lucide-react";

const notifications = [
  { title: "Call confirmed", age: "1 hour ago" },
  { title: "New message from Olivia", age: "2 hours ago" },
];

export function Notifications() {
  const pushId = useId();
  const [push, setPush] = usePreviewControl(
    "notifications-notifications",
    "off",
  );
  const [read, setRead] = usePreviewControl("notifications-read", "unread");
  const unread = read === "unread";

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <CardTitle className="text-lg">Notifications</CardTitle>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setRead(unread ? "read" : "unread")}
        >
          {unread ? "Mark all as read" : "Mark all as unread"}
        </Button>
      </div>
      <ul
        className="my-2 grid gap-1.5"
        aria-label={unread ? "Unread notifications" : "Read notifications"}
      >
        {notifications.map(({ title, age }) => (
          <li key={title} className="flex items-baseline gap-2 text-sm">
            <span
              aria-hidden="true"
              className={
                unread
                  ? "size-1.5 shrink-0 self-center rounded-full bg-primary"
                  : "size-1.5 shrink-0"
              }
            />
            <span className="flex-1">{title}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {age}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2 border-t pt-2">
        <label htmlFor={pushId} className="flex items-center gap-2 text-sm">
          <Bell aria-hidden="true" className="size-4" /> Push notifications
        </label>
        <Switch
          id={pushId}
          checked={push === "on"}
          onCheckedChange={(on) => setPush(on ? "on" : "off")}
        />
      </div>
    </Card>
  );
}
