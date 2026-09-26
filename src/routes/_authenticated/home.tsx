import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { listMemories } from "@/lib/memory-client";
import { MemoryCard } from "@/components/obru/memory-card";
import { ObruMark } from "@/components/obru/logo";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Search, LogOut, Sparkles, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "Your memory — Obru" },
      { name: "description", content: "Everything you asked Obru to remember, in one calm place." },
      { property: "og:title", content: "Your memory — Obru" },
      { property: "og:description", content: "Capture once. Find anytime." },
    ],
  }),
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");

  const {
    data: memories,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["memories"],
    queryFn: () => listMemories(50),
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    navigate({ to: "/search", search: { q: query.trim() } });
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-32 pt-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ObruMark className="size-8" />
          <div>
            <div className="font-display text-xl leading-none">Obru</div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Capture once. Find anytime.
            </div>
          </div>
        </div>
        <button
          onClick={signOut}
          aria-label="Sign out"
          title="Sign out"
          className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent"
        >
          <LogOut className="size-4" />
        </button>
      </header>

      <form onSubmit={handleSearch} className="rise mt-8">
        <div className="surface flex items-center gap-3 px-4 py-3.5">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your memories…"
            className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
            enterKeyHint="search"
          />
        </div>
      </form>

      <section className="mt-8">
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="surface h-24 animate-pulse opacity-60" />
            ))}
          </div>
        ) : isError ? (
          <div className="surface p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Obru couldn't reach your memories right now.
            </p>
            <button
              onClick={() => refetch()}
              disabled={isRefetching}
              className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-primary hover:underline"
            >
              <RefreshCw className={`size-3.5 ${isRefetching ? "animate-spin" : ""}`} />
              Try again
            </button>
          </div>
        ) : (memories?.length ?? 0) === 0 ? (
          <div className="surface rise flex flex-col items-center px-6 py-12 text-center">
            <span className="ember breathe flex size-14 items-center justify-center rounded-full">
              <Sparkles className="size-6" />
            </span>
            <h2 className="mt-6 text-2xl font-normal">Your memory starts here</h2>
            <p className="mt-2 max-w-[16rem] text-sm text-muted-foreground leading-relaxed">
              Capture something you don't want to forget — a note, a thought, a detail.
            </p>
            <Link
              to="/capture"
              className="ember mt-7 flex h-12 items-center justify-center gap-2 rounded-full px-8 text-sm font-medium shadow-[var(--shadow-soft)] transition-transform active:scale-95"
            >
              <Plus className="size-4" />
              Capture memory
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                Recent memories
              </h2>
              <span className="text-xs text-muted-foreground">
                {memories!.length} {memories!.length === 1 ? "item" : "items"}
              </span>
            </div>
            <div className="space-y-3">
              {memories!.map((memory) => (
                <MemoryCard key={memory.id} memory={memory} />
              ))}
            </div>
          </>
        )}
      </section>

      <Link
        to="/capture"
        className="ember fixed bottom-7 left-1/2 flex h-16 w-[min(22rem,calc(100vw-2.5rem))] -translate-x-1/2 items-center justify-center gap-2 rounded-full text-base font-medium shadow-[var(--shadow-lift)] transition-transform active:scale-[0.98]"
      >
        <Plus className="size-5" />
        Capture memory
      </Link>
    </main>
  );
}