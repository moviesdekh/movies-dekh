
import type { Metadata } from "next";
import { Nosifer } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const nosifer = Nosifer({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-nosifer",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://moviesdekh.com"),

  title: {
    default: "MOVIES DEKH - Movies, Web Series & Box Office News",
    template: "%s | MOVIES DEKH",
  },

  description:
    "Discover the latest movies, web series, movie reviews, ratings, streaming platforms, box office collections and entertainment news on MOVIES DEKH.",

  applicationName: "MOVIES DEKH",

  keywords: [
    "MOVIES DEKH",
    "Latest Movies",
    "Movies Reviews",
    "Web Series",
    "OTT Movies",
    "Streaming Platforms",
    "Box Office Collection",
    "Box Office News",
    "Movie Ratings",
    "Upcoming Movies",
  ],

  authors: [{ name: "MOVIES DEKH" }],
  publisher: "MOVIES DEKH",

  alternates: {
    canonical: "/",
  },

  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://moviesdekh.com",
    siteName: "MOVIES DEKH",
    title: "MOVIES DEKH - Movies, Web Series & Box Office News",
    description:
      "Discover movies, web series, reviews, ratings, streaming platforms and the latest box office news.",
  },

  twitter: {
    card: "summary_large_image",
    title: "MOVIES DEKH - Movies, Web Series & Box Office News",
    description:
      "Discover movies, web series, reviews, ratings, streaming platforms and the latest box office news.",
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${nosifer.variable} min-h-screen bg-[#080d18] text-white`}
      >
        {children}
        <Analytics />
      </body>
    </html>
  );
}
