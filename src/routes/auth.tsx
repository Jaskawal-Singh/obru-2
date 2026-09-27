import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ObruWordmark } from "@/components/obru/logo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in to Obru" },
      { name: "description", content: "Sign in or create your private Obru memory." },
      { property: "og:title", content: "Sign in to Obru" },
      { property: "og:description", content: "Your memories stay private to you." },
    ],
  }),
  component: AuthPage,
});

function getAuthErrorMessage(error: unknown, mode: "signin" | "signup"): string {
  if (!error || typeof error !== "object") {
    return "Something didn't work. Please try again.";
  }

  const err = error as { code?: string; message?: string; status?: number };
  const code = (err.code ?? "").toLowerCase();
  const message = (err.message ?? "").toLowerCase();

  // 1. Email send rate limit
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    err.status === 429 ||
    message.includes("rate limit")
  ) {
    return "Email verification rate limit exceeded. Please wait a few minutes before trying again.";
  }

  // 2. User already registered
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("already registered") ||
    message.includes("already exists") ||
    message.includes("user already registered")
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  // 3. Weak or pwned password
  if (
    code === "weak_password" ||
    message.includes("weak") ||
    message.includes("pwned") ||
    message.includes("password should be at least")
  ) {
    return "That password is too weak or has appeared in a data breach. Please pick a stronger password.";
  }

  // 4. Invalid credentials
  if (
    code === "invalid_credentials" ||
    code === "invalid_grant" ||
    message.includes("invalid login") ||
    message.includes("invalid credentials")
  ) {
    return "That email and password don't match. Please check your credentials.";
  }

  // 5. Invalid email format
  if (code === "validation_failed" || message.includes("email address is invalid")) {
    return "Please enter a valid email address.";
  }

  // Safe fallback
  return mode === "signup"
    ? "Could not create your account right now. Please try again."
    : "Could not sign in right now. Please try again.";
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentEmail, setSentEmail] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home", replace: true });
    });
  }, [navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: { display_name: name.trim() || email.split("@")[0] },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setSentEmail(true);
          return;
        }
        navigate({ to: "/home", replace: true });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        navigate({ to: "/home", replace: true });
      }
    } catch (error) {
      console.error("[obru-auth] Authentication error:", error);
      toast.error(getAuthErrorMessage(error, mode));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        console.error("[obru-auth] Google sign-in failed:", error.message);
        toast.error("Google sign-in is not available right now.");
        setBusy(false);
        return;
      }
      // Browser redirects to the OAuth provider URL
    } catch (error) {
      console.error("[obru-auth] Google sign-in unexpected error:", error);
      toast.error("Google sign-in could not be started. Please try again.");
      setBusy(false);
    }
  }

  if (sentEmail) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
        <div className="surface rise p-8 text-center">
          <h1 className="text-2xl font-normal">Check your email</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            We sent a confirmation link to {email}. Open it to start your memory.
          </p>
          <div className="mt-6">
            <button
              onClick={() => {
                setSentEmail(false);
                setMode("signin");
              }}
              className="text-xs text-primary hover:underline"
            >
              Back to sign in
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-6 pb-12 pt-10">
      <Link to="/">
        <ObruWordmark />
      </Link>

      <div className="rise mt-14">
        <h1 className="text-3xl font-normal">{mode === "signin" ? "Welcome back" : "Your memory starts here"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "signin"
            ? "Everything you saved is waiting."
            : "Private to you. Nothing is shared."}
        </p>

        <button
          type="button"
          onClick={google}
          disabled={busy}
          className="surface mt-8 flex h-13 w-full items-center justify-center gap-3 py-3.5 text-sm font-medium transition-transform active:scale-[0.99] disabled:opacity-60"
        >
          <GoogleGlyph />
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-4 text-xs uppercase tracking-widest text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-2">
              <Label htmlFor="name">Your name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Optional"
                className="h-12 rounded-2xl bg-card"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 rounded-2xl bg-card"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 rounded-2xl bg-card"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="ember flex h-14 w-full items-center justify-center rounded-full text-base font-medium shadow-[var(--shadow-lift)] transition-transform active:scale-[0.98] disabled:opacity-70"
          >
            {busy ? (
              <Loader2 className="size-5 animate-spin" />
            ) : mode === "signin" ? (
              "Sign in"
            ) : (
              "Create my memory"
            )}
          </button>
        </form>

        <button
          type="button"
          className="mt-6 w-full text-sm text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        >
          {mode === "signin" ? "New to Obru? Create an account" : "Already have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}

function GoogleGlyph() {
  return (
    <svg className="size-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z"
      />
    </svg>
  );
}