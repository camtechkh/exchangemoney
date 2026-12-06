"use client";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-md p-6 text-center">
      <h2 className="font-bold">មានបញ្ហា / Something went wrong</h2>
      <p className="mt-2 text-sm text-ink-2">{error.message}</p>
      <button onClick={reset} className="btn-primary mt-4">ព្យាយាមម្ដងទៀត / Retry</button>
    </div>
  );
}
