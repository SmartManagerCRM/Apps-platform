export default function AuthShell({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="bg-surface py-12 sm:py-20">
      <div className="mx-auto w-full max-w-md px-4">
        <div className="card p-6 sm:p-8">
          <h1 className="text-2xl font-bold">{title}</h1>
          {text && <p className="mb-6 mt-2 text-sm leading-6 text-ink-muted">{text}</p>}
          <div className={text ? "" : "mt-6"}>{children}</div>
        </div>
      </div>
    </section>
  );
}
