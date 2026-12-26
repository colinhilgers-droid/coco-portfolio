
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "COCO. — Photography",
  description:
    "A personal photography portfolio exploring people, light and human moments.",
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
