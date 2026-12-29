import { DuelTiuApp } from "@/components/duel-tiu-app";
import { ErrorBoundary } from "@/components/error-boundary";

export default function App() {
  return (
    <ErrorBoundary>
      <DuelTiuApp />
    </ErrorBoundary>
  );
}
