import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __sql: ReturnType<typeof postgres> | undefined;
}

function connect() {
  // `next build` imports modules (some build SQL fragments at import time) but never runs a query,
  // so a placeholder is safe there. At runtime a missing DATABASE_URL is a hard error.
  const url = process.env.DATABASE_URL ?? (process.env.NEXT_PHASE === "phase-production-build" ? "postgres://build:build@127.0.0.1:5432/build" : undefined);
  if (!url) throw new Error("DATABASE_URL is not set");
  return postgres(url, { max: 10, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} });
}

// Lazy singleton so `next build` never needs a database connection.
export const sql = new Proxy((() => {}) as unknown as ReturnType<typeof postgres>, {
  apply(_t, _this, args) {
    globalThis.__sql ??= connect();
    return (globalThis.__sql as any)(...args);
  },
  get(_t, prop) {
    globalThis.__sql ??= connect();
    return (globalThis.__sql as any)[prop];
  },
});

export type Row = Record<string, any>;
