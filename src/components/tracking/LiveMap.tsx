"use client";

import dynamic from "next/dynamic";
import type { LiveMapProps } from "./LiveMapInner";

// Safely bypass Next.js SSR by dynamically importing the map component
const LiveMapInner = dynamic(() => import("./LiveMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[400px] w-full items-center justify-center bg-slate-900/50 rounded-2xl border border-slate-800/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
        <span className="text-sm text-slate-400 font-medium tracking-wide">Initializing real-time map…</span>
      </div>
    </div>
  ),
});

export default function LiveMap(props: LiveMapProps) {
  return <LiveMapInner {...props} />;
}
