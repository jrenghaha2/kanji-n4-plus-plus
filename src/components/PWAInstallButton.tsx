import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {
    isInstallable,
    isInstalled,
    installing,
    isAndroid,
    isIOS,
    inAppBrowser,
    install,
  } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setGuideOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  // Suppress completely once running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const result = await install();
      if (result === 'accepted' || result === 'dismissed') {
        setGuideOpen(false);
        return;
      }
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        id="btnInstallPWA"
        onClick={() => void handleClick()}
        disabled={installing}
        aria-label={
          isInstallable
            ? 'Install aplikasi N4 Kanji langsung ke perangkat'
            : 'Cara install aplikasi N4 Kanji di Android atau HP via browser'
        }
        title={
          isInstallable
            ? 'Install aplikasi langsung ke layar utama Android / perangkat'
            : 'Install aplikasi ke layar utama HP via browser'
        }
        className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-emerald-500 ${
          isInstallable
            ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
            : 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
        }`}
      >
        {isInstallable ? (
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span>
          Install<span className="lg:hidden xl:inline"> App</span>
        </span>
      </button>

      {guideOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
              role="presentation"
              onClick={() => setGuideOpen(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="pwaInstallModalTitle"
                onClick={e => e.stopPropagation()}
                className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white font-jp font-bold text-base inline-flex items-center justify-center shrink-0 shadow-xs"
                    >
                      日
                    </span>
                    <div className="min-w-0">
                      <h2
                        id="pwaInstallModalTitle"
                        className="text-base font-bold text-slate-900 dark:text-slate-50 truncate"
                      >
                        Install Aplikasi via Browser
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        N4 Kanji &amp; Irodori · Tanpa Play Store
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(false)}
                    aria-label="Tutup panduan install"
                    className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="p-5 space-y-4 text-sm text-slate-700 dark:text-slate-200">
                  {isInstallable ? (
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3.5 space-y-3">
                      <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                        Browser Anda mendukung pemasangan langsung 1 ketukan. Aplikasi akan muncul
                        di layar utama HP seperti aplikasi native dan bisa dibuka secara offline.
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleClick()}
                        disabled={installing}
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{installing ? 'Memasang...' : 'Install Sekarang'}</span>
                      </button>
                    </div>
                  ) : null}

                  {inAppBrowser ? (
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5 leading-relaxed">
                      <ExternalLink className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Anda sedang membuka tautan di browser dalam aplikasi (mis. WhatsApp/IG).
                        Ketuk menu pojok kanan atas lalu pilih <strong>Buka di Chrome</strong> agar
                        opsi <strong>Install aplikasi</strong> muncul.
                      </span>
                    </div>
                  ) : null}

                  {isIOS ? (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Cara Install di iPhone / iPad (Safari)
                      </p>
                      <ol className="space-y-2 text-xs sm:text-sm leading-relaxed">
                        <li className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                            1
                          </span>
                          <span>
                            Ketuk tombol{' '}
                            <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-slate-50">
                              <Share className="w-3.5 h-3.5" aria-hidden="true" /> Bagikan (Share)
                            </strong>{' '}
                            di bilah bawah Safari.
                          </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                            2
                          </span>
                          <span>
                            Gulir ke bawah lalu pilih{' '}
                            <strong className="text-slate-900 dark:text-slate-50">
                              Tambahkan ke Layar Utama (Add to Home Screen)
                            </strong>
                            , kemudian ketuk <strong>Tambah</strong>.
                          </span>
                        </li>
                      </ol>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {isAndroid
                          ? 'Cara Install di Android (Chrome / Brave / Edge)'
                          : 'Cara Install di Android & Browser'}
                      </p>
                      <ol className="space-y-2 text-xs sm:text-sm leading-relaxed">
                        <li className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                            1
                          </span>
                          <span>
                            Buka aplikasi ini di <strong>Chrome</strong>, <strong>Brave</strong>,
                            atau <strong>Edge</strong> pada HP Android Anda.
                          </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                            2
                          </span>
                          <span>
                            Ketuk ikon menu{' '}
                            <strong className="inline-flex items-center gap-0.5 text-slate-900 dark:text-slate-50">
                              <MoreVertical className="w-3.5 h-3.5" aria-hidden="true" /> titik tiga
                            </strong>{' '}
                            di pojok kanan atas browser.
                          </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                            3
                          </span>
                          <span>
                            Pilih{' '}
                            <strong className="text-slate-900 dark:text-slate-50">
                              Tambahkan ke layar utama
                            </strong>{' '}
                            atau{' '}
                            <strong className="text-slate-900 dark:text-slate-50">
                              Install aplikasi
                            </strong>
                            , lalu konfirmasi <strong>Install</strong>.
                          </span>
                        </li>
                      </ol>
                    </div>
                  )}

                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 p-3 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Setelah terpasang, aplikasi tampil layar penuh seperti aplikasi Android biasa
                      dan seluruh materi Kanji N4 serta Irodori tetap tersimpan untuk belajar
                      offline.
                    </span>
                  </div>
                </div>

                <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setGuideOpen(false)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Mengerti
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
