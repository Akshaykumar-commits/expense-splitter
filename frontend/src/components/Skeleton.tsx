export function Skeleton({ rows = 3 }: { rows?: number }) {
  return <div className="skeleton-stack" role="status" aria-label="Loading">
    {Array.from({ length: rows }, (_, index) => <span className={`skeleton-block skeleton-block-${index % 3}`} key={index} />)}
  </div>;
}
