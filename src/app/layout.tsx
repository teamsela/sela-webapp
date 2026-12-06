import "@/styles/globals.css";
import "@/styles/data-tables-css.css";
import "@/styles/satoshi.css";

import { Analytics } from "@vercel/analytics/next"

import { ClerkProvider } from "@clerk/nextjs";

import { Metadata } from "next";

import { UserPreferencesProvider } from "@/components/Settings/UserPreferencesProvider";
import { HEBREW_FONT_BOOT_SCRIPT } from "@/lib/hebrewFont";

export const metadata: Metadata = {
  title: "Sign in | Sela Bible Poetry"
  // other metadata
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#ffc400"
        }
      }}>
      <html lang="en" suppressHydrationWarning>
        <head>
          <link rel="icon" href="/images/favicon.ico" sizes="any" />
          <script dangerouslySetInnerHTML={{ __html: HEBREW_FONT_BOOT_SCRIPT }} />
        </head>
        <body suppressHydrationWarning={true}>
          <UserPreferencesProvider>{children}</UserPreferencesProvider>
          <Analytics />
        </body>
      </html>
    </ClerkProvider>
  );
}
