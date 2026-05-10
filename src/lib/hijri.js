/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Ummah Calendar — Hijri Date Calculation Library
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Implements the Kuwaiti Algorithm (tabular Islamic calendar) for converting
 * between Gregorian and Hijri (Islamic) dates. This is one of the most widely
 * used arithmetical methods for Hijri date computation, providing results that
 * closely match the Umm al-Qura calendar used in Saudi Arabia.
 *
 * Algorithm basis:
 *   - Epoch: 16 July 622 CE (Julian) = 1 Muharram 1 AH
 *   - 30-year cycle with 11 leap years (years 2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29)
 *   - Odd months have 30 days, even months have 29 days (except leap year Dhul Hijjah)
 *   - Mean synodic month: ~29.53056 days
 *
 * References:
 *   - van Gent, R.H. "The Islamic Calendar"
 *   - Meeus, J. "Astronomical Algorithms", 2nd ed.
 *   - Kingdom of Saudi Arabia, Umm al-Qura Calendar
 *
 * NOTE: Arithmetical calendars may differ from actual lunar sighting by +/- 1 day.
 * For religious observances, always confirm with local moon-sighting authorities.
 *
 * @module hijri
 */

// ──────────────────────────────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Julian Day Number at the Islamic epoch (1 Muharram 1 AH).
 * Corresponds to 16 July 622 CE (Julian calendar) / 19 July 622 CE (Gregorian).
 */
export const ISLAMIC_EPOCH_JD = 1948439.5;

/**
 * Number of days in a 30-year cycle.
 * 19 normal years × 354 days + 11 leap years × 355 days = 10631
 */
export const DAYS_PER_30_YEAR_CYCLE = 10631;

/**
 * Leap year positions within a 30-year cycle (0-indexed).
 * In leap years, Dhul Hijjah has 30 days instead of 29.
 */
export const LEAP_YEARS_IN_CYCLE = new Set([2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29]);

/**
 * Days in each Hijri month for a normal year.
 * Odd months (1, 3, 5, 7, 9, 11) have 30 days.
 * Even months (2, 4, 6, 8, 10) have 29 days.
 * Month 12 (Dhul Hijjah) has 29 days in a normal year, 30 in a leap year.
 */
export const DAYS_IN_MONTHS_NORMAL = [30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29];

/**
 * Total days in a normal Hijri year.
 */
export const DAYS_IN_NORMAL_YEAR = 354;

/**
 * Total days in a leap Hijri year.
 */
export const DAYS_IN_LEAP_YEAR = 355;

// ──────────────────────────────────────────────────────────────────────────────
// Hijri Month Names
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Hijri month names in Arabic, English, and Urdu.
 * Index 0 = Muharram (month 1), Index 11 = Dhul Hijjah (month 12).
 */
const HIJRI_MONTH_NAMES = {
  ar: [
    'محرم',      // Muharram
    'صفر',       // Safar
    'ربيع الأول',   // Rabi al-Awwal
    'ربيع الآخر',   // Rabi al-Thani
    'جمادى الأولى', // Jumada al-Ula
    'جمادى الآخرة', // Jumada al-Thani
    'رجب',       // Rajab
    'شعبان',      // Shaban
    'رمضان',      // Ramadan
    'شوال',       // Shawwal
    'ذو القعدة',   // Dhul Qadah
    'ذو الحجة',    // Dhul Hijjah
  ],
  en: [
    'Muharram',
    'Safar',
    "Rabi al-Awwal",
    "Rabi al-Thani",
    "Jumada al-Ula",
    "Jumada al-Thani",
    'Rajab',
    'Shaban',
    'Ramadan',
    'Shawwal',
    'Dhul Qadah',
    'Dhul Hijjah',
  ],
  ur: [
    'محرم',       // Muharram
    'صفر',        // Safar
    'ربیع الاول',    // Rabi al-Awwal
    'ربیع الثانی',   // Rabi al-Thani
    'جمادی الاول',    // Jumada al-Ula
    'جمادی الثانی',   // Jumada al-Thani
    'رجب',        // Rajab
    'شعبان',       // Shaban
    'رمضان',       // Ramadan
    'شوال',        // Shawwal
    'ذوالقعدہ',     // Dhul Qadah
    'ذوالحجہ',      // Dhul Hijjah
  ],
};

