import type { ReactNode } from "react";
import { RequireWorker } from "@/components/require-worker";

export default function Layout({ children }: { children: ReactNode }) {
  return <RequireWorker>{children}</RequireWorker>;
}
