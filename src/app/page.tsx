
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
  box_office_india_net?: number | string | null;
  box_office_india_gross?: number | string | null;
  box_office_worldwide?: number | string | null;
  box_office_budget?: number | string | null;
  box_office_status?: string | null;
};

const PAGE_SIZE = 20;
const WATCHLIST_KEY = "movies-dekh-watchlist";
const WATCHLIST_EVENT = "movies-dekh-watchlist-change";
const platforms = ["Netflix", "Prime Video", "JioHotstar", "ZEE5", "SonyLIV"];

const columns = "*";

const rowStyle =
  "flex gap-4 overflow-x-auto scroll-smooth pb-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";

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
  const number = Number.parseFloat(String(value || "0").replace(",", "."));
  return Number.isFinite(number) ? number : 0;
}

function sortByRating(a: Movie, b: Movie) {
  return ratingNumber(b.rating) - ratingNumber(a.rating);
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

function formatCrores(value?: number | string | null) {
  const amount = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(amount)) {
    return "Not updated";
  }
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`;
}

// LANGUAGE CODE KO POORE LANGUAGE NAME ME BADALNA
function getLanguageName(language: string) {
  const code = language.trim().toLowerCase();

  const names: Record<string, string> = {
    en: "English",
    cd: "Chinese",
    fr: "French",
    ni: "Hindi",
    ko: "Korean",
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
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const [loaded, setLoaded] = useState(false);

  return (
    <img
      {...props}
      alt={alt || ""}
      onLoad={(event) => {
        setLoaded(true);
        onLoad?.(event);
      }}
      onError={(event) => {
        setLoaded(true);
        onError?.(event);
      }}
      className={`${className} transition-[filter,opacity,transform] duration-700 ease-out ${
        loaded ? "blur-0 opacity-100 scale-100" : "blur-md opacity-60 scale-[1.03]"
      }`}
    />
  );
}

function BrandLogo({ onHomeClick }: { onHomeClick?: () => void }) {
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
  function scroll(direction: "left" | "right") {
    if (!id) return;
    document.getElementById(id)?.scrollBy({
      left: direction === "right" ? 450 : -450,
      behavior: "smooth",
    });
  }

  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        {subtitle && (
          <p className="mb-1 text-[9px] font-bold uppercase tracking-[3px] text-red-500">
            {subtitle}
          </p>
        )}
        <h2 className="text-lg font-black uppercase tracking-tight sm:text-2xl">
          {title} <span className="text-red-500">{accent}</span>
        </h2>
      </div>

      {id && (
        <div className="flex gap-2">
          <button onClick={() => scroll("left")} className="h-9 w-9 rounded-full border border-white/15 bg-white/[0.05] hover:bg-red-600">‹</button>
          <button onClick={() => scroll("right")} className="h-9 w-9 rounded-full border border-white/15 bg-white/[0.05] hover:bg-red-600">›</button>
        </div>
      )}
    </div>
  );
}

function MovieCard({ movie }: { movie: Movie }) {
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
      className="group w-[135px] shrink-0 sm:w-[165px] md:w-[180px]"
      onMouseEnter={() => setPreview(true)}
      onMouseLeave={() => setPreview(false)}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg border border-white/[0.07] bg-[#191919] shadow-lg">
        <Link href={`/movie/${movie.slug}`} className="absolute inset-0">
          {movie.poster ? (
            <PosterImage
              src={movie.poster}
              alt={movie.title}
              loading="lazy"
              decoding="async"
              className={`h-full w-full object-cover group-hover:scale-110 ${preview && videoId ? "opacity-0" : ""}`}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-3 text-center text-xs text-gray-500">{movie.title}</div>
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

          {movie.rating && (
            <span className="absolute right-2 top-2 rounded bg-black/80 px-2 py-1 text-[10px] font-bold text-yellow-400">★ {movie.rating}</span>
          )}
        </Link>

        <button
          type="button"
          onClick={toggleWatchlist}
          className={`absolute bottom-2 left-2 z-10 rounded-md px-2.5 py-2 text-[9px] font-black ${
            saved ? "bg-red-600 text-white" : "bg-black/80 text-white hover:bg-red-600"
          }`}
        >
          {saved ? "✓ SAVED" : "+ WATCHLIST"}
        </button>
      </div>

      <Link href={`/movie/${movie.slug}`}>
        <h3 className="mt-2 truncate text-xs font-bold group-hover:text-red-500 sm:text-sm">{movie.title}</h3>
        <p className="mt-1 truncate text-[10px] text-gray-500">
          {movie.year || "Year unavailable"}{movie.genre ? ` • ${movie.genre}` : ""}
        </p>
      </Link>
    </article>
  );
}

function WideCard({ movie }: { movie: Movie }) {
  return (
    <Link href={`/movie/${movie.slug}`} className="group w-[220px] shrink-0 sm:w-[270px] md:w-[300px]">
      <div className="relative aspect-video overflow-hidden rounded-xl border border-white/[0.07] bg-[#111]">
        {movie.poster && (
          <PosterImage src={movie.poster} alt={movie.title} loading="lazy" decoding="async" className="h-full w-full object-contain group-hover:scale-[1.03]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent" />
        <div className="absolute bottom-3 left-3 right-3">
          <p className="truncate text-sm font-black">{movie.title}</p>
          <p className="mt-1 text-[10px] text-gray-300">{movie.year || ""}{movie.rating ? ` • ★ ${movie.rating}` : ""}</p>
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
}: {
  title: string;
  accent: string;
  subtitle?: string;
  movies: Movie[];
  id: string;
}) {
  if (!movies.length) return null;

  return (
    <section className="mb-14">
      <SectionHeading title={title} accent={accent} subtitle={subtitle} id={id} />
      <div id={id} className={rowStyle}>
        {movies.map((movie) => <MovieCard key={movie.id} movie={movie} />)}
      </div>
    </section>
  );
}

function TopFiveSection({ items, label }: { items: Movie[]; label: string }) {
  if (!items.length) return null;

  return (
    <section className="mb-14">
      <div className="mb-6 flex items-center gap-4">
        <h2 className="text-3xl font-black uppercase sm:text-5xl">TOP <span className="text-red-600">5</span></h2>
        <div className="border-l border-white/20 pl-4 text-[9px] font-black uppercase leading-5 tracking-[3px] text-gray-400">
          {label}<br />MOVIES DEKH
          <p className="text-yellow-500">HIGHEST RATED</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-5">
        {items.map((movie, index) => (
          <Link href={`/movie/${movie.slug}`} key={movie.id} className="group relative flex items-end">
            <span className="absolute -left-1 bottom-0 text-[105px] font-black leading-[0.8] text-transparent [-webkit-text-stroke:1px_#a91e32] sm:text-[140px]">{index + 1}</span>
            <div className="relative z-10 ml-9 w-full sm:ml-12">
              <div className="aspect-[2/3] overflow-hidden rounded-md bg-[#191919]">
                {movie.poster && <PosterImage src={movie.poster} alt={movie.title} loading="lazy" decoding="async" className="h-full w-full object-cover group-hover:scale-110" />}
              </div>
              <h3 className="mt-2 truncate text-xs font-bold">{movie.title}</h3>
              <p className="mt-1 text-[10px] text-yellow-400">★ {movie.rating || "N/A"}</p>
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
  const [totalMovies, setTotalMovies] = useState(0);

  const [menuOpen, setMenuOpen] = useState(false);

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
      .select(columns, { count: "exact" })
      .not("release_date", "is", null)
      .lte("release_date", getToday())
      .order("release_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(0, PAGE_SIZE - 1);

    if (error) {
      console.error("Homepage movies error:", error.message);
      setMovies([]);
      setTotalMovies(0);
      setHasMore(false);
    } else {
      const result = (data || []) as Movie[];
      setMovies(result);
      setTotalMovies(count || 0);
      setHasMore(result.length < (count || 0));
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
        setHasMore(from + result.length < totalMovies);
      }
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [movies.length, hasMore, loading, totalMovies]);

  const fetchUpcomingMovies = useCallback(async () => {
    const { data, error } = await supabase
      .from("movies")
      .select(columns)
      .not("release_date", "is", null)
      .gt("release_date", getToday())
      .order("release_date", { ascending: true })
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

  const releasedMovies = useMemo(() => movies.filter((movie) => !isWebSeries(movie)), [movies]);
  const releasedWebSeries = useMemo(() => movies.filter(isWebSeries), [movies]);
  const featuredMovie = releasedMovies[0] || releasedWebSeries[0];

  const topFiveMovies = useMemo(() => [...releasedMovies].sort(sortByRating).slice(0, 5), [releasedMovies]);
  const topFiveWebSeries = useMemo(() => [...releasedWebSeries].sort(sortByRating).slice(0, 5), [releasedWebSeries]);
  const trendingMovies = useMemo(() => [...releasedMovies].sort(sortByRating).slice(0, 12), [releasedMovies]);

  const boxOfficeTrendingMovies = useMemo(
    () => [...releasedMovies]
      .filter((movie) => {
        const amount = Number(movie.box_office_worldwide);
        return movie.box_office_worldwide !== null &&
          movie.box_office_worldwide !== undefined &&
          movie.box_office_worldwide !== "" &&
          Number.isFinite(amount) && amount > 0;
      })
      .sort((a, b) => Number(b.box_office_worldwide) - Number(a.box_office_worldwide))
      .slice(0, 10),
    [releasedMovies]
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
    return movies.filter((movie) =>
      movie.platforms?.some((name) => name.toLowerCase() === platform.toLowerCase())
    ).slice(0, 10);
  }

  const selectStyle =
    "w-full rounded-lg border border-white/10 bg-[#171717] px-4 py-3 text-xs font-semibold text-white outline-none transition focus:border-red-600";

  return (
    <main className="min-h-screen overflow-hidden bg-[#080808] text-white">
      {/* HEADER */}
      <header className="absolute left-0 top-0 z-40 w-full border-b border-white/[0.06] bg-black/35 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1550px] items-center justify-between gap-4 px-5 py-5 md:px-10">
          <BrandLogo onHomeClick={resetHome} />

          <nav className="hidden items-center gap-7 text-[10px] font-bold uppercase tracking-[1.5px] text-gray-300 md:flex">
            <Link href="/" onClick={resetHome} className="text-red-500">Home</Link>
            <Link href="/movies-update" className="hover:text-red-500">Movies</Link>
            <Link href="/upcoming-movies" className="hover:text-red-500">WEB SERIES</Link>
            <Link href="/box-office" className="hover:text-red-500">Box Office Collection</Link>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/[0.05] text-white hover:bg-red-600"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <button onClick={openSearch} aria-label="Search" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/[0.05] hover:bg-red-600">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" />
              </svg>
            </button>
            <Link href="/admin" className="rounded-md bg-red-600 px-4 py-3 text-[10px] font-black uppercase tracking-wider hover:bg-red-700">Admin</Link>
          </div>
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
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-2xl text-gray-400 hover:bg-red-600 hover:text-white"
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
              <nav className="flex flex-col gap-4 text-xs font-bold uppercase tracking-wider text-gray-400">
                <Link href="/" onClick={resetHome} className="hover:text-red-500">Home</Link>
                <Link href="/movies-update" onClick={() => setMenuOpen(false)} className="hover:text-red-500">Movies</Link>
                <Link href="/upcoming-movies" onClick={() => setMenuOpen(false)} className="hover:text-red-500">Web Series</Link>
                <Link href="/box-office" onClick={() => setMenuOpen(false)} className="hover:text-red-500">Box Office Collection</Link>
              </nav>
            </div>
          </aside>
        </div>
      )}

      {/* SEARCH POPUP */}
      {searchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/85 px-3 pb-10 pt-20 backdrop-blur-md sm:px-6 sm:pt-28">
          <button aria-label="Close search" onClick={closeSearch} className="absolute inset-0 cursor-default" />
          <div className="relative z-10 w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#111114] shadow-2xl">
            <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#211014] to-[#111114] p-5 sm:p-6">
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
                  {Array.from({ length: 8 }).map((_, index) => <div key={index} className="animate-pulse"><div className="aspect-[2/3] rounded-lg bg-white/10" /><div className="mt-2 h-3 rounded bg-white/10" /></div>)}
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
                        {movie.rating && <p className="mt-1 text-[10px] text-yellow-400">★ {movie.rating}</p>}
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
        <section className="border-b border-white/[0.06] bg-[#080808] px-5 pb-8 pt-28 md:px-10 md:pt-32">
          <div className="mx-auto max-w-[1550px]">
            <div className="mb-7 text-center">
              <p className="mb-1 text-[9px] font-bold uppercase tracking-[3px] text-red-500">
                Find titles across your favourite platforms
              </p>
              <h2 className="text-lg font-black uppercase tracking-tight sm:text-2xl">
                Explore <span className="text-red-500">Streaming Platforms</span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              {platforms.map((platform) => (
                <button
                  key={platform}
                  type="button"
                  onClick={() => {
                    setSelectedPlatform(platform);
                    setSelectedCategory("ALL");
                  }}
                  className="group flex h-[92px] w-[155px] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#111] p-4 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:border-white/30 hover:bg-[#191919]"
                >
                  {platform === "Netflix" && (
                    <span className="text-[27px] font-black tracking-[-2px] text-[#E50914] drop-shadow-[0_2px_8px_rgba(229,9,20,0.3)]">
                      NETFLIX
                    </span>
                  )}

                  {platform === "Prime Video" && (
                    <div className="flex flex-col items-center leading-none">
                      <span className="text-[23px] font-bold tracking-[-1.5px] text-white">
                        prime
                      </span>
                      <span className="relative -mt-0.5 text-[17px] font-bold tracking-tight text-[#00A8E1]">
                        video
                        <span className="absolute -bottom-1 left-1 h-[3px] w-[52px] -rotate-[5deg] rounded-full bg-[#00A8E1]" />
                      </span>
                    </div>
                  )}

                  {platform === "JioHotstar" && (
                    <div className="flex flex-col items-center leading-none">
                      <span className="bg-gradient-to-r from-[#00C6FF] via-[#4776E6] to-[#9B51E0] bg-clip-text text-[25px] font-black tracking-[-1.5px] text-transparent">
                        JioHotstar
                      </span>
                      <span className="mt-2 h-[3px] w-16 rounded-full bg-gradient-to-r from-[#00C6FF] via-[#4776E6] to-[#9B51E0]" />
                    </div>
                  )}

                  {platform === "ZEE5" && (
                    <div className="flex items-center gap-2">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-[#A855F7] bg-gradient-to-br from-[#5B21B6] via-[#9333EA] to-[#EC4899] text-[19px] font-black text-white shadow-[0_0_16px_rgba(168,85,247,0.3)]">
                        Z
                      </span>
                      <span className="text-[25px] font-black tracking-[-1px] text-white">
                        ZEE5
                      </span>
                    </div>
                  )}

                  {platform === "SonyLIV" && (
                    <div className="flex flex-col items-center leading-none">
                      <span className="bg-gradient-to-r from-[#FFB000] via-[#FF3D81] to-[#9B4DFF] bg-clip-text text-[27px] font-black tracking-[-1.5px] text-transparent">
                        SONYLIV
                      </span>
                      <span className="mt-2 h-[3px] w-16 rounded-full bg-gradient-to-r from-[#FFB000] via-[#FF3D81] to-[#9B4DFF]" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FEATURED LATEST RELEASE */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#160b0e] via-[#0d0b0c] to-[#080808] px-4 pb-16 pt-10 sm:px-6 md:pt-12">
        <div className="pointer-events-none absolute -right-32 top-10 h-96 w-96 rounded-full bg-red-700/10 blur-[100px]" />
        <div className="relative mx-auto max-w-[1250px]">
          {loading ? (
            <div className="grid animate-pulse items-center gap-6 rounded-3xl border border-white/10 bg-[#151113] p-6 md:grid-cols-[300px_1fr]">
              <div className="mx-auto aspect-[2/3] w-full max-w-[240px] rounded-xl bg-white/10" />
              <div className="space-y-5"><div className="h-3 w-32 rounded bg-white/10" /><div className="h-10 w-3/4 rounded bg-white/10" /><div className="h-4 w-1/2 rounded bg-white/10" /><div className="h-24 rounded bg-white/10" /></div>
            </div>
          ) : featuredMovie ? (
            <>
              <div className="mb-5 flex items-center gap-3">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                <p className="text-[10px] font-black uppercase tracking-[4px] text-red-400">Latest Release</p>
                <span className="h-px flex-1 bg-gradient-to-r from-red-500/40 to-transparent" />
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#21171a] to-[#100e0f] shadow-2xl sm:rounded-3xl">
                <div className="grid items-center gap-0 md:grid-cols-[330px_1fr] lg:grid-cols-[390px_1fr]">
                  <div className="flex items-center justify-center border-b border-white/10 bg-black/30 p-5 sm:p-8 md:border-b-0 md:border-r">
                    <div className="relative w-full max-w-[270px] overflow-hidden rounded-xl border border-white/15 bg-[#090909] shadow-2xl">
                      {featuredMovie.poster ? (
                        <PosterImage src={featuredMovie.poster} alt={featuredMovie.title} fetchPriority="high" className="block h-auto w-full object-contain" />
                      ) : (
                        <div className="flex aspect-[2/3] items-center justify-center p-5 text-center text-sm text-gray-500">{featuredMovie.title}</div>
                      )}
                      <span className="absolute left-3 top-3 rounded-md bg-red-600 px-3 py-1.5 text-[9px] font-black uppercase">Latest</span>
                    </div>
                  </div>

                  <div className="p-6 sm:p-9 md:p-10 lg:p-14">
                    <p className="mb-4 text-[9px] font-black uppercase tracking-[4px] text-red-500">DISCOVER • EXPLORE • FIND WHERE TO WATCH</p>
                    <h1 className="max-w-2xl text-3xl font-black uppercase leading-tight sm:text-4xl lg:text-6xl">{featuredMovie.title}</h1>
                    <div className="mt-6 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase text-gray-300">
                      {featuredMovie.rating && <span className="rounded-md border border-yellow-500/30 bg-yellow-500/10 px-3 py-2 text-yellow-400">★ {featuredMovie.rating} Rating</span>}
                      {featuredMovie.year && <span className="rounded-md border border-white/10 bg-white/[0.05] px-3 py-2">{featuredMovie.year}</span>}
                      <span className="rounded-md border border-white/10 bg-white/[0.05] px-3 py-2">{featuredMovie.category || "MOVIE"}</span>
                      {featuredMovie.genre && <span className="rounded-md border border-white/10 bg-white/[0.05] px-3 py-2">{featuredMovie.genre}</span>}
                      {featuredMovie.release_date && <span className="rounded-md border border-white/10 bg-white/[0.05] px-3 py-2">RELEASED {formatDate(featuredMovie.release_date)}</span>}
                    </div>
                    <div className="my-7 h-px w-full bg-gradient-to-r from-red-500/50 via-white/10 to-transparent" />
                    <p className="max-w-xl text-sm leading-7 text-gray-300 sm:text-base">Explore {featuredMovie.title}, check ratings, trailers and discover available streaming platforms.</p>
                    <div className="mt-9 flex flex-wrap gap-3">
                      <Link href={`/movie/${featuredMovie.slug}`} className="rounded-lg bg-red-600 px-6 py-4 text-[10px] font-black uppercase tracking-wider shadow-lg hover:bg-red-700">Explore Title →</Link>
                      <Link href="/movies-update" className="rounded-lg border border-white/15 bg-white/[0.04] px-6 py-4 text-[10px] font-black uppercase tracking-wider hover:bg-white/10">Browse Movies →</Link>
                    </div>
                    <p className="mt-8 text-[9px] font-bold uppercase tracking-[3px] text-gray-600">MOVIES DEKH • Discover Your Next Favourite</p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#151113] p-10 text-center">
              <h1 className="movie-logo text-3xl text-red-600">MOVIES <span className="text-white">DEKH</span></h1>
              <p className="mt-3 text-sm text-gray-400">No released movies with a release date found.</p>
            </div>
          )}
        </div>
      </section>

      {/* MAIN CONTENT */}
      <div className="relative z-20 mx-auto max-w-[1550px] px-5 md:px-10">

        {!selectedPlatform && watchlistMovies.length > 0 && (
          <MovieRow id="my-watchlist" title="My" accent="Watchlist" subtitle={`${watchlistMovies.length} saved titles`} movies={watchlistMovies} />
        )}

        {selectedPlatform && (
          <section className="mb-14 rounded-xl border border-white/[0.07] bg-[#111] p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="mb-1 text-[9px] font-bold uppercase tracking-[3px] text-red-500">Your selection</p>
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
            <MovieRow id="latest-movies" title="Latest" accent="Movies" subtitle="Newest release dates first" movies={releasedMovies.slice(0, 10)} />
            <MovieRow id="latest-series" title="Latest" accent="Web Series" subtitle="Newest series releases first" movies={releasedWebSeries.slice(0, 10)} />
            <TopFiveSection items={topFiveMovies} label="Movies" />
            <TopFiveSection items={topFiveWebSeries} label="Web Series" />
            <MovieRow id="trending-movies" title="Top Rated" accent="Movies" subtitle="Highest rated movies first" movies={trendingMovies} />

            {boxOfficeTrendingMovies.length > 0 && (
              <section className="mb-16">
                <SectionHeading title="Box Office" accent="Trending Movies" subtitle="Highest worldwide collections" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {boxOfficeTrendingMovies.map((movie, index) => (
                    <Link href={`/movie/${movie.slug}`} key={movie.id} className="group overflow-hidden rounded-xl border border-white/10 bg-[#111] transition hover:-translate-y-1 hover:border-red-600/60 hover:shadow-[0_10px_35px_rgba(220,20,40,0.12)]">
                      <div className="flex gap-3 p-3">
                        <div className="relative h-[132px] w-[88px] shrink-0 overflow-hidden rounded-lg bg-[#202020]">
                          {movie.poster ? <PosterImage src={movie.poster} alt={movie.title} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-gray-500">{movie.title}</div>}
                          <span className="absolute left-1 top-1 rounded bg-red-600 px-2 py-1 text-[9px] font-black">#{index + 1}</span>
                        </div>
                        <div className="min-w-0 flex-1 py-1">
                          <h3 className="line-clamp-2 text-sm font-black leading-5 group-hover:text-red-500">{movie.title}</h3>
                          <p className="mt-1 text-[10px] text-gray-500">{movie.year || ""}</p>
                          <div className="mt-3 space-y-2">
                            <div>
                              <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500">Worldwide Collection</p>
                              <p className="text-sm font-black text-green-400">{formatCrores(movie.box_office_worldwide)}</p>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500">Budget</p>
                                <p className="text-xs font-bold text-white">{formatCrores(movie.box_office_budget)}</p>
                              </div>
                              {movie.box_office_status && <span className="max-w-[105px] truncate rounded-md border border-red-500/30 bg-red-500/10 px-2 py-1 text-[9px] font-black uppercase text-red-300">{movie.box_office_status}</span>}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="border-t border-white/[0.07] px-3 py-2 text-right text-[9px] font-black uppercase tracking-wider text-gray-500 group-hover:text-red-400">View Movie Details →</div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {releasedMovies.length > 0 && (
              <section className="mb-14">
                <SectionHeading title="Featured" accent="Picks" subtitle="Handpicked for movie lovers" id="featured-picks" />
                <div id="featured-picks" className={rowStyle}>
                  {releasedMovies.slice(0, 8).map((movie) => <WideCard key={movie.id} movie={movie} />)}
                </div>
              </section>
            )}

            {platforms.map((platform, index) => (
              <MovieRow key={platform} id={`platform-${index}`} title="Popular on" accent={platform} subtitle="Find where to watch" movies={platformMovies(platform)} />
            ))}

            {upcomingMovies.length > 0 && (
              <section className="mb-16">
                <SectionHeading title="Coming" accent="Soon" subtitle="Upcoming movie releases" id="upcoming-movies" />
                <div id="upcoming-movies" className={rowStyle}>
                  {upcomingMovies.map((movie) => (
                    <Link href={`/movie/${movie.slug}`} key={movie.id} className="group w-[135px] shrink-0 sm:w-[165px] md:w-[180px]">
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
            <p className="mt-3 text-sm text-gray-500">No released movies with release dates found. Check your Admin movie release dates.</p>
            <Link href="/admin" className="mt-6 inline-block rounded bg-red-600 px-6 py-3 text-xs font-bold hover:bg-red-700">OPEN ADMIN</Link>
          </div>
        )}

        <div ref={loadMoreRef} className="h-10 w-full" />
        {loadingMore && <p className="pb-8 text-center text-xs text-gray-500">Loading more movies...</p>}
      </div>

      {/* FOOTER */}
      <footer className="border-t border-white/[0.08] bg-[#050505] px-5 py-10">
        <div className="mx-auto flex max-w-[1550px] flex-wrap items-center justify-between gap-5 md:px-5">
          <BrandLogo onHomeClick={resetHome} />
          <div className="flex flex-wrap gap-5 text-[10px] font-bold uppercase text-gray-500">
            <Link href="/" onClick={resetHome} className="hover:text-red-500">Home</Link>
            <Link href="/movies-update" className="hover:text-red-500">Movies</Link>
            <Link href="/upcoming-movies" className="hover:text-red-500">WEB SERIES</Link>
            <Link href="/box-office" className="hover:text-red-500">Box Office</Link>
          </div>
          <p className="w-full text-[10px] text-gray-600 sm:w-auto">© 2026 MOVIES DEKH. ALL RIGHTS RESERVED.</p>
        </div>
      </footer>
    </main>
  );
}
