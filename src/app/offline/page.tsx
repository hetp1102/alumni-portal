export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">You are offline</h1>
      <p className="mt-2 text-slate-600">Reconnect to the internet and reload to continue. Your sessions and referrals are safe.</p>
    </main>
  );
}
