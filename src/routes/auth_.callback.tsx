import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";
import { toast } from "sonner";

const callbackSearchSchema = z.object({
  code: z.string().optional(),
  error: z.string().optional(),
  error_description: z.string().optional(),
});

export const Route = createFileRoute("/auth_/callback")({
  ssr: false,
  validateSearch: (search) => callbackSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Verifying Authentication — Obru" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthCallback,
});

function AuthCallback() {
  const { code, error, error_description } = Route.useSearch();
  const navigate = useNavigate();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function handleExchange() {
      // 1. Check for provider error in query parameters
      if (error || error_description) {
        if (!active) return;
        const msg = "Sign in was cancelled or failed.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      // 2. If no code provided, verify if an active session already exists
      if (!code) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          navigate({ to: "/home", replace: true });
          return;
        }

        if (!active) return;
        const msg = "No valid authentication code was provided.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      // 3. Exchange code for session
      try {
        const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

        if (exchangeError) {
          console.error("[obru-auth] exchangeCodeForSession failed:", exchangeError.message);
          if (!active) return;
          const msg = "Could not verify your sign-in. Please try again.";
          setErrorMessage(msg);
          toast.error(msg);
          return;
        }

        if (data.session) {
          toast.success("Welcome back.");
          navigate({ to: "/home", replace: true });
        } else {
          navigate({ to: "/auth", replace: true });
        }
      } catch (err) {
        console.error("[obru-auth] Unexpected error during code exchange:", err);
        if (!active) return;
        const msg = "An unexpected error occurred. Please try signing in again.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    }

    handleExchange();

    return () => {
      active = false;
    };
  }, [code, error, error_description, navigate]);

  if (errorMessage) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 text-center">
        <div className="surface rise p-8">
          <h1 className="text-2xl font-normal">Authentication failed</h1>
          <p className="mt-3 text-sm text-muted-foreground">{errorMessage}</p>
          <div className="mt-6">
            <Link
              to="/auth"
              replace
              className="ember inline-flex h-12 items-center justify-center rounded-full px-6 text-sm font-medium"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center text-center">
      <span className="ember breathe size-10 rounded-full" />
      <p className="mt-4 text-sm text-muted-foreground">Verifying your sign in…</p>
    </main>
  );
}
