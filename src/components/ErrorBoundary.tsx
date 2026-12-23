import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getBasePath } from '../utils/validation';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error:', error, info);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.href = `${getBasePath()}/`;
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <h1 className="text-xl font-bold text-[#0B0B0F]">Something went wrong</h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              The page encountered an unexpected issue. Please return home and try again.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] transition-colors cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
