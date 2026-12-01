import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

 console.log("Supabase URL loaded:", !!url);
console.log("Supabase key loaded:", !!key);
console.log("Key length:", key?.length);
console.log("Key prefix:", key?.slice(0, 15));

  return createBrowserClient(url!, key!);
}