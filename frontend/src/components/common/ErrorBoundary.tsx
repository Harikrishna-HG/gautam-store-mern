import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertIcon } from '../icons';

interface Props {
  children: ReactNode;
  /** Customises the recovery UI, e.g. to keep a shopper's cart intact. */
  label?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Catches render-time errors so one broken component cannot blank the page.
 *
 * A class component is required here: React exposes no hook equivalent of
 * `componentDidCatch`.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // In production this is where an error reporter would be called.
    console.error('Unhandled UI error', error, info.componentStack);
  }

  private readonly reset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  override render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        role="alert"
        className="container-page flex flex-col items-center justify-center py-20 text-center"
      >
        <span className="mb-4 rounded-full bg-red-100 p-3 text-red-600">
          <AlertIcon className="h-6 w-6" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink-950">
          {this.props.label ?? 'This section could not be displayed'}
        </h1>
        <p className="mt-2 max-w-md text-ink-500">
          An unexpected error interrupted the page. Reloading usually fixes it, and nothing you
          added to your cart has been lost.
        </p>

        {import.meta.env.DEV && this.state.error ? (
          <pre className="mt-6 max-w-2xl overflow-auto rounded-lg bg-ink-950 p-4 text-left text-xs text-ink-100">
            {this.state.error.message}
          </pre>
        ) : null}

        <div className="mt-8 flex gap-3">
          <button type="button" onClick={this.reset} className="btn-primary">
            Try again
          </button>
          <button type="button" onClick={() => window.location.reload()} className="btn-secondary">
            Reload the page
          </button>
        </div>
      </div>
    );
  }
}