// ──────────────────────────────────────────────────────────────────────────────
// Islamic Holiday Definitions
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Major Islamic holidays keyed by "month:day" in the Hijri calendar.
 * Each entry includes names in all supported languages and a significance level.
 */
const ISLAMIC_HOLIDAYS = {
  '1:1': {
    id: 'islamic_new_year',
    hijriMonth: 1,
    hijriDay: 1,
    name: {
      en: 'Islamic New Year',
      ar: 'رأس السنة الهجرية',
      ur: 'اسلامی نیا سال',
    },
    significance: 'major',
  },
  '1:10': {
    id: 'ashura',
    hijriMonth: 1,
    hijriDay: 10,
    name: {
      en: 'Day of Ashura',
      ar: 'يوم عاشوراء',
      ur: 'یوم عاشوراء',
    },
    significance: 'major',
  },
  '3:12': {
    id: 'mawlid',
    hijriMonth: 3,
    hijriDay: 12,
    name: {
      en: 'Mawlid al-Nabi',
      ar: 'مولد النبي',
      ur: 'عید میلاد النبی',
    },
    significance: 'major',
  },
  '7:27': {
    id: 'isra_miraj',
    hijriMonth: 7,
    hijriDay: 27,
    name: {
      en: "Isra and Mi'raj",
      ar: 'الإسراء والمعراج',
      ur: 'اسراء و معراج',
    },
    significance: 'major',
  },
  '8:15': {
    id: 'shab_e_barat',
    hijriMonth: 8,
    hijriDay: 15,
    name: {
      en: "Shab-e-Barat",
      ar: 'ليلة البراءة',
      ur: 'شب برات',
    },
    significance: 'minor',
  },
  '9:1': {
    id: 'ramadan_start',
    hijriMonth: 9,
    hijriDay: 1,
    name: {
      en: 'Start of Ramadan',
      ar: 'بداية رمضان',
      ur: 'رمضان المبارک کا آغاز',
    },
    significance: 'major',
  },
  '9:27': {
    id: 'laylat_al_qadr',
    hijriMonth: 9,
    hijriDay: 27,
    name: {
      en: 'Laylat al-Qadr',
      ar: 'ليلة القدر',
      ur: 'شب قدر',
    },
    significance: 'major',
  },
  '10:1': {
    id: 'eid_al_fitr',
    hijriMonth: 10,
    hijriDay: 1,
    name: {
      en: 'Eid al-Fitr',
      ar: 'عيد الفطر',
      ur: 'عید الفطر',
    },
    significance: 'major',
  },
  '12:8': {
    id: 'tarwiyah',
    hijriMonth: 12,
    hijriDay: 8,
    name: {
      en: 'Day of Tarwiyah',
      ar: 'يوم التروية',
      ur: 'یوم ترویہ',
    },
    significance: 'minor',
  },
  '12:9': {
    id: 'arafah',
    hijriMonth: 12,
    hijriDay: 9,
    name: {
      en: 'Day of Arafah',
      ar: 'يوم عرفة',
      ur: 'یوم عرفہ',
    },
    significance: 'major',
  },
  '12:10': {
    id: 'eid_al_adha',
    hijriMonth: 12,
    hijriDay: 10,
    name: {
      en: 'Eid al-Adha',
      ar: 'عيد الأضحى',
      ur: 'عید الاضحی',
    },
    significance: 'major',
  },
};

