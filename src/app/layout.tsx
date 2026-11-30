import "@/client/styles/globals.css";

import { type Metadata } from "next";

import { ClientProviders } from "@/client/components/client-providers";
import { ReloadOnDeploy } from "@/client/components/reload-on-deploy";
import { ThemeProvider } from "@/client/components/theme-provider";
import { auth } from "@/server/auth/auth";
import { getBuildVersion } from "@/server/build-version";
import { TRPCReactProvider } from "@/trpc/react";

import { GeistSans } from "geist/font/sans";
import { SessionProvider } from "next-auth/react";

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
  const session = await auth();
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
          <SessionProvider session={session}>
            <TRPCReactProvider>
              <ClientProviders>{children}</ClientProviders>
            </TRPCReactProvider>
          </SessionProvider>
        </body>
      </ThemeProvider>
    </html>
  );
}
