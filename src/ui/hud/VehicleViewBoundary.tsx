import { Component, type ReactNode } from "react";

// A private canvas can fail independently of the running world behind it.
export class VehicleViewBoundary extends Component<
  { children: ReactNode; onError: (error: Error) => void },
  { unavailable: boolean }
> {
  override state = { unavailable: false };

  static getDerivedStateFromError() {
    return { unavailable: true };
  }

  override componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  override render() {
    return this.state.unavailable ? null : this.props.children;
  }
}
