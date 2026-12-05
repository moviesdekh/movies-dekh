import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Box Office Collection & Reports",
  description:
    "Explore Indian and worldwide box office collections, movie budgets, verdicts, daily earnings and detailed box office reports on MOVIES DEKH.",
  alternates: {
    canonical: "https://www.moviesdekh.com/box-office",
  },
  openGraph: {
    type: "website",
    url: "https://www.moviesdekh.com/box-office",
    title: "Box Office Collection & Reports | MOVIES DEKH",
    description:
      "Explore movie box office collections, budgets, verdicts and daily earnings on MOVIES DEKH.",
  },
};

export default function BoxOfficeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}