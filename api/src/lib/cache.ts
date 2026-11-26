// remembers a value for a while, so a busy page doesn't run the same query on every request.
// it lives in the process, so each api process has its own copy; a minute of staleness is fine
// for things like the leaderboard
export function cached<T>(ttlMs: number, load: () => Promise<T>) {
  let value: { data: T; expires: number } | null = null;
  let pending: Promise<T> | null = null;

  return async function get(): Promise<T> {
    if (value && value.expires > Date.now()) return value.data;

    // requests arriving while it loads wait for the same query
    pending ??= load()
      .then((data) => {
        value = { data, expires: Date.now() + ttlMs };
        return data;
      })
      .finally(() => {
        pending = null;
      });

    return pending;
  };
}
