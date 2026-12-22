export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <p className="mb-6 text-lg font-semibold text-indigo-800">Alumni Portal</p>
      <div className="rounded-lg border border-slate-300 bg-white p-6">{children}</div>
    </main>
  );
}
