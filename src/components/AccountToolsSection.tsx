import React, { useEffect, useState } from 'react';
import { Bell, BellRing, Calculator, Plus, Trash2 } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { formatTime12h } from '../lib/prayerAlerts';

export interface ReminderItem {
  id: string;
  title: string;
  time: string; // HH:MM
  category: 'قرآن' | 'أذكار' | 'صحة' | 'صدقة';
  enabled: boolean;
}

export const REMINDERS_STORAGE_KEY = 'mishkat_reminders_v1';
const ZAKAT_STORAGE_KEY = 'mishkat_finance_v1';

export const DEFAULT_REMINDERS: ReminderItem[] = [
  { id: 'r-fajr', title: 'ورد القرآن بعد الفجر', time: '05:30', category: 'قرآن', enabled: true },
  { id: 'r-morning', title: 'أذكار الصباح والتحصين', time: '07:00', category: 'أذكار', enabled: true },
  { id: 'r-honey', title: 'ماء دافئ بالعسل الطبيعي', time: '08:30', category: 'صحة', enabled: false },
  { id: 'r-evening', title: 'أذكار المساء والتسبيح', time: '17:30', category: 'أذكار', enabled: true },
  { id: 'r-mulk', title: 'تلاوة سورة الملك قبل النوم', time: '22:00', category: 'قرآن', enabled: true },
];

