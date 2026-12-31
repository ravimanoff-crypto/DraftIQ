import { Component } from 'react';
import { BRAND_NAME } from '../config/brand';
import { Button, ErrorState } from './index';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] p-6">
          <div className="w-full max-w-lg space-y-4">
            <ErrorState
              title="Unexpected interface error"
              message={`${BRAND_NAME} encountered an unexpected display error. Reload the page to recover.`}
              retryLabel="Reload page"
              onRetry={() => window.location.reload()}
            />
            <div className="text-center">
              <Button variant="secondary" size="sm" onClick={() => (window.location.href = '/')}>
                Back to Home
              </Button>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
