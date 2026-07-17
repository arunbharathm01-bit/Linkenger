export default function LoadingSkeleton({ variant = 'card' }) {
  if (variant === 'page') {
    return (
      <div className="min-h-screen p-6">
        <div className="mx-auto grid max-w-6xl gap-4">
          <div className="h-16 animate-pulse rounded-2xl bg-white/8" />
          <div className="grid gap-4 md:grid-cols-3">
            <div className="h-72 animate-pulse rounded-2xl bg-white/8 md:col-span-2" />
            <div className="h-72 animate-pulse rounded-2xl bg-white/8" />
          </div>
        </div>
      </div>
    );
  }
  return <div className="h-24 animate-pulse rounded-2xl bg-white/8" />;
}