export function loadReminders(): ReminderItem[] {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ReminderItem[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_REMINDERS;
}

interface FinancePrefs {
  salary: string;
  sadaqahPercent: number;
  cashSavings: string;
  goldValue: string;
  investments: string;
  debts: string;
  nisab: string;
}

const DEFAULT_FINANCE: FinancePrefs = {
  salary: '',
  sadaqahPercent: 2.5,
  cashSavings: '',
  goldValue: '',
  investments: '',
  debts: '',
  nisab: '250000',
};

const PERCENT_PRESETS = [1, 2.5, 5, 10];

interface AccountToolsSectionProps {
  onTestReminder: (title: string) => void;
}

export const AccountToolsSection: React.FC<AccountToolsSectionProps> = ({ onTestReminder }) => {
  const [reminders, setReminders] = useState<ReminderItem[]>(loadReminders);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('09:00');
  const [newCategory, setNewCategory] = useState<ReminderItem['category']>('قرآن');
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const [finance, setFinance] = useState<FinancePrefs>(() => {
    try {
      const raw = localStorage.getItem(ZAKAT_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_FINANCE, ...(JSON.parse(raw) as Partial<FinancePrefs>) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_FINANCE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(reminders));
      window.dispatchEvent(new Event('mishkat-reminders-updated'));
    } catch {
      // ignore
    }
  }, [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem(ZAKAT_STORAGE_KEY, JSON.stringify(finance));
    } catch {
      // ignore
    }
  }, [finance]);

  const requestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      // ignore permission errors
    }
  };

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTitle.trim();
    if (!cleaned || !newTime) return;
    setReminders((prev) => [
      ...prev,
      {
        id: `r-${Date.now()}`,
        title: cleaned.slice(0, 80),
        time: newTime,
        category: newCategory,
        enabled: true,
      },
    ]);
    setNewTitle('');
  };

  const toggleReminder = (id: string) => {
    setReminders((prev) =>
      prev.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item))
    );
  };

  const deleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((item) => item.id !== id));
  };

  // Calculations
  const salaryNum = Math.max(0, Number(finance.salary) || 0);
  const monthlySadaqah = salaryNum * (Math.max(0, finance.sadaqahPercent) / 100);
  const yearlySadaqah = monthlySadaqah * 12;

  const netZakatable = Math.max(
    0,
    (Number(finance.cashSavings) || 0) +
      (Number(finance.goldValue) || 0) +
      (Number(finance.investments) || 0) -
      (Number(finance.debts) || 0)
  );
  const nisabNum = Math.max(0, Number(finance.nisab) || 0);
  const zakatEligible = netZakatable >= nisabNum && nisabNum > 0;
  const zakatDue = zakatEligible ? netZakatable * 0.025 : 0;

  return (
    <div className="space-y-12 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F]">
      {/* App Install Banner */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#F3EFE6]/65 dark:bg-[#17211C] p-6">
        <div className="space-y-1">
          <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
            ثبّت مشكاة كتطبيق على جهازك
          </h2>
          <p className="text-xs leading-relaxed text-[#5C615B] dark:text-[#A9B1A9]">
            افتح المصحف والسبحة والأذكار بسرعة من الشاشة الرئيسية، مع حفظ البيانات للعمل عند ضعف الاتصال.
          </p>
        </div>
        <PWAInstallButton variant="primary" className="shrink-0" />
      </section>

      {/* Reminders & Notifications */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
              المنبّه الروحي واليومي
            </p>
            <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
              الإشعارات والتذكيرات اليومية
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={() => void requestNotifPermission()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
              >
                <BellRing className="w-3.5 h-3.5" />
                تفعيل إشعارات المتصفح
              </button>
            )}
            <button
              type="button"
              onClick={() => onTestReminder('حان وقت ورد القرآن والأذكار — تقبّل الله طاعتك')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] text-xs font-medium text-[#1B1E1C] dark:text-[#F2EFE9] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2722]"
            >
              تجربة إشعار
            </button>
          </div>
        </div>

        <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
          حالة إشعارات الجهاز:{' '}
          <strong className="text-[#144535] dark:text-[#C9A45C]">
            {notifPermission === 'granted'
              ? 'مفعّلة وتصلك داخل المتصفح والتطبيق'
              : notifPermission === 'denied'
              ? 'مغلقة من إعدادات المتصفح (ستظهر تنبيهات داخل المنصة فقط)'
              : notifPermission === 'unsupported'
              ? 'غير مدعومة في هذا المتصفح (ستظهر تنبيهات داخل المنصة)'
              : 'غير مفعّلة بعد — اضغط تفعيل أو اعتمد على تنبيهات المنصة'}
          </strong>
        </p>

        {/* Add Custom Reminder */}
        <form
          onSubmit={handleAddReminder}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] p-4"
        >
          <input
            type="text"
            required
            maxLength={80}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="مثال: صدقة شهرية يوم الراتب أو قراءة سورة الكهف"
            className="sm:col-span-5 px-3.5 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
          />
          <input
            type="time"
            required
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
            className="sm:col-span-3 px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as ReminderItem['category'])}
            className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-[#FBF9F4] dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9]"
          >
            <option value="قرآن">قرآن</option>
            <option value="أذكار">أذكار</option>
            <option value="صحة">صحة</option>
            <option value="صدقة">صدقة</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#144535] hover:bg-[#0F3629] dark:bg-[#2E7D63] text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            إضافة
          </button>
        </form>

        {/* Reminders List */}
        <div className="divide-y divide-[#E5DFD3] dark:divide-[#28362F] border border-[#E5DFD3] dark:border-[#28362F] rounded-xl bg-white dark:bg-[#17211C] overflow-hidden">
          {reminders.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  onChange={() => toggleReminder(item.id)}
                  aria-label={`تفعيل تذكير ${item.title}`}
                  className="w-4 h-4 accent-[#144535] shrink-0"
                />
                <div className="min-w-0">
                  <div
                    className={`text-sm font-medium truncate ${
                      item.enabled
                        ? 'text-[#1B1E1C] dark:text-[#F2EFE9]'
                        : 'text-[#5C615B] dark:text-[#A9B1A9] line-through'
                    }`}
                  >
                    {item.title}
                  </div>
                  <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9] tabular-nums">
                    {formatTime12h(item.time)} · {item.category}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => deleteReminder(item.id)}
                aria-label={`حذف تذكير ${item.title}`}
                className="text-xs text-red-700 dark:text-red-300 hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Salary Sadaqah & Zakat Calculator */}
      <section className="space-y-5 pt-6 border-t border-[#E5DFD3] dark:border-[#28362F]">
        <div>
          <p className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mb-1">
            التخطيط الإيماني للمال
          </p>
          <h2 className="font-serif-ar text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] inline-flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#144535] dark:text-[#C9A45C]" />
            حاسبة صدقة الراتب وزكاة المال
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Monthly Salary Sadaqah */}
          <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 space-y-5">
            <div>
              <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                صدقة الراتب الشهري
              </h3>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
                احسب نسبة ثابتة من راتبك الشهري لإخراجها صدقةً جارية أو مساعدة شهرية.
              </p>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                قيمة الراتب الشهري
              </label>
              <input
                type="number"
                min={0}
                value={finance.salary}
                onChange={(e) => setFinance((p) => ({ ...p, salary: e.target.value }))}
                placeholder="مثال: 10000"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#5C615B] dark:text-[#A9B1A9]">
                نسبة الصدقة المختارة (%)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {PERCENT_PRESETS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setFinance((p) => ({ ...p, sadaqahPercent: pct }))}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border tabular-nums transition-colors ${
                      finance.sadaqahPercent === pct
                        ? 'bg-[#144535] border-[#144535] text-white dark:bg-[#2E7D63] dark:border-[#2E7D63]'
                        : 'border-[#D8D0C1] dark:border-[#2F4038] text-[#1B1E1C] dark:text-[#F2EFE9]'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
                <input
                  type="number"
                  min={0.5}
                  max={100}
                  step={0.5}
                  value={finance.sadaqahPercent}
                  onChange={(e) =>
                    setFinance((p) => ({ ...p, sadaqahPercent: Number(e.target.value) || 0 }))
                  }
                  aria-label="نسبة صدقة مخصصة"
                  className="w-20 px-2.5 py-1.5 rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-xs text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5DFD3] dark:border-[#28362F] grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">الصدقة الشهرية</div>
                <div className="text-2xl font-bold text-[#144535] dark:text-[#C9A45C] tabular-nums mt-1">
                  {monthlySadaqah.toLocaleString('ar-EG', { maximumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">المجموع السنوي</div>
                <div className="text-2xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums mt-1">
                  {yearlySadaqah.toLocaleString('ar-EG', { maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>
          </div>

          {/* Annual Zakat Calculator */}
          <div className="border border-[#E5DFD3] dark:border-[#28362F] rounded-2xl bg-[#FEFDF9] dark:bg-[#17211C] p-6 space-y-4">
            <div>
              <h3 className="font-serif-ar text-xl font-bold text-[#1B1E1C] dark:text-[#F2EFE9]">
                حاسبة زكاة المال السنوية (2.5%)
              </h3>
              <p className="text-xs text-[#5C615B] dark:text-[#A9B1A9] mt-1">
                تجب الزكاة إذا بلغ صافي المال المدخر النصاب وحال عليه عام هجري كامل.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#5C615B] dark:text-[#A9B1A9] mb-1">
                  النقد والمدخرات
                </label>
                <input
                  type="number"
                  min={0}
                  value={finance.cashSavings}
                  onChange={(e) => setFinance((p) => ({ ...p, cashSavings: e.target.value }))}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C615B] dark:text-[#A9B1A9] mb-1">
                  قيمة الذهب والفضة
                </label>
                <input
                  type="number"
                  min={0}
                  value={finance.goldValue}
                  onChange={(e) => setFinance((p) => ({ ...p, goldValue: e.target.value }))}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C615B] dark:text-[#A9B1A9] mb-1">
                  الاستثمارات وعروض التجارة
                </label>
                <input
                  type="number"
                  min={0}
                  value={finance.investments}
                  onChange={(e) => setFinance((p) => ({ ...p, investments: e.target.value }))}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C615B] dark:text-[#A9B1A9] mb-1">
                  الديون المستحقة (تُخصم)
                </label>
                <input
                  type="number"
                  min={0}
                  value={finance.debts}
                  onChange={(e) => setFinance((p) => ({ ...p, debts: e.target.value }))}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#5C615B] dark:text-[#A9B1A9] mb-1">
                قيمة النصاب التقديرية (حسب سعر 85 جرام ذهب عيار 24 بعملتك)
              </label>
              <input
                type="number"
                min={0}
                value={finance.nisab}
                onChange={(e) => setFinance((p) => ({ ...p, nisab: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C1] dark:border-[#2F4038] bg-white dark:bg-[#101714] text-[#1B1E1C] dark:text-[#F2EFE9] tabular-nums"
              />
            </div>

            <div className="pt-4 border-t border-[#E5DFD3] dark:border-[#28362F] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-[#5C615B] dark:text-[#A9B1A9]">
                  صافي الوعاء الزكوي: {netZakatable.toLocaleString('ar-EG')}
                </div>
                <div className="text-xs text-[#8A6A2F] dark:text-[#C9A45C] mt-0.5">
                  {zakatEligible
                    ? 'بلغ النصاب — الزكاة المستحقة 2.5%'
                    : 'لم يبلغ النصاب بعد أو أدخل قيمة النصاب بعملتك'}
                </div>
              </div>
              <div className="text-2xl font-bold text-[#144535] dark:text-[#C9A45C] tabular-nums">
                {zakatDue.toLocaleString('ar-EG', { maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
