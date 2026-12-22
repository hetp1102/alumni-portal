export const metadata = { title: "Account suspended" };

export default function SuspendedPage() {
  return (
    <div className="py-12 text-center">
      <h1 className="text-2xl font-semibold">Your account is suspended</h1>
      <p className="mt-2 text-slate-600">An admin has paused your access. Contact your college placement office if you think this is a mistake.</p>
    </div>
  );
}
