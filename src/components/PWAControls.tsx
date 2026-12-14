import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  const handleInstallClick = async () => {
    if (isInstallable) {
      const result = await install();
      if (result === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(currentUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = currentUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    }
  };

  const guideModal =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowGuide(false);
              }
            }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#111622] border border-white/10 p-6 shadow-2xl">
              <div className="w-10 h-1.5 bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
              <div className="flex items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <h3 id="pwa-guide-title" className="text-lg font-bold text-white">
                    تثبيت TS لتحسين النت
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="إغلاق"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {isInIframe && (
                <div className="mb-4 rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 text-xs text-amber-200 leading-relaxed space-y-2.5">
                  <div className="font-bold text-amber-300">
                    افتح التطبيق في المتصفح مباشرة لتظهر نافذة التثبيت:
                  </div>
                  <p>
                    المتصفح يمنع تثبيت التطبيقات من داخل نافذة المعاينة المضمّنة. افتح التطبيق في تبويب مستقل في <strong className="text-white">Chrome</strong> أو <strong className="text-white">Safari</strong> ليتم التثبيت على الشاشة الرئيسية فوراً.
                  </p>
                  <div className="grid grid-cols-1 gap-2 pt-0.5">
                    <a
                      href={currentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[42px] rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>فتح في نافذة متصفح مستقلة للتثبيت</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="w-full min-h-[40px] rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-200 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      {copiedUrl ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
                      <span>{copiedUrl ? 'تم نسخ رابط التطبيق!' : 'نسخ رابط التطبيق'}</span>
                    </button>
                  </div>
                </div>
              )}

              {isIOS ? (
                <ol className="space-y-3 text-sm text-slate-300 leading-relaxed">
                  <li className="flex items-start gap-3">
                    <span className="font-mono-num text-emerald-400 font-bold">1.</span>
                    <span>
                      افتح الرابط في متصفح <strong className="text-white">Safari</strong> واضغط على زر{' '}
                      <strong className="text-white inline-flex items-center gap-1">
                        المشاركة <Share className="w-3.5 h-3.5 inline" />
                      </strong>{' '}
                      بالأسفل.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono-num text-emerald-400 font-bold">2.</span>
                    <span>
                      اختر <strong className="text-white">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono-num text-emerald-400 font-bold">3.</span>
                    <span>
                      اضغط <strong className="text-white">إضافة (Add)</strong> ليظهر تطبيق{' '}
                      <strong className="text-white">TS للنت</strong> على شاشتك.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-3 text-sm text-slate-300 leading-relaxed">
                  <li className="flex items-start gap-3">
                    <span className="font-mono-num text-emerald-400 font-bold">1.</span>
                    <span>
                      تأكد أنك فاتح الرابط في <strong className="text-white">Google Chrome</strong> أو <strong className="text-white">Edge</strong> بشكل مباشر (وليس داخل متصفح فيسبوك أو نافذة المعاينة).
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono-num text-emerald-400 font-bold">2.</span>
                    <span>
                      اضغط على قائمة المتصفح <strong className="text-white">⋮</strong> في الأعلى ثم اختر{' '}
                      <strong className="text-white">تثبيت التطبيق (Install app)</strong> أو{' '}
                      <strong className="text-white">الإضافة إلى الشاشة الرئيسية</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono-num text-emerald-400 font-bold">3.</span>
                    <span>
                      بعد التثبيت سيظهر <strong className="text-white">TS للنت</strong> كتطبيق مستقل على شاشة هاتفك بدون شريط المتصفح.
                    </span>
                  </li>
                </ol>
              )}

              {!isInIframe && (
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="mt-4 w-full min-h-[42px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedUrl ? 'تم نسخ الرابط!' : 'نسخ رابط التطبيق'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-3 w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>تثبيت التطبيق</span>
      </button>
      {guideModal}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg">
      <span className="h-2 w-2 rounded-full bg-slate-950 animate-pulse" />
      <span>وضع عدم الاتصال — يتم عرض البيانات المحفوظة</span>
    </div>
  );
};
