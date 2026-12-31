import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PatchScope Dashboard",
  description: "Understand code changes, dependencies, and risk."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}