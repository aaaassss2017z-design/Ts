import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  X,
} from 'lucide-react';

interface AndroidFileEntry {
  path: string;
  content: string;
}

interface AndroidExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

async function copyTextSafe(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback to textarea copy
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const AndroidExportModal: React.FC<AndroidExportModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [files, setFiles] = useState<AndroidFileEntry[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipStatus, setZipStatus] = useState<string | null>(null);
  const [expandedPath, setExpandedPath] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || files.length > 0) return;

    let cancelled = false;
    setLoadingFiles(true);

    const loadFiles = async () => {
      try {
        let res = await fetch('/api/android-files', { cache: 'no-store' });
        if (!res.ok) {
          res = await fetch('/android-files.json', { cache: 'no-store' });
        }
        if (res.ok) {
          const data = (await res.json()) as AndroidFileEntry[];
          if (!cancelled && Array.isArray(data)) {
            setFiles(data);
          }
        }
      } catch {
        // Ignore network errors
      } finally {
        if (!cancelled) {
          setLoadingFiles(false);
        }
      }
    };

    loadFiles();
    return () => {
      cancelled = true;
    };
  }, [isOpen, files.length]);

  const handleDownloadZip = async () => {
    setDownloadingZip(true);
    setZipStatus(null);

    try {
      let res = await fetch('/api/android-project.zip', { cache: 'no-store' });
      if (!res.ok) {
        res = await fetch('/ts-net-android-project.zip', { cache: 'no-store' });
      }
      if (!res.ok) {
        throw new Error('ZIP_NOT_FOUND');
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'ts-net-android-project.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

      setZipStatus('بدأ تحميل ملف ts-net-android-project.zip على جهازك.');
    } catch {
      setZipStatus(
        'تعذر التحميل المباشر من المتصفح الحالي — يمكنك نسخ أي ملف من القائمة بالأسفل أو استخدام زر التحميل في أعلى AI Studio.'
      );
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-export-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#111622] border border-white/10 shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-white/8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div>
              <h3 id="android-export-title" className="text-base sm:text-lg font-bold text-white">
                تصدير مشروع الأندرويد (APK)
              </h3>
              <p className="text-xs text-slate-400">
                تحميل مباشر لملف ZIP أو نسخ كل ملف يدوياً لرفعه على GitHub
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-2xl bg-[#090C12] border border-white/8 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-300 leading-relaxed">
                يحتوي الملف المضغوط على مشروع الأندرويد الكامل + ملف البناء التلقائي{' '}
                <span dir="ltr" className="font-mono-num text-emerald-400">
                  .github/workflows/build-apk.yml
                </span>
                .
              </div>
              <button
                type="button"
                disabled={downloadingZip}
                onClick={handleDownloadZip}
                className="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 px-4 py-2 text-sm font-bold text-slate-950 transition cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{downloadingZip ? 'جاري التحميل...' : 'تحميل ملف ZIP الآن'}</span>
              </button>
            </div>

            {zipStatus && (
              <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2">
                {zipStatus}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-orange-400" />
                <span>ملفات المشروع ({files.length} ملف نصي للنسخ المباشر)</span>
              </h4>
            </div>

            {loadingFiles ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                جاري تحميل قائمة الملفات...
              </div>
            ) : (
              <div className="space-y-2">
                {files.map((file) => {
                  const isExpanded = expandedPath === file.path;
                  const pathCopied = copiedKey === `path:${file.path}`;
                  const contentCopied = copiedKey === `body:${file.path}`;

                  return (
                    <div
                      key={file.path}
                      className="rounded-xl bg-[#090C12] border border-white/8 overflow-hidden"
                    >
                      <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPath(isExpanded ? null : file.path)
                          }
                          className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span
                            dir="ltr"
                            className="font-mono-num text-xs text-slate-200 truncate"
                          >
                            {file.path}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopy(`path:${file.path}`, file.path)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            {pathCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{pathCopied ? 'تم' : 'المسار'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopy(`body:${file.path}`, file.content)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-[11px] font-bold text-orange-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            {contentCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{contentCopied ? 'تم النسخ' : 'نسخ الكود'}</span>
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <pre
                          dir="ltr"
                          className="border-t border-white/8 p-3 text-[11px] leading-relaxed text-slate-300 bg-[#06080D] overflow-x-auto max-h-72 font-mono"
                        >
                          {file.content}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
