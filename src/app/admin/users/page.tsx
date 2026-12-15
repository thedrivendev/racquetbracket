import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatPhone } from "@/lib/phone";
import type { Profile } from "@/lib/types";
import { setRole } from "./actions";

export default async function UsersPage() {
  const me = await requireSuperAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, email, phone, full_name, role").order("created_at");
  const users = (data ?? []) as Profile[];

  return (
    <div className="space-y-6">
      <h1 className="heading-neon text-2xl">Users</h1>
      <p className="text-blush/80">
        New email sign-ups start as <b>player</b>. Promote someone to <b>admin</b> so they can register players and create brackets.
        Players don&apos;t need an account: they look up their court on the Player tab of the sign-in page with their mobile number.
      </p>
      <div className="neon-card overflow-x-auto p-6">
        <table className="w-full text-left text-sm">
          <thead className="font-display text-[0.65rem] uppercase tracking-widest text-neon-cyan">
            <tr>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Email / phone</th>
              <th className="py-2">Role</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-hot-pink/20">
                <td className="py-2 pr-4 font-semibold">{u.full_name || "—"}</td>
                <td className="py-2 pr-4 text-blush/80">{u.email ?? (u.phone ? formatPhone(`+${u.phone.replace(/^\+/, "")}`) : "—")}</td>
                <td className="py-2">
                  {u.id === me.id ? (
                    <span className="chip text-hot-pink">super admin (you)</span>
                  ) : (
                    <form action={setRole} className="flex gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className="field !w-auto !py-1">
                        <option value="player">player</option>
                        <option value="admin">admin</option>
                        <option value="super_admin">super admin</option>
                      </select>
                      <button className="btn btn-ghost !px-3 !py-1">Save</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
