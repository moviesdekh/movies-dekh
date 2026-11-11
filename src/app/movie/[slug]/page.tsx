
import { notFound } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const instant = false;

type Movie = {
  id: number;
  title: string;
  slug: string;
  year: string | null;
  category: string | null;
  poster: string | null;
  rating: string | null;
  genre: string | null;
  director: string | null;
  language: string | null;
  quality: string | null;
  story: string | null;
};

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

  if (error) {
    throw new Error("Movie load nahi hui: " + error.message);
  }

  if (!movie) {
    notFound();
  }

  const { data: allMovies } = await supabase
    .from("movies")
    .select("id, title, slug, poster")
    .order("id", { ascending: false });

  return (
    <main className="min-h-screen bg-black text-white">

      {/* HEADER */}
      <header className="border-b border-white/10 bg-[#101010] px-4 py-5">
        <div className="mx-auto max-w-6xl">
          <Link href="/">
            <h1
              className="movie-logo text-3xl sm:text-4xl"
              style={{
                fontFamily: "Nosifer, cursive",
                textShadow: "2px 3px 2px #450000, 0 0 10px #a00000",
              }}
            >
              <span className="text-red-600">MOV</span>
              <span className="text-white">IES</span>
              <span className="ml-2 text-red-600">DE</span>
              <span className="text-white">KH</span>
            </h1>
          </Link>
        </div>
      </header>

      {/* TOP MOVIE POSTERS */}
      <div className="border-b border-white/10 bg-[#111] p-3">
        <div className="mx-auto flex max-w-6xl gap-3 overflow-x-auto">
          {(allMovies || []).map((item) => (
            <Link
              href={`/movie/${item.slug}`}
              key={item.id}
              title={item.title}
              className="relative h-24 w-16 shrink-0 overflow-hidden rounded bg-[#222]"
            >
              {item.poster ? (
                <img
                  src={item.poster}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full items-center justify-center text-xs text-gray-500">
                  No Poster
                </span>
              )}
            </Link>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-3 py-6">

        {/* BREADCRUMB */}
        <p className="mb-5 text-sm text-gray-400">
          <Link href="/" className="hover:text-red-500">
            Home
          </Link>
          {" / Movies / "}
          {movie.title}
        </p>

        {/* MOVIE POSTER */}
        <h2 className="mb-5 text-center text-xl font-bold">
          {movie.title}
        </h2>

        <div className="mx-auto w-full max-w-[300px]">
          <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-[#181818]">
            {movie.poster ? (
              <img
                src={movie.poster}
                alt={movie.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-gray-500">
                No Poster Available
              </div>
            )}
          </div>
        </div>

        {/* MOVIE DETAILS */}
        <section
          className="mx-auto my-6 w-full max-w-3xl"
          style={{ textAlign: "center" }}
        >
          <h2 className="mb-4 text-xl font-bold text-white">
            {movie.title}
          </h2>

          <div className="space-y-3 text-[15px] leading-7 text-gray-200">
            <p>
              <strong>Year: </strong>
              {movie.year || "Not added"}
            </p>

            <p>
              <strong>IMDb Rating: </strong>
              <span className="text-yellow-400">
                {movie.rating || "Not added"}
              </span>
            </p>

            <p>
              <strong>Genre: </strong>
              {movie.genre || movie.category || "Not added"}
            </p>

            <p>
              <strong>Director: </strong>
              {movie.director || "Not added"}
            </p>

            <p>
              <strong>Language: </strong>
              {movie.language || "Not added"}
            </p>

            <p>
              <strong>Quality: </strong>
              {movie.quality || "Not added"}
            </p>
          </div>

          <h3 className="mb-3 mt-7 text-lg font-bold text-white">
            Movie Story
          </h3>

          <p className="text-[15px] leading-7 text-gray-300">
            {movie.story || "Movie story will be added soon."}
          </p>
        </section>

        {/* SCREENSHOTS */}
        <section className="mt-10">
          <h2 className="mb-5 border-b border-white/20 pb-3 text-center text-xl font-bold text-red-500">
            {movie.title} Screenshots
          </h2>

          <p className="text-center text-sm text-gray-500">
            Screenshots will be added soon.
          </p>
        </section>

        {/* DOWNLOAD OPTIONS */}
        <section className="mt-10" id="download-links">
          <h2 className="mb-5 border-b border-white/20 pb-3 text-center text-xl font-bold text-red-500">
            Download Options
          </h2>

          <div className="border border-white/10 bg-[#111] p-5 text-center">
            <p className="font-bold text-blue-400">
              {movie.title}
            </p>

            <p className="mt-2 text-xs text-gray-500">
              Authorized viewing or download links can be added here.
            </p>
          </div>
        </section>

        {/* TRAILER */}
        <section className="mt-10">
          <h2 className="mb-5 text-center text-xl font-bold text-red-500">
            Movie Trailer
          </h2>

          <div className="flex aspect-video items-center justify-center rounded-lg border border-white/10 bg-[#181818] text-gray-400">
            Trailer will be added here
          </div>
        </section>

        {/* COMMENTS */}
        <section className="mt-10 border-t border-white/20 py-7">
          <h2 className="mb-5 text-2xl font-bold">
            Leave a Reply
          </h2>

          <p className="mb-4 text-sm text-gray-400">
            Your email address will not be published.
          </p>

          <textarea
            placeholder="Write your comment..."
            rows={5}
            className="w-full rounded border border-gray-700 bg-[#101010] p-4 text-sm text-white outline-none focus:border-blue-500"
          />

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Name"
              className="rounded border border-gray-700 bg-[#101010] p-3 text-sm text-white"
            />

            <input
              type="email"
              placeholder="Email"
              className="rounded border border-gray-700 bg-[#101010] p-3 text-sm text-white"
            />
          </div>

          <button
            type="button"
            disabled
            className="mt-5 cursor-not-allowed rounded bg-blue-700 px-7 py-3 font-bold text-white opacity-70"
          >
            Post Comment
          </button>

          <div className="mt-8 border-t border-white/10 pt-5">
            <h3 className="mb-3 text-lg font-bold">
              Comments
            </h3>

            <p className="text-sm text-gray-500">
              No comments yet. Be the first to comment!
            </p>
          </div>

          <p className="mt-3 text-xs text-gray-500">
            Comments will work after connecting a database.
          </p>
        </section>

      </div>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#101010] p-5 text-center text-xs text-gray-500">
        © 2026 MOVIES DEKH
      </footer>

    </main>
  );
}
