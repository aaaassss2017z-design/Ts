import React, { useState } from 'react';
import {
  BatteryCharging,
  Cpu,
  HardDrive,
  Monitor,
  RefreshCw,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { DeviceTelemetry } from '../types';

interface DeviceInspectorProps {
  telemetry: DeviceTelemetry;
  onRefresh: () => Promise<void>;
}

export const DeviceInspector: React.FC<DeviceInspectorProps> = ({
  telemetry,
  onRefresh,
}) => {
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const hardwareCards = [
    {
      label: 'الجهاز ونظام التشغيل',
      value: telemetry.deviceModel,
      sub: `${telemetry.osName}${telemetry.osVersion ? ` ${telemetry.osVersion}` : ''} · ${telemetry.browserName}`,
      Icon: Smartphone,
    },
    {
      label: 'المعالج والذاكرة (RAM)',
      value: telemetry.ramGb ? `${telemetry.ramGb} GB RAM` : 'غير متاح في المتصفح',
      sub: telemetry.cpuCores ? `${telemetry.cpuCores} أنوية معالجة (Cores)` : 'عدد الأنوية غير متاح',
      Icon: Cpu,
    },
    {
      label: 'معالج الرسوميات (GPU)',
      value: telemetry.gpuRenderer,
      sub: 'تم الكشف عبر WebGL Hardware Info',
      Icon: Monitor,
    },
    {
      label: 'الشاشة ومعدل التحديث',
      value: telemetry.measuredHz ? `${telemetry.measuredHz} Hz` : 'جاري القياس...',
      sub: `${telemetry.screenWidth} × ${telemetry.screenHeight} · مقياس ${telemetry.pixelRatio}x`,
      Icon: Monitor,
    },
    {
      label: 'البطارية والطاقة',
      value: telemetry.batteryLevel !== null ? `${telemetry.batteryLevel}%` : 'غير مدعوم على iOS/Safari',
      sub:
        telemetry.batteryCharging === null
          ? 'حالة الشحن غير متاحة'
          : telemetry.batteryCharging
          ? 'متصل بالشاحن حالياً'
          : 'يعمل على البطارية',
      Icon: BatteryCharging,
    },
    {
      label: 'الشبكة الحالية',
      value: telemetry.effectiveType.toUpperCase(),
      sub: `${telemetry.connectionType} · ${
        telemetry.downlinkMbps !== null ? `${telemetry.downlinkMbps} Mbps` : 'سرعة غير محددة'
      }`,
      Icon: Wifi,
    },
  ];

  // Dynamic personalized recommendations based on real hardware
  const recommendations: Array<{ title: string; body: string }> = [];

  if (telemetry.measuredHz && telemetry.measuredHz >= 90) {
    recommendations.push({
      title: `شاشتك تدعم ${telemetry.measuredHz} Hz`,
      body: 'في إعدادات فري فاير (Display)، فعّل خيار High FPS على «عالي» للاستفادة من سرعة الاستجابة الكاملة وتقليل تأخير التصويب.',
    });
  } else {
    recommendations.push({
      title: 'شاشتك تعمل بتردد 60 Hz قياسي',
      body: 'اضبط رسوميات فري فاير على Smooth أو Standard مع High FPS لتجنب ارتفاع الحرارة وهبوط الإطارات أثناء الاشتباكات.',
    });
  }

  if (telemetry.ramGb !== null && telemetry.ramGb <= 4) {
    recommendations.push({
      title: `ذاكرة الهاتف ${telemetry.ramGb} GB — تجنب امتلاء الرام`,
      body: 'أغلق تطبيقات الخلفية مثل تيك توك وإنستجرام يدوياً قبل فتح اللعبة لتقليل التهنيج (Lag) في الجولات الطويلة.',
    });
  }

  if (telemetry.batteryLevel !== null && telemetry.batteryLevel <= 25 && !telemetry.batteryCharging) {
    recommendations.push({
      title: `البطارية ${telemetry.batteryLevel}% — تنبيه تقليل الأداء`,
      body: 'معظم الهواتف تخفض سرعة المعالج تلقائياً عند انخفاض البطارية أو تفعيل موفر الطاقة. أوقف موفر البطارية قبل اللعب.',
    });
  }

  if (telemetry.saveData) {
    recommendations.push({
      title: 'وضع توفير البيانات (Data Saver) مفعّل',
      body: 'يضغط الاتصال ويؤخر الحزم في الخلفية؛ يُنصح بإيقافه من إعدادات الهاتف أثناء اللعب أونلاين.',
    });
  }

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            فحص عتاد الهاتف والقدرات الفعلية
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            بيانات حقيقية يقرأها التطبيق مباشرة من جهازك لتحديد أفضل إعدادات للعب
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 px-4 py-2 text-sm font-semibold text-white shrink-0 transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'جاري الفحص...' : 'إعادة فحص الجهاز والهرتز'}</span>
        </button>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {hardwareCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-[#111622] border border-white/8 p-5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-slate-400">
              <span className="text-xs font-medium">{card.label}</span>
              <card.Icon className="w-4 h-4 text-orange-400 shrink-0" />
            </div>
            <div className="text-base sm:text-lg font-bold text-white break-words font-mono-num">
              {card.value}
            </div>
            <div className="text-xs text-slate-400 leading-relaxed">{card.sub}</div>
          </div>
        ))}
      </section>

      {telemetry.storageQuotaMb !== null && (
        <section className="rounded-2xl bg-[#111622] border border-white/8 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HardDrive className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <div className="text-sm font-bold text-white">مساحة تخزين المتصفح والتطبيق</div>
              <div className="text-xs text-slate-400 mt-0.5">
                المستخدم:{' '}
                <span dir="ltr" className="font-mono-num text-slate-200">
                  {telemetry.storageUsedMb} MB
                </span>{' '}
                من أصل{' '}
                <span dir="ltr" className="font-mono-num text-slate-200">
                  {telemetry.storageQuotaMb} MB
                </span>{' '}
                متاحة للتطبيق
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-300">
            حالة التثبيت:{' '}
            <span className={telemetry.isStandalone ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
              {telemetry.isStandalone ? 'مثبّت كتطبيق مستقل' : 'يعمل داخل المتصفح'}
            </span>
          </div>
        </section>
      )}

      <section className="rounded-2xl bg-[#111622] border border-white/8 p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">
          توصيات الأداء المخصصة لجهازك
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recommendations.map((rec) => (
            <div
              key={rec.title}
              className="rounded-xl bg-[#0B0F17] border border-white/8 p-4 space-y-1.5"
            >
              <div className="text-sm font-bold text-orange-400">{rec.title}</div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{rec.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
