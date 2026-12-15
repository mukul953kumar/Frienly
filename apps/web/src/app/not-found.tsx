import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <h1 className="text-3xl font-extrabold text-[#301B35]">404</h1>
      <p className="mt-1 text-sm text-[#8A7C8D]">This page could not be found.</p>
      <Link
        href="/"
        className="mt-4 rounded-full bg-[#D978C7] px-5 py-2.5 text-xs font-semibold text-white"
      >
        Back to Home
      </Link>
    </div>
  );
}
