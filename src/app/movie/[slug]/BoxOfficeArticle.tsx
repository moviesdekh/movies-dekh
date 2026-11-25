
"use client";

import { useState } from "react";

type Article = {
  headline_hi?: string | null;
  headline_en?: string | null;
  headline?: string | null;
  article_content_hi?: string | null;
  article_content_en?: string | null;
  article_content?: string | null;
  content?: string | null;
  release_year?: string | number | null;
};

type Props = {
  article: Article;
  movieTitle: string;
};

export default function BoxOfficeArticle({
  article,
  movieTitle,
}: Props) {
  const [language, setLanguage] = useState<"hi" | "en">("hi");

  const hindiHeadline =
    article.headline_hi ||
    article.headline_en ||
    article.headline ||
    movieTitle;

  const englishHeadline =
    article.headline_en ||
    article.headline ||
    article.headline_hi ||
    movieTitle;

  const hindiContent =
    article.article_content_hi ||
    article.article_content_en ||
    article.article_content ||
    article.content ||
    "";

  const englishContent =
    article.article_content_en ||
    article.article_content ||
    article.content ||
    article.article_content_hi ||
    "";

  const headline = language === "hi" ? hindiHeadline : englishHeadline;
  const content = language === "hi" ? hindiContent : englishContent;

  return (
    <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-6">
      <div className="mb-6">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.3em] text-red-500">
          MOVIES DEKH EXCLUSIVE REPORT
        </p>

        <h2 className="border-l-4 border-red-600 pl-4 text-xl font-black uppercase tracking-wide sm:text-2xl">
          Box Office Article
        </h2>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#121212]">
        <div className="border-b border-white/10 bg-gradient-to-r from-[#260909] to-[#111] p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-red-500">
              BOX OFFICE REPORT
            </p>

            <div className="flex rounded-lg border border-white/10 bg-black/50 p-1">
              <button
                type="button"
                onClick={() => setLanguage("hi")}
                className={`rounded-md px-4 py-2 text-xs font-bold transition ${
                  language === "hi"
                    ? "bg-red-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                हिंदी
              </button>

              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`rounded-md px-4 py-2 text-xs font-bold transition ${
                  language === "en"
                    ? "bg-red-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                English
              </button>
            </div>
          </div>

          <h3 className="text-2xl font-black leading-tight text-white sm:text-3xl">
            {headline}
          </h3>

          <p className="mt-3 text-xs text-gray-500">
            {article.release_year || ""}
            {article.release_year ? " · " : ""}
            MOVIES DEKH
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {content ? (
            <p className="whitespace-pre-line text-sm leading-8 text-gray-300 sm:text-base">
              {content}
            </p>
          ) : (
            <p className="text-sm text-gray-500">
              Article content will be added soon.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
