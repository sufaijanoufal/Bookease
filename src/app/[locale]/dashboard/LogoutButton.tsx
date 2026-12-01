"use client"

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";


export default function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {

    const supabase = createClient();

    const {error} = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error.message);
      return;
    }

    router.push("/login");
    router.refresh();
  }
  return (
    <button
      onClick={handleLogout}
      className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600">
        Logout
      </button>
  );
}