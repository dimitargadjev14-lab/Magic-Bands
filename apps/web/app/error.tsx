'use client';
import { SystemPage } from '../src/shared/layout/system-page';
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <SystemPage kind="error" reset={reset} />;
}