// ──────────────────────────────────────────────────────────────────────────────
// Julian Day Number Utilities
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Convert a Gregorian date to a Julian Day Number.
 *
 * Uses the standard algorithm from Meeus, "Astronomical Algorithms".
 * Valid for all Gregorian dates from 15 October 1582 onward.
 * For earlier dates, the proleptic Gregorian calendar is used.
 *
 * @param {number} year  - Gregorian year (e.g., 2024)
 * @param {number} month - Gregorian month (1-12)
 * @param {number} day   - Gregorian day (1-31)
 * @returns {number} Julian Day Number at noon of the given date
 */
export function gregorianToJD(year, month, day) {
  // Adjust year and month so that March is month 0 of the year
  // This places the leap day at the end of the "year", simplifying calculations
  let a = Math.floor((14 - month) / 12);
  let y = year + 4800 - a;
  let m = month + 12 * a - 3;

  // Julian Day Number formula
  return day + Math.floor((153 * m + 2) / 5) + 365 * y
    + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

/**
 * Convert a Julian Day Number to a Gregorian date.
 *
 * Inverse of gregorianToJD. Uses the algorithm from Meeus.
 *
 * @param {number} jd - Julian Day Number
 * @returns {{ year: number, month: number, day: number }} Gregorian date components
 */
export function jdToGregorian(jd) {
  let a = jd + 32044;
  let b = Math.floor((4 * a + 3) / 146097);
  let c = a - Math.floor(146097 * b / 4);

  let d = Math.floor((4 * c + 3) / 1461);
  let e = c - Math.floor(1461 * d / 4);
  let m = Math.floor((5 * e + 2) / 153);

  let day = e - Math.floor((153 * m + 2) / 5) + 1;
  let month = m + 3 - 12 * Math.floor(m / 10);
  let year = 100 * b + d - 4800 + Math.floor(m / 10);

  return { year, month, day };
}

/**
 * Convert a Hijri date to a Julian Day Number.
 *
 * Uses the tabular Islamic calendar (Kuwaiti algorithm).
 *
 * @param {number} year  - Hijri year (e.g., 1446)
 * @param {number} month - Hijri month (1-12)
 * @param {number} day   - Hijri day (1-30)
 * @returns {number} Julian Day Number
 */
export function hijriToJD(year, month, day) {
  // Validate inputs
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 30) {
    throw new Error(`Invalid Hijri date: ${year}-${month}-${day}`);
  }

  // Calculate the number of complete years since the epoch
  const y = year - 1;

  // Days from completed years:
  //   - Each 30-year cycle contributes 10631 days
  //   - Remaining years contribute 354 or 355 days each
  const cycles = Math.floor(y / 30);
  const yearsInCycle = y % 30;

  let daysFromYears = cycles * DAYS_PER_30_YEAR_CYCLE;

  // Add days from remaining years in the current cycle
  for (let i = 0; i < yearsInCycle; i++) {
    daysFromYears += isLeapYear(i + 1) ? DAYS_IN_LEAP_YEAR : DAYS_IN_NORMAL_YEAR;
  }

  // Add days from completed months in the current year
  let daysFromMonths = 0;
  for (let m = 1; m < month; m++) {
    daysFromMonths += daysInMonth(m, year);
  }

  // Total JD = epoch + years + months + days - 1 (day 1 = 0 offset)
  return ISLAMIC_EPOCH_JD + daysFromYears + daysFromMonths + day - 1;
}

/**
 * Convert a Julian Day Number to a Hijri date.
 *
 * Uses the tabular Islamic calendar (Kuwaiti algorithm).
 *
 * @param {number} jd - Julian Day Number
 * @returns {{ year: number, month: number, day: number }} Hijri date components
 */
