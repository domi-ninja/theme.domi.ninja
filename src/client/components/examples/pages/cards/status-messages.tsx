"use client";

import { useId } from "react";

import { Alert } from "@/client/components/customizable/alert";
import { Button } from "@/client/components/customizable/button";
import { Card, CardTitle } from "@/client/components/customizable/card";
import { usePreviewControl } from "@/client/lib/workspace-state";

import { CircleCheck, Info, TriangleAlert } from "lucide-react";

const examples = [
  {
    variant: "success",
    label: "Success",
    message: "Changes saved.",
    icon: CircleCheck,
  },
  {
    variant: "warning",
    label: "Warning",
    message: "Storage is almost full.",
    icon: TriangleAlert,
  },
  {
    variant: "info",
    label: "Info",
    message: "An update is available.",
    icon: Info,
  },
] as const;

function StatusRow({
  variant,
  label,
  message,
  icon: Icon,
}: (typeof examples)[number]) {
  const id = useId();
  const [visibility, setVisibility] = usePreviewControl(
    "status-" + variant,
    "shown",
  );
  const shown = visibility === "shown";
  return (
    <>
      <Button
        className="col-start-1"
        size="sm"
        variant={variant}
        aria-controls={id}
        aria-expanded={shown}
        onClick={() => setVisibility(shown ? "hidden" : "shown")}
      >
        {label}
      </Button>
      <div id={id} hidden={!shown}>
        <Alert
          role="group"
          aria-label={label}
          variant={variant}
          className="rounded-md px-2.5 py-2"
        >
          <p className="flex items-center gap-2 text-sm leading-tight">
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {message}
          </p>
        </Alert>
      </div>
    </>
  );
}

export function StatusMessages() {
  return (
    <Card className="p-4">
      <CardTitle className="mb-3 text-lg">Status messages</CardTitle>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
        {examples.map((example) => (
          <StatusRow key={example.variant} {...example} />
        ))}
      </div>
    </Card>
  );
}
