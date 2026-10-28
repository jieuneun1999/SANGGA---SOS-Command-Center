import type { Metadata } from "next";

import "maplibre-gl/dist/maplibre-gl.css";

import { AppShell } from "@/components/app-shell";
import { OperationsProvider } from "@/components/operations-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: "SANGGA Command Center | Quezon City",
  description:
    "SANGGA Command Center, the Oracle-backed Quezon City operations command center.",
  icons: { icon: "/brand/sangga-mark.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <OperationsProvider>
          <AppShell>{children}</AppShell>
        </OperationsProvider>
      </body>
    </html>
  );
}
