import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { searchMemoriesFn } from "@/lib/memories.functions";
import { MemoryCard } from "@/components/obru/memory-card";
import type { Memory } from "@/lib/memory-client";
import { ArrowLeft, Search as SearchIcon, Sparkles } from "lucide-react";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/search")({
  validateSearch: z.object({ q: z.string().catch("") }),
  head: () => ({
    meta: [
      { title: "Search your memory — Obru" },
      { name: "description", content: "Ask Obru for anything you saved, in your own words." },
      { property: "og:title", content: "Search your memory — Obru" },
      { property: "og:description", content: "Capture once. Find anytime." },
    ],
  }),
  component: SearchPage,
});

function SearchPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();
  const ask = useServerFn(searchMemoriesFn);
  const [draft, setDraft] = useState(q);

  useEffect(() => setDraft(q), [q]);

  const { data, isFetching, isError } = useQuery({
    queryKey: ["search", q],
    queryFn: () => ask({ data: { query: q } }),
    enabled: q.trim().length > 0,
    staleTime: 60_000,
  });

  const results = (data?.results ?? []) as unknown as Memory[];

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-20 pt-8">
      <header className="flex items-center gap-3">
        <Link
          to="/home"
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
          aria-label="Back"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <form
          className="flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) navigate({ to: "/search", search: { q: draft.trim() } });
          }}
        >
          <div className="surface flex items-center gap-3 px-4 py-3">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="What are you looking for?"
              className="w-full bg-transparent text-sm outline-none"
              enterKeyHint="search"
            />
          </div>
        </form>
      </header>

      {isFetching && (
        <div className="mt-10 flex flex-col items-center text-center">
          <span className="ember breathe size-10 rounded-full" />
          <p className="mt-4 text-sm text-muted-foreground">Looking through your memory…</p>
        </div>
      )}

      {!isFetching && isError && (
        <p className="surface mt-8 p-6 text-center text-sm text-muted-foreground">
          Obru couldn't search right now. Check your connection and try again.
        </p>
      )}

      {!isFetching && !isError && q.trim() && (
        <>
          {data?.answer && (
            <div className="surface rise mt-8 p-5">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" />
                {data.confident ? "Obru remembers" : "Obru isn't certain"}
              </div>
              <p className="mt-3 text-lg leading-relaxed">{data.answer}</p>
            </div>
          )}

          {results.length > 0 ? (
            <section className="mt-8">
              <h2 className="mb-3 px-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                {data?.answer ? "Where this came from" : "Closest matches"}
              </h2>
              <div className="space-y-3">
                {results.map((memory) => (
                  <MemoryCard key={memory.id} memory={memory} />
                ))}
              </div>
            </section>
          ) : (
            <div className="surface rise mt-10 px-6 py-12 text-center">
              <h2 className="text-2xl">Nothing found yet</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Try fewer words — like “plumber” or “restaurant” — or capture it now so Obru knows
                it next time.
              </p>
              <Link
                to="/capture"
                className="ember mt-7 inline-flex h-12 items-center justify-center rounded-full px-8 text-sm font-medium"
              >
                Capture
              </Link>
            </div>
          )}
        </>
      )}
    </main>
  );
}
