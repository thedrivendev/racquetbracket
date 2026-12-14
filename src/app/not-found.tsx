import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-6 py-20 text-center">
      <p className="logo-script text-6xl">Out!</p>
      <p className="text-blush/80">That page isn&apos;t here, or you don&apos;t have access to it.</p>
      <Link href="/dashboard" className="btn btn-pink">Back to brackets</Link>
    </div>
  );
}
