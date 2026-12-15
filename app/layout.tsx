import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NoteBooks — Open platform for dimensional notes",
  description:
    "NoteBooks is an open platform for writing, calculating, and publishing dimensional study notes. News, release notes, and sponsorship.",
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
