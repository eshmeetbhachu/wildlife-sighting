export function PageLoader() {
  return (
    <div className="flex justify-center py-24" role="status">
      <span className="size-6 animate-spin rounded-full border-2 border-line border-t-accent" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
