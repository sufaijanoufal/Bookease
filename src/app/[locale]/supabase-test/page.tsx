import { createClient } from "@/lib/supabase/server";

export default async function SupabaseTestPage() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getUser();

  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Supabase Connection Test</h1>

      {error ? (
        <p className="mt-4 text-red-600">
          Connection response: {error.message}
        </p>
      ) : (
        <p className="mt-4 text-green-600">
          Supabase connected successfully!
        </p>
      )}

      <p className="mt-2">
        {data.user ? `Logged in as: ${data.user.email}` : "No user is logged in yet."}
      </p>
    </main>
  );
}