import { requireAdmin } from "@/lib/auth";
import { BracketForm } from "@/components/bracket-form";
import { APP_TIME_ZONE } from "@/lib/time";

export default async function NewBracketPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="heading-neon text-2xl">New bracket</h1>
      <div className="neon-card p-6">
        <BracketForm />
        <p className="mt-4 text-xs text-blush/60">Times are in {APP_TIME_ZONE.replace("_", " ")}.</p>
      </div>
    </div>
  );
}
