import { Suspense } from "react";
import { type Metadata } from "next";

import { ThemePage } from "@/client/components/theme-page";
import { ThemeWorkspace } from "@/client/components/theme-workspace";
import { VSCodeThemes } from "@/client/components/vscode-themes";

export const metadata: Metadata = {
  alternates: {
    canonical: "https://theme.domi.ninja",
  },
};

const Page = () => {
  return (
    <ThemeWorkspace
      preview={
        <ThemePage>
          <Suspense>
            <VSCodeThemes />
          </Suspense>
        </ThemePage>
      }
    />
  );
};

export default Page;
