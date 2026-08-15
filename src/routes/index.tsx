import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ObruWordmark } from "@/components/obru/logo";
import { Camera, Search, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Obru — Capture Once. Find Anytime." },
      {
        name: "description",
        content:
          "Obru remembers what you capture. Save a photo or a note, then find it later just by asking in your own words.",
      },
      { property: "og:title", content: "Obru — Capture Once. Find Anytime." },
      {
        property: "og:description",
        content: "Your personal external memory. Capture a photo or note, find it later by asking.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home", replace: true });
      else setChecking(false);
    });
  }, [navigate]);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="ember breathe size-10 rounded-full" />
      </div>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-6 pb-12 pt-10">
      <ObruWordmark />

      <div className="rise mt-16 flex-1">
        <h1 className="text-[2.75rem] leading-[1.05]">
          Capture once.
          <br />
          <span className="italic text-primary">Find anytime.</span>
        </h1>
        <p className="mt-5 text-base leading-relaxed text-muted-foreground">
          Obru is your external memory. Snap a shop board, a poster, a number on a wall — then just
          ask for it later, in your own words.
        </p>

        <ul className="mt-10 space-y-4">
          {[
            { icon: Camera, text: "Capture a photo or a note in one tap" },
            { icon: Sparkles, text: "Obru quietly understands what's inside" },
            { icon: Search, text: "Ask for it later like you'd ask a friend" },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="surface flex items-center gap-4 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Icon className="size-5" />
              </span>
              <span className="text-sm">{text}</span>
            </li>
          ))}
        </ul>
      </div>

      <Link
        to="/auth"
        className="ember mt-12 flex h-14 items-center justify-center rounded-full text-base font-medium shadow-[var(--shadow-lift)] transition-transform active:scale-[0.98]"
      >
        Start remembering
      </Link>
    </main>
  );
}
