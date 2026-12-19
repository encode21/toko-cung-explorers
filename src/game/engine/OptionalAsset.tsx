import { useGLTF } from "@react-three/drei";
import { Component, Suspense, type ReactNode } from "react";

/** Only wrap visuals. Physics and travel readiness must not wait for their downloads. */
export class OptionalAsset extends Component<
  { children: ReactNode; fallback?: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error) {
    // R3F caches rejected loads too. Let the next visit retry just the failed model.
    const url = /^Could not load (\/[^:]+\.glb):/.exec(error.message)?.[1];
    if (url) useGLTF.clear(url);
    this.props.onError?.();
  }
  override render() {
    const { fallback = null, children } = this.props;
    return this.state.failed ? fallback : <Suspense fallback={fallback}>{children}</Suspense>;
  }
}
