import { Button } from "@/client/components/customizable/button";
import { Card, CardTitle } from "@/client/components/customizable/card";

export function ButtonsDemo() {
  return (
    <Card className="p-4">
      <CardTitle className="mb-3 text-lg">Buttons</CardTitle>
      <div
        role="group"
        aria-label="Button variants"
        className="flex flex-wrap items-center gap-2"
      >
        <Button>Primary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="link">Link</Button>
      </div>
    </Card>
  );
}
