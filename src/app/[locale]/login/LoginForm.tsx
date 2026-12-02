
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm() {
  const t = useTranslations("Login");
  const locale = useLocale();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    const supabase = createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage(t("invalidCredentials"));
      setLoading(false);
      return;
    }

    const user = data.user;

    if (!user) {
      setMessage(t("userError"));
      setLoading(false);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");

    const redirectTo =
      next && next.startsWith("/") && !next.startsWith("//")
        ? next
        : "/";

    const { data: role, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "super_admin")
      .maybeSingle();

    if (roleError) {
      console.error("Role lookup error:", roleError);
      setMessage(t("roleError"));
      setLoading(false);
      return;
    }

    if (role) {
      window.location.replace(`/${locale}`);
      return;
    }

    const { error: businessError } = await supabase
      .from("businesses")
      .select("id")
      .eq("owner_id", user.id)
      .limit(1)
      .maybeSingle();

    if (businessError) {
      console.error("Business lookup error:", businessError);
      setMessage(t("businessError"));
      setLoading(false);
      return;
    }

    const localizedRedirect =
      redirectTo === "/" ? `/${locale}` : `/${locale}${redirectTo}`;

    window.location.replace(localizedRedirect);
  }

  return (
    <div className="mx-auto mt-20 max-w-md p-6">
      <h1 className="mb-6 text-2xl font-bold">
        {t("title")}
      </h1>

      <form onSubmit={handleLogin} className="space-y-4">
        <input
          type="email"
          placeholder={t("email")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full rounded border p-3"
        />

        <input
          type="password"
          placeholder={t("password")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="w-full rounded border p-3"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-black p-3 text-white"
        >
          {loading ? t("loading") : t("submit")}
        </button>
      </form>

      {message && (
        <p className="mt-4 text-sm text-red-600">
          {message}
        </p>
      )}
    </div>
  );
}
