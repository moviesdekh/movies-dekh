
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MOVIES DEKH",
  description: "Watch and explore movies on Movies Dekh",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Nosifer&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#080808] text-white">
        {children}
      </body>
    </html>
  );
}
