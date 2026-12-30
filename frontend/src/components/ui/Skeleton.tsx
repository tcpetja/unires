export function KpiRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${count === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-surface p-5 space-y-3 animate-pulse">
          <div className="h-3 w-24 rounded bg-slate-200" />
          <div className="h-8 w-20 rounded bg-slate-200" />
          <div className="h-3 w-36 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function ResidenceGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-surface overflow-hidden animate-pulse">
          <div className="aspect-[16/10] w-full bg-slate-200" />
          <div className="p-5 space-y-3">
            <div className="h-4 w-3/4 rounded bg-slate-200" />
            <div className="h-3 w-1/2 rounded bg-slate-100" />
            <div className="flex gap-2 pt-1">
              <div className="h-5 w-16 rounded-md bg-slate-100" />
              <div className="h-5 w-20 rounded-md bg-slate-100" />
            </div>
            <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
              <div className="h-6 w-24 rounded bg-slate-200" />
              <div className="h-5 w-20 rounded-full bg-slate-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card-surface overflow-hidden animate-pulse">
      <div className="h-11 bg-slate-50 border-b border-slate-200 px-4 flex items-center gap-4">
        <div className="h-3 w-24 rounded bg-slate-200" />
        <div className="h-3 w-32 rounded bg-slate-200 hidden sm:block" />
        <div className="h-3 w-20 rounded bg-slate-200 ml-auto" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="h-4 w-44 rounded bg-slate-200" />
              <div className="h-3 w-64 max-w-full rounded bg-slate-100" />
            </div>
            <div className="h-6 w-20 rounded-full bg-slate-100" />
            <div className="h-9 w-20 rounded-lg bg-slate-100 hidden sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
