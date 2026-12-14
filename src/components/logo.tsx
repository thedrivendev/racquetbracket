import Link from "next/link";

export function Logo({ size = "md" }: { size?: "md" | "xl" }) {
  const cls = size === "xl" ? "text-5xl sm:text-7xl" : "text-xl sm:text-2xl";
  return (
    <Link href="/" className={`logo-script ${cls} leading-none`} aria-label="RacquetBracket home">
      RacquetBracket
    </Link>
  );
}
