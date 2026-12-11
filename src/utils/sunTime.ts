/**
 * KetabGap - Solar Calculation Engine
 * Calculates astronomical sunrise, sunset, and solar status for automatic dark mode.
 */

export interface SunTimesResult {
  sunrise: Date;
  sunset: Date;
  isNight: boolean;
  sunriseFormatted: string;
  sunsetFormatted: string;
  nextTransitionText: string;
  latitude: number;
  longitude: number;
  locationName: string;
}

// Default to Iran / Tehran coordinates (KetabGap primary audience)
export const DEFAULT_COORDS = {
  latitude: 35.6892,
  longitude: 51.3890,
  name: 'تهران (پیش‌فرض)',
};

/**
 * Calculates sunrise and sunset for a given date and coordinates using standard solar algorithm.
 */
export function calculateSunTimes(
  date: Date = new Date(),
  latitude: number = DEFAULT_COORDS.latitude,
  longitude: number = DEFAULT_COORDS.longitude,
  locationName: string = DEFAULT_COORDS.name
): SunTimesResult {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  // Day of the year
  const startOfYear = new Date(year, 0, 0);
  const diff = date.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));

  // Approximate solar declination (in radians)
  // 23.44° * sin((360 / 365) * (dayOfYear - 81))
  const toRad = Math.PI / 180;
  const toDeg = 180 / Math.PI;

  const declination = 23.44 * toRad * Math.sin(((360 / 365) * (dayOfYear - 81)) * toRad);

  // Solar zenith for sunrise/sunset (90.833° considers refraction & solar disc size)
  const zenith = 90.833 * toRad;
  const latRad = latitude * toRad;

  // Hour angle calculation
  const cosHourAngle =
    (Math.cos(zenith) - Math.sin(latRad) * Math.sin(declination)) /
    (Math.cos(latRad) * Math.cos(declination));

  // Clamp for polar days / nights
  const clampedCos = Math.max(-1, Math.min(1, cosHourAngle));
  const hourAngleDeg = Math.acos(clampedCos) * toDeg;
  const hourAngleHours = hourAngleDeg / 15;

  // Equation of Time (EoT in minutes)
  const b = ((360 / 365) * (dayOfYear - 81)) * toRad;
  const equationOfTimeMin = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);

  // Time zone offset in hours (e.g. UTC+3.5 for Iran standard)
  const timezoneOffsetHours = -date.getTimezoneOffset() / 60;

  // Solar noon in local time
  const solarNoonLocal = 12 - (longitude / 15 - timezoneOffsetHours) - equationOfTimeMin / 60;

  // Sunrise and sunset local hours
  const sunriseHour = solarNoonLocal - hourAngleHours;
  const sunsetHour = solarNoonLocal + hourAngleHours;

  const sunriseDate = new Date(year, month, day);
  const sunriseMinutesTotal = Math.round(sunriseHour * 60);
  sunriseDate.setHours(Math.floor(sunriseMinutesTotal / 60), sunriseMinutesTotal % 60, 0, 0);

  const sunsetDate = new Date(year, month, day);
  const sunsetMinutesTotal = Math.round(sunsetHour * 60);
  sunsetDate.setHours(Math.floor(sunsetMinutesTotal / 60), sunsetMinutesTotal % 60, 0, 0);

  // Check if current time is after sunset or before sunrise
  const now = date.getTime();
  const isNight = now >= sunsetDate.getTime() || now < sunriseDate.getTime();

  // Persian digit conversion
  const toPersianNum = (str: string | number) => {
    const pDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return String(str).replace(/\d/g, (d) => pDigits[parseInt(d, 10)] || d);
  };

  const formatTime = (d: Date) => {
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return toPersianNum(`${hours}:${minutes}`);
  };

  const sunriseFormatted = formatTime(sunriseDate);
  const sunsetFormatted = formatTime(sunsetDate);

  // Transition helper text
  let nextTransitionText = '';
  if (isNight) {
    if (now >= sunsetDate.getTime()) {
      // Next is tomorrow sunrise
      const msUntilSunrise = sunriseDate.getTime() + 24 * 60 * 60 * 1000 - now;
      const hoursUntil = Math.floor(msUntilSunrise / (1000 * 60 * 60));
      const minsUntil = Math.floor((msUntilSunrise % (1000 * 60 * 60)) / (1000 * 60));
      nextTransitionText = `طلوع آفتاب ساعت ${sunriseFormatted} (حدود ${toPersianNum(hoursUntil)} ساعت و ${toPersianNum(minsUntil)} دقیقه دیگر)`;
    } else {
      // Early morning before sunrise
      const msUntilSunrise = sunriseDate.getTime() - now;
      const hoursUntil = Math.floor(msUntilSunrise / (1000 * 60 * 60));
      const minsUntil = Math.floor((msUntilSunrise % (1000 * 60 * 60)) / (1000 * 60));
      nextTransitionText = `طلوع آفتاب ساعت ${sunriseFormatted} (حدود ${toPersianNum(hoursUntil)} ساعت و ${toPersianNum(minsUntil)} دقیقه دیگر)`;
    }
  } else {
    const msUntilSunset = sunsetDate.getTime() - now;
    const hoursUntil = Math.floor(msUntilSunset / (1000 * 60 * 60));
    const minsUntil = Math.floor((msUntilSunset % (1000 * 60 * 60)) / (1000 * 60));
    nextTransitionText = `غروب آفتاب ساعت ${sunsetFormatted} (حدود ${toPersianNum(hoursUntil)} ساعت و ${toPersianNum(minsUntil)} دقیقه دیگر)`;
  }

  return {
    sunrise: sunriseDate,
    sunset: sunsetDate,
    isNight,
    sunriseFormatted,
    sunsetFormatted,
    nextTransitionText,
    latitude,
    longitude,
    locationName,
  };
}
