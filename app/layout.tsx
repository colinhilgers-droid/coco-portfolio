
import type { Metadata } from "next";
import "./globals.css";

const title = "COCO. — Photography";
const description =
  "A personal photography portfolio exploring people, light and human moments.";

// Main address of the site, given by Vercel (it follows a custom domain)
const address =
  process.env.VERCEL_PROJECT_PRODUCTION_URL || "coco-portfolio-ten.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${address}`),
  title,
  description,
  // Preview when the link is shared; the picture is app/opengraph-image.jpg
  openGraph: { title, description, siteName: "COCO.", type: "website", url: "/" },
  twitter: { card: "summary_large_image", title, description },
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
