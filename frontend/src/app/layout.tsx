import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Providers from "./providers";
import Navbar from "@/components/Navbar";
import AuthGuard from "@/components/AuthGuard";
import ErrorBoundary from "@/components/ErrorBoundary";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "Neighborhood Library",
    template: "%s | Neighborhood Library",
  },
  description: "Manage books, members, and loans for your neighborhood library.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>📚</text></svg>",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>
          <AuthGuard>
            <Navbar />
            <main className="max-w-6xl mx-auto px-4 py-8">
              <ErrorBoundary>
                {children}
              </ErrorBoundary>
            </main>
          </AuthGuard>
        </Providers>
      </body>
    </html>
  );
}
