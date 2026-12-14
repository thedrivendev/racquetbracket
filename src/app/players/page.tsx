import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Player } from "@/lib/types";
import { PlayerForm } from "./player-form";
import { PlayersTable } from "./players-table";

export default async function PlayersPage() {
  const profile = await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("players").select("*").order("name");
  const players = (data ?? []) as Player[];

  return (
    <div className="space-y-8">
      <h1 className="heading-neon text-2xl">Players</h1>
      <section className="neon-card p-6">
        <h2 className="heading-neon mb-4 text-sm">Register a player</h2>
        <PlayerForm />
      </section>
      <section className="neon-card p-6">
        <h2 className="heading-neon mb-4 text-sm">Registry ({players.length})</h2>
        <PlayersTable players={players} currentUserId={profile.id} isSuperAdmin={profile.role === "super_admin"} />
      </section>
    </div>
  );
}
