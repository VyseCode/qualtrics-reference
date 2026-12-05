import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Qualtrics XM Reference",
  description: "A local, synthetic experience-management workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
