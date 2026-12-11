import React, { useMemo, useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  Clock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Plus,
  Minus,
} from 'lucide-react';
import {
  PERSIAN_MONTH_NAMES,
  PERSIAN_WEEKDAY_FULL,
  PERSIAN_WEEKDAY_SHORT,
  formatJalaliDisplayDateTime,
  getJalaliMonthLength,
  getPersianWeekdayIndex,
  toGregorian,
  toJalali,
  toLocalDateTimeInputValue,
} from '../../utils/date';
import { useI18n } from '../../core/i18n/I18nContext';

interface PersianDateTimePickerProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  id?: string;
}

const QUICK_TIME_SLOTS = [
  { hour: 10, minute: 0 },
  { hour: 16, minute: 0 },
  { hour: 18, minute: 0 },
  { hour: 19, minute: 30 },
  { hour: 20, minute: 0 },
  { hour: 21, minute: 30 },
] as const;

const MINUTE_STEPS = [0, 15, 30, 45] as const;

const ENGLISH_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

const ARABIC_MONTH_NAMES = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
] as const;

const ENGLISH_WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const ARABIC_WEEKDAY_SHORT = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] as const;

export const PersianDateTimePicker: React.FC<PersianDateTimePickerProps> = ({
  value,
  onChange,
  required = false,
  placeholder,
  id,
}) => {
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const useJalali = locale === 'fa';
  const [isOpen, setIsOpen] = useState(false);

  const now = new Date();
  const todayGregorian = useMemo(
    () => ({ gy: now.getFullYear(), gm: now.getMonth() + 1, gd: now.getDate() }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [now.getFullYear(), now.getMonth(), now.getDate()]
  );
  const todayJalali = useMemo(
    () => toJalali(todayGregorian.gy, todayGregorian.gm, todayGregorian.gd),
    [todayGregorian]
  );

  const parsedDate = useMemo(() => {
    if (!value) return null;
    const dt = new Date(value);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }, [value]);

  const selectedJalali = useMemo(() => {
    if (!parsedDate) return null;
    return toJalali(parsedDate.getFullYear(), parsedDate.getMonth() + 1, parsedDate.getDate());
  }, [parsedDate]);

  const selectedGregorian = useMemo(() => {
    if (!parsedDate) return null;
    return {
      gy: parsedDate.getFullYear(),
      gm: parsedDate.getMonth() + 1,
      gd: parsedDate.getDate(),
    };
  }, [parsedDate]);

  const [viewYear, setViewYear] = useState<number>(() =>
    useJalali
      ? selectedJalali?.jy ?? todayJalali.jy
      : selectedGregorian?.gy ?? todayGregorian.gy
  );
  const [viewMonth, setViewMonth] = useState<number>(() =>
    useJalali
      ? selectedJalali?.jm ?? todayJalali.jm
      : selectedGregorian?.gm ?? todayGregorian.gm
  );

  useEffect(() => {
    if (useJalali) {
      const target = selectedJalali || todayJalali;
      setViewYear(target.jy);
      setViewMonth(target.jm);
    } else {
      const target = selectedGregorian || todayGregorian;
      setViewYear(target.gy);
      setViewMonth(target.gm);
    }
  }, [
    useJalali,
    selectedJalali?.jy,
    selectedJalali?.jm,
    selectedGregorian?.gy,
    selectedGregorian?.gm,
    todayJalali,
    todayGregorian,
  ]);

  const selectedHour = parsedDate ? parsedDate.getHours() : Math.min(23, (now.getHours() + 1) % 24);
  const selectedMinute = parsedDate ? parsedDate.getMinutes() : 0;

  const copy = useMemo(() => {
    if (locale === 'en') {
      return {
        defaultPlaceholder: 'Select date and time...',
        inputAria: 'Select gathering date and time',
        clearAria: 'Clear selected date',
        closeAria: 'Close calendar',
        openAria: 'Open calendar',
        preset1h: 'In 1 hour',
        presetTonight: 'Tonight 20:00',
        presetTomorrow: 'Tomorrow 18:00',
        presetThu: 'Thursday 20:00',
        prevMonthAria: 'Previous month',
        nextMonthAria: 'Next month',
        today: 'Today',
        timeLabel: 'Session time',
        timeAt: (time: string) => `at ${time}`,
        decreaseHourAria: 'Decrease hour',
        increaseHourAria: 'Increase hour',
        hourUnit: 'Hour',
        decreaseMinuteAria: 'Decrease minute',
        increaseMinuteAria: 'Increase minute',
        minuteUnit: 'Min',
        pastWarning: 'Selected time is in the past; please pick a future time.',
        confirmTime: 'Confirm Time',
      };
    }
    if (locale === 'ar') {
      return {
        defaultPlaceholder: 'اختر تاريخ ووقت الجلسة...',
        inputAria: 'اختيار تاريخ ووقت الجلسة',
        clearAria: 'مسح التاريخ المحدد',
        closeAria: 'إغلاق التقويم',
        openAria: 'فتح التقويم',
        preset1h: 'بعد ساعة',
        presetTonight: 'الليلة ٢٠:٠٠',
        presetTomorrow: 'غداً ١٨:٠٠',
        presetThu: 'الخميس ٢٠:٠٠',
        prevMonthAria: 'الشهر السابق',
        nextMonthAria: 'الشهر التالي',
        today: 'اليوم',
        timeLabel: 'وقت الجلسة',
        timeAt: (time: string) => `الساعة ${time}`,
        decreaseHourAria: 'إنقاص الساعة',
        increaseHourAria: 'زيادة الساعة',
        hourUnit: 'ساعة',
        decreaseMinuteAria: 'إنقاص الدقيقة',
        increaseMinuteAria: 'زيادة الدقيقة',
        minuteUnit: 'دقيقة',
        pastWarning: 'الوقت المحدد قد مضى؛ يرجى اختيار وقت في المستقبل.',
        confirmTime: 'تأكيد الوقت',
      };
    }
    return {
      defaultPlaceholder: 'انتخاب تاریخ و ساعت برگزاری (تقویم شمسی)...',
      inputAria: 'انتخاب تاریخ و ساعت برگزاری در تقویم شمسی',
      clearAria: 'پاک کردن تاریخ انتخابی',
      closeAria: 'بستن تقویم شمسی',
      openAria: 'باز کردن تقویم شمسی',
      preset1h: '۱ ساعت دیگر',
      presetTonight: 'امشب ۲۰:۰۰',
      presetTomorrow: 'فردا ۱۸:۰۰',
      presetThu: 'پنج‌شنبه ۲۰:۰۰',
      prevMonthAria: 'ماه قبل',
      nextMonthAria: 'ماه بعد',
      today: 'امروز',
      timeLabel: 'ساعت برگزاری',
      timeAt: (time: string) => `ساعت ${time}`,
      decreaseHourAria: 'کاهش ساعت',
      increaseHourAria: 'افزایش ساعت',
      hourUnit: 'ساعت',
      decreaseMinuteAria: 'کاهش دقیقه',
      increaseMinuteAria: 'افزایش دقیقه',
      minuteUnit: 'دقیقه',
      pastWarning: 'ساعت انتخابی گذشته است؛ لطفاً ساعتی در آینده انتخاب کنید.',
      confirmTime: 'تأیید زمان',
    };
  }, [locale]);

  const formatTwoDigits = (n: number) =>
    formatNumber(n, { minimumIntegerDigits: 2, useGrouping: false });

  const formatYearNoGroup = (y: number) =>
    formatNumber(y, { useGrouping: false });

  const formattedInputText = useMemo(() => {
    if (!parsedDate) return '';
    if (locale === 'fa') {
      return formatJalaliDisplayDateTime(parsedDate);
    }
    const intlLocale = locale === 'ar' ? 'ar-EG' : 'en-US';
    return new Intl.DateTimeFormat(intlLocale, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(parsedDate);
  }, [parsedDate, locale]);

  const compareTuple = (a: [number, number, number], b: [number, number, number]): number => {
    if (a[0] !== b[0]) return a[0] - b[0];
    if (a[1] !== b[1]) return a[1] - b[1];
    return a[2] - b[2];
  };

  const commitSelection = (year: number, month: number, day: number, hour: number, minute: number) => {
    if (useJalali) {
      const { gy, gm, gd } = toGregorian(year, month, day);
      const nextDate = new Date(gy, gm - 1, gd, hour, minute, 0, 0);
      onChange(toLocalDateTimeInputValue(nextDate));
    } else {
      const nextDate = new Date(year, month - 1, day, hour, minute, 0, 0);
      onChange(toLocalDateTimeInputValue(nextDate));
    }
  };

  const handleSelectDay = (day: number) => {
    const isTodaySelected = useJalali
      ? viewYear === todayJalali.jy && viewMonth === todayJalali.jm && day === todayJalali.jd
      : viewYear === todayGregorian.gy && viewMonth === todayGregorian.gm && day === todayGregorian.gd;

    let targetHour = parsedDate ? parsedDate.getHours() : Math.min(23, now.getHours() + 1);
    let targetMinute = parsedDate ? parsedDate.getMinutes() : 0;

    if (isTodaySelected && !parsedDate) {
      const candidate = new Date();
      candidate.setHours(candidate.getHours() + 1, 0, 0, 0);
      if (candidate.getDate() === now.getDate()) {
        targetHour = candidate.getHours();
        targetMinute = 0;
      }
    }

    commitSelection(viewYear, viewMonth, day, targetHour, targetMinute);
  };

  const handleUpdateTime = (nextHour: number, nextMinute: number) => {
    const clampedHour = ((nextHour % 24) + 24) % 24;
    const clampedMinute = ((nextMinute % 60) + 60) % 60;
    if (useJalali) {
      const targetJ = selectedJalali || todayJalali;
      commitSelection(targetJ.jy, targetJ.jm, targetJ.jd, clampedHour, clampedMinute);
    } else {
      const targetG = selectedGregorian || todayGregorian;
      commitSelection(targetG.gy, targetG.gm, targetG.gd, clampedHour, clampedMinute);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    if (useJalali) {
      setViewYear(todayJalali.jy);
      setViewMonth(todayJalali.jm);
    } else {
      setViewYear(todayGregorian.gy);
      setViewMonth(todayGregorian.gm);
    }
  };

  const applyQuickPreset = (preset: 'in1h' | 'tonight' | 'tomorrow' | 'thursday') => {
    const base = new Date();
    if (preset === 'in1h') {
      base.setMinutes(base.getMinutes() + 60, 0, 0);
      const roundedMin = Math.ceil(base.getMinutes() / 15) * 15;
      if (roundedMin >= 60) {
        base.setHours(base.getHours() + 1, 0, 0, 0);
      } else {
        base.setMinutes(roundedMin, 0, 0);
      }
    } else if (preset === 'tonight') {
      base.setHours(20, 0, 0, 0);
      if (base.getTime() <= Date.now()) {
        base.setDate(base.getDate() + 1);
      }
    } else if (preset === 'tomorrow') {
      base.setDate(base.getDate() + 1);
      base.setHours(18, 0, 0, 0);
    } else {
      const daysUntilThu = (4 - base.getDay() + 7) % 7 || 7;
      base.setDate(base.getDate() + daysUntilThu);
      base.setHours(20, 0, 0, 0);
    }

    if (useJalali) {
      const j = toJalali(base.getFullYear(), base.getMonth() + 1, base.getDate());
      setViewYear(j.jy);
      setViewMonth(j.jm);
    } else {
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth() + 1);
    }
    onChange(toLocalDateTimeInputValue(base));
  };

  const daysInMonth = useMemo(() => {
    if (useJalali) {
      return getJalaliMonthLength(viewYear, viewMonth);
    }
    return new Date(viewYear, viewMonth, 0).getDate();
  }, [useJalali, viewYear, viewMonth]);

  const startWeekdayIdx = useMemo(() => {
    if (useJalali) {
      return getPersianWeekdayIndex(viewYear, viewMonth, 1);
    }
    return new Date(viewYear, viewMonth - 1, 1).getDay();
  }, [useJalali, viewYear, viewMonth]);

  const canGoPrevMonth = useJalali
    ? viewYear > todayJalali.jy || (viewYear === todayJalali.jy && viewMonth > todayJalali.jm)
    : viewYear > todayGregorian.gy || (viewYear === todayGregorian.gy && viewMonth > todayGregorian.gm);

  const isSelectedTimePast = useMemo(() => {
    if (!parsedDate) return false;
    return parsedDate.getTime() < Date.now() - 30_000;
  }, [parsedDate]);

  const timeSummaryText = useMemo(
    () => `${formatTwoDigits(selectedHour)}:${formatTwoDigits(selectedMinute)}`,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedHour, selectedMinute, locale]
  );

  const selectedDateOnlyText = useMemo(() => {
    if (useJalali) {
      const targetJ = selectedJalali || todayJalali;
      const weekday = PERSIAN_WEEKDAY_FULL[getPersianWeekdayIndex(targetJ.jy, targetJ.jm, targetJ.jd)];
      const monthName = PERSIAN_MONTH_NAMES[targetJ.jm - 1];
      return `${weekday} ${formatNumber(targetJ.jd)} ${monthName} ${formatYearNoGroup(targetJ.jy)}`;
    }
    const targetG = selectedGregorian || todayGregorian;
    const d = new Date(targetG.gy, targetG.gm - 1, targetG.gd);
    const intlLocale = locale === 'ar' ? 'ar-EG' : 'en-US';
    return new Intl.DateTimeFormat(intlLocale, {
      weekday: 'long',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useJalali, locale, selectedJalali, todayJalali, selectedGregorian, todayGregorian]);

  const monthHeaderLabel = useMemo(() => {
    const monthName =
      locale === 'fa'
        ? PERSIAN_MONTH_NAMES[viewMonth - 1]
        : locale === 'ar'
        ? ARABIC_MONTH_NAMES[viewMonth - 1]
        : ENGLISH_MONTH_NAMES[viewMonth - 1];
    return `${monthName} ${formatYearNoGroup(viewYear)}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, viewMonth, viewYear]);

  const weekdayLabels = useMemo(() => {
    if (locale === 'fa') return PERSIAN_WEEKDAY_SHORT;
    if (locale === 'ar') return ARABIC_WEEKDAY_SHORT;
    return ENGLISH_WEEKDAY_SHORT;
  }, [locale]);

  return (
    <div className="relative space-y-2" dir={direction}>
      {/* Main Interactive Date/Time Input */}
      <div className="relative group">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
            isOpen || parsedDate
              ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/40'
              : 'bg-[#F2EEE5] dark:bg-[#1B2735] text-[#758496] dark:text-[#9EAAB8]'
          }`}
        >
          <Calendar className="w-4 h-4" />
        </span>

        <input
          id={id}
          type="text"
          readOnly
          aria-required={required}
          value={formattedInputText}
          onClick={() => setIsOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsOpen((prev) => !prev);
            }
          }}
          placeholder={placeholder || copy.defaultPlaceholder}
          aria-expanded={isOpen}
          aria-label={copy.inputAria}
          className={`w-full min-h-[50px] ps-13 pe-16 py-3 rounded-2xl border text-xs sm:text-[13px] font-bold tabular-nums outline-none cursor-pointer transition-all select-none ${
            isOpen
              ? 'bg-white dark:bg-[#141B24] border-[#C1A46B] ring-3 ring-[#C1A46B]/18 text-[#26364A] dark:text-[#F4EFE6] shadow-sm'
              : parsedDate
              ? 'bg-white dark:bg-[#141B24] border-[#C1A46B]/55 text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B]'
              : 'bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] placeholder:text-[#758496] dark:placeholder:text-[#9EAAB8] placeholder:font-medium hover:border-[#C1A46B]/70'
          }`}
        />

        <div className="absolute end-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {parsedDate && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              aria-label={copy.clearAria}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#758496] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={isOpen ? copy.closeAria : copy.openAria}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#758496] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F4EFE6] transition cursor-pointer"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                isOpen ? 'rotate-180 text-[#87672B] dark:text-[#D4BC84]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Expandable Calendar & Time Picker */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl border border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5] dark:bg-[#141B24] shadow-[0_14px_34px_-10px_rgba(38,54,74,0.16)] dark:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.6)] p-3.5 space-y-3.5"
          >
            {/* Quick Time Presets */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => applyQuickPreset('in1h')}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border border-[#E5DFD3] dark:border-[#2F435C] bg-white dark:bg-[#1B2735] text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] transition cursor-pointer"
              >
                {copy.preset1h}
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('tonight')}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border border-[#E5DFD3] dark:border-[#2F435C] bg-white dark:bg-[#1B2735] text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] transition cursor-pointer"
              >
                {copy.presetTonight}
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('tomorrow')}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border border-[#E5DFD3] dark:border-[#2F435C] bg-white dark:bg-[#1B2735] text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] transition cursor-pointer"
              >
                {copy.presetTomorrow}
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('thursday')}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border border-[#E5DFD3] dark:border-[#2F435C] bg-white dark:bg-[#1B2735] text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] transition cursor-pointer"
              >
                {copy.presetThu}
              </button>
            </div>

            {/* Calendar Header */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5DFD3]/80 dark:border-[#2F435C]/80">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  disabled={!canGoPrevMonth}
                  aria-label={copy.prevMonthAria}
                  className="w-9 h-9 rounded-xl border border-[#E5DFD3] dark:border-[#2F435C] bg-white dark:bg-[#1B2735] flex items-center justify-center text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label={copy.nextMonthAria}
                  className="w-9 h-9 rounded-xl border border-[#E5DFD3] dark:border-[#2F435C] bg-white dark:bg-[#1B2735] flex items-center justify-center text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] transition cursor-pointer"
                >
                  {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              </div>

              <div className="text-center">
                <span className="text-xs sm:text-sm font-black text-[#26364A] dark:text-[#F4EFE6] tabular-nums">
                  {monthHeaderLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={handleJumpToday}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border border-[#C1A46B]/40 bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] hover:bg-[#C1A46B]/15 transition cursor-pointer"
              >
                {copy.today}
              </button>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {weekdayLabels.map((dayLabel) => (
                <div
                  key={dayLabel}
                  className="py-1 text-[10px] font-extrabold text-[#758496] dark:text-[#9EAAB8]"
                >
                  {dayLabel}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: startWeekdayIdx }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-10" />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dayNum) => {
                const candidate: [number, number, number] = [viewYear, viewMonth, dayNum];
                const todayTuple: [number, number, number] = useJalali
                  ? [todayJalali.jy, todayJalali.jm, todayJalali.jd]
                  : [todayGregorian.gy, todayGregorian.gm, todayGregorian.gd];
                const selectedTuple: [number, number, number] | null = useJalali
                  ? selectedJalali
                    ? [selectedJalali.jy, selectedJalali.jm, selectedJalali.jd]
                    : null
                  : selectedGregorian
                  ? [selectedGregorian.gy, selectedGregorian.gm, selectedGregorian.gd]
                  : null;

                const isPast = compareTuple(candidate, todayTuple) < 0;
                const isToday = compareTuple(candidate, todayTuple) === 0;
                const isSelected = Boolean(selectedTuple) && compareTuple(candidate, selectedTuple!) === 0;

                return (
                  <button
                    key={dayNum}
                    type="button"
                    disabled={isPast}
                    onClick={() => handleSelectDay(dayNum)}
                    aria-label={`${dayNum} ${monthHeaderLabel}`}
                    aria-pressed={isSelected}
                    className={`h-10 rounded-xl text-xs font-bold tabular-nums flex items-center justify-center transition-all ${
                      isPast
                        ? 'text-[#758496]/35 dark:text-[#9EAAB8]/30 cursor-not-allowed'
                        : isSelected
                        ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] font-black shadow-sm scale-[1.03] cursor-pointer'
                        : isToday
                        ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B] font-black cursor-pointer hover:bg-[#C1A46B]/20'
                        : 'bg-white/80 dark:bg-[#1B2735]/80 text-[#26364A] dark:text-[#F4EFE6] hover:bg-[#FAF6EE] dark:hover:bg-[#26364A] border border-transparent hover:border-[#C1A46B]/45 cursor-pointer'
                    }`}
                  >
                    {formatNumber(dayNum)}
                  </button>
                );
              })}
            </div>

            {/* Time Selection Panel */}
            <div className="pt-3 border-t border-[#E5DFD3] dark:border-[#2F435C] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#26364A] dark:text-[#F4EFE6]">
                  <Clock className="w-3.5 h-3.5 text-[#C1A46B]" />
                  <span>{copy.timeLabel}</span>
                </div>
                <span className="text-xs font-black tabular-nums text-[#87672B] dark:text-[#D4BC84]">
                  {copy.timeAt(timeSummaryText)}
                </span>
              </div>

              {/* Hour & Minute Stepper Controls */}
              <div className="grid grid-cols-2 gap-2.5" dir="ltr">
                {/* Hour */}
                <div className="flex items-center justify-between p-1.5 rounded-xl border border-[#E5DFD3] dark:border-[#2F435C] bg-white dark:bg-[#1B2735]">
                  <button
                    type="button"
                    onClick={() => handleUpdateTime(selectedHour - 1, selectedMinute)}
                    aria-label={copy.decreaseHourAria}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] border border-transparent transition cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="text-center">
                    <span className="text-sm font-black tabular-nums text-[#26364A] dark:text-[#F4EFE6] block leading-tight">
                      {formatTwoDigits(selectedHour)}
                    </span>
                    <span className="text-[9px] font-bold text-[#758496] dark:text-[#9EAAB8]">
                      {copy.hourUnit}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpdateTime(selectedHour + 1, selectedMinute)}
                    aria-label={copy.increaseHourAria}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] border border-transparent transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Minute */}
                <div className="flex items-center justify-between p-1.5 rounded-xl border border-[#E5DFD3] dark:border-[#2F435C] bg-white dark:bg-[#1B2735]">
                  <button
                    type="button"
                    onClick={() => handleUpdateTime(selectedHour, selectedMinute - 5)}
                    aria-label={copy.decreaseMinuteAria}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] border border-transparent transition cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="text-center">
                    <span className="text-sm font-black tabular-nums text-[#26364A] dark:text-[#F4EFE6] block leading-tight">
                      {formatTwoDigits(selectedMinute)}
                    </span>
                    <span className="text-[9px] font-bold text-[#758496] dark:text-[#9EAAB8]">
                      {copy.minuteUnit}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpdateTime(selectedHour, selectedMinute + 5)}
                    aria-label={copy.increaseMinuteAria}
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F4EFE6] hover:border-[#C1A46B] border border-transparent transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Quarter-hour Quick Buttons & Common Slots */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  {MINUTE_STEPS.map((min) => {
                    const isMinActive = selectedMinute === min;
                    return (
                      <button
                        key={min}
                        type="button"
                        onClick={() => handleUpdateTime(selectedHour, min)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold tabular-nums transition cursor-pointer ${
                          isMinActive
                            ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                            : 'bg-white dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] text-[#758496] dark:text-[#9EAAB8] hover:border-[#C1A46B]'
                        }`}
                      >
                        :{formatTwoDigits(min)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {QUICK_TIME_SLOTS.map((slot) => {
                    const isSlotActive =
                      selectedHour === slot.hour && selectedMinute === slot.minute;
                    const slotLabel = `${formatTwoDigits(slot.hour)}:${formatTwoDigits(slot.minute)}`;
                    return (
                      <button
                        key={`${slot.hour}:${slot.minute}`}
                        type="button"
                        onClick={() => handleUpdateTime(slot.hour, slot.minute)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold tabular-nums whitespace-nowrap transition cursor-pointer ${
                          isSlotActive
                            ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]'
                            : 'bg-white dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9EAAB8] hover:border-[#C1A46B]'
                        }`}
                      >
                        {slotLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Warning if selected time on Today is already past */}
            {isSelectedTimePast && (
              <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                {copy.pastWarning}
              </p>
            )}

            {/* Footer Summary & Confirm */}
            <div className="pt-2 border-t border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-between gap-2">
              <div className="min-w-0 text-[11px] font-bold text-[#4B627F] dark:text-[#9EAAB8] truncate tabular-nums">
                {selectedDateOnlyText} · {timeSummaryText}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!parsedDate) {
                    if (useJalali) {
                      const targetJ = selectedJalali || todayJalali;
                      commitSelection(targetJ.jy, targetJ.jm, targetJ.jd, selectedHour, selectedMinute);
                    } else {
                      const targetG = selectedGregorian || todayGregorian;
                      commitSelection(targetG.gy, targetG.gm, targetG.gd, selectedHour, selectedMinute);
                    }
                  }
                  setIsOpen(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition active:scale-95 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{copy.confirmTime}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