export function jdToHijri(jd) {
  // Days since the Islamic epoch
  let daysSinceEpoch = Math.floor(jd - ISLAMIC_EPOCH_JD) + 1;

  if (daysSinceEpoch < 1) {
    throw new Error(`Julian Day ${jd} is before the Islamic epoch`);
  }

  // Determine the year
  let year = 1;
  let cycles = Math.floor((daysSinceEpoch - 1) / DAYS_PER_30_YEAR_CYCLE);
  daysSinceEpoch -= cycles * DAYS_PER_30_YEAR_CYCLE;
  year += cycles * 30;

  // Iterate through remaining years in the current 30-year cycle
  while (daysSinceEpoch > 0) {
    const daysInThisYear = isLeapYear(year) ? DAYS_IN_LEAP_YEAR : DAYS_IN_NORMAL_YEAR;
    if (daysSinceEpoch <= daysInThisYear) {
      break;
    }
    daysSinceEpoch -= daysInThisYear;
    year++;
  }

  // Determine the month
  let month = 1;
  while (month <= 12) {
    const dim = daysInMonth(month, year);
    if (daysSinceEpoch <= dim) {
      break;
    }
    daysSinceEpoch -= dim;
    month++;
  }

  // Remaining days is the day of the month
  const day = daysSinceEpoch;

  return { year, month, day };
}

// ──────────────────────────────────────────────────────────────────────────────
// Core Conversion Functions
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Convert a Gregorian date to a Hijri date.
 *
 * @param {number} year  - Gregorian year (e.g., 2024)
 * @param {number} month - Gregorian month (1-12)
 * @param {number} day   - Gregorian day (1-31)
 * @returns {{ year: number, month: number, day: number }} Hijri date
 *
 * @example
 *   gregorianToHijri(2024, 4, 10) // { year: 1446, month: 10, day: 1 }
 */
export function gregorianToHijri(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new TypeError('All arguments must be integers');
  }
  if (month < 1 || month > 12) {
    throw new RangeError(`Month must be 1-12, got ${month}`);
  }
  if (day < 1 || day > 31) {
    throw new RangeError(`Day must be 1-31, got ${day}`);
  }

  const jd = gregorianToJD(year, month, day);
  return jdToHijri(jd);
}

/**
 * Convert a Hijri date to a Gregorian date.
 *
 * @param {number} year  - Hijri year (e.g., 1446)
 * @param {number} month - Hijri month (1-12)
 * @param {number} day   - Hijri day (1-30)
 * @returns {{ year: number, month: number, day: number }} Gregorian date
 *
 * @example
 *   hijriToGregorian(1446, 10, 1) // { year: 2024, month: 4, day: 10 }
 */
export function hijriToGregorian(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new TypeError('All arguments must be integers');
  }
  if (year < 1) {
    throw new RangeError(`Hijri year must be >= 1, got ${year}`);
  }
  if (month < 1 || month > 12) {
    throw new RangeError(`Month must be 1-12, got ${month}`);
  }
  if (day < 1 || day > 30) {
    throw new RangeError(`Day must be 1-30, got ${day}`);
  }

  const jd = hijriToJD(year, month, day);
  return jdToGregorian(jd);
}

// ──────────────────────────────────────────────────────────────────────────────
// Hijri Calendar Helpers
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Check if a Hijri year is a leap year.
 *
 * In the 30-year cycle, leap years occur at positions:
 * 2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29
 *
 * @param {number} year - Hijri year
 * @returns {boolean} True if the year is a leap year
 */
export function isLeapYear(year) {
  const position = ((year - 1) % 30 + 30) % 30; // Ensure positive modulo
  return LEAP_YEARS_IN_CYCLE.has(position);
}

/**
 * Get the number of days in a specific Hijri month.
 *
 * Odd months (1, 3, 5, 7, 9, 11) have 30 days.
 * Even months (2, 4, 6, 8, 10) have 29 days.
 * Month 12 (Dhul Hijjah) has 30 days in a leap year, 29 otherwise.
 *
 * @param {number} month - Hijri month (1-12)
 * @param {number} year  - Hijri year (needed for Dhul Hijjah)
 * @returns {number} Number of days in the month
 */
