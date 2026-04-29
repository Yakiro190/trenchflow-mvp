import type { Metadata } from "next";
import "@solana/wallet-adapter-react-ui/styles.css";
import "./globals.css";
import { AppWalletProvider } from "@/components/wallet-provider";

export const metadata: Metadata = {
  title: "TrenchFlow",
  description: "The signal-to-execution layer for Solana trench traders."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-trench-bg text-zinc-100 antialiased">
        <AppWalletProvider>{children}</AppWalletProvider>
      </body>
    </html>
  );
}
