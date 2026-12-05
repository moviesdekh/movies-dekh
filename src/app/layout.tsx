
import type { Metadata } from "next";
import { Montserrat, Nosifer } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import Script from "next/script";
import "./globals.css";
import NavigationProgress from "./NavigationProgress";

const montserrat = Montserrat({ weight: "800", subsets: ["latin"], variable: "--font-montserrat" });
const nosifer = Nosifer({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-nosifer",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.moviesdekh.com"),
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
    url: "https://www.moviesdekh.com",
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
        className={`${nosifer.variable} ${montserrat.variable} min-h-screen bg-[#080d18] text-white`}
      >
        <Script
          id="google-analytics-init"
          strategy="afterInteractive"
        >
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){window.dataLayer.push(arguments);}
            window.gtag = gtag;
            gtag('js', new Date());
            gtag('config', 'G-VVYKZJFG9C');
          `}
        </Script>

        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-VVYKZJFG9C"
          strategy="afterInteractive"
        />

        <NavigationProgress />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