export function daysInMonth(month, year) {
  if (month < 1 || month > 12) {
    throw new RangeError(`Month must be 1-12, got ${month}`);
  }

  // Month 12 is special in leap years
  if (month === 12) {
    return isLeapYear(year) ? 30 : 29;
  }

  return DAYS_IN_MONTHS_NORMAL[month - 1];
}

/**
 * Get the total number of days in a Hijri year.
 *
 * @param {number} year - Hijri year
 * @returns {number} 354 for normal years, 355 for leap years
 */
export function daysInYear(year) {
  return isLeapYear(year) ? DAYS_IN_LEAP_YEAR : DAYS_IN_NORMAL_YEAR;
}

/**
 * Get the Hijri month name in the specified language.
 *
 * @param {number} month - Hijri month number (1-12)
 * @param {string} [lang='en'] - Language code: 'en', 'ar', or 'ur'
 * @returns {string} Month name in the specified language
 *
 * @example
 *   getHijriMonthName(9, 'ar')  // 'رمضان'
 *   getHijriMonthName(9, 'en')  // 'Ramadan'
 *   getHijriMonthName(9, 'ur')  // 'رمضان'
 */
export function getHijriMonthName(month, lang = 'en') {
  if (month < 1 || month > 12) {
    throw new RangeError(`Month must be 1-12, got ${month}`);
  }

  const supportedLang = ['en', 'ar', 'ur'].includes(lang) ? lang : 'en';
  return HIJRI_MONTH_NAMES[supportedLang][month - 1];
}

/**
 * Get all 12 Hijri month names in the specified language.
 *
 * @param {string} [lang='en'] - Language code: 'en', 'ar', or 'ur'
 * @returns {string[]} Array of 12 month names
 */
export function getAllMonthNames(lang = 'en') {
  const supportedLang = ['en', 'ar', 'ur'].includes(lang) ? lang : 'en';
  return [...HIJRI_MONTH_NAMES[supportedLang]];
}

/**
 * Get the Hijri day of the week for a given Gregorian date.
 *
 * The Islamic week starts on Sunday (Yawm al-Ahad).
 * Returns 0 for Sunday through 6 for Saturday.
 *
 * @param {number} [year]  - Gregorian year (defaults to today)
 * @param {number} [month] - Gregorian month (defaults to today)
 * @param {number} [day]   - Gregorian day (defaults to today)
 * @returns {number} Day of week (0=Sunday ... 6=Saturday)
 */
export function getHijriDayOfWeek(year, month, day) {
  let jd;
  if (year === undefined && month === undefined && day === undefined) {
    jd = gregorianToJD(
      new Date().getFullYear(),
      new Date().getMonth() + 1,
      new Date().getDate()
    );
  } else {
    jd = gregorianToJD(year, month, day);
  }
  // JD 0 was a Monday; (jd + 1) % 7 gives 0=Sunday ... 6=Saturday
  return (Math.floor(jd) + 1) % 7;
}

/**
 * Get the Hijri day of week name.
 *
 * @param {number} dayOfWeek - Day of week (0=Sunday ... 6=Saturday)
 * @param {string} [lang='en'] - Language code
 * @returns {string} Day name
 */
export function getHijriDayName(dayOfWeek, lang = 'en') {
  const dayNames = {
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    ar: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    ur: ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'],
  };

  const supportedLang = ['en', 'ar', 'ur'].includes(lang) ? lang : 'en';
  return dayNames[supportedLang][dayOfWeek] || dayNames.en[dayOfWeek];
}

// ──────────────────────────────────────────────────────────────────────────────
// Islamic Holiday Functions
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Check if a given Hijri date is an Islamic holiday.
 *
 * @param {number} hijriMonth - Hijri month (1-12)
 * @param {number} hijriDay   - Hijri day (1-30)
 * @returns {object|null} Holiday object if found, null otherwise
 *
 * @example
 *   isIslamicHoliday(10, 1)  // { id: 'eid_al_fitr', ... }
 *   isIslamicHoliday(9, 15)  // null
 */
