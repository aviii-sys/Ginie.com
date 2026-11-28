/**
 * A slim notice on non-production environments, so testers never mistake
 * staging for the real site. Renders nothing in production.
 */
export default function EnvironmentBanner() {
  const env = import.meta.env.VITE_APP_ENV;
  if (!env || env === "production") return null;

  return (
    <div role="note" className="bg-plum-deep px-4 py-1.5 text-center text-xs font-medium text-white">
      <span className="uppercase tracking-[0.14em]">{env}</span>
      <span className="mx-2 opacity-60" aria-hidden="true">·</span>
      Test site with test data. Nothing here reaches real neighbours.
    </div>
  );
}
