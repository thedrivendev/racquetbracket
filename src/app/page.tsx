import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";

export default async function Home() {
  if (await getCurrentProfile()) redirect("/dashboard");

  return (
    <section className="flex flex-col items-center gap-10 py-16 text-center">
      <h1 className="logo-script text-4xl leading-tight sm:text-6xl lg:text-7xl">RacquetBracket</h1>
      <p className="heading-neon max-w-xl text-sm sm:text-base">Courts. Partners. Neon.</p>
      <p className="max-w-xl text-blush/80">
        Build singles or doubles court brackets, randomize who plays where — or mix NTRP levels with Combo mode — and
        post every player&apos;s court the moment it&apos;s locked in.
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        <Link href="/login" className="btn btn-pink">
          Admin sign in
        </Link>
        <Link href="/login?as=player" className="btn btn-cyan">
          Player sign in
        </Link>
      </div>
    </section>
  );
}
