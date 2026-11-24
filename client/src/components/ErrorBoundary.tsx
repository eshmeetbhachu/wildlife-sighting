import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { crashed: boolean };

// catches a crash anywhere in the page, shows a way out instead of a blank screen and reports it
export class ErrorBoundary extends Component<Props, State> {
  state: State = { crashed: false };

  static getDerivedStateFromError(): State {
    return { crashed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    fetch('/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: error.message.slice(0, 500),
        stack: `${error.stack ?? ''}\n${info.componentStack ?? ''}`.slice(0, 4000),
        url: window.location.pathname.slice(0, 500),
      }),
    }).catch(() => {});
  }

  render() {
    if (!this.state.crashed) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-ink">
        <div className="max-w-sm space-y-3 text-center">
          <p className="text-4xl" aria-hidden>
            🦉
          </p>
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="text-sm text-muted">
            The page crashed. We&apos;ve logged the problem. Reloading usually fixes it.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              onClick={() => window.location.reload()}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover"
            >
              Reload
            </button>
            <a
              href="/"
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium hover:bg-surface"
            >
              Go to the map
            </a>
          </div>
        </div>
      </div>
    );
  }
}
