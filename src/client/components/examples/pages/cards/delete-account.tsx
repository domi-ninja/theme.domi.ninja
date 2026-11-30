"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/client/components/customizable/alert-dialog";
import { Button } from "@/client/components/customizable/button";
import {
  Card,
  CardDescription,
  CardTitle,
} from "@/client/components/customizable/card";

import { Trash2 } from "lucide-react";
import { toast } from "sonner";

export function DeleteAccount() {
  return (
    <Card className="grid justify-items-start gap-3 p-4">
      <div className="space-y-1">
        <CardTitle className="text-lg">Delete account</CardTitle>
        <CardDescription>
          Remove the demo account and its saved projects.
        </CardDescription>
      </div>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button size="sm" variant="destructive">
            <Trash2 aria-hidden="true" className="mr-2 size-4" />
            Delete account…
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg text-foreground">
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle>Delete this demo account?</AlertDialogTitle>
            <AlertDialogDescription>
              Its profile and saved projects will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => toast.success("Demo account deleted.")}
            >
              Delete account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
