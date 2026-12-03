export default function Loading() {
  return (
    <main
      className="flex min-h-[60vh] items-center justify-center px-4"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="text-muted-foreground flex items-center gap-3 text-sm">
        <span className="border-border border-t-primary h-4 w-4 animate-spin rounded-full border-2" />
        <span>Loading...</span>
      </div>
    </main>
  );
}
