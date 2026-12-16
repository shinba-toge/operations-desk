import type { Metadata } from "next";
import "./globals.css";
import "./shop.css";
import "./intro.css";

export const metadata: Metadata = {
  title: "お店の在庫帳 | Operations Desk",
  description: "小さな雑貨店の在庫、発注、支払いをひとつに。一部だけ届いた荷物や、金額の違う請求への対応をサンプルで試せます。",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ja"><body>{children}</body></html>;
}
