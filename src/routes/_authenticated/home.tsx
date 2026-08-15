import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listMemories } from "@/lib/memory-client";
import { MemoryCard } from "@/components/obru/memory-card";
import { ObruMark } from "@/components/obru/logo";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Search, LogOut, Sparkles } from "lucide-react";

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

  const { data: memories, isLoading, isError } = useQuery({
    queryKey: ["memories"],
    queryFn: () => listMemories(20),
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  function search(event: React.FormEvent) {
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
          className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent"
        >
          <LogOut className="size-4" />
        </button>
      </header>

      <form onSubmit={search} className="rise mt-8">
        <div className="surface flex items-center gap-3 px-4 py-3.5">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="What are you looking for?"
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
          <p className="surface p-6 text-center text-sm text-muted-foreground">
            Obru couldn't reach your memories. Check your connection and try again.
          </p>
        ) : (memories?.length ?? 0) === 0 ? (
          <div className="surface rise flex flex-col items-center px-6 py-12 text-center">
            <span className="ember breathe flex size-14 items-center justify-center rounded-full">
              <Sparkles className="size-6" />
            </span>
            <h2 className="mt-6 text-2xl">Your memory starts here</h2>
            <p className="mt-2 max-w-[16rem] text-sm text-muted-foreground">
              Capture something you don't want to forget — a shop board, a number, a note.
            </p>
            <Link
              to="/capture"
              className="ember mt-7 flex h-12 items-center justify-center rounded-full px-8 text-sm font-medium"
            >
              Capture
            </Link>
          </div>
        ) : (
          <>
            <h2 className="mb-3 px-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">
              Recent memories
            </h2>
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
        className="ember fixed bottom-7 left-1/2 flex h-16 w-[min(22rem,calc(100vw-2.5rem))] -translate-x-1/2 items-center justify-center gap-3 rounded-full text-base font-medium shadow-[var(--shadow-lift)] transition-transform active:scale-[0.98]"
      >
        <Camera className="size-5" />
        Capture
      </Link>
    </main>
  );
}