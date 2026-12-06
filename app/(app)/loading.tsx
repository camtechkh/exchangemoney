export default function Loading() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-7 w-48 rounded bg-line" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl bg-white border border-line" />)}
      </div>
      <div className="h-72 rounded-xl border border-line bg-white" />
    </div>
  );
}
