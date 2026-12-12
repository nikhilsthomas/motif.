import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { AppShell } from "@/components/motif/app-shell";
import { Toaster } from "@/components/ui/sonner";

const sans = Inter({ variable: "--font-sans", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: "MOTIF — Save it. MOTIF makes it happen.", template: "%s · MOTIF" },
  description:
    "Turn the travel and food videos you save into structured inspiration and personalised itineraries.",
  applicationName: "MOTIF",
};

export const viewport: Viewport = {
  themeColor: "#f6f2ec",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body className="antialiased">
        <ConvexClientProvider>
          <AppShell>{children}</AppShell>
          <Toaster position="top-center" />
        </ConvexClientProvider>
      </body>
    </html>
  );
}
