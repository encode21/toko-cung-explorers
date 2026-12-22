import { useGLTF } from "@react-three/drei";
import { Component, Suspense, type ReactNode } from "react";
import { LoadingAsset } from "./arrival-assets";

/** Only wrap visuals. Physics stays live while the arrival cover waits for visible models. */
export class OptionalAsset extends Component<
  { children: ReactNode; fallback?: ReactNode; loading?: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error) {
    // R3F caches rejected loads too. Let the next visit retry just the failed model.
    const url = /^Could not load (\/[^:]+\.glb(?:\?[^:]*)?):/.exec(error.message)?.[1];
    if (url) useGLTF.clear(url);
    this.props.onError?.();
  }
  override render() {
    const { fallback = null, loading = fallback, children } = this.props;
    return this.state.failed ? (
      fallback
    ) : (
      <Suspense
        fallback={
          <>
            <LoadingAsset />
            {loading}
          </>
        }
      >
        {children}
      </Suspense>
    );
  }
}
