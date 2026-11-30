import "@/client/styles/globals.css";

import { type Metadata } from "next";
import { connection } from "next/server";

import { ClientProviders } from "@/client/components/client-providers";
import { ReloadOnDeploy } from "@/client/components/reload-on-deploy";
import { ThemeProvider } from "@/client/components/theme-provider";
import { getBuildVersion } from "@/server/build-version";
import { TRPCReactProvider } from "@/trpc/react";

import { GeistSans } from "geist/font/sans";

const title = "Themes for shadcn/ui";
const description =
  "Customize and preview themes for shadcn/ui and copy them into your project.";

const ogImage = "/_static/og.png";

export const metadata: Metadata = {
  title,
  description,
  metadataBase: new URL("https://theme.domi.ninja"),
  openGraph: {
    type: "website",
    title,
    description,
    images: {
      url: ogImage,
      alt: title,
      width: 1200,
      height: 630,
      type: "website",
    },
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: {
      url: ogImage,
      alt: title,
      width: 1200,
      height: 630,
      type: "website",
    },
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const version = await getBuildVersion();

  return (
    <html
      lang="en"
      className={`${GeistSans.className} dark`}
      suppressHydrationWarning
    >
      <head />
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <body className="flex min-h-screen flex-col overflow-hidden overflow-y-auto scrollbar-thin scrollbar-track-background scrollbar-thumb-accent">
          <ReloadOnDeploy version={version} />
          <TRPCReactProvider>
            <ClientProviders>{children}</ClientProviders>
          </TRPCReactProvider>
        </body>
      </ThemeProvider>
    </html>
  );
}
