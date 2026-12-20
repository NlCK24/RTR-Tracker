export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 pt-safe pb-safe">
      <div className="mb-8 text-center">
        <img src="/icons/icon.svg" alt="" className="mx-auto h-16 w-16 rounded-2xl shadow-[var(--shadow-card)]" />
        <h1 className="mt-4 font-display text-3xl font-semibold">Duo</h1>
        <p className="mt-1 text-ink-soft">Our plans, chores, meals & memories — together.</p>
      </div>
      {children}
    </main>
  );
}
