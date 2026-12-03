
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import BoxOfficeArticle from "../../movie/[slug]/BoxOfficeArticle";

export const instant = false;

type Article = {
  id: number;
  movie_title: string;
  slug: string;
  article_type: string;
  headline: string | null;
  headline_hi: string | null;
  headline_en: string | null;
  thumbnail: string | null;
  industry: string | null;
  content: string | null;
  article_content: string | null;
  article_content_hi: string | null;
  article_content_en: string | null;
  india_collection: string | null;
  worldwide_collection: string | null;
  budget: string | null;
  verdict: string | null;
  status: string;
  release_year: string | number | null;
  created_at: string;
};

async function getArticle(slug: string): Promise<Article | null> {
  const { data, error } = await supabase
    .from("box_office_articles")
    .select("id, movie_title, slug, article_type, headline, headline_hi, headline_en, thumbnail, industry, content, article_content, article_content_hi, article_content_en, india_collection, worldwide_collection, budget, verdict, status, release_year, created_at")
    .eq("slug", slug)
    .eq("status", "PUBLISHED")
    .maybeSingle();

  if (error) {
    console.error("Box Office Article Error:", error.message);
    return null;
  }

  return data as Article | null;
}

function formatReportValue(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return "N/A";
  }

  return String(value).trim().replace(/\s+/g, " ") || "N/A";
}

function cleanDescription(value: string | null | undefined) {
  if (!value) return "";

  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);

  if (!article) {
    return {
      title: "Article Not Found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const title =
    article.headline_en ||
    article.headline ||
    article.headline_hi ||
    `${article.movie_title} Box Office Collection`;

  const description =
    cleanDescription(
      article.article_content_en ||
        article.article_content ||
        article.content ||
        article.article_content_hi
    ) ||
    `${article.movie_title} Box Office Report. Read India collection, worldwide collection, budget and verdict on MOVIES DEKH.`;

  const canonicalUrl = `https://www.moviesdekh.com/box-office/${encodeURIComponent(
    article.slug
  )}`;

  return {
    title: `${title} - Box Office Report`,
    description,

    alternates: {
      canonical: canonicalUrl,
    },

    keywords: [
      article.movie_title,
      "Box Office Collection",
      "India Box Office Collection",
      "Worldwide Box Office Collection",
      "Movie Box Office Report",
      "MOVIES DEKH",
    ],

    openGraph: {
      type: "article",
      url: canonicalUrl,
      siteName: "MOVIES DEKH",
      title: `${title} - MOVIES DEKH`,
      description,
      images: article.thumbnail
        ? [
            {
              url: article.thumbnail,
              alt: `${article.movie_title} Box Office Report`,
            },
          ]
        : [],
    },

    twitter: {
      card: "summary_large_image",
      title: `${title} - MOVIES DEKH`,
      description,
      images: article.thumbnail ? [article.thumbnail] : [],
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
}

export default async function BoxOfficeArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticle(slug);

  if (!article) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <header className="mb-8 flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <Link
            href="/"
            className="movie-logo whitespace-nowrap text-2xl text-red-600 sm:text-3xl"
          >
            MOVIES <span className="text-white">DEKH</span>
          </Link>

          <Link
            href="/box-office"
            className="rounded-full border border-white/15 px-5 py-2.5 text-xs font-bold text-zinc-300 transition hover:border-red-600 hover:text-white"
          >
            ← BOX OFFICE
          </Link>
        </header>

        <section className="mx-auto max-w-5xl">
          <div className="mb-8 overflow-hidden rounded-2xl border border-white/10 bg-[#121212]">
            {article.thumbnail && (
              <div className="max-h-[480px] overflow-hidden bg-black">
                <img loading="lazy" decoding="async"
                  src={article.thumbnail}
                  alt={
                    article.headline ||
                    article.headline_hi ||
                    article.movie_title
                  }
                  className="max-h-[480px] w-full object-contain"
                />
              </div>
            )}

            <div className="p-6 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[3px] text-red-500">
                MOVIES DEKH EXCLUSIVE REPORT
              </p>

              <h1 className="mt-4 text-2xl font-black leading-tight sm:text-4xl">
                {article.headline_hi || article.headline_en || article.headline || article.movie_title}
              </h1>

              <p className="mt-4 text-sm text-zinc-500">
                {article.movie_title}
                {article.release_year
                  ? ` • ${article.release_year}`
                  : ""}
                {article.industry
                  ? ` • ${article.industry}`
                  : ""}
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <p className="text-[10px] font-bold uppercase text-zinc-500">
                    India Collection
                  </p>
                  <p className="mt-2 text-sm font-bold text-white">
                    {formatReportValue(article.india_collection)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <p className="text-[10px] font-bold uppercase text-zinc-500">
                    Worldwide
                  </p>
                  <p className="mt-2 text-sm font-bold text-white">
                    {formatReportValue(article.worldwide_collection)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <p className="text-[10px] font-bold uppercase text-zinc-500">
                    Budget
                  </p>
                  <p className="mt-2 text-sm font-bold text-white">
                    {formatReportValue(article.budget)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <p className="text-[10px] font-bold uppercase text-zinc-500">
                    Verdict
                  </p>
                  <p className="mt-2 text-sm font-bold text-red-400">
                    {article.verdict || "Awaited"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <BoxOfficeArticle
            article={article}
            movieTitle={article.movie_title}
          />

          <div className="mt-10 border-t border-white/10 py-8 text-center">
            <Link
              href="/box-office"
              className="inline-flex rounded-full bg-red-600 px-7 py-3 text-xs font-black tracking-wider transition hover:bg-red-700"
            >
              EXPLORE MORE BOX OFFICE REPORTS
            </Link>
          </div>
        </section>

        <footer className="border-t border-white/10 py-8 text-center">
          <Link href="/" className="movie-logo text-xl text-red-600">
            MOVIES <span className="text-white">DEKH</span>
          </Link>

          <p className="mt-3 text-xs text-zinc-600">
            Box Office Collections • Movie Reports • Cinema News
          </p>
        </footer>
      </div>
    </main>
  );
}
