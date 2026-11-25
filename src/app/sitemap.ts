
import type { MetadataRoute } from "next";
import { supabase } from "@/lib/supabase";

const BASE_URL = "https://moviesdekh.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${BASE_URL}/box-office`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const [movieResult, articleResult] = await Promise.all([
    supabase
      .from("movies")
      .select("slug, created_at")
      .not("slug", "is", null),

    supabase
      .from("box_office_articles")
      .select("slug, created_at")
      .eq("status", "PUBLISHED")
      .not("slug", "is", null),
  ]);

  if (movieResult.error) {
    console.error("Movie Sitemap Error:", movieResult.error.message);
  }

  if (articleResult.error) {
    console.error("Article Sitemap Error:", articleResult.error.message);
  }

  const moviePages: MetadataRoute.Sitemap = (
    movieResult.data || []
  )
    .filter((movie) => movie.slug)
    .map((movie) => ({
      url: `${BASE_URL}/movie/${encodeURIComponent(movie.slug)}`,
      lastModified: movie.created_at
        ? new Date(movie.created_at)
        : new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    }));

  const articlePages: MetadataRoute.Sitemap = (
    articleResult.data || []
  )
    .filter((article) => article.slug)
    .map((article) => ({
      url: `${BASE_URL}/box-office/${encodeURIComponent(article.slug)}`,
      lastModified: article.created_at
        ? new Date(article.created_at)
        : new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    }));

  return [
    ...staticPages,
    ...moviePages,
    ...articlePages,
  ];
}
