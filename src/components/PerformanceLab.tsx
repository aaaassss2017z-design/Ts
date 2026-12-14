import React, { useEffect, useRef, useState } from 'react';
import { Activity, CheckSquare, Flame, Hand, Lock, Unlock } from 'lucide-react';

const CHECKLIST_STORAGE_KEY = 'turboplay_pregame_checklist_v1';

const DEFAULT_CHECKLIST = [
  { id: 'dnd', label: 'تفعيل وضع عدم الإزعاج لمنع المكالمات والإشعارات المفاجئة', done: false },
  { id: 'battery', label: 'إيقاف موفر البطارية (Battery Saver) لمنع خفض سرعة المعالج', done: false },
  { id: 'dns', label: 'التأكد من ضبط Private DNS على أسرع خادم للشبكة', done: false },
  { id: 'bg', label: 'إغلاق التطبيقات الثقيلة في الخلفية قبل فتح فري فاير', done: false },
];

export const PerformanceLab: React.FC = () => {
  const [liveFps, setLiveFps] = useState(0);
  const [frameTimeMs, setFrameTimeMs] = useState(0);
  const [stressLoad, setStressLoad] = useState(false);

  const [touchHz, setTouchHz] = useState<number | null>(null);
  const [touchCount, setTouchCount] = useState(0);
  const touchTimestampsRef = useRef<number[]>([]);

  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const [checklist, setChecklist] = useState(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as typeof DEFAULT_CHECKLIST) : DEFAULT_CHECKLIST;
    } catch {
      return DEFAULT_CHECKLIST;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checklist));
    } catch {
      // Ignore storage error
    }
  }, [checklist]);

  // Real RAF FPS & Optional Stress Canvas loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let frames = 0;
    let lastReport = performance.now();
    let lastFrame = performance.now();

    const loop = (now: number) => {
      const delta = now - lastFrame;
      lastFrame = now;
      frames += 1;

      if (stressLoad && canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          const w = canvasRef.current.width;
          const h = canvasRef.current.height;
          ctx.fillStyle = '#0B0F17';
          ctx.fillRect(0, 0, w, h);
          for (let i = 0; i < 140; i++) {
            const x = ((Math.sin(now * 0.002 + i) + 1) * 0.5) * w;
            const y = ((Math.cos(now * 0.003 + i * 1.3) + 1) * 0.5) * h;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(249,115,22,0.55)' : 'rgba(16,185,129,0.45)';
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (now - lastReport >= 500) {
        const fps = Math.round((frames * 1000) / (now - lastReport));
        setLiveFps(fps);
        setFrameTimeMs(Number(delta.toFixed(1)));
        frames = 0;
        lastReport = now;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [stressLoad]);

  const handlePointerMove = () => {
    const now = performance.now();
    const list = touchTimestampsRef.current;
    list.push(now);
    const recent = list.filter((t) => now - t <= 1000);
    touchTimestampsRef.current = recent;
    setTouchCount((c) => c + 1);
    if (recent.length >= 2) {
      setTouchHz(recent.length);
    }
  };

  const toggleWakeLock = async () => {
    if (wakeLockActive && wakeLockRef.current) {
      await wakeLockRef.current.release();
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }

    if ('wakeLock' in navigator) {
      try {
        const wl = await (
          navigator as unknown as {
            wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
          }
        ).wakeLock.request('screen');
        wakeLockRef.current = wl;
        setWakeLockActive(true);
      } catch {
        // WakeLock blocked
      }
    }
  };

  useEffect(() => {
    return () => {
      wakeLockRef.current?.release().catch(() => {});
    };
  }, []);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-xl sm:text-2xl font-bold text-white">
          مختبر الأداء واستجابة اللمس
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          اختبر ثبات الفريمات الفعلي وسرعة استجابة اللمس لشاشة هاتفك قبل دخول اللعب
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live FPS & Stress Test */}
        <section className="rounded-2xl bg-[#111622] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-orange-400" />
              <h2 className="text-base font-bold text-white">مقياس ثبات الإطارات (FPS)</h2>
            </div>

            <button
              type="button"
              onClick={() => setStressLoad((v) => !v)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                stressLoad
                  ? 'bg-orange-500 text-slate-950'
                  : 'bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>{stressLoad ? 'إيقاف اختبار الضغط' : 'تشغيل ضغط رسومي'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#0B0F17] border border-white/6 p-4">
              <div className="text-xs text-slate-400">معدل الإطارات الفعلي</div>
              <div dir="ltr" className="text-2xl font-bold font-mono-num text-emerald-400 mt-1">
                {liveFps} FPS
              </div>
            </div>
            <div className="rounded-xl bg-[#0B0F17] border border-white/6 p-4">
              <div className="text-xs text-slate-400">زمن الإطار (Frame Time)</div>
              <div dir="ltr" className="text-2xl font-bold font-mono-num text-white mt-1">
                {frameTimeMs} ms
              </div>
            </div>
          </div>

          {stressLoad && (
            <canvas
              ref={canvasRef}
              width={480}
              height={130}
              className="w-full h-32 rounded-xl border border-white/10 bg-[#0B0F17]"
            />
          )}

          <p className="text-xs text-slate-400 leading-relaxed">
            إذا لاحظت هبوطاً حاداً في الفريمات عند تشغيل الضغط الرسومي، فهذا يعني أن الهاتف في وضع توفير الطاقة أو ترتفع حرارته؛ خفف دقة الظلال في إعدادات اللعبة.
          </p>
        </section>

        {/* Touch Polling Rate Tester */}
        <section className="rounded-2xl bg-[#111622] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Hand className="w-5 h-5 text-orange-400" />
              <h2 className="text-base font-bold text-white">اختبار سرعة اللمس (Touch Rate)</h2>
            </div>
            <span dir="ltr" className="text-sm font-bold font-mono-num text-orange-400">
              {touchHz !== null ? `${touchHz} Hz` : '-- Hz'}
            </span>
          </div>

          <div
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerMove}
            className="h-44 rounded-xl bg-[#0B0F17] border border-dashed border-white/20 flex flex-col items-center justify-center text-center p-4 select-none touch-none cursor-crosshair"
          >
            <div className="text-sm font-semibold text-white">
              حرّك إصبعك بسرعة هنا لقياس استجابة اللمس
            </div>
            <div className="text-xs text-slate-400 mt-1">
              نقاط المسح المسجلة:{' '}
              <span dir="ltr" className="font-mono-num text-slate-200">{touchCount}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-400">
              منع إطفاء الشاشة أثناء الاختبار:
            </span>
            <button
              type="button"
              onClick={toggleWakeLock}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                wakeLockActive
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              {wakeLockActive ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{wakeLockActive ? 'الشاشة مقفلة نشطة' : 'تفعيل منع الانطفاء'}</span>
            </button>
          </div>
        </section>
      </div>

      {/* Pre-Match Checklist */}
      <section className="rounded-2xl bg-[#111622] border border-white/8 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <CheckSquare className="w-5 h-5 text-orange-400" />
          <h2 className="text-lg font-bold text-white">قائمة التجهيز السريع قبل دخول المباراة</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {checklist.map((item) => (
            <label
              key={item.id}
              className={`min-h-[52px] rounded-xl border p-3.5 flex items-center gap-3 cursor-pointer transition ${
                item.done
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-[#0B0F17] border-white/8 text-slate-200 hover:border-white/20'
              }`}
            >
              <input
                type="checkbox"
                checked={item.done}
                onChange={() =>
                  setChecklist((prev) =>
                    prev.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c))
                  )
                }
                className="w-5 h-5 accent-emerald-500 rounded shrink-0"
              />
              <span className={`text-xs sm:text-sm ${item.done ? 'line-through opacity-80' : ''}`}>
                {item.label}
              </span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
};
