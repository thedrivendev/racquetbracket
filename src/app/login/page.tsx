import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/dashboard";
  if (await getCurrentProfile()) redirect(next);

  return (
    <div className="mx-auto max-w-md py-10">
      <LoginForm initialTab={sp.as === "player" ? "player" : "admin"} next={next} />
    </div>
  );
}
