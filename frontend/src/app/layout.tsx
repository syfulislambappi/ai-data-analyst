import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Import our new AuthProvider
import AuthProvider from "../components/providers/AuthProvider";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AI Data Analyst | Your Personal Data Scientist",
  description: "Upload your CSV or Excel files and let our AI instantly analyze, chart, and generate reports from your data.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} min-h-screen bg-slate-900 text-slate-100 antialiased selection:bg-brand-500 selection:text-white`}>
        {/* Wrap the entire app in the AuthProvider */}
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}