// Big shoutout to https://x.com/shadcn/ for creating this component or is the inspiration for this component

"use client";

import { useRef } from "react";

import { Button } from "@/client/components/customizable/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/client/components/customizable/card";
import { Input } from "@/client/components/customizable/input";
import { Label } from "@/client/components/customizable/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/client/components/customizable/tabs";
import { previewAtom } from "@/client/lib/preview-state";

import { useAtom } from "jotai";

export function TabsDemo() {
  const usernameInput = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useAtom(previewAtom);
  const { username } = preview;
  const invalidUsername = !/^@?[a-zA-Z0-9_]+$/.test(username);
  return (
    <Tabs
      value={preview.accountTab}
      onValueChange={(value) =>
        setPreview((p) => ({ ...p, accountTab: value }))
      }
      className="w-[400px]"
    >
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="password">Password</TabsTrigger>
      </TabsList>
      <TabsContent value="account">
        <Card>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (invalidUsername) usernameInput.current?.focus();
            }}
          >
            <CardHeader>
              <CardTitle>Account</CardTitle>
              <CardDescription>
                Make changes to your account here. Click save when you&apos;re
                done.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              <div className="grid gap-1">
                <Label htmlFor="name-tabs">Name</Label>
                <Input
                  id="name-tabs"
                  value={preview.name}
                  onChange={(e) =>
                    setPreview({ ...preview, name: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="username">Username</Label>
                <Input
                  ref={usernameInput}
                  id="username"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(event) =>
                    setPreview({ ...preview, username: event.target.value })
                  }
                  aria-invalid={invalidUsername}
                  aria-describedby={
                    invalidUsername ? "username-error" : undefined
                  }
                  className="aria-[invalid=true]:border-destructive"
                />
                {invalidUsername && (
                  <p
                    id="username-error"
                    className="text-sm text-destructive-foreground"
                  >
                    Invalid username. Use letters, numbers, or underscores, with
                    an optional @ at the start.
                  </p>
                )}
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit">Save changes</Button>
            </CardFooter>
          </form>
        </Card>
      </TabsContent>
      <TabsContent value="password">
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>
              Change your password here. After saving, you&apos;ll be logged
              out.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <div className="grid gap-1">
              <Label htmlFor="current">Current password</Label>
              <Input id="current" type="password" />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="new">New password</Label>
              <Input id="new" type="password" />
            </div>
          </CardContent>
          <CardFooter>
            <Button>Save password</Button>
          </CardFooter>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
