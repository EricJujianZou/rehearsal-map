"use client";

// 2px accent bar fixed to the top edge, shown only while a request has run past 500ms.

import { useLoadingLabel } from "@/lib/client/loading";

export function LoadingBar() {
  const label = useLoadingLabel();
  if (!label) return null;
  return (
    <div className="loading-bar" aria-hidden="true" data-testid="loading-bar">
      <div className="loading-bar__run" />
    </div>
  );
}
