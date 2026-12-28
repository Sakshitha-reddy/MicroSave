import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MicroSave | Digital Micro-Savings & Financial Literacy Coach",
  description:
    "Track daily savings in ₹, reach your household goals, build steady habits, and learn practical money skills with MicroSave.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
