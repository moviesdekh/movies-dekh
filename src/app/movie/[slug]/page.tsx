
import { notFound } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const instant = false;

function getYouTubeEmbed(url: string) {
  try {
    const parsed = new URL(url);
    let videoId = "";

    if (parsed.hostname.includes("youtu.be")) {
      videoId = parsed.pathname.slice(1);
    } else if (parsed.hostname.includes("youtube.com")) {
      videoId =
        parsed.searchParams.get("v") ||
        parsed.pathname.split("/embed/")[1]?.split("/")[0] ||
        parsed.pathname.split("/shorts/")[1]?.split("/")[0] ||
        "";
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

    return `https://www.youtube.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

export default async function MovieDetails({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { data: movie, error } = await supabase
    .from("movies")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw new Error("Movie load nahi hui: " + error.message);
  if (!movie) notFound();

  const { data: allMovies } = await supabase
    .from("movies")
    .select("id, title, slug, poster, year, rating")
    .neq("slug", slug)
    .order("id", { ascending: false })
    .limit(8);

  const screenshots: string[] = Array.isArray(movie.screenshots)
    ? movie.screenshots
    : [];

  const trailerEmbed = movie.trailer_url
    ? getYouTubeEmbed(movie.trailer_url)
    : null;

  const viewingUrl =
    typeof movie.viewing_url === "string" &&
    /^https?:\/\//i.test(movie.viewing_url)
      ? movie.viewing_url
      : null;

  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-black/95 px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/">
            <h1 className="movie-logo text-2xl sm:text-4xl" style={{ fontFamily: "Nosifer, cursive" }}>
              <span className="text-red-600">MOV</span>
              <span className="text-white">IES</span>
              <span className="ml-2 text-red-600">DE</span>
              <span className="text-white">KH</span>
            </h1>
          </Link>
          <Link href="/" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold">
            Home
          </Link>
        </div>
      </header>

      <div className="border-b border-white/10 bg-[#111] p-3">
        <div className="mx-auto flex max-w-6xl gap-3 overflow-x-auto">
          {(allMovies || []).map((item) => (
            <Link href={`/movie/${item.slug}`} key={item.id} title={item.title}
              className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10">
              {item.poster ? (
                <img src={item.poster} alt={item.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center bg-[#222] text-xs text-gray-500">No Image</div>
              )}
            </Link>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8">
        <p className="mb-7 text-sm text-gray-500">
          <Link href="/" className="hover:text-red-500">Home</Link>
          {" / "}
          <span className="text-gray-300">{movie.title}</span>
        </p>

        <section className="grid gap-8 md:grid-cols-[280px_1fr]">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#151515]">
            {movie.poster ? (
              <img src={movie.poster} alt={movie.title} className="aspect-[2/3] w-full object-cover" />
            ) : (
              <div className="flex aspect-[2/3] items-center justify-center text-gray-500">No Poster Available</div>
            )}
          </div>

          <div className="flex flex-col justify-center">
            <span className="mb-3 w-fit rounded bg-red-600 px-3 py-1 text-xs font-bold uppercase">
              {movie.category || "Movie"}
            </span>
            <h2 className="mb-4 text-3xl font-extrabold sm:text-5xl">{movie.title}</h2>

            <div className="mb-6 flex flex-wrap gap-3 text-sm">
              <span className="rounded-lg bg-[#1c1c1c] px-4 py-2 text-yellow-400">★ {movie.rating || "N/A"} IMDb</span>
              <span className="rounded-lg bg-[#1c1c1c] px-4 py-2">{movie.year || "Year N/A"}</span>
              <span className="rounded-lg bg-[#1c1c1c] px-4 py-2">{movie.quality || "Quality N/A"}</span>
            </div>

            <div className="grid grid-cols-2 gap-4 rounded-xl border border-white/10 bg-[#111] p-5 text-sm sm:grid-cols-3">
              <div><p className="mb-1 text-gray-500">Genre</p><p>{movie.genre || movie.category || "Not added"}</p></div>
              <div><p className="mb-1 text-gray-500">Language</p><p>{movie.language || "Not added"}</p></div>
              <div><p className="mb-1 text-gray-500">Director</p><p>{movie.director || "Not added"}</p></div>
            </div>

            <a href="#story" className="mt-7 w-fit rounded-lg bg-red-600 px-7 py-3 font-bold">Explore Movie ↓</a>
          </div>
        </section>

        <section id="story" className="mt-14">
          <h2 className="mb-5 border-l-4 border-red-600 pl-4 text-2xl font-extrabold">Movie Story</h2>
          <div className="rounded-xl border border-white/10 bg-[#111] p-6">
            <h3 className="mb-3 text-xl font-bold">{movie.title}</h3>
            <p className="text-sm leading-8 text-gray-300">{movie.story || "Movie story will be added soon."}</p>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="mb-5 border-l-4 border-red-600 pl-4 text-2xl font-extrabold">Movie Screenshots</h2>
          {screenshots.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {screenshots.map((url, index) => (
                /^https?:\/\//i.test(url) ? (
                  <div key={`${url}-${index}`} className="overflow-hidden rounded-xl border border-white/10 bg-[#111]">
                    <img src={url} alt={`${movie.title} screenshot ${index + 1}`} className="w-full object-cover" />
                  </div>
                ) : null
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#111] p-10 text-center text-gray-500">Screenshots will be added soon.</div>
          )}
        </section>

        <section className="mt-14">
          <h2 className="mb-5 border-l-4 border-red-600 pl-4 text-2xl font-extrabold">Movie Trailer</h2>
          {trailerEmbed ? (
            <div className="aspect-video overflow-hidden rounded-xl border border-white/10 bg-[#151515]">
              <iframe src={trailerEmbed} title={`${movie.title} Trailer`} className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
            </div>
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-xl border border-white/10 bg-[#151515] text-gray-500">Trailer will be added soon.</div>
          )}
        </section>

        <section id="download-links" className="mt-14">
          <h2 className="mb-5 border-l-4 border-red-600 pl-4 text-2xl font-extrabold">Watch / Download</h2>
          <div className="rounded-xl border border-white/10 bg-[#111] p-6 text-center">
            <h3 className="mb-2 text-xl font-bold">{movie.title}</h3>
            <p className="mb-5 text-sm text-gray-500">Authorized viewing or download link</p>
            {viewingUrl ? (
              <a href={viewingUrl} target="_blank" rel="noopener noreferrer" className="inline-block rounded-lg bg-red-600 px-8 py-3 font-bold">
                WATCH / DOWNLOAD
              </a>
            ) : (
              <span className="inline-block rounded-lg bg-gray-700 px-7 py-3 font-bold text-gray-300">Link Coming Soon</span>
            )}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="mb-6 border-l-4 border-red-600 pl-4 text-2xl font-extrabold">You May Also Like</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {(allMovies || []).map((item) => (
              <Link key={item.id} href={`/movie/${item.slug}`}
                className="group overflow-hidden rounded-xl border border-white/10 bg-[#111]">
                {item.poster ? (
                  <img src={item.poster} alt={item.title} className="aspect-[2/3] w-full object-cover" />
                ) : (
                  <div className="flex aspect-[2/3] items-center justify-center bg-[#222] text-xs text-gray-500">No Poster</div>
                )}
                <div className="p-3">
                  <h3 className="truncate text-sm font-bold">{item.title}</h3>
                  <p className="mt-1 text-xs text-gray-500">{item.year || "Year N/A"} · ★ {item.rating || "N/A"}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <footer className="mt-16 border-t border-white/10 bg-[#101010] px-4 py-7 text-center text-xs text-gray-500">
        © 2026 MOVIES DEKH. All Rights Reserved.
      </footer>
    </main>
  );
}
