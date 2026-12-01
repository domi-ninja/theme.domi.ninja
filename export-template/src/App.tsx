import { useState } from "react";

import { PreviewExamples } from "@/components/demo/preview-examples";
import { Button } from "@/components/ui/button";

import { initialMode } from "./theme-mode";
import { Toaster } from "sonner";

export default function App() {
  const [mode, setMode] = useState(initialMode);

  function toggleMode() {
    const next = mode === "light" ? "dark" : "light";
    document.documentElement.classList.toggle("dark", next === "dark");
    setMode(next);
  }

  return (
    <main
      className="min-h-screen bg-background text-foreground"
      data-preview-mode={mode}
    >
      <div className="@container">
        <div className="p-4 lg:p-6">
          <PreviewExamples />
        </div>
      </div>
      <footer className="flex justify-end p-4 lg:p-6">
        <Button
          variant="outline"
          aria-pressed={mode === "dark"}
          onClick={toggleMode}
        >
          Dark mode
        </Button>
      </footer>
      <Toaster theme={mode} />
    </main>
  );
}
