import { Component } from "react";

import type {
  ErrorInfo,
  ReactNode,
} from "react";

import {
  MapPinOff,
  RefreshCw,
} from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
  revision: number;
}

export class MapErrorBoundary extends Component<
  Props,
  State
> {
  state: State = {
    failed: false,
    revision: 0,
  };

  static getDerivedStateFromError(): Partial<State> {
    return {
      failed: true,
    };
  }

  componentDidCatch(
    error: Error,
    info: ErrorInfo,
  ) {
    console.error(
      "[GOtru Map Boundary]",
      error,
      info.componentStack,
    );
  }

  retry = () => {
    this.setState((current) => ({
      failed: false,
      revision: current.revision + 1,
    }));
  };

  render() {
    if (this.state.failed) {
      return (
        <div className="route-map map-recovery">
          <div className="map-recovery-content">
            <div className="map-recovery-icon">
              <MapPinOff size={30} />
            </div>

            <h3>Geographic map unavailable</h3>

            <p>
              Your journey information remains
              available. Retry loading the map.
            </p>

            <button
              type="button"
              className="map-retry-button"
              onClick={this.retry}
            >
              <RefreshCw size={15} />
              Retry map
            </button>
          </div>
        </div>
      );
    }

    return (
      <div key={this.state.revision}>
        {this.props.children}
      </div>
    );
  }
}
