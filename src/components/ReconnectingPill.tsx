export default function ReconnectingPill({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div role="status" className="fixed bottom-3 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink/80 px-4 py-1.5 text-sm text-white shadow">
      Reconnecting…
    </div>
  );
}
