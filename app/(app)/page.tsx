import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, FileSignature, Hourglass, Scale, UserPlus } from "lucide-react";
import Link from "next/link";

import { rupiahPenuh, rupiahRingkas } from "@/components/dashboard/angka";
import { GrafikArusKas } from "@/components/dashboard/grafik-arus-kas";
import { KartuKpi, Perubahan } from "@/components/dashboard/kartu-kpi";
import { AktivitasTerbaru, AlurPenjualan, KlienTerbesar, ProyekBerjalan } from "@/components/dashboard/panel-beranda";
import { UmurPiutangPanel } from "@/components/dashboard/panel-interaktif";
import { PanelTugas } from "@/components/dashboard/panel-tugas";
import { roleLabels, type AppRole } from "@/lib/auth";
import { getTugas } from "@/lib/tugas";
import { PanelJanjiBayar } from "@/components/dashboard/panel-janji-bayar";
import { getDaftarJanjiBayar } from "@/lib/penagihan";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { ErrorState } from "@/components/ui/state";
import { getDashboardData } from "@/lib/dashboard-data";
import { bacaPeriode, PILIHAN_PERIODE } from "@/lib/periode-dashboard";
import { getCurrentUser } from "@/lib/session-auth";
import { cn } from "@/lib/utils";
import { pesanError } from "@/lib/pesan-error";

function sapaan() {
  const jam = Number(new Intl.DateTimeFormat("id-ID", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date()));
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 18) return "Selamat sore";
  return "Selamat malam";
}

