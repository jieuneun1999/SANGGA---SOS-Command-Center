import type { Metadata } from "next";

import "maplibre-gl/dist/maplibre-gl.css";

import "./globals.css";

export const metadata: Metadata = {
  title: "ResQCity | Milestone 0 Map Feasibility",
  description:
    "ResQCity's Milestone 0 interactive Quezon City map feasibility view.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
