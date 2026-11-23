import { useEffect, useState } from 'react';

type Health = {
  status: 'ok' | 'degraded';
  postgis: string | null;
  redis: boolean;
};

// placeholder page for phase 0, it only checks that the api, database and redis are reachable
export default function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then(setHealth)
      .catch(() => setError(true));
  }, []);

  return (
    <main className="p-8 font-mono text-sm">
      <h1 className="mb-4 text-lg font-bold">Wildlife Sighting Map — setup check</h1>

      {error && <p>API: not reachable</p>}
      {!error && !health && <p>Checking...</p>}

      {health && (
        <ul className="space-y-1">
          <li>API: {health.status}</li>
          <li>PostGIS: {health.postgis ?? 'not reachable'}</li>
          <li>Redis: {health.redis ? 'connected' : 'not reachable'}</li>
        </ul>
      )}
    </main>
  );
}
