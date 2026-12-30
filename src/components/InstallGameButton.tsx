import { useState } from 'react';
import { Download, Smartphone, Monitor, Share, Copy, Check, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function InstallGameButton() {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [openGuide, setOpenGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Hide install button once already running as an installed app
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setOpenGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Download and install game"
        className="btn-iron inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#d99b38]" aria-hidden="true" />
        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold leading-none">
          تحميل اللعبة
        </span>
      </button>

      {openGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How to download and install AL-QURUN"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/78"
        >
          <div className="modal-frame w-full max-w-lg rounded-xl p-6 text-right" dir="rtl" lang="ar">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <h2 className="font-arabic text-2xl font-bold text-[#f3ca6b]">
                  تحميل وتثبيت اللعبة
                </h2>
                <p className="text-xs text-[#a5b0bd] mt-1">
                  ثبّت AL-QURUN كتطبيق مستقل على جوالك أو جهاز الكمبيوتر بدون متجر (تعمل أيضاً بدون إنترنت في اللعب الفردي)
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setOpenGuide(false)}
                className="btn-iron w-8 h-8 rounded flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 my-5 text-sm leading-relaxed text-[#e6dfd1]">
              <div className={`p-3.5 rounded-lg border ${isAndroid ? 'bg-[#1a2029] border-[#d99b38]/55' : 'bg-[#12161d] border-white/10'}`}>
                <div className="flex items-center gap-2 font-semibold text-[#f3ca6b] mb-1">
                  <Smartphone className="w-4 h-4" aria-hidden="true" />
                  <span>أندرويد (Chrome)</span>
                </div>
                <p className="text-xs text-[#cfd6de]">
                  افتح رابط اللعبة في متصفح <strong>Chrome</strong> ← اضغط زر القائمة <strong>⋮</strong> بالأعلى ← اختر <strong>تثبيت التطبيق</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.
                </p>
              </div>

              <div className={`p-3.5 rounded-lg border ${isIOS ? 'bg-[#1a2029] border-[#d99b38]/55' : 'bg-[#12161d] border-white/10'}`}>
                <div className="flex items-center gap-2 font-semibold text-[#f3ca6b] mb-1">
                  <Share className="w-4 h-4" aria-hidden="true" />
                  <span>آيفون / آيباد (Safari)</span>
                </div>
                <p className="text-xs text-[#cfd6de]">
                  افتح رابط اللعبة في متصفح <strong>Safari</strong> ← اضغط زر <strong>المشاركة</strong> بالأسفل ← اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                </p>
              </div>

              <div className={`p-3.5 rounded-lg border ${!isIOS && !isAndroid ? 'bg-[#1a2029] border-[#d99b38]/55' : 'bg-[#12161d] border-white/10'}`}>
                <div className="flex items-center gap-2 font-semibold text-[#f3ca6b] mb-1">
                  <Monitor className="w-4 h-4" aria-hidden="true" />
                  <span>الكمبيوتر (Chrome / Edge)</span>
                </div>
                <p className="text-xs text-[#cfd6de]">
                  افتح رابط اللعبة في نافذة متصفح عادية ← اضغط أيقونة <strong>التثبيت</strong> داخل شريط العنوان بالأعلى لإضافة اللعبة إلى سطح المكتب.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="btn-amber inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs font-bold cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    تم نسخ رابط اللعبة
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    نسخ رابط اللعبة للفتح في المتصفح
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setOpenGuide(false)}
                className="btn-iron px-5 py-2.5 rounded-md text-xs font-semibold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
