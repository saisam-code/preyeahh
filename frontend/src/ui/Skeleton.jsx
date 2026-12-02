export default function Skeleton({ lines = 3, className = "" }) {
  return (
    <div className={`ui-skeleton ${className}`} role="status" aria-label="Loading">
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}