export function isIslamicHoliday(hijriMonth, hijriDay) {
  const key = `${hijriMonth}:${hijriDay}`;
  return ISLAMIC_HOLIDAYS[key] || null;
}

/**
 * Get all Islamic holidays for a given Hijri year.
 *
 * Returns an array of holiday objects with their Hijri and approximate
 * Gregorian dates, sorted by Hijri date.
 *
 * @param {number} hijriYear - Hijri year
 * @param {string} [lang='en'] - Language for holiday names
 * @returns {Array<{ id: string, hijriMonth: number, hijriDay: number, name: string, gregorianDate: object, significance: string }>}
 *
 * @example
 *   getIslamicHolidays(1446)
 *   // [
 *   //   { id: 'islamic_new_year', hijriMonth: 1, hijriDay: 1, name: 'Islamic New Year', ... },
 *   //   { id: 'ashura', hijriMonth: 1, hijriDay: 10, name: 'Day of Ashura', ... },
 *   //   ...
 *   // ]
 */
export function getIslamicHolidays(hijriYear, lang = 'en') {
  if (hijriYear < 1) {
    throw new RangeError(`Hijri year must be >= 1, got ${hijriYear}`);
  }

  const supportedLang = ['en', 'ar', 'ur'].includes(lang) ? lang : 'en';

  return Object.values(ISLAMIC_HOLIDAYS)
    .map((holiday) => {
      const gregorianDate = hijriToGregorian(hijriYear, holiday.hijriMonth, holiday.hijriDay);
      return {
        id: holiday.id,
        hijriMonth: holiday.hijriMonth,
        hijriDay: holiday.hijriDay,
        name: holiday.name[supportedLang],
        gregorianDate,
        significance: holiday.significance,
      };
    })
    .sort((a, b) => {
      // Sort by month, then by day
      if (a.hijriMonth !== b.hijriMonth) return a.hijriMonth - b.hijriMonth;
      return a.hijriDay - b.hijriDay;
    });
}

/**
 * Get the next Islamic holiday after a given date.
 *
 * @param {number} gregorianYear  - Gregorian year
 * @param {number} gregorianMonth - Gregorian month (1-12)
 * @param {number} gregorianDay   - Gregorian day (1-31)
 * @param {string} [lang='en']    - Language for holiday names
 * @returns {{ holiday: object, daysUntil: number }|null} Next holiday and days until it
 */
export function getNextHoliday(gregorianYear, gregorianMonth, gregorianDay, lang = 'en') {
  const currentHijri = gregorianToHijri(gregorianYear, gregorianMonth, gregorianDay);
  const currentJD = gregorianToJD(gregorianYear, gregorianMonth, gregorianDay);

  // Check remaining holidays in the current Hijri year
  const holidaysThisYear = getIslamicHolidays(currentHijri.year, lang);
  for (const holiday of holidaysThisYear) {
    const holidayJD = hijriToJD(currentHijri.year, holiday.hijriMonth, holiday.hijriDay);
    const daysUntil = Math.floor(holidayJD - currentJD);
    if (daysUntil > 0) {
      return { holiday, daysUntil };
    }
  }

  // If no holidays remain this year, check next year
  const holidaysNextYear = getIslamicHolidays(currentHijri.year + 1, lang);
  if (holidaysNextYear.length > 0) {
    const firstHoliday = holidaysNextYear[0];
    const holidayJD = hijriToJD(currentHijri.year + 1, firstHoliday.hijriMonth, firstHoliday.hijriDay);
    const daysUntil = Math.floor(holidayJD - currentJD);
    return { holiday: firstHoliday, daysUntil };
  }

  return null;
}

// ──────────────────────────────────────────────────────────────────────────────
// Convenience: Today's Hijri Date
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Get today's Hijri date.
 *
 * @param {string} [lang='en'] - Language for month name
 * @returns {{ year: number, month: number, day: number, monthName: string, dayName: string, isHoliday: object|null }}
 */
