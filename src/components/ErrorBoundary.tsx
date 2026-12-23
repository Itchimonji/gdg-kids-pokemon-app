import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PokeballIcon, ResetLevelIcon } from './Icons';

interface ErrorBoundaryProps {
  resetKey: string;
  title: string;
  body: string;
  retryLabel: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('PokéBuddy view error:', error, info.componentStack);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <section className="error-boundary-card" role="alert">
        <PokeballIcon className="error-boundary-icon" />
        <h2>{this.props.title}</h2>
        <p>{this.props.body}</p>
        <button
          type="button"
          className="btn-primary icon-btn-inline"
          onClick={this.handleRetry}
        >
          <ResetLevelIcon className="btn-inline-icon" />
          <span>{this.props.retryLabel}</span>
        </button>
      </section>
    );
  }
}