export default async function Dashboard({ searchParams }: { searchParams?: Promise<{ periode?: string }> }) {
  try {
    const params = (await searchParams) ?? {};
    const kode = bacaPeriode(params.periode);
    const [d, user, janjiBayar] = await Promise.all([getDashboardData(kode), getCurrentUser(), getDaftarJanjiBayar().catch(() => [])]);
    const lihatUang = ["admin", "finance"].includes(user?.role ?? "");
    const peran = (user?.role ?? "sales") as AppRole;
    // To-do per user, diturunkan dari peringatan yang ada (tagihan telat, pembayaran belum dicek, rekonsiliasi, tutup buku, dst).
    const tugas = await getTugas(peran, d).catch(() => []);
    const namaDepan = (user?.name ?? "").trim().split(/\s+/)[0] || "Tim";
    const periodeKecil = d.periode.frasa;
    const Periode = periodeKecil.charAt(0).toUpperCase() + periodeKecil.slice(1);

    // Ringkasan sekalimat: hal pertama yang dibaca tiap buka aplikasi.
    const ringkasan = lihatUang
      ? `${Periode} uang masuk ${rupiahRingkas(d.masuk.nilai)} dan keluar ${rupiahRingkas(d.keluar.nilai)}. ${
          d.piutang.jumlahLewat > 0
            ? `Ada ${d.piutang.jumlahLewat} tagihan lewat jatuh tempo senilai ${rupiahRingkas(d.piutang.lewat)}.`
            : "Tidak ada tagihan yang lewat jatuh tempo."
        }`
      : `${Periode} ada ${d.penawaran.jumlah} penawaran baru, ${d.jumlahNunggu} masih nunggu jawaban klien, dan ${d.po.jalan} PO masih berjalan.`;

    return (
      <PageWrapper>
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="page-title">
              {sapaan()}, {namaDepan}
            </h1>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{ringkasan}</p>
          </div>
          <nav aria-label="Pilih periode" className="flex w-full max-w-full shrink-0 overflow-x-auto rounded-lg border bg-card p-0.5 shadow-[0_1px_2px_rgb(16_26_51/0.04)] sm:w-fit">
            {PILIHAN_PERIODE.map((p) => (
              <Link
                key={p.kode}
                href={p.kode === "tahun-ini" ? "/" : `/?periode=${p.kode}`}
                scroll={false}
                aria-current={p.kode === kode ? "page" : undefined}
                className={cn(
                  "flex-1 rounded-md px-3 py-1.5 text-center text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/30 sm:flex-none",
                  p.kode === kode ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {p.label}
              </Link>
            ))}
          </nav>
        </header>

        <PanelTugas tugas={tugas} namaPeran={roleLabels[peran] ?? peran} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {lihatUang ? (
            <>
              <KartuKpi
                menonjol
                href="/payments"
                judul={`Uang masuk, ${periodeKecil}`}
                nilai={rupiahRingkas(d.masuk.nilai)}
                nilaiPenuh={rupiahPenuh(d.masuk.nilai)}
                ikon={<ArrowDownToLine />}
                tren={d.bulan.map((b) => b.masuk)}
                bawah={<Perubahan nilai={d.masuk.nilai} sebelum={d.masuk.sebelum} banding={d.periode.banding} />}
              />
              <KartuKpi
                href="/finance"
                judul={`Uang keluar, ${periodeKecil}`}
                nilai={rupiahRingkas(d.keluar.nilai)}
                nilaiPenuh={rupiahPenuh(d.keluar.nilai)}
                ikon={<ArrowUpFromLine />}
                tren={d.bulan.map((b) => b.keluar)}
                warnaTren="#f47230"
                bawah={<Perubahan nilai={d.keluar.nilai} sebelum={d.keluar.sebelum} naikBagus={false} banding={d.periode.banding} />}
              />
              <KartuKpi
                href="/reports"
                judul="Selisih kas"
                nilai={<span className={d.laba.nilai < 0 ? "text-[#b42318]" : undefined}>{rupiahRingkas(d.laba.nilai)}</span>}
                nilaiPenuh={rupiahPenuh(d.laba.nilai)}
                ikon={<Scale />}
                tren={d.bulan.map((b) => b.laba)}
                bawah={<Perubahan nilai={d.laba.nilai} sebelum={d.laba.sebelum} banding={d.periode.banding} />}
              />
              <KartuKpi
                href="/invoices?type=Overdue"
                judul="Piutang belum dibayar"
                nilai={rupiahRingkas(d.piutang.nilai)}
                nilaiPenuh={rupiahPenuh(d.piutang.nilai)}
                ikon={<Hourglass />}
                bawah={
                  <span className="text-xs text-muted-foreground">
                    {d.piutang.jumlah} tagihan ·{" "}
                    <span className={d.piutang.lewat > 0 ? "font-semibold text-[#b42318]" : undefined}>{rupiahRingkas(d.piutang.lewat)} lewat jatuh tempo</span>
                  </span>
                }
              />
            </>
          ) : (
            <>
              <KartuKpi
                menonjol
                href="/quotations"
                judul={`Penawaran dibuat, ${periodeKecil}`}
                nilai={d.penawaran.jumlah}
                ikon={<FileSignature />}
                bawah={<Perubahan nilai={d.penawaran.jumlah} sebelum={d.penawaran.sebelum} banding={d.periode.banding} />}
              />
              <KartuKpi
                href="/quotations?type=Sent"
                judul="Nunggu jawaban klien"
                nilai={d.jumlahNunggu}
                ikon={<Hourglass />}
                bawah={<span className="text-xs text-muted-foreground">Nilainya {rupiahRingkas(d.nilaiNunggu)}</span>}
              />
              <KartuKpi
                href="/po"
                judul="PO berjalan"
                nilai={d.po.jalan}
                ikon={<ClipboardCheck />}
                bawah={<span className="text-xs text-muted-foreground">dari {d.po.total} PO klien</span>}
              />
              <KartuKpi
                href="/leads"
                judul={`Calon klien baru, ${periodeKecil}`}
                nilai={d.calon.jumlah}
                ikon={<UserPlus />}
                bawah={<Perubahan nilai={d.calon.jumlah} sebelum={d.calon.sebelum} banding={d.periode.banding} />}
              />
            </>
          )}
        </div>

        {lihatUang ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2">
              <GrafikArusKas data={d.bulan} labelPeriode={d.periode.label} />
            </div>
            <UmurPiutangPanel data={d.umur} total={d.piutang.nilai} />
          </div>
        ) : null}

        {lihatUang && janjiBayar.length > 0 ? <PanelJanjiBayar data={janjiBayar} /> : null}

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <AlurPenjualan alur={lihatUang ? d.alur : d.alur.filter((a) => !a.uang)} />
          {lihatUang ? (
            <KlienTerbesar data={d.topKlien} labelPeriode={periodeKecil} />
          ) : (
            <ProyekBerjalan data={d.proyekBerjalan} jumlah={d.proyek.aktif} rata={d.proyek.rataProgres} />
          )}
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
          <div className={cn("min-w-0", lihatUang ? "lg:col-span-2" : "lg:col-span-3")}>
            <AktivitasTerbaru data={lihatUang ? d.aktivitas : d.aktivitas.filter((a) => !a.uang)} />
          </div>
          {lihatUang ? <ProyekBerjalan data={d.proyekBerjalan} jumlah={d.proyek.aktif} rata={d.proyek.rataProgres} /> : null}
        </div>
      </PageWrapper>
    );
  } catch (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Gagal memuat Beranda"
          description={pesanError(error, "Terjadi kendala saat memuat data Beranda. Periksa koneksi, lalu muat ulang halaman.")}
        />
      </PageWrapper>
    );
  }
}
