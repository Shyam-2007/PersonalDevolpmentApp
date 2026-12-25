import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Shell } from "@/components/shell/shell";
import { getUserId } from "@/lib/db/server";
import "../styles/theme.css";

const outfit = localFont({ src: "../styles/outfit.woff2", weight: "100 900", variable: "--font-outfit", display: "swap" });

export const metadata: Metadata = {
  title: "Personal Development App",
  description: "Private daily tracker",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#151616", viewportFit: "cover" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const userId = await getUserId();
  return (
    <html lang="en" className={outfit.variable}>
      <body className="font-sans">{userId ? <Shell>{children}</Shell> : children}</body>
    </html>
  );
}
