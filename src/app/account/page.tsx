import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PasswordForm, ProfileForm } from "./account-forms";

export const metadata = { title: "Account · RacquetBracket" };

export default async function AccountPage() {
  const profile = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const email = user?.email ?? profile.email ?? "";
  const pendingEmail = user?.new_email && user.new_email !== email ? user.new_email : null;
  // The form shows local US numbers as 111-111-1111.
  const phone = profile.phone?.startsWith("+1") ? profile.phone.slice(2) : (profile.phone ?? "");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="heading-neon text-2xl">Account</h1>

      <section className="neon-card space-y-5 p-4 sm:p-6">
        <h2 className="heading-neon text-lg">Profile</h2>
        <ProfileForm fullName={profile.full_name ?? ""} email={email} phone={phone} pendingEmail={pendingEmail} />
      </section>

      <section className="neon-card space-y-5 p-4 sm:p-6">
        <h2 className="heading-neon text-lg">Password</h2>
        {user?.email ? (
          <PasswordForm email={user.email} />
        ) : (
          <p className="text-sm text-blush/70">Add an email address above to set a password.</p>
        )}
      </section>

      <section className="neon-card flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6">
        <div>
          <h2 className="heading-neon text-lg">Sign out</h2>
          <p className="mt-1 text-sm text-blush/70">End your session on this device.</p>
        </div>
        <form action="/auth/signout" method="post">
          <button className="btn btn-ghost">Sign out</button>
        </form>
      </section>
    </div>
  );
}
