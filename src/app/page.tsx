
"use client";

import {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
  type ImgHTMLAttributes,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Movie = {
  id: string | number;
  title: string;
  slug: string;
  year?: string | number | null;
  category?: string | null;
  content_type?: string | null;
  poster?: string | null;
  rating?: string | number | null;
  platforms?: string[];
  genre?: string | null;
  language?: string | null;
  release_date?: string | null;
  created_at?: string | null;
  trailer_url?: string | null;
};

const PAGE_SIZE = 1000;
const WATCHLIST_KEY = "movies-dekh-watchlist";
const WATCHLIST_EVENT = "movies-dekh-watchlist-change";
const platforms = ["Netflix", "Prime Video", "JioHotstar", "ZEE5", "SonyLIV"];

const columns = "id,title,slug,year,category,content_type,poster,rating,platforms,genre,language,release_date,created_at,trailer_url";

const rowStyle =
  "flex gap-3 overflow-x-auto scroll-smooth pb-4 sm:gap-4 sm:pb-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";

function getToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

function isWebSeries(movie: Movie) {
  const type = (movie.content_type || "").toUpperCase().trim();
  const category = (movie.category || "").toUpperCase().trim();

  return (
    ["TV_SHOW", "WEB_SERIES", "TV SHOW", "TV SERIES"].includes(type) ||
    ["TV SHOW", "TV SHOWS", "TV SERIES", "WEB SERIES", "SERIES"].includes(category)
  );
}

function ratingNumber(value?: string | number | null) {
  const number = Number.parseFloat(String(value ?? "").replace(",", "."));

  if (!Number.isFinite(number) || number <= 0 || number > 10) {
    return 0;
  }

  return number;
}

function formatRating(value?: string | number | null) {
  const rating = ratingNumber(value);
  return rating > 0 ? rating.toFixed(1) : null;
}

function sortByRating(a: Movie, b: Movie) {
  return ratingNumber(b.rating) - ratingNumber(a.rating);
}

// Stable daily shuffle: same category stays consistent all day in India,
// then receives a new order on the next Indian calendar day.
function dailyMovieScore(movie: Movie, day: string, category: string) {
  const value = `${day}|${category}|${movie.id}`;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function dailyRotate(items: Movie[], day: string, category: string) {
  return [...items].sort((a, b) => {
    const scoreDifference = dailyMovieScore(a, day, category) - dailyMovieScore(b, day, category);
    return scoreDifference || String(a.id).localeCompare(String(b.id));
  });
}

function movieSearchText(movie: Movie) {
  return `${movie.title || ""} ${movie.genre || ""} ${movie.category || ""} ${movie.content_type || ""}`.toLowerCase();
}

function normalizeGenre(value: string) {
  return value
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function genreTokens(movie: Movie) {
  return (movie.genre || "")
    .split(/[,;|\/]/)
    .map(normalizeGenre)
    .filter(Boolean);
}

function hasAnyTerm(movie: Movie, terms: string[]) {
  const genres = genreTokens(movie);
  const wanted = terms.map(normalizeGenre);
  return genres.some((genre) => wanted.includes(genre));
}

function isFreeToWatch(movie: Movie) {
  return (movie.platforms || []).some((platform) =>
    /free|youtube|mx player|amazon mini ?tv|jiocinema|tubi|plex|pluto tv/i.test(platform)
  );
}

function formatDate(date?: string | null) {
  if (!date) return "Date unavailable";
  const parsed = new Date(date + "T00:00:00");
  if (Number.isNaN(parsed.getTime())) return "Date unavailable";

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getLanguageName(language: string) {
  const code = language.trim().toLowerCase();
  const names: Record<string, string> = {
    en: "English",
    zh: "Chinese",
    cd: "Chinese",
    fr: "French",
    hi: "Hindi",
    ni: "Hindi",
    ko: "Korean",
    ta: "Tamil",
    te: "Telugu",
    ml: "Malayalam",
    kn: "Kannada",
    ja: "Japanese",
    es: "Spanish",
    ar: "Arabic",
    bn: "Bengali",
    mr: "Marathi",
    pa: "Punjabi",
  };
  return names[code] || language;
}

function getYouTubeVideoId(url?: string | null) {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      return parsed.pathname.split("/").filter(Boolean)[0] || null;
    }

    if (host.includes("youtube.com")) {
      if (parsed.pathname === "/watch") return parsed.searchParams.get("v");
      if (parsed.pathname.startsWith("/embed/")) return parsed.pathname.split("/")[2];
      if (parsed.pathname.startsWith("/shorts/")) return parsed.pathname.split("/")[2];
    }
  } catch {
    return null;
  }

  return null;
}

function readWatchlist(): string[] {
  try {
    const saved = localStorage.getItem(WATCHLIST_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function PosterImage({
  className = "",
  alt,
  onLoad,
  onError,
  loading = "lazy",
  fetchPriority = "auto",
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      {...props}
      alt={alt || ""}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      onLoad={onLoad}
      onError={onError}
      className={className}
      style={{ backgroundColor: "#1b1b1b", ...props.style }}
    />
  );
}function BrandLogo({ onHomeClick }: { onHomeClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onHomeClick}
      className="movie-logo shrink-0 whitespace-nowrap text-2xl text-red-600 sm:text-3xl"
    >
      MOVIES <span className="text-white">DEKH</span>
    </Link>
  );
}

function ScrollArrows({ targetId }: { targetId: string }) {
  function scroll(direction: "left" | "right") {
    document.getElementById(targetId)?.scrollBy({
      left: direction === "right" ? 450 : -450,
      behavior: "smooth",
    });
  }

  function startAutoScroll(event: MouseEvent<HTMLButtonElement>, direction: "left" | "right") {
    const button = event.currentTarget;
    const element = document.getElementById(targetId);
    if (!element) return;

    const timer = window.setInterval(() => {
      element.scrollBy({ left: direction === "right" ? 5 : -5, behavior: "auto" });
    }, 16);

    button.dataset.scrollTimer = String(timer);
  }

  function stopAutoScroll(event: MouseEvent<HTMLButtonElement>) {
    const button = event.currentTarget;
    if (button.dataset.scrollTimer) {
      window.clearInterval(Number(button.dataset.scrollTimer));
      delete button.dataset.scrollTimer;
    }
  }

  return (
    <div className="flex shrink-0 gap-2">
      {(["left", "right"] as const).map((direction) => (
        <button
          key={direction}
          type="button"
          onClick={() => scroll(direction)}
          onMouseEnter={(event) => startAutoScroll(event, direction)}
          onMouseLeave={stopAutoScroll}
          aria-label={direction === "left" ? "Scroll left" : "Scroll right"}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#181818] text-xl font-bold text-white shadow-lg transition-all duration-200 hover:scale-110 hover:border-red-600 hover:bg-red-600"
        >
          {direction === "left" ? "‹" : "›"}
        </button>
      ))}
    </div>
  );
}

function SectionHeading({
  title,
  accent,
  subtitle,
  id,
}: {
  title: string;
  accent: string;
  subtitle?: string;
  id?: string;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-3 border-l-2 border-red-600 pl-4">
      <div>
        {subtitle && (
          <p className="mb-1 text-[7px] font-bold uppercase tracking-[1.5px] text-red-500 sm:text-[9px] sm:tracking-[3px]">
            {subtitle}
          </p>
        )}
        <h2 className="text-[13px] font-black uppercase tracking-tight sm:text-2xl">
          {title} <span className="text-red-500">{accent}</span>
        </h2>
      </div>
      {id && <ScrollArrows targetId={id} />}
    </div>
  );
}
function MovieCard({ movie, priority = false }: { movie: Movie; priority?: boolean }) {
  const [saved, setSaved] = useState(false);
  const [preview, setPreview] = useState(false);
  const videoId = getYouTubeVideoId(movie.trailer_url);

  useEffect(() => {
    function sync() {
      setSaved(readWatchlist().includes(String(movie.id)));
    }
    sync();
    window.addEventListener(WATCHLIST_EVENT, sync);
    return () => window.removeEventListener(WATCHLIST_EVENT, sync);
  }, [movie.id]);

  function toggleWatchlist(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    const current = readWatchlist();
    const id = String(movie.id);
    const updated = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];

    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(updated));
    setSaved(updated.includes(id));
    window.dispatchEvent(new Event(WATCHLIST_EVENT));
  }

  return (
    <article
      className="group w-[118px] shrink-0 sm:w-[170px] md:w-[190px]"
      onMouseEnter={() => setPreview(true)}
      onMouseLeave={() => setPreview(false)}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-white/[0.09] bg-[#151515] shadow-[0_12px_35px_rgba(0,0,0,0.45)] transition duration-300 group-hover:border-red-600/50 group-hover:shadow-[0_18px_45px_rgba(220,20,40,0.15)]">
        <Link href={`/movie/${movie.slug}`} className="absolute inset-0">
          {movie.poster ? (
            <PosterImage
              src={movie.poster}
              alt={movie.title}
              loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"}
              decoding="async"
              className={`h-full w-full object-cover group-hover:scale-110 ${preview && videoId ? "opacity-0" : ""}`}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-3 text-center text-xs text-gray-500">
              {movie.title}
            </div>
          )}

          {preview && videoId && (
            <iframe
              src={`https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&controls=0&loop=1&playlist=${videoId}`}
              title={`${movie.title} trailer`}
              allow="autoplay; encrypted-media"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/10" />

          {formatRating(movie.rating) && (
            <span className="absolute right-2 top-2 rounded bg-black/80 px-2 py-1 text-[10px] font-bold text-yellow-400">
              ★ {formatRating(movie.rating)}
            </span>
          )}
        </Link>

        <button
          type="button"
          onClick={toggleWatchlist}
          aria-label={saved ? "Remove from watchlist" : "Add to watchlist"}
          title={saved ? "Remove from watchlist" : "Add to watchlist"}
          className={`absolute bottom-2 left-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border shadow-lg backdrop-blur-md transition-all duration-200 hover:scale-110 ${
            saved
              ? "border-red-500 bg-red-600 text-white"
              : "border-white/30 bg-black/75 text-white hover:border-red-500 hover:bg-red-600"
          }`}
        >
          <svg viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
            <path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-4-6 4V4.75Z" />
          </svg>
        </button>
      </div>

      <Link href={`/movie/${movie.slug}`}>
        <h3 className="mt-2 truncate text-[11px] font-extrabold group-hover:text-red-500 sm:mt-3 sm:text-sm">
          {movie.title}
        </h3>
        <p className="mt-1 truncate text-[10px] text-gray-500">
          {movie.year || "Year unavailable"}{movie.genre ? ` • ${movie.genre}` : ""}
        </p>
      </Link>
    </article>
  );
}

function WideCard({ movie }: { movie: Movie }) {
  return (
    <Link href={`/movie/${movie.slug}`} className="group w-[240px] shrink-0 sm:w-[280px] md:w-[320px]">
      <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/[0.09] bg-[#111] shadow-xl transition group-hover:border-red-600/40">
        {movie.poster && (
          <PosterImage
            src={movie.poster}
            alt={movie.title}
            loading="lazy" fetchPriority="auto"
            decoding="async"
            className="h-full w-full object-contain group-hover:scale-[1.03]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent" />
        <div className="absolute bottom-3 left-3 right-3">
          <p className="truncate text-sm font-black">{movie.title}</p>
          <p className="mt-1 text-[10px] text-gray-300">
            {movie.year || ""}{formatRating(movie.rating) ? ` • ★ ${formatRating(movie.rating)}` : ""}
          </p>
        </div>
      </div>
    </Link>
  );
}

function MovieRow({
  title,
  accent,
  subtitle,
  movies,
  id,
  loading = false,
  priorityCount = 4,
}: {
  title: string;
  accent: string;
  subtitle?: string;
  movies: Movie[];
  id: string;
  loading?: boolean;
  priorityCount?: number;
}) {
  if (!loading && !movies.length) return null;

  return (
    <section className="mb-9 sm:mb-16">
      <SectionHeading title={title} accent={accent} subtitle={subtitle} id={id} />

      {loading ? (
        <div aria-hidden="true" className={rowStyle}>
          {Array.from({ length: 7 }).map((_, index) => (
            <div
              key={index}
              className="w-[118px] shrink-0 sm:w-[170px] md:w-[190px]"
            >
              <div className="aspect-[2/3] skeleton-shimmer overflow-hidden rounded-xl border border-white/[0.06] bg-gradient-to-br from-[#202020] via-[#151515] to-[#202020]" />
              <div className="mt-3 h-3 w-4/5 skeleton-shimmer rounded bg-white/10" />
              <div className="mt-2 h-2 w-2/5 skeleton-shimmer rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      ) : (
        <div id={id} className={rowStyle}>
          {movies.map((movie, index) => (
            <MovieCard key={movie.id} movie={movie} priority={index < priorityCount} />
          ))}
        </div>
      )}
    </section>
  );
}
function TopFiveSection({ items, label }: { items: Movie[]; label: string }) {
  const uniqueItems = Array.from(
    new Map(items.map((movie) => [String(movie.id), movie])).values()
  ).slice(0, 5);

  if (!uniqueItems.length) return null;

  const scrollId = `top-five-${label.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <section className="mb-9 sm:mb-16">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <h2 className="shrink-0 text-3xl font-black uppercase sm:text-5xl">
            TOP <span className="text-red-600">5</span>
          </h2>
          <div className="border-l border-white/20 pl-4 text-[9px] font-black uppercase leading-5 tracking-[3px] text-gray-400">
            {label}
            <br />
            MOVIES DEKH
            <p className="text-yellow-500">HIGHEST RATED</p>
          </div>
        </div>
        <ScrollArrows targetId={scrollId} />
      </div>

      <div id={scrollId} className="flex gap-3 overflow-x-auto scroll-smooth pb-4 sm:gap-5 [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-white/10 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-red-600 sm:pb-5">
        {uniqueItems.map((movie, index) => (
          <Link href={`/movie/${movie.slug}`} key={String(movie.id)} className="group relative flex w-[145px] shrink-0 items-end sm:w-[190px] md:w-[220px]">
            <span className="absolute -left-1 bottom-0 text-[105px] font-black leading-[0.8] text-transparent [-webkit-text-stroke:1px_#a91e32] sm:text-[140px]">
              {index + 1}
            </span>
            <div className="relative z-10 ml-9 w-full sm:ml-12">
              <div className="aspect-[2/3] overflow-hidden rounded-md bg-[#191919]">
                {movie.poster && (
                  <PosterImage src={movie.poster} alt={movie.title} loading="lazy" decoding="async" className="h-full w-full object-cover group-hover:scale-110" />
                )}
              </div>
              <h3 className="mt-2 truncate text-xs font-bold">{movie.title}</h3>
              <p className="mt-1 text-[10px] text-yellow-400">★ {formatRating(movie.rating) || "—"}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
export default function Home() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [upcomingMovies, setUpcomingMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentDate, setCurrentDate] = useState("");

  useEffect(() => {
    const now = new Date();
    const indiaDate = new Date(
      now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );

    const year = indiaDate.getFullYear();
    const month = String(indiaDate.getMonth() + 1).padStart(2, "0");
    const day = String(indiaDate.getDate()).padStart(2, "0");

    setCurrentDate(`${year}-${month}-${day}`);
  }, []);

  const [menuOpen, setMenuOpen] = useState(false);
  const [newsMenuOpen, setNewsMenuOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<Movie[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const [selectedPlatform, setSelectedPlatform] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedGenre, setSelectedGenre] = useState("ALL");
  const [selectedYear, setSelectedYear] = useState("ALL");
  const [selectedLanguage, setSelectedLanguage] = useState("ALL");
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef(false);

  const fetchMovies = useCallback(async () => {
    setLoading(true);
    loadingMoreRef.current = false;

    const { data, error, count } = await supabase
      .from("movies")
      .select(columns)
      .not("release_date", "is", null)
      .lte("release_date", getToday())
      .order("release_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(0, PAGE_SIZE - 1);

    if (error) {
      console.error("Homepage movies error:", error.message);
      setMovies([]);
      setHasMore(false);
    } else {
      const result = (data || []) as Movie[];
      setMovies(result);
      setHasMore(result.length === PAGE_SIZE);
    }

    setLoading(false);
  }, []);

  const fetchNextMovies = useCallback(async () => {
    if (loadingMoreRef.current || !hasMore || loading) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);

    const from = movies.length;
    const to = from + PAGE_SIZE - 1;

    try {
      const { data, error } = await supabase
        .from("movies")
        .select(columns)
        .not("release_date", "is", null)
        .lte("release_date", getToday())
        .order("release_date", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        console.error("Next movies error:", error.message);
      } else {
        const result = (data || []) as Movie[];
        setMovies((previous) => [...previous, ...result]);
        setHasMore(result.length === PAGE_SIZE);
      }
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [movies.length, hasMore, loading]);

  const fetchUpcomingMovies = useCallback(async () => {
    const { data, error } = await supabase
      .from("movies")
      .select(columns)
      .not("release_date", "is", null)
      .gt("release_date", getToday())
      .order("release_date", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      console.error("Upcoming movies error:", error.message);
      return;
    }

    setUpcomingMovies((data || []) as Movie[]);
  }, []);

  useEffect(() => {
    setWatchlistIds(readWatchlist());

    function syncWatchlist() {
      setWatchlistIds(readWatchlist());
    }

    fetchMovies();
    fetchUpcomingMovies();
    window.addEventListener(WATCHLIST_EVENT, syncWatchlist);

    return () => window.removeEventListener(WATCHLIST_EVENT, syncWatchlist);
  }, [fetchMovies, fetchUpcomingMovies]);

  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element || !hasMore || loading || loadingMore) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) fetchNextMovies();
    }, { rootMargin: "900px 0px", threshold: 0 });

    observer.observe(element);
    return () => observer.disconnect();
  }, [fetchNextMovies, hasMore, loading, loadingMore]);

  useEffect(() => {
    const query = search.trim();

    if (!query) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      const safeQuery = query.replace(/[,%()]/g, " ").trim();

      try {
        const searchRequests = [
          supabase.from("movies").select(columns).or(
            `title.ilike.%${safeQuery}%,genre.ilike.%${safeQuery}%,category.ilike.%${safeQuery}%,content_type.ilike.%${safeQuery}%`
          ).limit(30),
          supabase.from("movies").select(columns).eq("year", query).limit(30),
          supabase.from("movies").select(columns).contains("platforms", [query]).limit(30),
        ];

        const results = await Promise.all(searchRequests);
        if (cancelled) return;

        const combined = results.flatMap((result) => result.data || []);
        const unique = new Map<string, Movie>();
        combined.forEach((item) => unique.set(String(item.id), item as Movie));

        const sorted = Array.from(unique.values()).sort((a, b) =>
          (b.release_date || "").localeCompare(a.release_date || "")
        );

        setSearchResults(sorted.slice(0, 30));
      } catch (error) {
        console.error("Search failed:", error);
        if (!cancelled) setSearchResults([]);
      }

      if (!cancelled) setSearchLoading(false);
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search]);

  useEffect(() => {
    if (!searchOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setSearch("");
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchOpen]);

  // Database results are already ordered by release_date (newest first).
  const releasedMovies = useMemo(() => movies.filter((movie) => !isWebSeries(movie)), [movies]);
  const releasedWebSeries = useMemo(() => movies.filter(isWebSeries), [movies]);
  const featuredMovie = movies[0];

  const topFiveMovies = useMemo(() => [...releasedMovies].sort(sortByRating).slice(0, 5), [releasedMovies]);
  const topFiveWebSeries = useMemo(() => [...releasedWebSeries].sort(sortByRating).slice(0, 5), [releasedWebSeries]);
  const trendingMovies = useMemo(() => [...releasedMovies].sort(sortByRating).slice(0, 12), [releasedMovies]);

  const mostAnticipatedInTheaters = useMemo(() => {
    if (!currentDate) return [];

    const cutoff = new Date(`${currentDate}T00:00:00Z`);
    cutoff.setUTCDate(cutoff.getUTCDate() - 120);
    const cutoffDate = cutoff.toISOString().slice(0, 10);

    return releasedMovies
      .filter((movie) => Boolean(movie.release_date) && (movie.release_date || "") >= cutoffDate)
      .sort(sortByRating)
      .slice(0, 10);
  }, [releasedMovies, currentDate]);

  // Allocate genre rows from one shared pool so a movie appears in only one
  // of these genre rows. The daily seed changes the selection every day.
  const dailyGenreSections = useMemo(() => {
    const usedIds = new Set<string>();
    const pick = (category: string, candidates: Movie[]) => {
      const selected = dailyRotate(candidates, currentDate, category)
        .filter((movie) => !usedIds.has(String(movie.id)))
        .slice(0, 10);
      selected.forEach((movie) => usedIds.add(String(movie.id)));
      return selected;
    };

    const holidayCandidates = movies.filter((movie) =>
      hasAnyTerm(movie, ["romantic comedy", "rom-com", "romcom"]) ||
      (hasAnyTerm(movie, ["romance"]) && hasAnyTerm(movie, ["comedy"]))
    );

    return {
      holidayRomComs: pick("holiday-romcoms", holidayCandidates),
      actionMovies: pick("action-movies", releasedMovies.filter((movie) => hasAnyTerm(movie, ["action"]))),
      superheroMovies: pick("superhero-movies", releasedMovies.filter((movie) => hasAnyTerm(movie, ["superhero", "super hero"]))),
      scienceFictionMovies: pick("science-fiction-movies", releasedMovies.filter((movie) => hasAnyTerm(movie, ["science fiction", "sci-fi", "sci fi"]))),
      mysteryThrillerShows: pick("mystery-thriller-shows", releasedWebSeries.filter((movie) => hasAnyTerm(movie, ["mystery", "thriller", "suspense"]))),
      horrorMovies: pick("horror-movies", releasedMovies.filter((movie) => hasAnyTerm(movie, ["horror"]))),
      comedyMovies: pick("comedy-movies", releasedMovies.filter((movie) => hasAnyTerm(movie, ["comedy"]))),
      crimeMovies: pick("crime-movies", releasedMovies.filter((movie) => hasAnyTerm(movie, ["crime"]))),
    };
  }, [movies, releasedMovies, releasedWebSeries, currentDate]);

  const { holidayRomComs, actionMovies, superheroMovies, scienceFictionMovies,
    mysteryThrillerShows, horrorMovies, comedyMovies, crimeMovies } = dailyGenreSections;

  const highlyRatedFreeTitles = useMemo(
    () => movies
      .filter((movie) => isFreeToWatch(movie) && ratingNumber(movie.rating) >= 7)
      .sort(sortByRating)
      .slice(0, 10),
    [movies]
  );

  const highlyRatedFreeIds = useMemo(
    () => new Set(highlyRatedFreeTitles.map((movie) => String(movie.id))),
    [highlyRatedFreeTitles]
  );

  const freeTitles = useMemo(
    () => movies
      .filter((movie) => isFreeToWatch(movie) && !highlyRatedFreeIds.has(String(movie.id)))
      .sort(sortByRating)
      .slice(0, 10),
    [movies, highlyRatedFreeIds]
  );

  const watchlistMovies = useMemo(
    () => movies.filter((movie) => watchlistIds.includes(String(movie.id))),
    [movies, watchlistIds]
  );

  const genreOptions = useMemo(() => {
    const values = movies.flatMap((movie) =>
      (movie.genre || "").split(",").map((item) => item.trim()).filter(Boolean)
    );
    return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
  }, [movies]);

  const yearOptions = useMemo(() => {
    return Array.from(new Set(
      movies.map((movie) => String(movie.year || "").trim()).filter(Boolean)
    )).sort((a, b) => Number(b) - Number(a));
  }, [movies]);

  const languageOptions = useMemo(() => {
    return Array.from(new Set(
      movies.map((movie) => String(movie.language || "").trim()).filter(Boolean)
    )).sort((a, b) => a.localeCompare(b));
  }, [movies]);

  const filteredMovies = useMemo(() => {
    return movies.filter((movie) => {
      const matchesPlatform =
        !selectedPlatform ||
        movie.platforms?.some((name) => name.toLowerCase() === selectedPlatform.toLowerCase());

      const matchesCategory =
        selectedCategory === "ALL" ||
        (selectedCategory === "MOVIE" && !isWebSeries(movie)) ||
        (selectedCategory === "WEB SERIES" && isWebSeries(movie));

      const matchesGenre =
        selectedGenre === "ALL" ||
        (movie.genre || "").split(",").some((genre) => genre.trim().toLowerCase() === selectedGenre.toLowerCase());

      const matchesYear =
        selectedYear === "ALL" || String(movie.year || "") === selectedYear;

      const matchesLanguage =
        selectedLanguage === "ALL" ||
        (movie.language || "").toLowerCase() === selectedLanguage.toLowerCase();

      return matchesPlatform && matchesCategory && matchesGenre && matchesYear && matchesLanguage;
    });
  }, [movies, selectedPlatform, selectedCategory, selectedGenre, selectedYear, selectedLanguage]);

  const filtersActive =
    selectedPlatform !== "" ||
    selectedCategory !== "ALL" ||
    selectedGenre !== "ALL" ||
    selectedYear !== "ALL" ||
    selectedLanguage !== "ALL";

  function clearFilters() {
    setSelectedPlatform("");
    setSelectedCategory("ALL");
    setSelectedGenre("ALL");
    setSelectedYear("ALL");
    setSelectedLanguage("ALL");
  }

  function resetHome() {
    clearFilters();
    setSearch("");
    setSearchOpen(false);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openSearch() {
    setSearch("");
    setSearchOpen(true);
  }

  function closeSearch() {
    setSearchOpen(false);
    setSearch("");
  }

  function platformMovies(platform: string) {
    return movies
      .filter((movie) => movie.platforms?.some((name) => name.toLowerCase() === platform.toLowerCase()))
      .slice(0, 10);
  }

  const selectStyle =
    "w-full rounded-lg border border-white/10 bg-[#171717] px-4 py-3 text-xs font-semibold text-white outline-none transition focus:border-red-600";

  return (
    <main
      className="min-h-screen overflow-hidden bg-[#050505] text-white selection:bg-red-600 selection:text-white"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 12% 8%, rgba(150, 12, 32, 0.13) 0%, transparent 34%), radial-gradient(ellipse at 88% 28%, rgba(100, 15, 28, 0.09) 0%, transparent 30%), radial-gradient(ellipse at 50% 78%, rgba(90, 12, 24, 0.07) 0%, transparent 38%), linear-gradient(180deg, #080808 0%, #050505 48%, #090607 100%)",
        backgroundAttachment: "fixed",
      }}
    >
      <style jsx global>{`
        html {
          scroll-behavior: smooth;
          scrollbar-width: thin;
          scrollbar-color: #8f1829 #080808;
        }

        body {
          scrollbar-width: thin;
          scrollbar-color: #8f1829 #080808;
        }

        body::-webkit-scrollbar,
        html::-webkit-scrollbar {
          width: 9px;
        }

        body::-webkit-scrollbar-track,
        html::-webkit-scrollbar-track {
          background: #080808;
          border-left: 1px solid rgba(255, 255, 255, 0.04);
        }

        body::-webkit-scrollbar-thumb,
        html::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg, #d72b43, #741222);
          border: 2px solid #080808;
          border-radius: 20px;
        }

        body::-webkit-scrollbar-thumb:hover,
        html::-webkit-scrollbar-thumb:hover {
          background: #ed344e;
        }

        body::-webkit-scrollbar-button,
        html::-webkit-scrollbar-button {
          display: none;
          width: 0;
          height: 0;
        }

        * {
          scroll-behavior: smooth;
        }

        @media (prefers-reduced-motion: reduce) {
          html,
          *,
          *::before,
          *::after {
            scroll-behavior: auto !important;
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      {/* HEADER */}
      <header className="absolute left-0 top-0 z-40 w-full border-b border-white/[0.08] bg-[#050505]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1550px] items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-5 sm:py-4 md:px-10">
          <BrandLogo onHomeClick={resetHome} />

          <nav className="hidden items-center gap-5 text-[13px] font-bold uppercase tracking-[1px] text-gray-300 md:flex lg:gap-7 lg:text-sm">
            <Link href="/" onClick={resetHome} className="group relative py-2 text-red-500 transition-colors duration-300">Home<span className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-100 bg-red-500 transition-transform duration-300" /></Link>
            <Link href="/movies-update" className="group relative py-2 transition-colors duration-300 hover:text-red-500">Movies<span className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-red-500 transition-transform duration-300 group-hover:scale-x-100" /></Link>
            <Link href="/upcoming-movies" className="group relative py-2 transition-colors duration-300 hover:text-red-500">Upcoming<span className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-red-500 transition-transform duration-300 group-hover:scale-x-100" /></Link>
            <Link href="/web-series" className="group relative py-2 transition-colors duration-300 hover:text-red-500">Web Series<span className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-red-500 transition-transform duration-300 group-hover:scale-x-100" /></Link>
            <Link href="/box-office" className="group relative py-2 transition-colors duration-300 hover:text-red-500">Box Office<span className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-red-500 transition-transform duration-300 group-hover:scale-x-100" /></Link>
            <button
              type="button"
              onClick={() => setNewsMenuOpen((open) => !open)}
              aria-expanded={newsMenuOpen}
              aria-controls="news-category-menu"
              className={`group relative py-2 transition-colors duration-300 hover:text-red-500 ${newsMenuOpen ? "text-red-500" : ""}`}
            >
              News
              <span className={`absolute bottom-0 left-0 h-[2px] w-full origin-left bg-red-500 transition-transform duration-300 ${newsMenuOpen ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"}`} />
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/[0.05] text-white transition-colors hover:border-red-600 hover:bg-red-600"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <button
              onClick={openSearch}
              aria-label="Search"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/[0.05] transition-colors hover:border-red-600 hover:bg-red-600"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" />
              </svg>
            </button>
            
          </div>
        </div>
        <div
          id="news-category-menu"
          className={`overflow-hidden border-t border-white/[0.06] transition-[max-height,opacity] duration-500 ease-in-out ${
            newsMenuOpen
              ? "max-h-24 opacity-100"
              : "pointer-events-none max-h-0 opacity-0"
          }`}
          aria-hidden={!newsMenuOpen}
        >
          <nav className="mx-auto flex max-w-[1550px] items-center justify-start gap-2 overflow-x-auto px-3 py-3 sm:justify-center sm:gap-3 sm:px-5 md:px-10 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {[
              "Bollywood",
              "Hollywood",
              "South Cinema",
              "OTT News",
              "Box Office",
              "Upcoming Movies",
            ].map((category) => (
              <Link
                key={category}
                href={
                  category === "Upcoming Movies"
                    ? "/upcoming-movies"
                    : "/box-office#latest-news"
                }
                onClick={() => setNewsMenuOpen(false)}
                tabIndex={newsMenuOpen ? 0 : -1}
                className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[9px] font-black uppercase tracking-wider text-gray-300 transition-all duration-300 hover:border-red-500 hover:bg-red-600 hover:text-white sm:px-5 sm:text-[10px]"
              >
                {category}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {/* THREE LINE MENU */}
      {menuOpen && (
        <div className="fixed inset-0 z-[90]">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          <aside className="absolute right-0 top-0 h-full w-full max-w-[480px] overflow-y-auto border-l border-white/10 bg-[#0c0c0c] shadow-2xl">
            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#0c0c0c] px-5 py-5">
              <BrandLogo onHomeClick={resetHome} />

              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="fixed right-5 top-5 z-[120] flex h-12 w-12 items-center justify-center rounded-full border-2 border-white bg-red-600 text-3xl font-bold leading-none text-white shadow-xl shadow-red-600/40"
              >
                ×
              </button>
            </div>

            <div className="p-5">
              <div className="mb-7">
                <p className="mb-1 text-[9px] font-black uppercase tracking-[3px] text-red-500">
                  Find your next watch
                </p>
                <h2 className="text-xl font-black uppercase sm:text-2xl">
                  Search <span className="text-red-500">& Filters</span>
                </h2>
                <p className="mt-2 text-xs leading-5 text-gray-500">
                  Genre, year, language aur category ke hisaab se titles filter karein.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Category
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(event) => setSelectedCategory(event.target.value)}
                    className={selectStyle}
                  >
                    <option value="ALL">All Categories</option>
                    <option value="MOVIE">Movies</option>
                    <option value="WEB SERIES">Web Series</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Genre
                  </label>
                  <select
                    value={selectedGenre}
                    onChange={(event) => setSelectedGenre(event.target.value)}
                    className={selectStyle}
                  >
                    <option value="ALL">All Genres</option>
                    {genreOptions.map((genre) => (
                      <option key={genre} value={genre}>{genre}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Year
                  </label>
                  <select
                    value={selectedYear}
                    onChange={(event) => setSelectedYear(event.target.value)}
                    className={selectStyle}
                  >
                    <option value="ALL">All Years</option>
                    {yearOptions.map((year) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Language
                  </label>
                  <select
                    value={selectedLanguage}
                    onChange={(event) => setSelectedLanguage(event.target.value)}
                    className={selectStyle}
                  >
                    <option value="ALL">All Languages</option>
                    {languageOptions.map((language) => (
                      <option key={language} value={language}>
                        {getLanguageName(language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-6 border-t border-white/[0.08] pt-5">
                <p className="text-xs text-gray-400">
                  <span className="font-black text-white">{filteredMovies.length}</span> titles found in loaded movies
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openSearch();
                  }}
                  className="mt-4 w-full rounded-lg bg-red-600 px-5 py-3 text-[10px] font-black uppercase tracking-wider hover:bg-red-700"
                >
                  Search Movie Name ⌕
                </button>

                {filtersActive && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-3 w-full rounded-lg border border-red-500/40 px-4 py-3 text-[10px] font-black uppercase text-red-400 hover:bg-red-600 hover:text-white"
                  >
                    Clear All Filters ×
                  </button>
                )}
              </div>

              {filtersActive && (
                <div className="mt-6 border-t border-white/[0.08] pt-5">
                  <p className="mb-4 text-xs font-bold text-white">
                    Filter Results ({filteredMovies.length})
                  </p>

                  {filteredMovies.length ? (
                    <div className="grid grid-cols-2 gap-4">
                      {filteredMovies.map((movie) => (
                        <Link
                          key={movie.id}
                          href={`/movie/${movie.slug}`}
                          onClick={() => setMenuOpen(false)}
                          className="group min-w-0"
                        >
                          <div className="aspect-[2/3] overflow-hidden rounded-lg bg-[#191919]">
                            {movie.poster && (
                              <PosterImage
                                src={movie.poster}
                                alt={movie.title}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <p className="mt-2 truncate text-xs font-bold group-hover:text-red-500">
                            {movie.title}
                          </p>
                          <p className="mt-1 text-[10px] text-gray-500">
                            {movie.year || "Year unavailable"}
                          </p>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="py-6 text-center text-sm text-gray-500">
                      No movies found. Try changing your filters.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-white/[0.08] px-5 py-5">
              <nav className="flex flex-col gap-5 text-sm font-bold uppercase tracking-[0.12em] text-gray-300">
                <Link href="/" onClick={() => { resetHome(); setMenuOpen(false); }} className="transition-all duration-300 hover:translate-x-2 hover:text-red-500">Home</Link>
                <Link href="/movies-update" onClick={() => setMenuOpen(false)} className="transition-all duration-300 hover:translate-x-2 hover:text-red-500">Movies</Link>
                <Link href="/upcoming-movies" onClick={() => setMenuOpen(false)} className="transition-all duration-300 hover:translate-x-2 hover:text-red-500">Upcoming</Link>
                <Link href="/web-series" onClick={() => setMenuOpen(false)} className="transition-all duration-300 hover:translate-x-2 hover:text-red-500">Web Series</Link>
                <Link href="/box-office" onClick={() => setMenuOpen(false)} className="transition-all duration-300 hover:translate-x-2 hover:text-red-500">Box Office</Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setNewsMenuOpen((open) => !open);
                  }}
                  aria-expanded={newsMenuOpen}
                  className="text-left transition-all duration-300 hover:translate-x-2 hover:text-red-500"
                >
                  News
                </button>
              </nav>
            </div>
          </aside>
        </div>
      )}

      {/* SEARCH POPUP */}
      {searchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/90 px-3 pb-10 pt-20 backdrop-blur-xl sm:px-6 sm:pt-28">
          <button aria-label="Close search" onClick={closeSearch} className="absolute inset-0 cursor-default" />
          <div className="relative z-10 w-full max-w-3xl overflow-hidden rounded-3xl border border-white/10 bg-[#101010] shadow-[0_30px_100px_rgba(0,0,0,0.7)]">
            <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#260d12] via-[#171112] to-[#101010] p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[4px] text-red-500">MOVIES DEKH</p>
                  <h2 className="mt-1 text-xl font-black uppercase">Discover <span className="text-red-600">Titles</span></h2>
                </div>
                <button onClick={closeSearch} className="h-9 w-9 rounded-full border border-white/10 text-xl text-gray-400 hover:bg-red-600 hover:text-white">×</button>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/50 px-4 py-4 focus-within:border-red-600">
                <span className="text-xl text-red-500">⌕</span>
                <input
                  autoFocus
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search movie name, year, genre or platform..."
                  className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-gray-600 sm:text-base"
                />
                {search && <button onClick={() => setSearch("")} className="text-[9px] font-bold text-gray-500 hover:text-white">CLEAR</button>}
              </div>
              <p className="mt-3 text-[10px] text-gray-500">Search all movies and series, including older releases.</p>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-4 sm:p-5">
              {!search.trim() ? (
                <>
                  <p className="mb-4 text-[10px] font-black uppercase tracking-[2px] text-gray-400">Latest on Movies Dekh</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {movies.slice(0, 4).map((movie) => (
                      <Link key={movie.id} href={`/movie/${movie.slug}`} onClick={closeSearch} className="group min-w-0">
                        <div className="aspect-[2/3] overflow-hidden rounded-lg bg-[#222]">
                          {movie.poster && <PosterImage src={movie.poster} alt={movie.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />}
                        </div>
                        <p className="mt-2 truncate text-xs font-bold group-hover:text-red-500">{movie.title}</p>
                      </Link>
                    ))}
                  </div>
                </>
              ) : searchLoading ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, index) => <div key={index} className="min-w-0"><div className="aspect-[2/3] skeleton-shimmer rounded-lg bg-white/10" /><div className="mt-2 h-3 skeleton-shimmer rounded bg-white/10" /></div>)}
                </div>
              ) : searchResults.length > 0 ? (
                <div className="space-y-2">
                  <p className="mb-3 text-[10px] font-black uppercase tracking-[2px] text-gray-400">Search Results ({searchResults.length})</p>
                  {searchResults.map((movie) => (
                    <Link key={movie.id} href={`/movie/${movie.slug}`} onClick={closeSearch} className="group flex items-center gap-3 rounded-xl border border-transparent p-2 hover:border-red-600/30 hover:bg-white/[0.05]">
                      <div className="h-[75px] w-[52px] shrink-0 overflow-hidden rounded-md bg-[#222]">
                        {movie.poster && <PosterImage src={movie.poster} alt={movie.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold group-hover:text-red-400">{movie.title}</p>
                        <p className="mt-2 text-[10px] text-gray-500">{movie.year || "Year unavailable"} • {isWebSeries(movie) ? "WEB SERIES" : "MOVIE"}</p>
                        {formatRating(movie.rating) && <p className="mt-1 text-[10px] text-yellow-400">★ {formatRating(movie.rating)}</p>}
                      </div>
                      <span className="pr-2 text-gray-500 group-hover:text-red-500">→</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <p className="text-sm font-bold text-gray-300">No titles found</p>
                  <p className="mt-2 text-xs text-gray-500">Try another movie, series, genre or year.</p>
                </div>
              )}
            </div>
            <div className="border-t border-white/[0.07] px-5 py-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-gray-600">MOVIES DEKH • Discover more</p>
            </div>
          </div>
        </div>
      )}

      {/* STREAMING PLATFORMS */}
      {!selectedPlatform && (
        <section className="border-b border-white/[0.06] bg-[#080808] px-3 pb-5 pt-24 sm:px-5 sm:pb-8 md:px-10 md:pt-32">
          <div className="mx-auto max-w-[1550px]">
            <div className="mb-4 text-center sm:mb-7">
              <p className="mb-1 text-[7px] font-bold uppercase tracking-[1.5px] sm:text-[9px] sm:tracking-[3px] text-red-500">
                Find titles across your favourite platforms
              </p>
              <h2 className="text-[13px] font-black uppercase tracking-tight sm:text-2xl">
                Explore <span className="text-red-500">Streaming Platforms</span>
              </h2>
            </div>

            <div className="grid grid-cols-5 items-center gap-1.5 sm:flex sm:flex-wrap sm:justify-center sm:gap-4">
              {platforms.map((platform) => (
                <button
                  key={platform}
                  type="button"
                  onClick={() => {
                    setSelectedPlatform(platform);
                    setSelectedCategory("ALL");
                  }}
                  className="group flex h-[58px] min-w-0 w-full items-center justify-center sm:h-[92px] sm:w-[155px] overflow-hidden rounded-lg border border-white/10 bg-[#111] p-1 sm:rounded-xl sm:p-4 transition-all duration-300 hover:-translate-y-1 hover:border-white/30 hover:bg-[#191919]"
                >
                  {platform === "Netflix" && (
                    <span className="text-[10px] font-black tracking-[-1px] text-[#E50914] sm:text-[27px] sm:tracking-[-2px]">
                      NETFLIX
                    </span>
                  )}

                  {platform === "Prime Video" && (
                    <div className="flex flex-col items-center leading-none">
                      <span className="text-[12px] font-bold tracking-[-1px] text-white sm:text-[23px] sm:tracking-[-1.5px]">prime</span>
                      <span className="relative -mt-0.5 text-[10px] font-bold tracking-tight text-[#00A8E1] sm:text-[17px]">
                        video
                        <span className="absolute -bottom-1 left-1 h-[2px] w-[24px] sm:h-[3px] sm:w-[52px] -rotate-[5deg] rounded-full bg-[#00A8E1]" />
                      </span>
                    </div>
                  )}

                  {platform === "JioHotstar" && (
                    <div className="flex flex-col items-center leading-none">
                      <span className="bg-gradient-to-r from-[#00C6FF] via-[#4776E6] to-[#9B51E0] bg-clip-text text-[8px] font-black tracking-[-0.8px] text-transparent sm:text-[25px] sm:tracking-[-1.5px]">
                        JioHotstar
                      </span>
                      <span className="mt-1 h-[2px] w-5 sm:mt-2 sm:h-[3px] sm:w-16 rounded-full bg-gradient-to-r from-[#00C6FF] via-[#4776E6] to-[#9B51E0]" />
                    </div>
                  )}

                  {platform === "ZEE5" && (
                    <div className="flex items-center gap-0.5 sm:gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 sm:h-11 sm:w-11 sm:border-[3px] border-[#A855F7] bg-gradient-to-br from-[#5B21B6] via-[#9333EA] to-[#EC4899] text-[11px] font-black text-white sm:text-[19px]">
                        Z
                      </span>
                      <span className="text-[10px] font-black tracking-tight text-white sm:text-[25px] sm:tracking-[-1px]">ZEE5</span>
                    </div>
                  )}

                  {platform === "SonyLIV" && (
                    <div className="flex flex-col items-center leading-none">
                      <span className="bg-gradient-to-r from-[#FFB000] via-[#FF3D81] to-[#9B4DFF] bg-clip-text text-[10px] font-black tracking-[-0.8px] text-transparent sm:text-[27px] sm:tracking-[-1.5px]">
                        SONYLIV
                      </span>
                      <span className="mt-1 h-[2px] w-5 sm:mt-2 sm:h-[3px] sm:w-16 rounded-full bg-gradient-to-r from-[#FFB000] via-[#FF3D81] to-[#9B4DFF]" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* PREMIUM LATEST RELEASE */}
      <section className="relative overflow-hidden bg-[#070707] px-4 pb-14 pt-10 sm:px-6 md:pb-16">
        <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-red-700/[0.09] blur-[120px]" />
        <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-red-900/[0.10] blur-[120px]" />

        <div className="relative mx-auto max-w-[1450px]">
          {loading ? (
            <div className="grid items-center gap-7 rounded-2xl border border-white/10 bg-[#101010] p-5 sm:p-7 md:grid-cols-[300px_1fr]">
              <div className="mx-auto aspect-[2/3] w-full max-w-[260px] skeleton-shimmer rounded-xl bg-white/10" />
              <div className="space-y-5">
                <div className="h-3 w-36 skeleton-shimmer rounded bg-white/10" />
                <div className="h-10 max-w-lg skeleton-shimmer rounded bg-white/10" />
                <div className="h-8 max-w-sm skeleton-shimmer rounded bg-white/10" />
                <div className="h-4 max-w-md skeleton-shimmer rounded bg-white/10" />
                <div className="h-12 w-40 skeleton-shimmer rounded-lg bg-white/10" />
              </div>
            </div>
          ) : featuredMovie ? (
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.12] bg-[#101010] shadow-[0_25px_90px_rgba(0,0,0,0.45)]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_20%,rgba(150,15,35,0.16),transparent_45%)]" />

              <div className="relative grid grid-cols-[112px_minmax(0,1fr)] items-start gap-4 p-3 sm:gap-7 sm:p-7 md:grid-cols-[300px_1fr] md:gap-10 lg:p-9">
                <Link
                  href={`/movie/${featuredMovie.slug}`}
                  className="group relative mx-auto block w-full max-w-[260px] overflow-hidden rounded-lg sm:rounded-xl border border-white/10 bg-[#191919] shadow-[0_18px_55px_rgba(0,0,0,0.5)] md:max-w-[300px]"
                >
                  {featuredMovie.poster ? (
                    <PosterImage
                      src={featuredMovie.poster}
                      alt={featuredMovie.title}
                      loading="eager" fetchPriority="high"
                      className="aspect-[2/3] h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex aspect-[2/3] items-center justify-center p-4 text-center text-sm text-gray-500">
                      {featuredMovie.title}
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 rounded-md border border-white/20 bg-black/65 px-3 py-1.5 text-[9px] font-black uppercase tracking-[2px] text-white backdrop-blur-md">
                    Now on Movies Dekh
                  </span>
                </Link>

                <div className="relative min-w-0 py-2 md:py-5">
                  <div className="mb-5 flex flex-wrap items-center gap-3">
                    <span className="h-[2px] w-8 bg-red-600" />
                    <p className="text-[10px] font-black uppercase tracking-[3px] text-red-500">
                      MOVIES DEKH ORIGINAL
                    </p>
                    <span className="rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-red-400">
                      Latest Release
                    </span>
                  </div>

                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[2px] text-gray-500">
                    Latest {isWebSeries(featuredMovie) ? "Web Series" : "Movie"}
                  </p>

                  <h1 className="max-w-3xl break-words text-xl font-black uppercase leading-tight tracking-tight sm:text-4xl md:text-5xl lg:text-6xl">
                    {featuredMovie.title}
                  </h1>

                  <div className="mt-6 flex flex-wrap items-center gap-2">
                    {formatRating(featuredMovie.rating) && (
                      <span className="flex items-center gap-1.5 rounded-lg border border-yellow-500/20 bg-yellow-500/[0.08] px-3 py-2 text-xs font-bold text-yellow-400">
                        <span>★</span>
                        {formatRating(featuredMovie.rating)}
                        <span className="text-[9px] font-semibold uppercase text-yellow-500/70">Rating</span>
                      </span>
                    )}

                    {featuredMovie.year && (
                      <span className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-bold text-gray-200">
                        {featuredMovie.year}
                      </span>
                    )}

                    <span className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-bold text-gray-200">
                      {isWebSeries(featuredMovie) ? "WEB SERIES" : "MOVIE"}
                    </span>

                    {featuredMovie.genre && (
                      <span className="max-w-full truncate rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-bold text-gray-300">
                        {featuredMovie.genre}
                      </span>
                    )}
                  </div>

                  {featuredMovie.release_date && (
                    <div className="mt-5 flex items-center gap-2 text-xs text-gray-400">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4 text-red-500">
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M16 3v4M8 3v4M3 10h18" />
                      </svg>
                      Release Date: <span className="font-semibold text-gray-200">{formatDate(featuredMovie.release_date)}</span>
                    </div>
                  )}

                  <p className="mt-6 max-w-2xl text-sm leading-7 text-gray-400 sm:text-base">
                    Explore {featuredMovie.title}, check its rating, trailer and available streaming platforms.
                  </p>

                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link
                      href={`/movie/${featuredMovie.slug}`}
                      className="group inline-flex items-center gap-3 rounded-lg bg-red-600 px-6 py-3.5 text-[10px] font-black uppercase tracking-wider text-white transition-all duration-300 hover:bg-red-700"
                    >
                      View Details
                      <span className="text-base transition-transform group-hover:translate-x-1">→</span>
                    </Link>

                    <Link
                      href="/movies-update"
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-6 py-3.5 text-[10px] font-black uppercase tracking-wider text-white transition-all duration-300 hover:border-white/40 hover:bg-white/[0.09]"
                    >
                      Browse Movies
                    </Link>
                  </div>

                  <div className="mt-8 flex items-center gap-3 border-t border-white/[0.08] pt-5">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)]" />
                    <p className="text-[9px] font-bold uppercase tracking-[2px] text-gray-500">
                      Discover movies and web series on Movies Dekh
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#111] p-8 text-center">
              <h1 className="movie-logo text-3xl text-red-600">
                MOVIES <span className="text-white">DEKH</span>
              </h1>
              <p className="mt-3 text-sm text-gray-400">No released movies with a release date found.</p>
            </div>
          )}
        </div>
      </section>

      {/* MAIN CONTENT */}
      <div className="relative z-20 mx-auto max-w-[1550px] px-3 sm:px-5 md:px-10">

        {!selectedPlatform && watchlistMovies.length > 0 && (
          <MovieRow
            id="my-watchlist"
            title="My"
            accent="Watchlist"
            subtitle={`${watchlistMovies.length} saved titles`}
            movies={watchlistMovies}
          />
        )}

        {selectedPlatform && (
          <section className="mb-16 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#121212] to-[#080808] p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="mb-1 text-[7px] font-bold uppercase tracking-[1.5px] sm:text-[9px] sm:tracking-[3px] text-red-500">Your selection</p>
                <h2 className="text-xl font-black uppercase">{selectedPlatform} <span className="text-red-600">Titles</span></h2>
              </div>
              <button onClick={clearFilters} className="rounded-full border border-white/15 px-4 py-2 text-[10px] font-bold text-gray-400 hover:border-red-600 hover:text-white">Clear ×</button>
            </div>
            {filteredMovies.length ? (
              <div className={rowStyle}>{filteredMovies.map((movie) => <MovieCard key={movie.id} movie={movie} />)}</div>
            ) : (
              <p className="py-8 text-center text-sm text-gray-500">No titles found on this platform.</p>
            )}
          </section>
        )}

        {!selectedPlatform && !filtersActive && (
          <>
            <MovieRow loading={loading} id="latest-movies" title="Latest" accent="Movies" subtitle="Latest release date first" movies={releasedMovies.filter((movie) => !isWebSeries(movie)).slice(0, 10)} />
            <MovieRow loading={loading} id="latest-series" title="Latest" accent="Web Series" subtitle="Latest release date first" movies={releasedWebSeries.slice(0, 10)} />
            <TopFiveSection items={topFiveMovies} label="Movies" />
            <TopFiveSection items={topFiveWebSeries} label="Web Series" />
            <MovieRow loading={loading} id="trending-movies" title="Top Rated" accent="Movies" subtitle="Highest rated movies first" movies={trendingMovies.slice(0, 10)} />

            <MovieRow loading={loading} id="holiday-romcoms" priorityCount={7} title="Holiday" accent="RomComs" subtitle="Daily rotating romance and comedy picks" movies={holidayRomComs} />
            <MovieRow id="highly-rated-free" title="Watch Highly Rated" accent="Movies & Shows for Free" subtitle="Free-to-watch titles rated 7 and above" movies={highlyRatedFreeTitles} />
            <MovieRow id="free-movies-shows" title="Free Movies &" accent="Shows to Watch" subtitle="Titles listed on free streaming services" movies={freeTitles} />
            <MovieRow id="anticipated-theaters" title="Most Anticipated" accent="Movies in Theaters Right Now" subtitle="Recent releases, sorted by rating" movies={mostAnticipatedInTheaters} />
            <MovieRow loading={loading} id="action-movies" priorityCount={7} title="Top" accent="Action Movies" subtitle="Daily rotating action picks" movies={actionMovies} />
            <MovieRow id="superhero-movies" title="Superhero" accent="Movies" subtitle="Comic book and superhero picks" movies={superheroMovies} />
            <MovieRow loading={loading} id="science-fiction-movies" priorityCount={7} title="Top" accent="Science-Fiction Movies" subtitle="Daily rotating science fiction picks" movies={scienceFictionMovies} />
            <MovieRow id="mystery-thriller-shows" title="Top Mystery &" accent="Thriller Shows" subtitle="Daily rotating mystery and thriller series" movies={mysteryThrillerShows} />
            <MovieRow id="horror-movies" title="Top Horror" accent="Movies" subtitle="Daily rotating horror picks" movies={horrorMovies} />
            <MovieRow id="comedy-movies" title="Top Comedy" accent="Movies" subtitle="Daily rotating comedy picks" movies={comedyMovies} />
            <MovieRow loading={loading} id="crime-movies" priorityCount={7} title="Top Crime" accent="Movies" subtitle="Daily rotating crime picks" movies={crimeMovies} />

            {platforms.map((platform, index) => (
              <MovieRow
                key={platform}
                id={`platform-${index}`}
                title="Popular on"
                accent={platform}
                subtitle="Find where to watch"
                movies={platformMovies(platform)}
              />
            ))}

            {upcomingMovies.length > 0 && (
              <section className="mb-9 sm:mb-16">
                <SectionHeading title="Coming" accent="Soon" subtitle="Upcoming movie releases" id="upcoming-movies" />
                <div id="upcoming-movies" className={rowStyle}>
                  {upcomingMovies.map((movie) => (
                    <Link href={`/movie/${movie.slug}`} key={movie.id} className="group w-[118px] shrink-0 sm:w-[170px] md:w-[190px]">
                      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-[#191919]">
                        {movie.poster && <PosterImage src={movie.poster} alt={movie.title} loading="lazy" decoding="async" className="h-full w-full object-cover group-hover:scale-110" />}
                        <span className="absolute left-2 top-2 rounded bg-red-600 px-2 py-1 text-[9px] font-black">COMING SOON</span>
                      </div>
                      <h3 className="mt-2 truncate text-xs font-bold group-hover:text-red-500">{movie.title}</h3>
                      <p className="mt-1 text-[10px] text-gray-500">{formatDate(movie.release_date)}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {!loading && movies.length === 0 && (
          <div className="mb-20 rounded-2xl border border-white/10 bg-[#121212] px-5 py-20 text-center">
            <h2 className="text-2xl font-black">WELCOME TO <span className="text-red-600">MOVIES DEKH</span></h2>
            <p className="mt-3 text-sm text-gray-500">No movies are available right now. Please check back soon.</p>
          </div>
        )}

        <div ref={loadMoreRef} className="h-10 w-full" />
        {loadingMore && <p className="pb-8 text-center text-xs text-gray-500">Loading more movies...</p>}
      </div>

      {/* FOOTER */}
      <footer className="border-t border-white/[0.08] bg-gradient-to-b from-[#080808] to-black px-5 py-12">
        <div className="mx-auto flex max-w-[1550px] flex-wrap items-center justify-between gap-5 md:px-5">
          <BrandLogo onHomeClick={resetHome} />
          <div className="flex flex-wrap gap-5 text-[10px] font-bold uppercase text-gray-500">
            <Link href="/" onClick={resetHome} className="transition-colors duration-300 hover:text-red-500">Home</Link>
            <Link href="/movies-update" className="transition-colors duration-300 hover:text-red-500">Movies</Link>
            <Link href="/upcoming-movies" className="transition-colors duration-300 hover:text-red-500">Upcoming</Link>
            <Link href="/web-series" className="transition-colors duration-300 hover:text-red-500">Web Series</Link>
            <Link href="/box-office" className="transition-colors duration-300 hover:text-red-500">Box Office</Link>
            <Link href="/box-office#latest-news" className="transition-colors duration-300 hover:text-red-500">News</Link>
          </div>
          <p className="w-full text-[10px] text-gray-600 sm:w-auto">© 2026 MOVIES DEKH. ALL RIGHTS RESERVED.</p>
        </div>
      </footer>
    </main>
  );
}









