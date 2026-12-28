import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class SceneErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Contextul WebGL 3D nu a putut fi inițializat.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SceneErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-studio-cream p-6 text-studio-ink">
          <div className="hud-panel-solid max-w-sm rounded-2xl p-6 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-800">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold">Scena 3D nu a putut porni</h2>
            <p className="mt-1.5 text-xs text-studio-muted">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-studio-emerald px-4 py-2 text-xs font-semibold text-white transition hover:bg-studio-emeraldDark"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reîncarcă
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
