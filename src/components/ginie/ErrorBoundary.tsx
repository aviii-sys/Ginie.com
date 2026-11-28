import { Component, type ErrorInfo, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/ginie/Logo";
import { isChunkLoadError, reloadForNewVersion, reportError } from "@/lib/monitoring";

interface Props {
  children: ReactNode;
  /** Changing this (e.g. the route) clears the error, so navigating away recovers. */
  resetKey?: string;
}

interface State {
  error: Error | null;
}

/**
 * Catches render errors so one broken component never blanks the whole app.
 * A stale-deploy chunk error triggers a single reload instead of the fallback.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isChunkLoadError(error) && reloadForNewVersion()) return;
    reportError(error, `render${info.componentStack ? ` ${info.componentStack.split("\n")[1]?.trim() ?? ""}` : ""}`);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div role="alert" className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
        <LogoMark className="h-11 w-11" />
        <h1 className="mt-6 text-2xl font-semibold">Something went wrong on this page</h1>
        <p className="mt-2 max-w-md text-[15px] leading-relaxed text-mist">
          We've been told about it. Reloading usually fixes it. Nothing you saved has been lost.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button onClick={() => window.location.reload()}>
            <RefreshCw /> Reload the page
          </Button>
          <Button variant="outline" onClick={() => (window.location.href = "/")}>
            Go to the home page
          </Button>
        </div>
      </div>
    );
  }
}