export function getTodayHijri(lang = 'en') {
  const now = new Date();
  const hijri = gregorianToHijri(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const dayOfWeek = getHijriDayOfWeek();

  return {
    ...hijri,
    monthName: getHijriMonthName(hijri.month, lang),
    dayName: getHijriDayName(dayOfWeek, lang),
    isHoliday: isIslamicHoliday(hijri.month, hijri.day),
  };
}

// ──────────────────────────────────────────────────────────────────────────────
// Date Formatting
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Format a Hijri date as a human-readable string.
 *
 * @param {number} year  - Hijri year
 * @param {number} month - Hijri month (1-12)
 * @param {number} day   - Hijri day (1-30)
 * @param {string} [lang='en'] - Language code
 * @param {string} [format='long'] - Format: 'long', 'short', or 'numeric'
 * @returns {string} Formatted date string
 *
 * @example
 *   formatHijriDate(1446, 9, 1, 'en', 'long')    // '1 Ramadan 1446 AH'
 *   formatHijriDate(1446, 9, 1, 'ar', 'long')    // '1 رمضان 1446 هـ'
 *   formatHijriDate(1446, 9, 1, 'en', 'short')   // 'Ram 1, 1446'
 *   formatHijriDate(1446, 9, 1, 'en', 'numeric')  // '1446/09/01'
 */
export function formatHijriDate(year, month, day, lang = 'en', format = 'long') {
  const monthName = getHijriMonthName(month, lang);
  const suffix = lang === 'ar' ? 'هـ' : 'AH';

  switch (format) {
    case 'numeric': {
      const m = String(month).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      return `${year}/${m}/${d}`;
    }
    case 'short': {
      // Abbreviated month name (first 3 chars for English)
      const shortName = lang === 'en' ? monthName.substring(0, 3) : monthName;
      if (lang === 'ar' || lang === 'ur') {
        return `${day} ${shortName} ${year} ${suffix}`;
      }
      return `${shortName} ${day}, ${year}`;
    }
    case 'long':
    default: {
      if (lang === 'ar' || lang === 'ur') {
        return `${day} ${monthName} ${year} ${suffix}`;
      }
      return `${day} ${monthName} ${year} ${suffix}`;
    }
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Date Validation
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Validate a Hijri date.
 *
 * @param {number} year  - Hijri year
 * @param {number} month - Hijri month (1-12)
 * @param {number} day   - Hijri day (1-30)
 * @returns {{ valid: boolean, error: string|null }} Validation result
 */
export function validateHijriDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return { valid: false, error: 'All date components must be integers' };
  }
  if (year < 1) {
    return { valid: false, error: `Year must be >= 1, got ${year}` };
  }
  if (month < 1 || month > 12) {
    return { valid: false, error: `Month must be 1-12, got ${month}` };
  }
  const maxDay = daysInMonth(month, year);
  if (day < 1 || day > maxDay) {
    return { valid: false, error: `Day must be 1-${maxDay} for month ${month}, got ${day}` };
  }
  return { valid: true, error: null };
}

/**
 * Validate a Gregorian date.
 *
 * @param {number} year  - Gregorian year
 * @param {number} month - Gregorian month (1-12)
 * @param {number} day   - Gregorian day (1-31)
 * @returns {{ valid: boolean, error: string|null }} Validation result
 */
export function validateGregorianDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return { valid: false, error: 'All date components must be integers' };
  }
  if (month < 1 || month > 12) {
    return { valid: false, error: `Month must be 1-12, got ${month}` };
  }

  // Days per month in the Gregorian calendar
  const gregorianDaysPerMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const isGregorianLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const maxDay = month === 2 && isGregorianLeap ? 29 : gregorianDaysPerMonth[month - 1];

  if (day < 1 || day > maxDay) {
    return { valid: false, error: `Day must be 1-${maxDay} for month ${month}, got ${day}` };
  }
  return { valid: true, error: null };
}
