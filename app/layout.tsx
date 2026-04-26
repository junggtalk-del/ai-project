import type { Metadata } from "next";
import { Prompt } from "next/font/google";
import AppShell from "./components/app-shell";
import "./globals.css";

const prompt = Prompt({
  variable: "--font-prompt",
  subsets: ["latin", "thai"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "TaskFlow Dashboard",
  description: "Internal task tracking dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${prompt.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f7f8fc] text-slate-800">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
