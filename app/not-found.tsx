import Link from "next/link";
export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div><h1 className="text-2xl font-bold">404</h1><p className="text-ink-2">រកមិនឃើញ / Not found</p>
        <Link href="/" className="btn-primary mt-4">← Home</Link></div>
    </div>
  );
}
