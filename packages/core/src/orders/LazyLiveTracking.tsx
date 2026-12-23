import { lazy, Suspense } from 'react';

// Jonli xarita — alohida chunk, faqat yo'ldagi buyurtmada yuklanadi (docs/15 §C).
const LiveTracking = lazy(() =>
  import('./LiveTracking').then((m) => ({ default: m.LiveTracking })),
);

/** Yo'ldagi buyurtma kuzatuvi (lazy). Agent (B15) va ombor (B51). */
export function LazyLiveTracking(props: { orderId: string; mapsKey?: string | undefined }) {
  return (
    <Suspense fallback={null}>
      <LiveTracking
        orderId={props.orderId}
        {...(props.mapsKey ? { mapsKey: props.mapsKey } : {})}
      />
    </Suspense>
  );
}
