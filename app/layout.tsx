import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StarPost — Send a little light on Stellar",
  description:
    "Connect Freighter, fund your Testnet wallet, and turn an XLM payment into a unique cosmic postcard.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: "StarPost — Send a little light on Stellar",
    description:
      "A creative Stellar Testnet dApp for sending XLM as a cosmic postcard.",
    type: "website",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "StarPost — Send a little light on Stellar",
    description:
      "A creative Stellar Testnet dApp for sending XLM as a cosmic postcard.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
