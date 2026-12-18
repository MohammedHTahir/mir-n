import { ClerkProvider } from "@clerk/nextjs";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import type { Metadata } from "next";
import Provider from "./provider";
import { isClerkConfigured } from "@/lib/clerk-config";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MIR-N | Map, Interrogate, Reproduce & Neutralize Security Risks",
  description:
    "MIR-N (Map · Interrogate · Reproduce · Neutralize) — AI + real Browserbase cloud browser verification to prove business-logic and auth vulnerabilities with zero false positives.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://mir-n.com"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkEnabled = isClerkConfigured();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body style={{ margin: 0, padding: 0 }}>
        {clerkEnabled ? (
          <ClerkProvider>
            <Provider>{children}</Provider>
          </ClerkProvider>
        ) : (
          <Provider>{children}</Provider>
        )}
      </body>
    </html>
  );
}
