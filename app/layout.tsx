
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "COCO. — Photography",
  description:
    "A personal photography portfolio exploring people, light and human moments.",
  // Reserves the rights on text and data mining (EU directive 2019/790, art. 4)
  other: { "tdm-reservation": "1" },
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
