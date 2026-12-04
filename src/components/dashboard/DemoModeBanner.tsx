export function DemoModeBanner() {
  return (
    <div
      role="note"
      aria-label="Demo safety notice"
      className="border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-center text-xs font-semibold tracking-wide text-amber-200"
    >
      DEMO ONLY — NOT FOR EMERGENCY USE. Synthetic or unverified data may be shown. This app is not connected to emergency intake, dispatch, caller tracking, or responder mobilization.
    </div>
  );
}
