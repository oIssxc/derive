import { Component, type ReactNode } from "react";

interface State {
  error: Error | null;
}

/**
 * Contains a crashing widget to its own card so the rest of the lesson still renders.
 * Interactive visuals are a bonus; a bug in one must never take the lesson text down with it.
 */
export class WidgetErrorBoundary extends Component<
  { name: string; children?: ReactNode },
  State
> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`[Derive] widget <${this.props.name}> crashed:`, error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        data-testid="widget-error"
        className="my-7 rounded-2xl border border-pink/40 bg-panel p-5 text-sm"
      >
        <p className="font-semibold text-pink">
          This interactive visual failed to load.
        </p>
        <p className="mt-1 text-muted">
          The rest of the lesson is unaffected. ({this.props.name}:{" "}
          {this.state.error.message})
        </p>
        <button
          type="button"
          className="mt-3 rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-ink"
          onClick={() => this.setState({ error: null })}
        >
          Try again
        </button>
      </div>
    );
  }
}
