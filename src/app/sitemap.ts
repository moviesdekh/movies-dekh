import type { MetadataRoute } from "next";
import { supabase } from "@/lib/supabase";

const BASE_URL = "https://www.moviesdekh.com";
const PAGE_SIZE = 1000;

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

  const moviePages: MetadataRoute.Sitemap = [];
  const articlePages: MetadataRoute.Sitemap = [];

  // Fetch all movies in batches to avoid Supabase's row limit.
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("movies")
      .select("slug, created_at")
      .not("slug", "is", null)
      .order("slug", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error("Movie Sitemap Error:", error.message);
      break;
    }

    const rows = data || [];

    moviePages.push(
      ...rows
        .filter((movie) => movie.slug)
        .map((movie) => ({
          url: `${BASE_URL}/movie/${encodeURIComponent(movie.slug)}`,
          lastModified: movie.created_at
            ? new Date(movie.created_at)
            : new Date(),
          changeFrequency: "weekly" as const,
          priority: 0.8,
        }))
    );

    if (rows.length < PAGE_SIZE) break;
  }

  // Fetch all published box office articles in batches.
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("box_office_articles")
      .select("slug, created_at")
      .eq("status", "PUBLISHED")
      .not("slug", "is", null)
      .order("slug", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error("Article Sitemap Error:", error.message);
      break;
    }

    const rows = data || [];

    articlePages.push(
      ...rows
        .filter((article) => article.slug)
        .map((article) => ({
          url: `${BASE_URL}/box-office/${encodeURIComponent(article.slug)}`,
          lastModified: article.created_at
            ? new Date(article.created_at)
            : new Date(),
          changeFrequency: "weekly" as const,
          priority: 0.9,
        }))
    );

    if (rows.length < PAGE_SIZE) break;
  }

  return [
    ...staticPages,
    ...moviePages,
    ...articlePages,
  ];
}