import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "My Report - Field Service Tracker",
  description: "Track and send your monthly field service reports to your Group Overseer with ease.",
  icons: {
    icon: '/my_report_logo_1778425308183.png',
  }
};

import { AppProvider } from "@/context/AppContext";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppProvider>
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
