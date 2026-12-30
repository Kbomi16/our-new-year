import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { site, siteUrl } from "../lib/site";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: site.title,
  description: site.description,
  openGraph: {
    title: site.title, description: site.description, siteName: site.name, url: "/", locale: "ko_KR", type: "website",
  },
  twitter: { card: "summary_large_image", title: site.title, description: site.description },
  appleWebApp: { capable: true, title: site.name, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#05081a",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
