import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Feza Vote | Student Elections",
  description: "A secure, simple and accessible voting experience for the Feza School community."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
