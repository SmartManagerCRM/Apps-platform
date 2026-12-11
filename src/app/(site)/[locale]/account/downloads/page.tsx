import { notFound, redirect } from "next/navigation";
import { Empty, Panel, Status } from "@/components/AccountBits";
import { Icon } from "@/components/Icons";
import { getDict } from "@/lib/i18n";
import { isLocale, pick } from "@/lib/i18n/config";
import { getUser } from "@/lib/session";
import { myDownloadHistory, myDownloads } from "@/lib/entitlements";
import { formatBytes } from "@/lib/downloads";
import { fmtDate } from "@/lib/format";

export default async function MyDownloads({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const u = await getUser(); if (!u) redirect(`/${locale}/login`);
  const [t, rows, hist] = await Promise.all([getDict(locale), myDownloads(u), myDownloadHistory(u)]);
  const c = t.account.cols;
  return (
    <>
      <Panel title={t.account.nav.downloads}>
        {!rows.length ? <Empty text={t.account.empty.downloads} /> : (
          <div className="table-wrap"><table><thead><tr><th>{c.product}</th><th>{c.version}</th><th>{c.os}</th><th>{c.released}</th><th>{c.minimum}</th><th /></tr></thead><tbody>
            {rows.map((r) => (
              <tr key={r.id}><td className="font-medium">{pick<any>(r.dtr, locale).title ?? pick<any>(r.ptr, locale).name}</td><td dir="ltr" className="text-start">{r.version}{r.file_size ? <span className="ms-2 text-xs text-ink-muted">{formatBytes(Number(r.file_size))}</span> : null}</td>
                <td>{(t.os as Record<string, string>)[r.os]}</td><td>{fmtDate(r.release_date, locale)}</td><td>{r.min_os_version ?? "—"}</td>
                <td className="text-end"><a className="btn-primary btn-sm" rel="nofollow" href={`/api/download/${r.id}`}><Icon name="download" className="h-4 w-4" />{t.common.download}</a></td></tr>
            ))}</tbody></table></div>
        )}
      </Panel>
      <Panel title={c.history}>
        {!hist.length ? <Empty text="—" /> : (
          <div className="table-wrap"><table><thead><tr><th>{c.date}</th><th>{c.product}</th><th>{c.version}</th><th>{c.result}</th></tr></thead><tbody>
            {hist.map((h) => <tr key={h.id}><td>{fmtDate(h.created_at, locale)}</td><td>{pick<any>(h.ptr, locale).name ?? "—"}</td><td dir="ltr" className="text-start">{h.version ?? "—"}</td><td><Status v={h.result} t={t} /></td></tr>)}
          </tbody></table></div>
        )}
      </Panel>
    </>
  );
}
