"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/client/components/customizable/card";
import { Label } from "@/client/components/customizable/label";
import { Switch } from "@/client/components/customizable/switch";
import { previewAtom } from "@/client/lib/workspace-state";

import { useAtom } from "jotai";

export function CookieSettings() {
  const [preview, setPreview] = useAtom(previewAtom);
  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <CardTitle>Cookie Settings</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 p-4 pt-0">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="functional">Functional cookies</Label>
          <Switch
            id="functional"
            checked={preview.functional}
            onCheckedChange={(functional) =>
              setPreview((p) => ({ ...p, functional }))
            }
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="performance">Performance cookies</Label>
          <Switch
            id="performance"
            checked={preview.performance}
            onCheckedChange={(performance) =>
              setPreview((p) => ({ ...p, performance }))
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
