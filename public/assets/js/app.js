/**
 * ──────────────────────────────────────────────────────────────────────────────
 * HijriToday — Main Frontend Application
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Self-contained single-file JavaScript for the HijriToday web app.
 * Works across all 7 HTML pages: Home, Calendar, Events, History, Figures,
 * Converter, and Search.
 *
 * Sections:
 *   1.  Hijri Core (Kuwaiti algorithm)
 *   2.  I18n (internationalization)
 *   3.  Utilities
 *   4.  Dark Mode
 *   5.  Navbar
 *   6.  Language Switcher
 *   7.  Search Modal
 *   8.  Homepage
 *   9.  Calendar Page
 *  10. Date Converter
 *  11. Events Page
 *  12. History Page
 *  13. Figures Page
 *  14. Search Page
 *  15. Init
 *
 * @version 1.0.0
 */

'use strict';



/* ═══════════════════════════════════════════════════════════════════════════════
   HIJRI DATE ADJUSTMENT
   ═══════════════════════════════════════════════════════════════════════════════ */

var HijriDateAdjust = {
  COOKIE_NAME: 'hijri_date_adjust',
  _value: null,

  get: function () {
    if (this._value !== null) return this._value;
    var match = document.cookie.match(new RegExp('(?:^|; )' + this.COOKIE_NAME + '=([^;]*)'));
    this._value = match ? parseInt(match[1], 10) : 0;
    return this._value;
  },

  set: function (val) {
    val = Math.max(-2, Math.min(2, parseInt(val, 10) || 0));
    this._value = val;
    var d = new Date();
    d.setTime(d.getTime() + 365 * 24 * 60 * 60 * 1000);
    document.cookie = this.COOKIE_NAME + '=' + val + ';expires=' + d.toUTCString() + ';path=/;SameSite=Lax';
  },

  getAdjustedDate: function () {
    var now = new Date();
    var adj = this.get();
    if (adj !== 0) {
      now = new Date(now.getFullYear(), now.getMonth(), now.getDate() + adj);
    }
    return now;
  }
};

/* ═══════════════════════════════════════════════════════════════════════════════
   ALGORITHM SETTINGS
   ═══════════════════════════════════════════════════════════════════════════════ */

var AlgoSettings = {
  COOKIE_NAME: 'hijritoday_algo',
  _value: null,

  get: function () {
    if (this._value !== null) return this._value;
    var match = document.cookie.match(new RegExp('(?:^|; )' + this.COOKIE_NAME + '=([^;]*)'));
    this._value = match ? match[1] : 'umm-al-qura';
    if (this._value !== 'kuwaiti' && this._value !== 'umm-al-qura') this._value = 'umm-al-qura';
    return this._value;
  },

  set: function (val) {
    if (val !== 'kuwaiti' && val !== 'umm-al-qura') val = 'umm-al-qura';
    this._value = val;
    var d = new Date();
    d.setTime(d.getTime() + 365 * 24 * 60 * 60 * 1000);
    document.cookie = this.COOKIE_NAME + '=' + val + ';expires=' + d.toUTCString() + ';path=/;SameSite=Lax';
  },

  toggle: function () {
    var next = this.get() === 'umm-al-qura' ? 'kuwaiti' : 'umm-al-qura';
    this.set(next);
    return next;
  }
};

function initHijriAdjustUI() {
  var container = document.getElementById('hijri-adjust-control');
  if (!container) return;
  // Guard against double-mount: clear any previously rendered controls and
  // mark the container as initialised so repeated calls (e.g. from both
  // homepage init and language switch) are idempotent.
  if (container.dataset.hijriAdjustInit === '1') {
    container.innerHTML = '';
  }
  container.dataset.hijriAdjustInit = '1';
  var current = HijriDateAdjust.get();
  var lang = getCurrentLanguage();

  var label = document.createElement('span');
  label.className = 'text-base sm:text-lg text-islamic-200/70 mr-2';
  label.setAttribute('data-i18n', 'home.date_adjust');
  label.textContent = t('home.date_adjust');
  container.appendChild(label);

  var wrap = document.createElement('div');
  wrap.className = 'inline-flex items-center bg-slate-100 dark:bg-white/10 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10';

  var opts = [
    { val: -2, label: '-2' },
    { val: -1, label: '-1' },
    { val: 0, label: '0' },
    { val: 1, label: '+1' },
    { val: 2, label: '+2' },
  ];

  for (var i = 0; i < opts.length; i++) {
    (function (opt) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'px-3 py-1 text-base sm:text-lg font-medium transition-colors ' +
        (opt.val === current
          ? 'bg-islamic-500 text-white shadow-sm'
          : 'text-slate-500 dark:text-islamic-200/70 hover:bg-islamic-50 dark:hover:bg-white/10 hover:text-islamic-700 dark:hover:text-white');
      btn.textContent = opt.label;
      btn.setAttribute('data-adjust', String(opt.val));
      btn.addEventListener('click', function () {
        HijriDateAdjust.set(opt.val);
        // Instant visual feedback: update selected state on all sibling buttons
        var all = wrap.querySelectorAll('button[data-adjust]');
        for (var j = 0; j < all.length; j++) {
          var b = all[j];
          var isOn = b.getAttribute('data-adjust') === String(opt.val);
          b.className = 'px-3 py-1 text-base sm:text-lg font-medium transition-colors ' +
            (isOn ? 'bg-islamic-500 text-white shadow-sm' : 'text-slate-500 dark:text-islamic-200/70 hover:bg-islamic-50 dark:hover:bg-white/10 hover:text-islamic-700 dark:hover:text-white');
        }
        // Re-render in-place instead of full page reload
        setTimeout(function () {
          if (typeof Homepage.init === 'function') Homepage.init();
        }, 220);
      });
      wrap.appendChild(btn);
    })(opts[i]);
  }

  container.appendChild(wrap);
}

/* ═══════════════════════════════════════════════════════════════════
   SECTION 1: HIJRI CORE — Kuwaiti Algorithm
   ═══════════════════════════════════════════════════════════════════════════════ */

/** Julian Day Number at the Islamic epoch (1 Muharram 1 AH). */
const ISLAMIC_EPOCH_JD = 1948439.5;

/** Days in a 30-year Hijri cycle (19 normal * 354 + 11 leap * 355). */
const DAYS_PER_30_YEAR_CYCLE = 10631;

/** Leap year positions within a 30-year cycle (0-indexed). */
const LEAP_YEARS_IN_CYCLE = new Set([2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29]);

/** Days in each Hijri month for a normal year (index 0 = Muharram). */
const DAYS_IN_MONTHS_NORMAL = [30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29];

const DAYS_IN_NORMAL_YEAR = 354;
const DAYS_IN_LEAP_YEAR = 355;

/**
 * Hijri month names in Arabic, English, and Urdu.
 * Index 0 = Muharram (month 1).
 */
const HIJRI_MONTH_NAMES = {
  ar: [
    '\u0645\u062D\u0631\u0645', '\u0635\u0641\u0631', '\u0631\u0628\u064A\u0639 \u0627\u0644\u0623\u0648\u0644',
    '\u0631\u0628\u064A\u0639 \u0627\u0644\u0622\u062E\u0631', '\u062C\u0645\u0627\u062F\u0649 \u0627\u0644\u0623\u0648\u0644\u0649',
    '\u062C\u0645\u0627\u062F\u0649 \u0627\u0644\u0622\u062E\u0631\u0629', '\u0631\u062C\u0628', '\u0634\u0639\u0628\u0627\u0646',
    '\u0631\u0645\u0636\u0627\u0646', '\u0634\u0648\u0627\u0644', '\u0630\u0648 \u0627\u0644\u0642\u0639\u062F\u0629',
    '\u0630\u0648 \u0627\u0644\u062D\u062C\u0629',
  ],
  en: [
    "Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani",
    'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', "Sha'ban",
    'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah',
  ],
  ur: [
    '\u0645\u062D\u0631\u0645', '\u0635\u0641\u0631', '\u0631\u0628\u06CC\u0639 \u0627\u0648\u0644',
    '\u0631\u0628\u06CC\u0639 \u062B\u0627\u0646\u06CC', '\u062C\u0645\u0627\u062F\u06CC \u0627\u0648\u0644',
    '\u062C\u0645\u0627\u062F\u06CC \u062B\u0627\u0646\u06CC', '\u0631\u062C\u0628', '\u0634\u0639\u0628\u0627\u0646',
    '\u0631\u0645\u0636\u0627\u0646', '\u0634\u0648\u0627\u0644', '\u0630\u0648\u0627\u0644\u0642\u0639\u062F\u06C1',
    '\u0630\u0648\u0627\u0644\u062D\u062C\u06C1',
  ],
  ms: [
    'Muharram', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir',
    'Rejab', 'Syaaban', 'Ramadan', 'Syawal', 'Zulkaedah', 'Zulhijjah',
  ],
  fr: [
    'Mouharram', 'Safar', 'Rabia al-Awwal', 'Rabia ath-Thani', 'Joumada al-Oula', 'Joumada ath-Thania',
    'Rajab', 'Chaabane', 'Ramadan', 'Chawwal', 'Dhou al-Qi\'da', 'Dhou al-Hijja',
  ],
  tr: [
    'Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir',
    'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce',
  ],
};

/**
 * Islamic holiday definitions keyed by "month:day".
 */
const ISLAMIC_HOLIDAYS = {
  '1:1':   {
    id: 'islamic_new_year', hijriMonth: 1,  hijriDay: 1,
    name: { en: 'Islamic New Year',  ar: '\u0631\u0623\u0633 \u0627\u0644\u0633\u0646\u0629 \u0627\u0644\u0647\u062C\u0631\u064A\u0629', ur: '\u0627\u0633\u0644\u0627\u0645\u06CC \u0646\u06CC\u0627 \u0633\u0627\u0644', ms: 'Tahun Baru Hijrah', fr: 'Nouvel An Hijri', tr: 'Hicri Yeni Yıl' },
    alternateNames: { en: 'Hijri New Year; Arabic New Year' },
    description: {
      en: 'First day of the Islamic lunar year, usually observed quietly.',
      ar: '\u0623\u0648\u0644 \u064A\u0648\u0645 \u0641\u064A \u0627\u0644\u0633\u0646\u0629 \u0627\u0644\u0647\u062C\u0631\u064A\u0629 \u0627\u0644\u0642\u0645\u0631\u064A\u0629\u060C \u064A\u064F\u0639\u0627\u062F \u0628\u0635\u0645\u062A \u0639\u0627\u062F\u0629.',
      ur: '\u0627\u0633\u0644\u0627\u0645\u06CC \u0642\u0645\u0631\u06CC \u0633\u0627\u0644 \u06A9\u0627 \u067E\u06C1\u0644\u0627 \u062F\u0646\u060C \u0639\u0627\u0645 \u0637\u0648\u0631 \u067E\u0631 \u0633\u06A9\u0648\u062A \u0633\u06D2 \u0645\u0646\u0627\u06CC\u0627 \u062C\u0627\u062A\u0627 \u06C1\u06D2\u06D4',
      ms: 'Hari pertama tahun qamariyah Hijrah, biasanya diraikan secara sederhana.',
      fr: 'Premier jour de l\'année lunaire hijrie, généralement observé discrètement.',
      tr: 'Hicri kameri yılın ilk günü, genellikle sessizce kutlanır.'
    },
    sect: 'All Muslims',
    holidayType: 'New Year / Observance',
    isPublicHoliday: 'some',
    observanceLevel: 'moderate',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '1:10':  {
    id: 'ashura', hijriMonth: 1,  hijriDay: 10,
    name: { en: 'Ashura',     ar: '\u064A\u0648\u0645 \u0639\u0627\u0634\u0648\u0631\u0627\u0621',         ur: '\u06CC\u0648\u0645 \u0639\u0627\u0634\u0648\u0631\u0627\u0621', ms: 'Hari Asyura', fr: 'Achoura', tr: 'Aşure Günü' },
    alternateNames: { en: '10 Muharram' },
    description: {
      en: 'Sunni traditions often fast while Shia commemorate the martyrdom of Husayn at Karbala.',
      ar: '\u062A\u0635\u0648\u0645 \u0627\u0644\u0633\u0646\u0629 \u063A\u0627\u0644\u0628\u0627\u064B \u0645\u0627 \u062A\u0635\u0648\u0645\u060C \u0628\u064A\u0646\u0645\u0627 \u064A\u062D\u062A\u0641\u0644 \u0627\u0644\u0634\u064A\u0639\u0629 \u0628\u0634\u0647\u0627\u062F\u0629 \u0627\u0644\u062D\u0633\u064A\u0646 \u0641\u064A \u0643\u0631\u0628\u0644\u0627\u0621.',
      ur: '\u0627\u0647\u0644 \u0633\u0646\u062A \u0631\u0648\u0632\u06D2 \u0631\u0648\u0632\u06C1 \u0631\u06A9\u06BE\u062A\u06D2 \u06C1\u06CC\u06BA\u060C \u062C\u0628\u06A9\u06C1 \u0634\u06CC\u0639\u06C1 \u06A9\u0631\u0628\u0644\u0627 \u0645\u06CC\u06BA \u062D\u0633\u06CC\u0646 \u06A9\u06CC \u0634\u0647\u0627\u062F\u062A \u06A9\u0627 \u0630\u06A9\u0631 \u06A9\u0631\u062A\u06D2 \u06C1\u06CC\u06BA\u06D4',
      ms: 'Tradisi Sunni sering berpuasa manakala Syiah memperingati syahidnya Husayn di Karbala.',
      fr: 'Les traditions sunnites jeûnent tandis que les chiites commémorent le martyre de Husayn à Kerbala.',
      tr: 'Sünni gelenekleri genellikle oruç tutarken, Şiiler Kerbala\'da Hüseyin\'in şehadetini anar.'
    },
    sect: 'Sunni and Shia (different meanings)',
    holidayType: 'Fasting Day / Mourning Day / Commemoration',
    isPublicHoliday: 'some',
    observanceLevel: 'major',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '2:20':  {
    id: 'arbaeen', hijriMonth: 2,  hijriDay: 20,
    name: { en: 'Arbaeen',  ar: '\u0627\u0644\u0623\u0631\u0628\u0639\u064A\u0646', ur: '\u0627\u0631\u0628\u0639\u06CC\u0646', ms: 'Arbaeen', fr: 'Arbaïn', tr: 'Arbaeen' },
    alternateNames: { en: 'Chehlum' },
    description: {
      en: 'Forty days after Ashura marking remembrance of Husayn, especially in Iraq.',
      ar: '\u0623\u0631\u0628\u0639\u0648\u0646 \u064A\u0648\u0645\u0627\u064B \u0628\u0639\u062F \u0639\u0627\u0634\u0648\u0631\u0627\u0621 \u0644\u0630\u0643\u0631\u0649 \u0627\u0644\u062D\u0633\u064A\u0646 \u062E\u0627\u0635\u0629\u064B \u0641\u064A \u0627\u0644\u0639\u0631\u0627\u0642.',
      ur: '\u0639\u0627\u0634\u0648\u0631\u0627\u0621 \u06A9\u06D2 \u0686\u0647\u0644 \u062F\u0646 \u0628\u0639\u062F \u062D\u0633\u06CC\u0646 \u06A9\u06CC \u0630\u06A9\u0631 \u06A9\u0627 \u062F\u0646\u060C \u062E\u0627\u0635\u0637\u0648\u0631 \u067E\u0631 \u0639\u0631\u0627\u0642 \u0645\u06CC\u06BA\u06D4',
      ms: 'Empat puluh hari selepas Asyura memperingati Husayn, terutamanya di Iraq.',
      fr: 'Quarante jours après Achoura en mémoire de Husayn, particulièrement en Irak.',
      tr: 'Aşure\'den kırk gün sonra Hüseyin\'i anma, özellikle Irak\'ta.'
    },
    sect: 'Primarily Shia',
    holidayType: 'Pilgrimage / Mourning',
    isPublicHoliday: 'some',
    observanceLevel: 'major-shia',
    beginsPreviousSunset: true,
    significance: 'minor'
  },
  '3:12':  {
    id: 'mawlid', hijriMonth: 3,  hijriDay: 12,
    name: { en: 'Mawlid al-Nabi',    ar: '\u0645\u0648\u0644\u062F \u0627\u0644\u0646\u0628\u064A',             ur: '\u0639\u06CC\u062F \u0645\u06CC\u0644\u0627\u062F \u0627\u0644\u0646\u0628\u06CC', ms: 'Maulid al-Nabi', fr: 'Mawlid an-Nabi', tr: 'Mevlid Kandili' },
    alternateNames: { en: "Prophet's Birthday; Milad un Nabi" },
    description: {
      en: 'Celebrates the birth of the Prophet Muhammad, though observance varies by region and school.',
      ar: '\u064A\u062D\u062A\u0641\u0644 \u0628\u0645\u0648\u0644\u062F \u0627\u0644\u0646\u0628\u064A \u0645\u062D\u0645\u062F\u060C \u0648\u0625\u0646 \u0627\u062E\u062A\u0644\u0641\u062A \u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0627\u062D\u062A\u0641\u0627\u0644 \u062D\u0633\u0628 \u0627\u0644\u0645\u0646\u0637\u0642\u0629.',
      ur: '\u0646\u0628\u06CC \u067E\u0627\u06A9 \u0635\u0644\u06CC \u0627\u0644\u0644\u06C1 \u0639\u0644\u06CC\u06C1 \u0648\u0633\u0644\u0645 \u06A9\u06CC \u067E\u06CC\u062F\u0627\u0626\u0634 \u06A9\u0627 \u0639\u06CC\u062F\u060C \u0645\u0646\u0637\u0642\u06D2 \u0648 \u0645\u0630\u0647\u0628 \u06A9\u06D2 \u0645\u0637\u0627\u0628\u0642 \u067E\u0631 \u0645\u062A\u0641\u0642\u0631\u062A\u06D4',
      ms: 'Merayakan kelahiran Nabi Muhammad, walaupun amalannya berbeza mengikut rantau dan mazhab.',
      fr: 'Célèbre la naissance du Prophète Muhammad, bien que les pratiques varient selon les régions et écoles.',
      tr: 'Hz. Muhammed\'in doğumunu kutlar, ancak uygulama bölgeye ve mezhebe göre değişir.'
    },
    sect: 'Observed by many Sunni and Shia communities',
    holidayType: 'Birth Commemoration / Festival',
    isPublicHoliday: 'some',
    observanceLevel: 'moderate-major',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '7:27':  {
    id: 'isra_miraj', hijriMonth: 7,  hijriDay: 27,
    name: { en: "Isra and Mi'raj",  ar: '\u0627\u0644\u0625\u0633\u0631\u0627\u0621 \u0648\u0627\u0644\u0645\u0639\u0631\u0627\u062C',   ur: '\u0627\u0633\u0631\u0627\u0621 \u0648 \u0645\u0639\u0631\u0627\u062C', ms: 'Israk dan Mikraj', fr: 'Isra et Mi\'raj', tr: 'İsra ve Miraç' },
    alternateNames: { en: 'Night Journey and Ascension' },
    description: {
      en: "Commemorates the Prophet Muhammad's night journey and ascension.",
      ar: '\u064A\u062D\u062A\u0641\u0644 \u0628\u0627\u0644\u0625\u0633\u0631\u0627\u0621 \u0648\u0627\u0644\u0645\u0639\u0631\u0627\u062C \u0627\u0644\u0646\u0628\u0648\u064A.',
      ur: '\u0646\u0628\u06CC \u06A9\u06CC \u0634\u0628 \u0627\u0633\u0631\u0627\u0621 \u0648 \u0645\u0639\u0631\u0627\u062C \u06A9\u0627 \u0630\u06A9\u0631\u06CC\u0627 \u06C1\u06D2\u06D4',
      ms: 'Memperingati perjalanan malam dan mikraj Nabi Muhammad.',
      fr: 'Commémore le voyage nocturne et l\'ascension du Prophète Muhammad.',
      tr: 'Hz. Muhammed\'in gece yolculuğunu ve miraçını anar.'
    },
    sect: 'Broadly Observed',
    holidayType: 'Holy Night',
    isPublicHoliday: 'some',
    observanceLevel: 'moderate',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '8:15':  {
    id: 'mid_shaban', hijriMonth: 8,  hijriDay: 15,
    name: { en: "Mid-Sha'ban",     ar: '\u0644\u064A\u0644\u0629 \u0627\u0644\u0628\u0631\u0627\u0621\u0629',         ur: '\u0634\u0628 \u0628\u0631\u0627\u062A', ms: 'Malam Nisfu Syaaban', fr: 'Mi-Cha\'ban', tr: 'Berat Kandili' },
    alternateNames: { en: 'Nisf Sha\'ban; Shab-e-Barat' },
    description: {
      en: 'Night of prayer, repentance and remembrance in many Muslim cultures.',
      ar: '\u0644\u064A\u0644\u0629 \u0627\u0644\u0635\u0644\u0627\u0629 \u0648\u0627\u0644\u062A\u0648\u0628\u0629 \u0648\u0627\u0644\u0630\u0643\u0631\u0649 \u0641\u064A \u062B\u0642\u0627\u0641\u0627\u062A \u0645\u0633\u0644\u0645\u0629 \u0639\u062F\u064A\u062F\u0629.',
      ur: '\u0628\u06C1\u062A \u0645\u0633\u0644\u0645\u0627\u0646\u0648\u06BA \u06A9\u06CC \u062B\u0642\u0627\u0641\u062A\u0648\u06BA \u0645\u06CC\u06BA \u0646\u0645\u0627\u0632\u060C \u062A\u0648\u0628\u06C1 \u0648 \u0630\u06A9\u0631 \u06A9\u06CC \u0634\u0628\u06D4',
      ms: 'Malam solat, taubat dan zikir dalam banyak budaya Islam.',
      fr: 'Nuit de prière, de repentir et de rappel dans de nombreuses cultures musulmanes.',
      tr: 'Birçok İslam kültüründe dua, tevbe ve zikir gecesi.'
    },
    sect: 'Observed in many Sunni and some Shia communities',
    holidayType: 'Holy Night',
    isPublicHoliday: 'some',
    observanceLevel: 'moderate',
    beginsPreviousSunset: true,
    significance: 'minor'
  },
  '9:1':   {
    id: 'ramadan_start', hijriMonth: 9,  hijriDay: 1,
    name: { en: 'Ramadan Begins',  ar: '\u0628\u062F\u0627\u064A\u0629 \u0631\u0645\u0636\u0627\u0646',           ur: '\u0631\u0645\u0636\u0627\u0646 \u0627\u0644\u0645\u0628\u0627\u0631\u06A9 \u06A9\u0627 \u0622\u063A\u0627\u0632', ms: 'Permulaan Ramadan', fr: 'Début du Ramadan', tr: 'Ramazan Başlangıcı' },
    alternateNames: { en: 'Ramazan Start; Start of Ramadan' },
    description: {
      en: 'Beginning of the fasting month of Ramadan, focused on prayer, fasting, charity and reflection.',
      ar: '\u0628\u062F\u0627\u064A\u0629 \u0634\u0647\u0631 \u0631\u0645\u0636\u0627\u0646 \u0627\u0644\u0645\u0628\u0627\u0631\u0643\u060C \u0627\u0644\u0635\u0644\u0627\u0629 \u0648\u0627\u0644\u0635\u064A\u0627\u0645 \u0648\u0627\u0644\u0635\u062F\u0642\u0629 \u0648\u0627\u0644\u062A\u0623\u0645\u0644.',
      ur: '\u0631\u0645\u0636\u0627\u0646 \u0627\u0644\u0645\u0628\u0627\u0631\u06A9 \u06A9\u06D2 \u0635\u06CC\u0627\u0645 \u06A9\u06D2 \u0645\u0627\u06C1\u06CC\u06D2 \u06A9\u0627 \u0622\u063A\u0627\u0632\u060C \u0646\u0645\u0627\u0632\u060C \u0635\u06CC\u0627\u0645\u060C \u0635\u062F\u0642\u06C1 \u0648 \u062A\u0641\u06A9\u0631 \u06A9\u06D2 \u0644\u0626\u06D2\u06D4',
      ms: 'Permulaan bulan puasa Ramadan, tumpuan kepada solat, puasa, sedekah dan renungan.',
      fr: 'Début du mois de jeûne du Ramadan, centré sur la prière, le jeûne, la charité et la réflexion.',
      tr: 'Ramazan oruç ayının başlangıcı, namaz, oruç, sadaka ve tefekküre odaklanır.'
    },
    sect: 'All Muslims',
    holidayType: 'Month Start / Fasting Season',
    isPublicHoliday: 'no',
    observanceLevel: 'major-season',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '9:27':  {
    id: 'laylat_al_qadr', hijriMonth: 9,  hijriDay: 27,
    name: { en: 'Laylat al-Qadr',   ar: '\u0644\u064A\u0644\u0629 \u0627\u0644\u0642\u062F\u0631',             ur: '\u0634\u0628 \u0642\u062F\u0631', ms: 'Lailatul Qadar', fr: 'Laylat al-Qadr', tr: 'Kadir Gecesi' },
    alternateNames: { en: 'Night of Power; Night of Decree' },
    description: {
      en: 'Commemorates the first revelation of the Qur\'an, observed during the last ten nights of Ramadan.',
      ar: '\u064A\u062D\u062A\u0641\u0644 \u0628\u0623\u0648\u0644 \u0646\u0632\u0648\u0644 \u0627\u0644\u0642\u0631\u0622\u0646\u060C \u0648\u064A\u064F\u0631\u0635\u062F \u062E\u0644\u0627\u0644 \u0627\u0644\u0639\u0634\u0631 \u0627\u0644\u0623\u0648\u0627\u062E\u0631 \u0645\u0646 \u0631\u0645\u0636\u0627\u0646.',
      ur: '\u0642\u0631\u0622\u0646 \u06A9\u06CC \u067E\u06C1\u0644\u06CC \u0646\u0632\u0648\u0644 \u06A9\u0627 \u0630\u06A9\u0631\u06CC\u0627\u060C \u0631\u0645\u0636\u0627\u0646 \u06A9\u06D2 \u0622\u062E\u0631\u06CC \u062F\u0633 \u0634\u0628\u0627\u0646 \u0645\u06CC\u06BA \u0645\u0646\u0627\u06CC\u0627 \u062C\u0627\u062A\u0627 \u06C1\u06D2\u06D4',
      ms: 'Memperingati wahyu pertama al-Quran, diperhatikan pada sepuluh malam terakhir Ramadan.',
      fr: 'Commémore la première révélation du Coran, observée lors des dix dernières nuits du Ramadan.',
      tr: 'Kur\'an\'ın ilk vahyini anar, Ramazan\'ın son on gecesinde gözlemlenir.'
    },
    sect: 'All Muslims (date emphasis varies)',
    holidayType: 'Holy Night',
    isPublicHoliday: 'no',
    observanceLevel: 'major-holy',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '10:1':  {
    id: 'eid_al_fitr', hijriMonth: 10, hijriDay: 1,
    name: { en: 'Eid al-Fitr',       ar: '\u0639\u064A\u062F \u0627\u0644\u0641\u0637\u0631',               ur: '\u0639\u06CC\u062F \u0627\u0644\u0641\u0637\u0631', ms: 'Hari Raya Aidilfitri', fr: 'Eid al-Fitr', tr: 'Ramazan Bayramı' },
    alternateNames: { en: 'Festival of Breaking the Fast; Lesser Eid' },
    description: {
      en: 'Marks the end of Ramadan with communal prayers, meals, charity and visits.',
      ar: '\u064A\u0639\u0644\u0646 \u0646\u0647\u0627\u064A\u0629 \u0631\u0645\u0636\u0627\u0646 \u0628\u0627\u0644\u0635\u0644\u0648\u0627\u062A \u0627\u0644\u062C\u0645\u0627\u0639\u064A\u0629 \u0648\u0627\u0644\u0648\u062C\u0628\u0627\u062A \u0648\u0627\u0644\u0635\u062F\u0642\u0629 \u0648\u0627\u0644\u0632\u064A\u0627\u0631\u0627\u062A.',
      ur: '\u0631\u0645\u0636\u0627\u0646 \u06A9\u06D2 \u0627\u062E\u062A\u062A\u0627\u0645 \u06A9\u06CC \u0639\u0644\u0627\u0645\u062A\u060C \u062C\u0645\u0639\u06CC \u0646\u0645\u0627\u0632\u060C \u062F\u0627\u0633\u062A\u0627\u0646\u060C \u0635\u062F\u0642\u06C1 \u0648 \u0645\u0644\u0627\u0642\u0627\u062A \u06A9\u06D2 \u0633\u0627\u062A\u06BE\u06D4',
      ms: 'Menandai akhir Ramadan dengan solat berjemaah, jamuan, sedekah dan kunjungan.',
      fr: 'Marque la fin du Ramadan avec des prières communautaires, des repas, des aumônes et des visites.',
      tr: 'Ramazan\'ın sonunu toplu namazlar, yemekler, sadaka ve ziyaretlerle kutlar.'
    },
    sect: 'All Muslims',
    holidayType: 'Major Festival / Eid',
    isPublicHoliday: 'yes',
    observanceLevel: 'highest',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '12:8':  {
    id: 'hajj_begins', hijriMonth: 12, hijriDay: 8,
    name: { en: 'Hajj Begins',   ar: '\u0628\u062F\u0627\u064A\u0629 \u0627\u0644\u062D\u062C',           ur: '\u062D\u062C \u06A9\u0627 \u0622\u063A\u0627\u0632', ms: 'Permulaan Haji', fr: 'Début du Hajj', tr: 'Hac Başlangıcı' },
    alternateNames: { en: 'Pilgrimage Begins; Day of Tarwiyah' },
    description: {
      en: 'Opening rites of the annual pilgrimage to Mecca.',
      ar: '\u0634\u0639\u0627\u0626\u0631 \u0627\u0641\u062A\u062A\u0627\u062D \u0627\u0644\u062D\u062C \u0627\u0644\u0633\u0646\u0648\u064A \u0625\u0644\u0649 \u0645\u0643\u0629.',
      ur: '\u0645\u06A9\u06C1 \u06A9\u06CC \u0633\u0627\u0644\u0627\u0646\u06C1 \u062D\u062C \u06A9\u06D2 \u0627\u0641\u062A\u062A\u0627\u062D\u06CC \u0631\u0633\u0648\u0645\u06D4',
      ms: 'Upacara pembukaan ibadah haji tahunan ke Makkah.',
      fr: 'Ouverture des rites du pèlerinage annuel à La Mecque.',
      tr: 'Mekke\'ye yıllık hac ibadetinin açılış ritüelleri.'
    },
    sect: 'All Muslims',
    holidayType: 'Pilgrimage / Religious Duty',
    isPublicHoliday: 'no',
    observanceLevel: 'major-event',
    beginsPreviousSunset: true,
    significance: 'minor'
  },
  '12:9':  {
    id: 'arafah', hijriMonth: 12, hijriDay: 9,
    name: { en: 'Day of Arafah',     ar: '\u064A\u0648\u0645 \u0639\u0631\u0641\u0629',               ur: '\u06CC\u0648\u0645 \u0639\u0631\u0641\u06C1', ms: 'Hari Arafah', fr: 'Jour d\'Arafat', tr: 'Arefe Günü' },
    alternateNames: { en: 'Arafat Day' },
    description: {
      en: 'Most important day of Hajj, marked by standing at Arafat and fasting for non-pilgrims.',
      ar: '\u0623\u0647\u0645 \u064A\u0648\u0645 \u0641\u064A \u0627\u0644\u062D\u062C\u060C \u064A\u064F\u0639\u0644\u064E\u0642 \u0628\u0627\u0644\u0648\u0642\u0648\u0641 \u0628\u0639\u0631\u0641\u0629 \u0648\u0627\u0644\u0635\u064A\u0627\u0645 \u0644\u063A\u064A\u0631 \u0627\u0644\u062D\u062C\u0627\u062C.',
      ur: '\u062D\u062C \u06A9\u0627 \u0627\u0647\u0645 \u062F\u0646\u060C \u0639\u0631\u0641\u06C1 \u067E\u0631 \u06A9\u06C1\u06D2 \u06A9\u0627 \u0648\u0642\u0648\u0641 \u0648 \u063A\u06CC\u0631 \u062D\u0627\u062C\u06CC\u0648\u06BA \u06A9\u0627 \u0635\u06CC\u0627\u0645\u06D4',
      ms: 'Hari terpenting haji, ditandai dengan berdiri di Arafah dan berpuasa bagi bukan jemaah haji.',
      fr: 'Jour le plus important du Hajj, marqué par la station à Arafat et le jeûne pour les non-pèlerins.',
      tr: 'Hac\'ın en önemli günü, Arafat\'ta durma ve hacılar dışındaki oruç tutmayla belirginleşir.'
    },
    sect: 'All Muslims',
    holidayType: 'Observance / Pilgrimage Day',
    isPublicHoliday: 'some',
    observanceLevel: 'major',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '12:10': {
    id: 'eid_al_adha', hijriMonth: 12, hijriDay: 10,
    name: { en: 'Eid al-Adha',       ar: '\u0639\u064A\u062F \u0627\u0644\u0623\u0636\u062D\u0649',             ur: '\u0639\u06CC\u062F \u0627\u0644\u0627\u0636\u062D\u06CC', ms: 'Hari Raya Aidiladha', fr: 'Eid al-Adha', tr: 'Kurban Bayramı' },
    alternateNames: { en: 'Festival of Sacrifice; Greater Eid' },
    description: {
      en: "Commemorates Ibrahim's willingness to sacrifice and coincides with Hajj completion.",
      ar: '\u064A\u062D\u062A\u0641\u0644 \u0628\u0627\u0633\u062A\u0639\u062F\u0627\u062F \u0625\u0628\u0631\u0627\u0647\u064A\u0645 \u0644\u0644\u0630\u0628\u062D \u0648\u064A\u062A\u0648\u0627\u0641\u0642 \u0645\u0639 \u0627\u0646\u062A\u0647\u0627\u0621 \u0627\u0644\u062D\u062C.',
      ur: '\u0627\u0628\u0631\u0627\u06C1\u06CC\u0645 \u0639\u0644\u06CC\u06C1\u0645 \u0633\u0644\u0627\u0645 \u06A9\u06CC \u0642\u0631\u0628\u0627\u0646\u06CC \u06A9\u06CC \u0630\u06A9\u0631\u06CC\u0627\u060C \u062D\u062C \u06A9\u06D2 \u0627\u062E\u062A\u062A\u0627\u0645 \u06A9\u06D2 \u0633\u0627\u062A\u06BE\u06D4',
      ms: 'Memperingati kesediaan Ibrahim untuk berkorban dan bertepatan dengan selesainya haji.',
      fr: 'Commémore la disposition d\'Ibrahim au sacrifice et coïncide avec l\'achèvement du Hajj.',
      tr: 'İbrahim\'in kurban olmaya hazır oluşunu anar ve hacın tamamlanmasıyla çakışır.'
    },
    sect: 'All Muslims',
    holidayType: 'Major Festival / Eid',
    isPublicHoliday: 'yes',
    observanceLevel: 'highest',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '3:17': {
    id: 'shia_mawlid', hijriMonth: 3, hijriDay: 17,
    name: { en: 'Shia Mawlid', ar: 'المولد النبوي (17 ربيع الأول)', ur: 'شعیہ مولد (17 ربیع الاول)', ms: 'Maulid Syiah', fr: 'Mawlid Chiite', tr: 'Şii Mevlid (17 Rebiülevvel)' },
    alternateNames: { en: "Mawlid al-Nabi (Shia date)" },
    description: {
      en: 'Alternative date for the Prophet\'s birth observed in Shia tradition, coinciding with the birth of Imam Ja\'far al-Sadiq.',
      ar: 'تاريخ بديل لمولد النبي عليه السلام في التقليد الشيعي، يتزامن مع مولد الإمام جعفر الصادق.',
      ur: 'شعیہ روایت میں نبی صلی اللہ علیہ وسلم کی ولادت کی متبادل تاریخ، امام جعفر صادق کی ولادت کے ساتھ۔',
      ms: 'Tarikh alternatif kelahiran Nabi dalam tradisi Syiah, juga hari lahir Imam Ja\'far al-Sadiq.',
      fr: 'Date alternative de la naissance du Prophète dans la tradition chiite, coïncidant avec la naissance de l\'imam Ja\'far al-Sadiq.',
      tr: 'Şii geleneğinde Peygamber\'in doğumu için alternatif tarih, İmam Cafer es-Sadık\'ın doğumuyla aynı gün.'
    },
    sect: 'Primarily Shia',
    holidayType: 'Birth Commemoration',
    isPublicHoliday: 'some',
    observanceLevel: 'major-shia',
    beginsPreviousSunset: true,
    significance: 'major'
  },
  '9:29': {
    id: 'chaand_raat', hijriMonth: 9, hijriDay: 29,
    name: { en: 'Chaand Raat', ar: 'ليلة الرؤية', ur: 'چاند رات', ms: 'Malam Chaand', fr: 'Chaand Raat', tr: 'Chand Gecesi' },
    alternateNames: { en: 'Night of the Moon; Chand Raat' },
    description: {
      en: 'South Asian tradition celebrating the sighting of the new moon that ends Ramadan, with festive markets and henna.',
      ar: 'تقليد جنوب آسيوي يحتفل برؤية هلال شوال، بأسواق احتفالية وحناء.',
      ur: 'جنوبی ایشیا کی روایت جس میں رمضان کے اختتام کا چاند دیکھا جاتا ہے، بازار سجتے ہیں اور خوشیاں منائی جاتی ہیں۔',
      ms: 'Tradisi Asia Selatan menyambut penampakan bulan baru menandai akhir Ramadan dengan pasar perayaan dan inai.',
      fr: 'Tradition sud-asiatique célébrant l\'observation de la nouvelle lune marquant la fin du Ramadan, avec des marchés festifs et du henné.',
      tr: 'Ramazan\'ın sonunu belirleyen hilalin görülmesini kutlayan Güney Asya geleneği, şenlikli pazarlar ve kına ile.'
    },
    sect: 'Primarily South Asian Muslims',
    holidayType: 'Observance / Celebration',
    isPublicHoliday: 'no',
    observanceLevel: 'moderate',
    beginsPreviousSunset: true,
    significance: 'minor'
  },
  '12:11': {
    id: 'days_of_tashriq', hijriMonth: 12, hijriDay: 11,
    name: { en: 'Days of Tashriq', ar: 'أيام التشريق', ur: 'ایام تشریق', ms: 'Hari-hari Tasyrik', fr: 'Jours de Tashriq', tr: 'Teşrik Günleri' },
    alternateNames: { en: '11-13 Dhu al-Hijjah; Tashreeq Days' },
    description: {
      en: 'Three days following Eid al-Adha for takbir, sacrifice meals and remembrance, beginning sunset on Eid day.',
      ar: 'الأيام الثلاثة التي تلي عيد الأضحى للتكبير وأكل الأضاحي والذكر، تبدأ من غروب يوم العيد.',
      ur: 'عید الاضحی کے بعد تین دن تکبیر، قربانی کے گوشت کا کھانا اور ذکر کے لیے، عید کے غروب سے شروع۔',
      ms: 'Tiga hari selepas Aidiladha untuk takbir, jamuan daging korban dan zikir, bermula terbenam matahari hari raya.',
      fr: 'Trois jours suivant l\'Eid al-Adha pour le takbir, les repas de sacrifice et la remémoration, commençant au coucher du soleil le jour de l\'Eid.',
      tr: 'Kurban Bayramı\'nı izleyen üç gün tekbir, kurban yemekleri ve zikir için, bayram günü günbatımında başlar.'
    },
    sect: 'All Muslims',
    holidayType: 'Observance / Feast',
    isPublicHoliday: 'some',
    observanceLevel: 'moderate',
    beginsPreviousSunset: true,
    significance: 'minor'
  },
  '12:24': {
    id: 'eid_al_mubahalah', hijriMonth: 12, hijriDay: 24,
    name: { en: 'Eid al-Mubahalah', ar: 'عيد المباهلة', ur: 'عید المباہلہ', ms: 'Eid al-Mubahalah', fr: 'Eid al-Mubahalah', tr: 'Mübâhele Bayramı' },
    alternateNames: { en: 'Festival of Mutual Prayer; Event of Mubahalah' },
    description: {
      en: 'Commemorates the event of Mubahalah (mutual prayer) between the Prophet and the Christians of Najran in 10 AH.',
      ar: 'يحيي ذكرى المباهلة بين النبي صلى الله عليه وسلم ونصارى نجران في السنة العاشرة للهجرة.',
      ur: 'اس واقعہ کی یاد جو نبی صلی اللہ علیہ وسلم اور نجران کے عیسائیوں کے درمیان 10 ہجری میں ہوا تھا۔',
      ms: 'Memperingati peristiwa Mubahalah (doa bersama) antara Nabi dan Kristian Najran pada 10 Hijrah.',
      fr: 'Commémore l\'événement de Mubahalah (prière mutuelle) entre le Prophète et les chrétiens de Najran en 10 AH.',
      tr: 'Hz. Peygamber ile Necran Hristiyanları arasında 10 AH\'de gerçekleşen Mübâhele (karşılıklı dua) olayını anar.'
    },
    sect: 'Primarily Shia',
    holidayType: 'Commemoration / Eid',
    isPublicHoliday: 'some',
    observanceLevel: 'major-shia',
    beginsPreviousSunset: true,
    significance: 'minor'
  },
};

/**
 * Convert a Gregorian date to a Julian Day Number (Meeus algorithm).
 */
function gregorianToJD(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y
    + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

/**
 * Convert a Julian Day Number to a Gregorian date.
 */
function jdToGregorian(jd) {
  const a = jd + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor(146097 * b / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor(1461 * d / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

/**
 * Convert a Hijri date to a Julian Day Number (Kuwaiti algorithm).
 */
function hijriToJD(year, month, day) {
  const y = year - 1;
  const cycles = Math.floor(y / 30);
  const yearsInCycle = y % 30;
  let daysFromYears = cycles * DAYS_PER_30_YEAR_CYCLE;
  for (let i = 0; i < yearsInCycle; i++) {
    daysFromYears += isLeapYear(i + 1) ? DAYS_IN_LEAP_YEAR : DAYS_IN_NORMAL_YEAR;
  }
  let daysFromMonths = 0;
  for (let m = 1; m < month; m++) {
    daysFromMonths += daysInMonth(m, year);
  }
  return Math.floor(ISLAMIC_EPOCH_JD) + daysFromYears + daysFromMonths + day - 1;
}

/**
 * Convert a Julian Day Number to a Hijri date.
 */
function jdToHijri(jd) {
  let daysSinceEpoch = Math.floor(jd - ISLAMIC_EPOCH_JD) + 1;
  if (daysSinceEpoch < 1) return { year: 1, month: 1, day: 1 };

  let year = 1;
  const cycles = Math.floor((daysSinceEpoch - 1) / DAYS_PER_30_YEAR_CYCLE);
  daysSinceEpoch -= cycles * DAYS_PER_30_YEAR_CYCLE;
  year += cycles * 30;

  while (daysSinceEpoch > 0) {
    const dim = isLeapYear(year) ? DAYS_IN_LEAP_YEAR : DAYS_IN_NORMAL_YEAR;
    if (daysSinceEpoch <= dim) break;
    daysSinceEpoch -= dim;
    year++;
  }

  let month = 1;
  while (month <= 12) {
    const dim = daysInMonth(month, year);
    if (daysSinceEpoch <= dim) break;
    daysSinceEpoch -= dim;
    month++;
  }

  return { year, month, day: daysSinceEpoch };
}

/**
 * Convert a Gregorian date to a Hijri date.
 */
function gregorianToHijri(year, month, day) {
  const jd = gregorianToJD(year, month, day);
  return jdToHijri(jd);
}

/**
 * Convert a Hijri date to a Gregorian date.
 */
function hijriToGregorian(year, month, day) {
  const jd = hijriToJD(year, month, day);
  return jdToGregorian(jd);
}

/**
 * Check if a Hijri year is a leap year.
 */
function isLeapYear(year) {
  const position = ((year - 1) % 30 + 30) % 30;
  return LEAP_YEARS_IN_CYCLE.has(position);
}

/**
 * Get the number of days in a specific Hijri month.
 */
function daysInMonth(month, year) {
  if (month < 1 || month > 12) return 30;
  if (month === 12) return isLeapYear(year) ? 30 : 29;
  return DAYS_IN_MONTHS_NORMAL[month - 1];
}

/**
 * Get the Hijri month name in the specified language.
 */
function getHijriMonthName(month, lang) {
  lang = ['en', 'ar', 'ur', 'ms', 'fr', 'tr'].includes(lang) ? lang : 'en';
  if (month < 1 || month > 12) return '';
  return HIJRI_MONTH_NAMES[lang][month - 1];
}

/**
 * Format a Hijri date as a human-readable string.
 */
function formatHijriDate(year, month, day, lang, format) {
  lang = lang || 'en';
  format = format || 'long';
  const monthName = getHijriMonthName(month, lang);
  const suffix = lang === 'ar' ? '\u0647\u0640' : 'AH';

  if (format === 'numeric') {
    return year + '/' + String(month).padStart(2, '0') + '/' + String(day).padStart(2, '0');
  }
  if (format === 'short') {
    const shortName = lang === 'en' ? monthName.substring(0, 3) : monthName;
    return (lang === 'ar' || lang === 'ur')
      ? day + ' ' + shortName + ' ' + year + ' ' + suffix
      : shortName + ' ' + day + ', ' + year;
  }
  // long
  return day + ' ' + monthName + ' ' + year + ' ' + suffix;
}

/**
 * Get the day of week name for a given Gregorian date.
 */
function getDayName(year, month, day, lang) {
  const jd = gregorianToJD(year, month, day);
  const dow = (Math.floor(jd) + 1) % 7; // 0=Sun ... 6=Sat
  const names = {
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    ar: ['\u0627\u0644\u0623\u062D\u062F', '\u0627\u0644\u0625\u062B\u0646\u064A\u0646', '\u0627\u0644\u062B\u0644\u0627\u062B\u0627\u0621',
         '\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621', '\u0627\u0644\u062E\u0645\u064A\u0633', '\u0627\u0644\u062C\u0645\u0639\u0629', '\u0627\u0644\u0633\u0628\u062A'],
    ur: ['\u0627\u062A\u0648\u0627\u0631', '\u067E\u06CC\u0631', '\u0645\u0646\u06AF\u0644',
         '\u0628\u062F\u06BE', '\u062C\u0645\u0639\u0631\u0627\u062A', '\u062C\u0645\u0639\u06C1', '\u06C1\u0641\u062A\u06C1'],
    ms: ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'],
    fr: ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
    tr: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'],
  };
  lang = ['en', 'ar', 'ur', 'ms', 'fr', 'tr'].includes(lang) ? lang : 'en';
  return names[lang][dow] || names.en[dow];
}

/**
 * Check if a given Hijri date is an Islamic holiday.
 */
function isIslamicHoliday(hijriMonth, hijriDay) {
  return ISLAMIC_HOLIDAYS[hijriMonth + ':' + hijriDay] || null;
}

/**
 * Get all Islamic holidays for a given Hijri year, sorted by date.
 */
function getIslamicHolidays(hijriYear, lang) {
  lang = ['en', 'ar', 'ur', 'ms', 'fr', 'tr'].includes(lang) ? lang : 'en';
  return Object.values(ISLAMIC_HOLIDAYS)
    .map(function (holiday) {
      const gregorianDate = hijriToGregorian(hijriYear, holiday.hijriMonth, holiday.hijriDay);
      return {
        id: holiday.id,
        hijriMonth: holiday.hijriMonth,
        hijriDay: holiday.hijriDay,
        name: holiday.name[lang],
        gregorianDate: gregorianDate,
        significance: holiday.significance,
      };
    })
    .sort(function (a, b) {
      return a.hijriMonth !== b.hijriMonth ? a.hijriMonth - b.hijriMonth : a.hijriDay - b.hijriDay;
    });
}

/**
 * Get the next Islamic holiday after a given Gregorian date.
 */
function getNextHoliday(gregorianYear, gregorianMonth, gregorianDay, lang) {
  lang = lang || 'en';
  const currentHijri = gregorianToHijri(gregorianYear, gregorianMonth, gregorianDay);
  const currentJD = gregorianToJD(gregorianYear, gregorianMonth, gregorianDay);

  // Check remaining holidays in the current Hijri year
  var holidaysThisYear = getIslamicHolidays(currentHijri.year, lang);
  for (var i = 0; i < holidaysThisYear.length; i++) {
    var holiday = holidaysThisYear[i];
    var holidayJD = hijriToJD(currentHijri.year, holiday.hijriMonth, holiday.hijriDay);
    var daysUntil = Math.floor(holidayJD - currentJD);
    if (daysUntil > 0) return { holiday: holiday, daysUntil: daysUntil };
  }

  // Check next Hijri year
  var holidaysNextYear = getIslamicHolidays(currentHijri.year + 1, lang);
  if (holidaysNextYear.length > 0) {
    var first = holidaysNextYear[0];
    var firstJD = hijriToJD(currentHijri.year + 1, first.hijriMonth, first.hijriDay);
    return { holiday: first, daysUntil: Math.floor(firstJD - currentJD) };
  }
  return null;
}

/**
 * Get today's Hijri date with metadata.
 */
function getTodayHijri(lang) {
  lang = lang || 'en';
  var now = HijriDateAdjust.getAdjustedDate();
  var hijri = gregorianToHijri(now.getFullYear(), now.getMonth() + 1, now.getDate());
  return {
    year: hijri.year,
    month: hijri.month,
    day: hijri.day,
    monthName: getHijriMonthName(hijri.month, lang),
    dayName: getDayName(now.getFullYear(), now.getMonth() + 1, now.getDate(), lang),
    isHoliday: isIslamicHoliday(hijri.month, hijri.day),
  };
}

// Auto-generated 100 Notable Muslim Figures data
var NOTABLE_FIGURES = [
  {
    id: 1,
    name: "Muhammad",
    slug: "muhammad",
    birthday: "c. April 570 AD",
    lifespan: "570\u2013632 AD",
    category: "Prophet/Leader",
    achievements: "Founder of Islam; unified the Arabian Peninsula and laid the foundation for the Islamic empire.",
    birthdayMonth: 4,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Prophet",
  },
  {
    id: 2,
    name: "Abu Bakr",
    slug: "abu-bakr",
    birthday: "Exact date unknown, 573 AD",
    lifespan: "573\u2013634 AD",
    category: "Leader",
    achievements: "First Rashidun Caliph; successfully navigated the Ridda Wars, preserving the nascent Muslim state.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 3,
    name: "Umar ibn al-Khattab",
    slug: "umar-ibn-al-khattab",
    birthday: "Exact date unknown, 584 AD",
    lifespan: "584\u2013644 AD",
    category: "Leader",
    achievements: "Second Caliph; vastly expanded the empire and established its administrative and judicial systems.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 4,
    name: "Uthman ibn Affan",
    slug: "uthman-ibn-affan",
    birthday: "Exact date unknown, 579 AD",
    lifespan: "579\u2013656 AD",
    category: "Leader",
    achievements: "Third Caliph; standardized and compiled the official written text of the Quran.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 5,
    name: "Ali ibn Abi Talib",
    slug: "ali-ibn-abi-talib",
    birthday: "c. September 13, 601 AD",
    lifespan: "601\u2013661 AD",
    category: "Leader/Scholar",
    achievements: "Fourth Caliph; deeply revered for his profound theological knowledge, eloquence, and justice.",
    birthdayMonth: 9,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 6,
    name: "Khadija bint Khuwaylid",
    slug: "khadija-bint-khuwaylid",
    birthday: "Exact date unknown, 555 AD",
    lifespan: "555\u2013619 AD",
    category: "Merchant/Leader",
    achievements: "Prominent and wealthy merchant; the first person to accept Islam and fiercely support its early movement.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Merchant",
  },
  {
    id: 7,
    name: "Aisha bint Abi Bakr",
    slug: "aisha-bint-abi-bakr",
    birthday: "Exact date unknown, 613 AD",
    lifespan: "613\u2013678 AD",
    category: "Scholar",
    achievements: "One of the most prolific scholars of early Islam; transmitted over 2,000 Hadith shaping Islamic law.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 8,
    name: "Khalid ibn al-Walid",
    slug: "khalid-ibn-al-walid",
    birthday: "Exact date unknown, 585 AD",
    lifespan: "585\u2013642 AD",
    category: "Warrior",
    achievements: "Undefeated military commander known as \"The Sword of Allah\"; crucial to early Islamic conquests.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Warrior",
  },
  {
    id: 9,
    name: "Tariq ibn Ziyad",
    slug: "tariq-ibn-ziyad",
    birthday: "Exact date unknown, 670 AD",
    lifespan: "670\u2013720 AD",
    category: "Warrior",
    achievements: "Umayyad commander who led the Islamic conquest of Visigothic Hispania (Andalusia).",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Warrior",
  },
  {
    id: 10,
    name: "Abd al-Rahman I",
    slug: "abd-al-rahman-i",
    birthday: "March 731 AD (Exact day unknown)",
    lifespan: "731\u2013788 AD",
    category: "Leader",
    achievements: "Founder of the Umayyad Emirate of Cordoba, establishing an enduring Islamic presence in Spain.",
    birthdayMonth: 3,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 11,
    name: "Abd al-Rahman III",
    slug: "abd-al-rahman-iii",
    birthday: "December 18, 889 AD",
    lifespan: "889\u2013961 AD",
    category: "Leader",
    achievements: "Greatest Caliph of Cordoba; transformed Al-Andalus into a European center of culture, science, and wealth.",
    birthdayMonth: 12,
    birthdayDay: 18,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 12,
    name: "Harun al-Rashid",
    slug: "harun-al-rashid",
    birthday: "March 17, 763 AD",
    lifespan: "763\u2013809 AD",
    category: "Leader",
    achievements: "Abbasid Caliph; established the legendary House of Wisdom in Baghdad, sparking the Golden Age.",
    birthdayMonth: 3,
    birthdayDay: 17,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 13,
    name: "Al-Ma'mun",
    slug: "al-ma-mun",
    birthday: "September 14, 786 AD",
    lifespan: "786\u2013833 AD",
    category: "Leader/Scholar",
    achievements: "Abbasid Caliph who actively sponsored the massive translation movement of Greek and Persian texts.",
    birthdayMonth: 9,
    birthdayDay: 14,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 14,
    name: "Jabir ibn Hayyan (Geber)",
    slug: "jabir-ibn-hayyan",
    birthday: "Exact date unknown, c. 721 AD",
    lifespan: "721\u2013815 AD",
    category: "Scientist",
    achievements: "\"Father of Chemistry\"; invented distillation, crystallization, and many core chemical processes.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 15,
    name: "Al-Khwarizmi",
    slug: "al-khwarizmi",
    birthday: "Exact date unknown, c. 780 AD",
    lifespan: "780\u2013850 AD",
    category: "Scientist",
    achievements: "Inventor of Algebra; his name is the root of the word \"algorithm.\" Introduced Hindu-Arabic numerals.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 16,
    name: "Al-Kindi",
    slug: "al-kindi",
    birthday: "Exact date unknown, c. 801 AD",
    lifespan: "801\u2013873 AD",
    category: "Scientist/Philosopher",
    achievements: "\"Philosopher of the Arabs\"; pioneer in cryptography and cryptanalysis (frequency analysis).",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 17,
    name: "Abbas ibn Firnas",
    slug: "abbas-ibn-firnas",
    birthday: "Exact date unknown, 810 AD",
    lifespan: "810\u2013887 AD",
    category: "Scientist/Inventor",
    achievements: "Polymath who designed a water clock, manufactured glass, and made an early attempt at human flight.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 18,
    name: "Al-Razi (Rhazes)",
    slug: "al-razi",
    birthday: "Exact date unknown, c. 854 AD",
    lifespan: "854\u2013925 AD",
    category: "Scientist",
    achievements: "Groundbreaking physician who first distinguished between measles and smallpox; pioneer of pediatrics.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 19,
    name: "Al-Battani",
    slug: "al-battani",
    birthday: "Exact date unknown, c. 858 AD",
    lifespan: "858\u2013929 AD",
    category: "Scientist",
    achievements: "Astronomer whose precise measurements of the solar year were relied upon by Copernicus and Kepler.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 20,
    name: "Al-Farabi (Alpharabius)",
    slug: "al-farabi",
    birthday: "Exact date unknown, c. 872 AD",
    lifespan: "872\u2013950 AD",
    category: "Philosopher",
    achievements: "Known as the \"Second Master\" (after Aristotle); synthesized Greek philosophy with Islamic theology.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Philosopher",
  },
  {
    id: 21,
    name: "Al-Zahrawi (Abulcasis)",
    slug: "al-zahrawi",
    birthday: "Exact date unknown, 936 AD",
    lifespan: "936\u20131013 AD",
    category: "Scientist",
    achievements: "\"Father of Modern Surgery\"; invented numerous surgical instruments still in use today (e.g., forceps).",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 22,
    name: "Ibn al-Haytham (Alhazen)",
    slug: "ibn-al-haytham",
    birthday: "Exact date unknown, c. 965 AD",
    lifespan: "965\u20131040 AD",
    category: "Scientist",
    achievements: "\"Father of Optics\"; proved light travels in straight lines into the eye, establishing the scientific method.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 23,
    name: "Al-Biruni",
    slug: "al-biruni",
    birthday: "September 4, 973 AD",
    lifespan: "973\u20131050 AD",
    category: "Scientist",
    achievements: "Polymath who calculated the Earth's radius with remarkable accuracy and founded modern Indology.",
    birthdayMonth: 9,
    birthdayDay: 4,
    hasSpecificBirthday: true,
    displayCategory: "Scientist",
  },
  {
    id: 24,
    name: "Ibn Sina (Avicenna)",
    slug: "ibn-sina",
    birthday: "Exact date unknown, c. 980 AD",
    lifespan: "980\u20131037 AD",
    category: "Scientist/Scholar",
    achievements: "Wrote *The Canon of Medicine*, the standard medical text in Europe and the Islamic world for centuries.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 25,
    name: "Ferdowsi",
    slug: "ferdowsi",
    birthday: "Exact date unknown, c. 940 AD",
    lifespan: "940\u20131020 AD",
    category: "Poet",
    achievements: "Author of the *Shahnameh* (Book of Kings), the world's longest epic poem by a single author.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Poet",
  },
  {
    id: 26,
    name: "Nizam al-Mulk",
    slug: "nizam-al-mulk",
    birthday: "April 10, 1018 AD",
    lifespan: "1018\u20131092 AD",
    category: "Scholar/Statesman",
    achievements: "Seljuk vizier who founded the influential Nizamiyya university system across the empire.",
    birthdayMonth: 4,
    birthdayDay: 10,
    hasSpecificBirthday: true,
    displayCategory: "Scholar",
  },
  {
    id: 27,
    name: "Omar Khayyam",
    slug: "omar-khayyam",
    birthday: "May 18, 1048 AD",
    lifespan: "1048\u20131131 AD",
    category: "Scientist/Poet",
    achievements: "Reformer of the Jalali calendar (more accurate than the Gregorian) and author of the *Rubaiyat*.",
    birthdayMonth: 5,
    birthdayDay: 18,
    hasSpecificBirthday: true,
    displayCategory: "Scientist",
  },
  {
    id: 28,
    name: "Al-Ghazali",
    slug: "al-ghazali",
    birthday: "Exact date unknown, c. 1058 AD",
    lifespan: "1058\u20131111 AD",
    category: "Scholar/Theologian",
    achievements: "One of the most prominent theologians of Islam; successfully reconciled orthodox Islam with Sufism.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 29,
    name: "Ibn Zuhr (Avenzoar)",
    slug: "ibn-zuhr",
    birthday: "Exact date unknown, 1094 AD",
    lifespan: "1094\u20131162 AD",
    category: "Scientist",
    achievements: "Groundbreaking physician who performed the first tracheotomy and proved the cause of scabies.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 30,
    name: "Al-Idrisi",
    slug: "al-idrisi",
    birthday: "Exact date unknown, 1100 AD",
    lifespan: "1100\u20131165 AD",
    category: "Scientist/Explorer",
    achievements: "Created the *Tabula Rogeriana*, one of the most advanced and accurate medieval world maps.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 31,
    name: "Nur ad-Din Zengi",
    slug: "nur-ad-din-zengi",
    birthday: "February 11, 1118 AD",
    lifespan: "1118\u20131174 AD",
    category: "Leader/Warrior",
    achievements: "Leader who successfully united Muslim forces in Syria against the Crusaders, paving the way for Saladin.",
    birthdayMonth: 2,
    birthdayDay: 11,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 32,
    name: "Ibn Rushd (Averroes)",
    slug: "ibn-rushd",
    birthday: "April 14, 1126 AD",
    lifespan: "1126\u20131198 AD",
    category: "Scholar/Scientist",
    achievements: "Philosopher whose commentaries on Aristotle heavily influenced the European Renaissance.",
    birthdayMonth: 4,
    birthdayDay: 14,
    hasSpecificBirthday: true,
    displayCategory: "Scholar",
  },
  {
    id: 33,
    name: "Salahuddin (Saladin)",
    slug: "salahuddin",
    birthday: "Exact date unknown, 1137 AD",
    lifespan: "1137\u20131193 AD",
    category: "Leader/Warrior",
    achievements: "Recaptured Jerusalem from the Crusaders; globally respected for his chivalry and military genius.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 34,
    name: "Farid ud-Din Attar",
    slug: "farid-ud-din-attar",
    birthday: "Exact date unknown, c. 1145 AD",
    lifespan: "1145\u20131221 AD",
    category: "Poet/Mystic",
    achievements: "Author of *The Conference of the Birds*, a masterpiece of Persian Sufi literature.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Poet",
  },
  {
    id: 35,
    name: "Fakhr al-Din al-Razi",
    slug: "fakhr-al-din-al-razi",
    birthday: "January 26, 1150 AD",
    lifespan: "1150\u20131210 AD",
    category: "Scholar",
    achievements: "Polymath who wrote extensive works on theology, philosophy, and a monumental Quranic exegesis.",
    birthdayMonth: 1,
    birthdayDay: 26,
    hasSpecificBirthday: true,
    displayCategory: "Scholar",
  },
  {
    id: 36,
    name: "Ibn Arabi",
    slug: "ibn-arabi",
    birthday: "July 26, 1165 AD",
    lifespan: "1165\u20131240 AD",
    category: "Scholar/Mystic",
    achievements: "Highly influential Sufi mystic and philosopher, often referred to as \"The Greatest Master.\"",
    birthdayMonth: 7,
    birthdayDay: 26,
    hasSpecificBirthday: true,
    displayCategory: "Scholar",
  },
  {
    id: 37,
    name: "Nasir al-Din al-Tusi",
    slug: "nasir-al-din-al-tusi",
    birthday: "February 18, 1201 AD",
    lifespan: "1201\u20131274 AD",
    category: "Scientist/Polymath",
    achievements: "Astronomer and mathematician who created the Tusi couple, later utilized by Copernicus.",
    birthdayMonth: 2,
    birthdayDay: 18,
    hasSpecificBirthday: true,
    displayCategory: "Scientist",
  },
  {
    id: 38,
    name: "Saadi Shirazi",
    slug: "saadi-shirazi",
    birthday: "Exact date unknown, c. 1210 AD",
    lifespan: "1210\u20131292 AD",
    category: "Poet",
    achievements: "Persian poet known worldwide for his works *Bustan* and *Gulistan*, focusing on social and moral thought.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Poet",
  },
  {
    id: 39,
    name: "Jalal ad-Din Rumi",
    slug: "jalal-ad-din-rumi",
    birthday: "September 30, 1207 AD",
    lifespan: "1207\u20131273 AD",
    category: "Poet/Mystic",
    achievements: "Author of the *Masnavi*; his profound poetry of divine love remains globally popular today.",
    birthdayMonth: 9,
    birthdayDay: 30,
    hasSpecificBirthday: true,
    displayCategory: "Poet",
  },
  {
    id: 40,
    name: "Ibn al-Nafis",
    slug: "ibn-al-nafis",
    birthday: "Exact date unknown, 1213 AD",
    lifespan: "1213\u20131288 AD",
    category: "Scientist",
    achievements: "Physician who first accurately described pulmonary circulation, centuries before William Harvey.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  },
  {
    id: 41,
    name: "Al-Jazari",
    slug: "al-jazari",
    birthday: "Exact date unknown, 1136 AD",
    lifespan: "1136\u20131206 AD",
    category: "Inventor/Engineer",
    achievements: "Authored *The Book of Knowledge of Ingenious Mechanical Devices*; invented the crankshaft.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Inventor",
  },
  {
    id: 42,
    name: "Baibars",
    slug: "baibars",
    birthday: "Exact date unknown, 1223 AD",
    lifespan: "1223\u20131277 AD",
    category: "Leader/Warrior",
    achievements: "Mamluk Sultan who defeated the seemingly invincible Mongol army at the Battle of Ain Jalut.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 43,
    name: "Saif ad-Din Qutuz",
    slug: "saif-ad-din-qutuz",
    birthday: "Exact date unknown",
    lifespan: "d. 1260 AD",
    category: "Leader/Warrior",
    achievements: "Mamluk Sultan of Egypt who co-led the critical victory against the Mongols at Ain Jalut.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 44,
    name: "Yunus Emre",
    slug: "yunus-emre",
    birthday: "Exact date unknown, 1238 AD",
    lifespan: "1238\u20131320 AD",
    category: "Poet/Mystic",
    achievements: "Pioneer of Turkish poetry; his verses deeply influenced the culture of Anatolia.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Poet",
  },
  {
    id: 45,
    name: "Osman I",
    slug: "osman-i",
    birthday: "Exact date unknown, 1258 AD",
    lifespan: "1258\u20131326 AD",
    category: "Leader",
    achievements: "Founder of the Ottoman Empire, which would go on to be a major global power for six centuries.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 46,
    name: "Mansa Musa",
    slug: "mansa-musa",
    birthday: "Exact date unknown, c. 1280 AD",
    lifespan: "1280\u20131337 AD",
    category: "Leader",
    achievements: "Emperor of Mali; developed Timbuktu into a center of learning; often cited as history's wealthiest person.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 47,
    name: "Ibn Battuta",
    slug: "ibn-battuta",
    birthday: "February 25, 1304 AD",
    lifespan: "1304\u20131369 AD",
    category: "Explorer",
    achievements: "Travelled further than any medieval explorer\u2014over 75,000 miles across Africa, Asia, and Europe.",
    birthdayMonth: 2,
    birthdayDay: 25,
    hasSpecificBirthday: true,
    displayCategory: "Explorer",
  },
  {
    id: 48,
    name: "Ibn Khaldun",
    slug: "ibn-khaldun",
    birthday: "May 27, 1332 AD",
    lifespan: "1332\u20131406 AD",
    category: "Scholar/Historian",
    achievements: "Authored the *Muqaddimah*; effectively founded the disciplines of modern sociology and historiography.",
    birthdayMonth: 5,
    birthdayDay: 27,
    hasSpecificBirthday: true,
    displayCategory: "Scholar",
  },
  {
    id: 49,
    name: "Hafiz Shirazi",
    slug: "hafiz-shirazi",
    birthday: "Exact date unknown, c. 1315 AD",
    lifespan: "1315\u20131390 AD",
    category: "Poet",
    achievements: "One of the most celebrated Persian poets, whose *Divan* is a pinnacle of lyrical poetry.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Poet",
  },
  {
    id: 50,
    name: "Timur (Tamerlane)",
    slug: "timur",
    birthday: "April 9, 1336 AD",
    lifespan: "1336\u20131405 AD",
    category: "Leader/Warrior",
    achievements: "Founded the massive Timurid Empire; a brilliant, albeit ruthless, military tactician.",
    birthdayMonth: 4,
    birthdayDay: 9,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 51,
    name: "Zheng He",
    slug: "zheng-he",
    birthday: "Exact date unknown, 1371 AD",
    lifespan: "1371\u20131433 AD",
    category: "Explorer/Admiral",
    achievements: "Ming Dynasty admiral who led immense treasure fleets across the Indian Ocean to Africa and Arabia.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Explorer",
  },
  {
    id: 52,
    name: "Ulugh Beg",
    slug: "ulugh-beg",
    birthday: "March 22, 1394 AD",
    lifespan: "1394\u20131449 AD",
    category: "Scientist/Leader",
    achievements: "Timurid ruler and brilliant astronomer who built a monumental observatory in Samarkand.",
    birthdayMonth: 3,
    birthdayDay: 22,
    hasSpecificBirthday: true,
    displayCategory: "Scientist",
  },
  {
    id: 53,
    name: "Mehmed the Conqueror",
    slug: "mehmed-the-conqueror",
    birthday: "March 30, 1432 AD",
    lifespan: "1432\u20131481 AD",
    category: "Leader/Warrior",
    achievements: "Ottoman Sultan who conquered Constantinople in 1453, ending the Byzantine Empire.",
    birthdayMonth: 3,
    birthdayDay: 30,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 54,
    name: "Piri Reis",
    slug: "piri-reis",
    birthday: "Exact date unknown, c. 1465 AD",
    lifespan: "1465\u20131553 AD",
    category: "Explorer/Scientist",
    achievements: "Ottoman cartographer whose 1513 map is one of the oldest surviving maps showing the Americas.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Explorer",
  },
  {
    id: 55,
    name: "Babur",
    slug: "babur",
    birthday: "February 14, 1483 AD",
    lifespan: "1483\u20131530 AD",
    category: "Leader/Warrior",
    achievements: "Central Asian conqueror who founded the immensely wealthy Mughal Empire in the Indian subcontinent.",
    birthdayMonth: 2,
    birthdayDay: 14,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 56,
    name: "Ismail I",
    slug: "ismail-i",
    birthday: "July 17, 1487 AD",
    lifespan: "1487\u20131524 AD",
    category: "Leader",
    achievements: "Founder of the Safavid Empire, establishing Twelver Shi'ism as the official religion of Iran.",
    birthdayMonth: 7,
    birthdayDay: 17,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 57,
    name: "Selim I",
    slug: "selim-i",
    birthday: "October 10, 1470 AD",
    lifespan: "1470\u20131520 AD",
    category: "Leader/Warrior",
    achievements: "Vastly expanded the Ottoman Empire, conquering the Mamluk Sultanate of Egypt and the holy cities.",
    birthdayMonth: 10,
    birthdayDay: 10,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 58,
    name: "Suleiman the Magnificent",
    slug: "suleiman-the-magnificent",
    birthday: "November 6, 1494 AD",
    lifespan: "1494\u20131566 AD",
    category: "Leader",
    achievements: "Presided over the apex of Ottoman military, political, and economic power; overhauled Islamic law.",
    birthdayMonth: 11,
    birthdayDay: 6,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 59,
    name: "Hayreddin Barbarossa",
    slug: "hayreddin-barbarossa",
    birthday: "Exact date unknown, c. 1478 AD",
    lifespan: "1478\u20131546 AD",
    category: "Admiral/Warrior",
    achievements: "Legendary Ottoman corsair and admiral who secured Ottoman naval dominance in the Mediterranean.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Admiral",
  },
  {
    id: 60,
    name: "Mimar Sinan",
    slug: "mimar-sinan",
    birthday: "Exact date unknown, c. 1490 AD",
    lifespan: "1490\u20131588 AD",
    category: "Architect",
    achievements: "Chief Ottoman architect who designed over 300 structures, including the spectacular S\u00fcleymaniye Mosque.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Architect",
  },
  {
    id: 61,
    name: "Akbar the Great",
    slug: "akbar-the-great",
    birthday: "October 15, 1542 AD",
    lifespan: "1542\u20131605 AD",
    category: "Leader",
    achievements: "Mughal Emperor who greatly expanded the empire and established a culture of pluralism and tolerance.",
    birthdayMonth: 10,
    birthdayDay: 15,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 62,
    name: "Shah Abbas I",
    slug: "shah-abbas-i",
    birthday: "January 27, 1571 AD",
    lifespan: "1571\u20131629 AD",
    category: "Leader",
    achievements: "The greatest ruler of the Safavid dynasty; transformed Isfahan into one of the world's most beautiful cities.",
    birthdayMonth: 1,
    birthdayDay: 27,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 63,
    name: "Shah Jahan",
    slug: "shah-jahan",
    birthday: "January 5, 1592 AD",
    lifespan: "1592\u20131666 AD",
    category: "Leader/Builder",
    achievements: "Mughal Emperor whose reign was the golden age of Mughal architecture; commissioned the Taj Mahal.",
    birthdayMonth: 1,
    birthdayDay: 5,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 64,
    name: "Aurangzeb",
    slug: "aurangzeb",
    birthday: "November 3, 1618 AD",
    lifespan: "1618\u20131707 AD",
    category: "Leader",
    achievements: "Expanded the Mughal Empire to its greatest territorial extent; compiled the *Fatawa-e-Alamgiri* legal code.",
    birthdayMonth: 11,
    birthdayDay: 3,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 65,
    name: "Tipu Sultan",
    slug: "tipu-sultan",
    birthday: "November 20, 1750 AD",
    lifespan: "1750\u20131799 AD",
    category: "Leader/Warrior",
    achievements: "\"Tiger of Mysore\"; innovated the use of iron-cased rocket artillery against British colonial forces.",
    birthdayMonth: 11,
    birthdayDay: 20,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 66,
    name: "Abu Hanifa",
    slug: "abu-hanifa",
    birthday: "Exact date unknown, 699 AD",
    lifespan: "699\u2013767 AD",
    category: "Scholar",
    achievements: "Founder of the Hanafi school of Islamic jurisprudence, the most widely followed school in the world.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 67,
    name: "Malik ibn Anas",
    slug: "malik-ibn-anas",
    birthday: "Exact date unknown, c. 711 AD",
    lifespan: "711\u2013795 AD",
    category: "Scholar",
    achievements: "Founder of the Maliki school of jurisprudence and compiler of the *Muwatta*, a foundational legal text.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 68,
    name: "Al-Shafi'i",
    slug: "al-shafi-i",
    birthday: "August 767 AD (Exact day unknown)",
    lifespan: "767\u2013820 AD",
    category: "Scholar",
    achievements: "Architect of Islamic jurisprudence principles (*Usul al-Fiqh*) and founder of the Shafi'i school.",
    birthdayMonth: 8,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 69,
    name: "Ahmad ibn Hanbal",
    slug: "ahmad-ibn-hanbal",
    birthday: "November 780 AD (Exact day unknown)",
    lifespan: "780\u2013855 AD",
    category: "Scholar",
    achievements: "Foremost traditionalist theologian; founder of the Hanbali school of jurisprudence.",
    birthdayMonth: 11,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 70,
    name: "Imam Bukhari",
    slug: "imam-bukhari",
    birthday: "July 21, 810 AD",
    lifespan: "810\u2013870 AD",
    category: "Scholar",
    achievements: "Compiled *Sahih al-Bukhari*, universally regarded by Sunni Muslims as the most authentic collection of Hadith.",
    birthdayMonth: 7,
    birthdayDay: 21,
    hasSpecificBirthday: true,
    displayCategory: "Scholar",
  },
  {
    id: 71,
    name: "Imam Muslim",
    slug: "imam-muslim",
    birthday: "Exact date unknown, c. 815 AD",
    lifespan: "815\u2013875 AD",
    category: "Scholar",
    achievements: "Compiled *Sahih Muslim*, the second most highly respected Sunni Hadith collection.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 72,
    name: "Fatima al-Fihri",
    slug: "fatima-al-fihri",
    birthday: "Exact date unknown, c. 800 AD",
    lifespan: "800\u2013880 AD",
    category: "Visionary/Founder",
    achievements: "Founded the University of al-Qarawiyyin in Morocco, the oldest continually operating university in the world.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Visionary",
  },
  {
    id: 73,
    name: "Shajar al-Durr",
    slug: "shajar-al-durr",
    birthday: "Exact date unknown",
    lifespan: "d. 1257 AD",
    category: "Leader",
    achievements: "Crucial female ruler of Egypt who played a vital role in defeating the Seventh Crusade.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 74,
    name: "Queen Amina of Zazzau",
    slug: "queen-amina-of-zazzau",
    birthday: "Exact date unknown, c. 1533 AD",
    lifespan: "1533\u20131610 AD",
    category: "Leader/Warrior",
    achievements: "Legendary Hausa warrior queen who expanded the territory of the Zazzau kingdom in present-day Nigeria.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 75,
    name: "Razia Sultana",
    slug: "razia-sultana",
    birthday: "Exact date unknown, c. 1205 AD",
    lifespan: "1205\u20131240 AD",
    category: "Leader",
    achievements: "The first and only female ruler of the Delhi Sultanate in the Indian subcontinent.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Leader",
  },
  {
    id: 76,
    name: "Usman dan Fodio",
    slug: "usman-dan-fodio",
    birthday: "December 15, 1754 AD",
    lifespan: "1754\u20131817 AD",
    category: "Scholar/Leader",
    achievements: "Islamic scholar and founder of the Sokoto Caliphate, profoundly influencing West African history.",
    birthdayMonth: 12,
    birthdayDay: 15,
    hasSpecificBirthday: true,
    displayCategory: "Scholar",
  },
  {
    id: 77,
    name: "Omar Mukhtar",
    slug: "omar-mukhtar",
    birthday: "August 20, 1858 AD",
    lifespan: "1858\u20131931 AD",
    category: "Warrior",
    achievements: "\"Lion of the Desert\"; led the native resistance against Italian colonization of Libya for decades.",
    birthdayMonth: 8,
    birthdayDay: 20,
    hasSpecificBirthday: true,
    displayCategory: "Warrior",
  },
  {
    id: 78,
    name: "Emir Abdelkader",
    slug: "emir-abdelkader",
    birthday: "September 6, 1808 AD",
    lifespan: "1808\u20131883 AD",
    category: "Leader/Scholar",
    achievements: "Led the Algerian resistance against the French invasion; highly respected globally for his human rights principles.",
    birthdayMonth: 9,
    birthdayDay: 6,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 79,
    name: "Imam Shamil",
    slug: "imam-shamil",
    birthday: "June 26, 1797 AD",
    lifespan: "1797\u20131871 AD",
    category: "Leader/Warrior",
    achievements: "Political and religious leader of the Muslim tribes of the Northern Caucasus against the Russian Empire.",
    birthdayMonth: 6,
    birthdayDay: 26,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 80,
    name: "Jamal al-Din al-Afghani",
    slug: "jamal-al-din-al-afghani",
    birthday: "Exact date unknown, 1838 AD",
    lifespan: "1838\u20131897 AD",
    category: "Scholar/Activist",
    achievements: "Political activist and foundational thinker of Islamic Modernism and Pan-Islamism in the 19th century.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 81,
    name: "Muhammad Abduh",
    slug: "muhammad-abduh",
    birthday: "Exact date unknown, 1849 AD",
    lifespan: "1849\u20131905 AD",
    category: "Scholar",
    achievements: "Grand Mufti of Egypt; key founding figure of Islamic Modernism seeking to harmonize faith with modern reason.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scholar",
  },
  {
    id: 82,
    name: "Shah Waliullah Dehlawi",
    slug: "shah-waliullah-dehlawi",
    birthday: "February 21, 1703 AD",
    lifespan: "1703\u20131762 AD",
    category: "Scholar/Reformer",
    achievements: "Crucial Islamic reformer in the Indian subcontinent who translated the Quran into Persian.",
    birthdayMonth: 2,
    birthdayDay: 21,
    hasSpecificBirthday: true,
    displayCategory: "Scholar",
  },
  {
    id: 83,
    name: "Muhammad Iqbal",
    slug: "muhammad-iqbal",
    birthday: "November 9, 1877 AD",
    lifespan: "1877\u20131938 AD",
    category: "Poet/Philosopher",
    achievements: "\"Spiritual Father of Pakistan\"; brilliant poet and philosopher who inspired the Pakistan movement.",
    birthdayMonth: 11,
    birthdayDay: 9,
    hasSpecificBirthday: true,
    displayCategory: "Poet",
  },
  {
    id: 84,
    name: "Muhammad Ali Jinnah",
    slug: "muhammad-ali-jinnah",
    birthday: "December 25, 1876 AD",
    lifespan: "1876\u20131948 AD",
    category: "Statesman/Leader",
    achievements: "Politician and founder of Pakistan, securing an independent state for the Muslims of the subcontinent.",
    birthdayMonth: 12,
    birthdayDay: 25,
    hasSpecificBirthday: true,
    displayCategory: "Statesman",
  },
  {
    id: 85,
    name: "Abdul Ghaffar Khan",
    slug: "abdul-ghaffar-khan",
    birthday: "February 6, 1890 AD",
    lifespan: "1890\u20131988 AD",
    category: "Activist",
    achievements: "\"Frontier Gandhi\"; lifelong pacifist and devout Muslim who led a nonviolent resistance against British rule.",
    birthdayMonth: 2,
    birthdayDay: 6,
    hasSpecificBirthday: true,
    displayCategory: "Activist",
  },
  {
    id: 86,
    name: "Sukarno",
    slug: "sukarno",
    birthday: "June 6, 1901 AD",
    lifespan: "1901\u20131970 AD",
    category: "Leader",
    achievements: "First President of Indonesia, securing the independence of the nation with the largest Muslim population.",
    birthdayMonth: 6,
    birthdayDay: 6,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 87,
    name: "King Abdulaziz",
    slug: "king-abdulaziz",
    birthday: "January 15, 1875 AD",
    lifespan: "1875\u20131953 AD",
    category: "Leader",
    achievements: "Founder of modern Saudi Arabia, uniting the Arabian Peninsula under his leadership.",
    birthdayMonth: 1,
    birthdayDay: 15,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 88,
    name: "Malcolm X",
    slug: "malcolm-x",
    birthday: "May 19, 1925 AD",
    lifespan: "1925\u20131965 AD",
    category: "Activist",
    achievements: "Courageous African American human rights leader and highly influential voice for racial justice.",
    birthdayMonth: 5,
    birthdayDay: 19,
    hasSpecificBirthday: true,
    displayCategory: "Activist",
  },
  {
    id: 89,
    name: "Muhammad Ali",
    slug: "muhammad-ali",
    birthday: "January 17, 1942 AD",
    lifespan: "1942\u20132016 AD",
    category: "Athlete/Activist",
    achievements: "\"The Greatest\" Heavyweight boxing champion; a global icon of civil rights, peace, and anti-war advocacy.",
    birthdayMonth: 1,
    birthdayDay: 17,
    hasSpecificBirthday: true,
    displayCategory: "Athlete",
  },
  {
    id: 90,
    name: "Fazlur Rahman Khan",
    slug: "fazlur-rahman-khan",
    birthday: "April 3, 1929 AD",
    lifespan: "1929\u20131982 AD",
    category: "Architect/Engineer",
    achievements: "\"Einstein of Structural Engineering\"; invented the tubular system that made modern skyscrapers (like the Sears Tower) possible.",
    birthdayMonth: 4,
    birthdayDay: 3,
    hasSpecificBirthday: true,
    displayCategory: "Architect",
  },
  {
    id: 91,
    name: "Abdus Salam",
    slug: "abdus-salam",
    birthday: "January 29, 1926 AD",
    lifespan: "1926\u20131996 AD",
    category: "Scientist",
    achievements: "First Muslim to win a Nobel Prize in Science (Physics, 1979\\) for his work on the electroweak unification theory.",
    birthdayMonth: 1,
    birthdayDay: 29,
    hasSpecificBirthday: true,
    displayCategory: "Scientist",
  },
  {
    id: 92,
    name: "Ahmed Zewail",
    slug: "ahmed-zewail",
    birthday: "February 26, 1946 AD",
    lifespan: "1946\u20132016 AD",
    category: "Scientist",
    achievements: "Nobel laureate in Chemistry (1999); known as the \"Father of Femtochemistry.\"",
    birthdayMonth: 2,
    birthdayDay: 26,
    hasSpecificBirthday: true,
    displayCategory: "Scientist",
  },
  {
    id: 93,
    name: "Naguib Mahfouz",
    slug: "naguib-mahfouz",
    birthday: "December 11, 1911 AD",
    lifespan: "1911\u20132006 AD",
    category: "Writer",
    achievements: "Egyptian author who won the 1988 Nobel Prize in Literature, bringing modern Arabic literature to the global stage.",
    birthdayMonth: 12,
    birthdayDay: 11,
    hasSpecificBirthday: true,
    displayCategory: "Writer",
  },
  {
    id: 94,
    name: "Zaha Hadid",
    slug: "zaha-hadid",
    birthday: "October 31, 1950 AD",
    lifespan: "1950\u20132016 AD",
    category: "Architect",
    achievements: "Renowned architect (\"Queen of the Curve\"); the first woman to win the prestigious Pritzker Architecture Prize.",
    birthdayMonth: 10,
    birthdayDay: 31,
    hasSpecificBirthday: true,
    displayCategory: "Architect",
  },
  {
    id: 95,
    name: "Abdul Sattar Edhi",
    slug: "abdul-sattar-edhi",
    birthday: "January 1, 1928 AD",
    lifespan: "1928\u20132016 AD",
    category: "Philanthropist",
    achievements: "Founded the Edhi Foundation in Pakistan, running the world's largest volunteer ambulance network.",
    birthdayMonth: 1,
    birthdayDay: 1,
    hasSpecificBirthday: true,
    displayCategory: "Philanthropist",
  },
  {
    id: 96,
    name: "Alija Izetbegovi\u0107",
    slug: "alija-izetbegovi",
    birthday: "August 8, 1925 AD",
    lifespan: "1925\u20132003 AD",
    category: "Leader/Philosopher",
    achievements: "First President of Bosnia and Herzegovina; successfully led his people through a devastating war of independence.",
    birthdayMonth: 8,
    birthdayDay: 8,
    hasSpecificBirthday: true,
    displayCategory: "Leader",
  },
  {
    id: 97,
    name: "Shirin Ebadi",
    slug: "shirin-ebadi",
    birthday: "June 21, 1947 AD",
    lifespan: "1947\u2013Present",
    category: "Activist/Lawyer",
    achievements: "Iranian lawyer and human rights activist; first Muslim woman to receive the Nobel Peace Prize (2003).",
    birthdayMonth: 6,
    birthdayDay: 21,
    hasSpecificBirthday: true,
    displayCategory: "Activist",
  },
  {
    id: 98,
    name: "Malala Yousafzai",
    slug: "malala-yousafzai",
    birthday: "July 12, 1997 AD",
    lifespan: "1997\u2013Present",
    category: "Activist",
    achievements: "Fearless advocate for female education; the youngest-ever Nobel Prize laureate (2014).",
    birthdayMonth: 7,
    birthdayDay: 12,
    hasSpecificBirthday: true,
    displayCategory: "Activist",
  },
  {
    id: 99,
    name: "Muhammad Yunus",
    slug: "muhammad-yunus",
    birthday: "June 28, 1940 AD",
    lifespan: "1940\u2013Present",
    category: "Economist",
    achievements: "Nobel Peace Prize laureate (2006) who pioneered microcredit and microfinance, lifting millions out of poverty.",
    birthdayMonth: 6,
    birthdayDay: 28,
    hasSpecificBirthday: true,
    displayCategory: "Economist",
  },
  {
    id: 100,
    name: "Mariam al-Astrulabi",
    slug: "mariam-al-astrulabi",
    birthday: "Exact date unknown, 10th Century",
    lifespan: "10th Century",
    category: "Scientist",
    achievements: "Innovative female astronomer in Syria; renowned for her intricate work developing astrolabes.",
    birthdayMonth: null,
    birthdayDay: null,
    hasSpecificBirthday: false,
    displayCategory: "Scientist",
  }
];

var FIGURE_TRANSLATIONS = {
  1: {ar_name: 'محمد (صلى الله عليه وسلم)', ar_achievements: 'مؤسس الإسلام؛ وحد شبه الجزيرة العربية وأرسى أسس الإمبراطورية الإسلامية.', ur_name: 'محمد (صلی اللہ علیہ وسلم)', ur_achievements: 'اسلام کے بانی؛ جزیرہ نما عرب کو متحد کیا اور اسلامی سلطنت کی بنیاد رکھی۔'},
  2: {ar_name: 'أبو بكر الصديق', ar_achievements: 'أول الخلفاء الراشدين؛ قاد حروب الردة بنجاح، وحافظ على الدولة الإسلامية الناشئة.', ur_name: 'ابو بکر صدیق', ur_achievements: 'پہلے خلیفہ راشد؛ فتنہ ارتداد کی جنگوں میں کامیابی حاصل کی اور نوزائیدہ اسلامی ریاست کو محفوظ رکھا۔'},
  3: {ar_name: 'عمر بن الخطاب', ar_achievements: 'الخليفة الثاني؛ وسع الإمبراطورية بشكل كبير وأسس أنظمتها الإدارية والقضائية.', ur_name: 'عمر بن خطاب', ur_achievements: 'دوسرے خلیفہ؛ اسلامی سلطنت کو نمایاں وسعت دی اور اس کے انتظامی اور عدالتی نظام قائم کیے۔'},
  4: {ar_name: 'عثمان بن عفان', ar_achievements: 'الخليفة الثالث؛ قام بتوحيد وجمع النص الرسمي المكتوب للقرآن الكريم.', ur_name: 'عثمان بن عفان', ur_achievements: 'تیسرے خلیفہ؛ قرآن مجید کے سرکاری تحریری نسخے کو معیاری بنایا اور جمع کیا۔'},
  5: {ar_name: 'علي بن أبي طالب', ar_achievements: 'الخليفة الرابع؛ يُبجل بعمق لمعرفته اللاهوتية العميقة، وفصاحته، وعدله.', ur_name: 'علی بن ابی طالب', ur_achievements: 'چوتھے خلیفہ؛ اپنے گہرے مذہبی علم، فصاحت و بلاغت اور عدل و انصاف کی وجہ سے بے حد محترم مانے جاتے ہیں۔'},
  6: {ar_name: 'خديجة بنت خويلد', ar_achievements: 'تاجرة بارزة وثرية؛ أول من اعتنق الإسلام وداعمة قوية لحركته المبكرة.', ur_name: 'خدیجہ بنت خویلد', ur_achievements: 'ممتاز اور مالدار خاتون تاجر؛ اسلام قبول کرنے والی پہلی شخصیت اور ابتدائی تحریک کی زبردست حامی۔'},
  7: {ar_name: 'عائشة بنت أبي بكر', ar_achievements: 'من أكثر علماء الإسلام المبكر غزارة في الإنتاج؛ روت أكثر من 2000 حديث ساهمت في تشكيل الفقه الإسلامي.', ur_name: 'عائشہ بنت ابی بکر', ur_achievements: 'ابتدائی اسلام کی سب سے نامور عالمات میں سے ایک؛ 2000 سے زائد احادیث روایت کیں جنہوں نے اسلامی فقہ کو تشکیل دیا۔'},
  8: {ar_name: 'خالد بن الوليد', ar_achievements: 'قائد عسكري لم يُهزم قط ويُعرف بـ \"سيف الله المسلول\"؛ كان حاسماً في الفتوحات الإسلامية المبكرة.', ur_name: 'خالد بن ولید', ur_achievements: 'ناقابل شکست عسکری کمانڈر جنہیں \"سیف اللہ\" (اللہ کی تلوار) کہا جاتا ہے؛ ابتدائی اسلامی فتوحات میں کلیدی کردار ادا کیا۔'},
  9: {ar_name: 'طارق بن زياد', ar_achievements: 'قائد أموي قاد الفتح الإسلامي لهسبانيا القوطية (الأندلس).', ur_name: 'طارق بن زیاد', ur_achievements: 'اموی کمانڈر جنہوں نے ہسپانیہ (اندلس) کی اسلامی فتح کی قیادت کی۔'},
  10: {ar_name: 'عبد الرحمن الداخل', ar_achievements: 'مؤسس إمارة قرطبة الأموية، مما أرسى وجوداً إسلامياً دائماً في إسبانيا.', ur_name: 'عبدالرحمٰن الداخل', ur_achievements: 'قرطبہ کی اموی امارت کے بانی، جنہوں نے سپین میں ایک پائیدار اسلامی موجودگی قائم کی۔'},
  11: {ar_name: 'عبد الرحمن الناصر', ar_achievements: 'أعظم خلفاء قرطبة؛ حوّل الأندلس إلى مركز أوروبي للثقافة والعلوم والثروة.', ur_name: 'عبدالرحمٰن الناصر (الثالث)', ur_achievements: 'قرطبہ کے سب سے عظیم خلیفہ؛ اندلس کو ثقافت، سائنس اور دولت کے یورپی مرکز میں تبدیل کیا۔'},
  12: {ar_name: 'هارون الرشيد', ar_achievements: 'خليفة عباسي؛ أسس \"بيت الحكمة\" الأسطوري في بغداد، مما أطلق شرارة العصر الذهبي.', ur_name: 'ہارون الرشید', ur_achievements: 'عباسی خلیفہ؛ بغداد میں افسانوی \"بیت الحکمت\" قائم کیا، جس سے اسلامی سنہری دور کا آغاز ہوا۔'},
  13: {ar_name: 'المأمون', ar_achievements: 'خليفة عباسي رعى بنشاط حركة الترجمة الضخمة للنصوص اليونانية والفارسية.', ur_name: 'المامون', ur_achievements: 'عباسی خلیفہ جنہوں نے یونانی اور فارسی تحریروں کے وسیع ترجمے کی تحریک کی سرپرستی کی۔'},
  14: {ar_name: 'جابر بن حيان', ar_achievements: '\"أبو الكيمياء\"؛ اخترع التقطير والتبلور والعديد من العمليات الكيميائية الأساسية.', ur_name: 'جابر بن حیان', ur_achievements: '\"کیمیا کے بانی\"؛ عمل کشید (Distillation)، قلم کاری (Crystallization) اور کئی بنیادی کیمیائی عمل ایجاد کیے۔'},
  15: {ar_name: 'الخوارزمي', ar_achievements: 'مخترع علم الجبر؛ واسمه هو أصل كلمة \"خوارزمية\". أدخل الأرقام الهندية العربية إلى الغرب.', ur_name: 'الخوارزمی', ur_achievements: 'الجبرا کے موجد؛ ان کے نام سے لفظ \"ایلگورتھم\" (Algorithm) ماخوذ ہے۔ مغربی دنیا کو ہند-عربی ہندسوں سے متعارف کرایا۔'},
  16: {ar_name: 'الكندي', ar_achievements: '\"فيلسوف العرب\"؛ رائد في التشفير وتحليل الشفرات (تحليل التكرار).', ur_name: 'الکندی', ur_achievements: '\"عربوں کے فلسفی\"؛ کرپٹوگرافی اور فریکوئنسی تجزیہ کے علم کے علمبردار۔'},
  17: {ar_name: 'عباس بن فرناس', ar_achievements: 'عالم موسوعي صمم ساعة مائية، وصنع الزجاج، وقام بمحاولة مبكرة للطيران البشري.', ur_name: 'عباس بن فرناس', ur_achievements: 'جامع العلوم شخصیت جنہوں نے پانی کی گھڑی ڈیزائن کی، شیشہ بنایا، اور انسانی اڑان کی ابتدائی کوشش کی۔'},
  18: {ar_name: 'الرازي', ar_achievements: 'طبيب رائد كان أول من ميّز بين الحصبة والجدري؛ رائد في طب الأطفال.', ur_name: 'الرازی', ur_achievements: 'نامور معالج جو خسرہ اور چیچک کے درمیان فرق بتانے والے پہلے شخص تھے؛ علم امراض اطفال (Pediatrics) کے بانی۔'},
  19: {ar_name: 'البتاني', ar_achievements: 'عالم فلك اعتمد كوبرنيكوس وكيبلر على قياساته الدقيقة للسنة الشمسية.', ur_name: 'البتانی', ur_achievements: 'ماہر فلکیات جن کی شمسی سال کی درست پیمائش پر بعد میں کوپرنیکس اور کیپلر نے انحصار کیا۔'},
  20: {ar_name: 'الفارابي', ar_achievements: 'يُعرف بـ \"المعلم الثاني\" (بعد أرسطو)؛ دمج الفلسفة اليونانية مع اللاهوت الإسلامي.', ur_name: 'الفارابی', ur_achievements: '\"معلم ثانی\" (ارسطو کے بعد) کے نام سے مشہور؛ یونانی فلسفے کو اسلامی علم الکلام کے ساتھ ہم آہنگ کیا۔'},
  21: {ar_name: 'الزهراوي', ar_achievements: '\"أبو الجراحة الحديثة\"؛ اخترع العديد من الأدوات الجراحية التي لا تزال مستخدمة حتى اليوم (مثل الملقط).', ur_name: 'الزہراوی', ur_achievements: '\"جدید سرجری کے بانی\"؛ سرجری کے بے شمار آلات ایجاد کیے جو آج بھی استعمال ہوتے ہیں (جیسے فورسیپس)۔'},
  22: {ar_name: 'ابن الهيثم', ar_achievements: '\"أبو البصريات\"؛ أثبت أن الضوء يسير في خطوط مستقيمة إلى العين، مما أرسى أسس المنهج العلمي.', ur_name: 'ابن الہیثم', ur_achievements: '\"علم البصریات کے بانی\"؛ ثابت کیا کہ روشنی سیدھی لکیروں میں آنکھ کے اندر سفر کرتی ہے، جس سے سائنسی طریقہ کار کی بنیاد پڑی۔'},
  23: {ar_name: 'البيروني', ar_achievements: 'عالم موسوعي حسب نصف قطر الأرض بدقة ملحوظة وأسس علم الهنديات الحديث.', ur_name: 'البیرونی', ur_achievements: 'جامع العلوم، جنہوں نے حیرت انگیز درستگی کے ساتھ زمین کے رداس کا حساب لگایا اور جدید علم الہند (Indology) کی بنیاد رکھی۔'},
  24: {ar_name: 'ابن سينا', ar_achievements: 'ألف \"القانون في الطب\"، وهو النص الطبي القياسي في أوروبا والعالم الإسلامي لقرون.', ur_name: 'ابن سینا', ur_achievements: '\"القانون فی الطب\" نامی کتاب لکھی، جو صدیوں تک یورپ اور اسلامی دنیا میں طب کی معیاری کتاب رہی۔'},
  25: {ar_name: 'الفردوسي', ar_achievements: 'مؤلف \"الشاهنامه\" (كتاب الملوك)، أطول قصيدة ملحمية في العالم لمؤلف واحد.', ur_name: 'فردوسی', ur_achievements: '\"شاہنامہ\" کے مصنف، جو کسی ایک مصنف کی لکھی ہوئی دنیا کی طویل ترین رزمیہ نظم ہے۔'},
  26: {ar_name: 'نظام الملك', ar_achievements: 'وزير سلجوقي أسس نظام المدارس النظامية المؤثرة في جميع أنحاء الإمبراطورية.', ur_name: 'نظام الملک طوسی', ur_achievements: 'سلجوقی وزیر جنہوں نے سلطنت بھر میں بااثر \"مدرسہ نظامیہ\" کا نظام قائم کیا۔'},
  27: {ar_name: 'عمر الخيام', ar_achievements: 'مصلح التقويم الجلالي (الأكثر دقة من الغريغوري) ومؤلف \"الرباعيات\".', ur_name: 'عمر خیام', ur_achievements: 'جلالی کیلنڈر (جو گریگورین کیلنڈر سے زیادہ درست ہے) کے مصلح اور \"رباعیات\" کے مصنف۔'},
  28: {ar_name: 'الغزالي', ar_achievements: 'من أبرز علماء اللاهوت في الإسلام؛ نجح في التوفيق بين الإسلام الأرثوذكسي والتصوف.', ur_name: 'امام غزالی', ur_achievements: 'اسلام کے ممتاز ترین مفکرین میں سے ایک؛ اسلامی شریعت اور تصوف کے درمیان کامیابی سے ہم آہنگی پیدا کی۔'},
  29: {ar_name: 'ابن زهر', ar_achievements: 'طبيب رائد أجرى أول عملية شق للقصبة الهوائية وأثبت سبب الإصابة بالجرب.', ur_name: 'ابن زہر', ur_achievements: 'نامور معالج جنہوں نے پہلی بار ٹریکیوٹومی (سانس کی نالی کا آپریشن) کیا اور خارش کی وجہ ثابت کی۔'},
  30: {ar_name: 'الإدريسي', ar_achievements: 'ابتكر \"لوحة روجر\"، إحدى أكثر خرائط العالم في العصور الوسطى تقدماً ودقة.', ur_name: 'الادریسی', ur_achievements: 'قرون وسطیٰ کے دنیا کے جدید ترین اور درست نقشوں میں سے ایک \"کتاب الرجار\" (Tabula Rogeriana) تخلیق کیا۔'},
  31: {ar_name: 'نور الدين زنكي', ar_achievements: 'قائد نجح في توحيد القوات الإسلامية في سوريا ضد الصليبيين، مما مهد الطريق لصلاح الدين.', ur_name: 'نور الدین زنگی', ur_achievements: 'وہ رہنما جنہوں نے صلیبیوں کے خلاف شام میں مسلم افواج کو کامیابی سے متحد کیا، جس نے صلاح الدین کے لیے راہ ہموار کی۔'},
  32: {ar_name: 'ابن رشد', ar_achievements: 'فيلسوف أثرت شروحاته لأرسطو بشكل كبير على عصر النهضة الأوروبي.', ur_name: 'ابن رشد', ur_achievements: 'وہ فلسفی جن کی ارسطو پر لکھی گئی تشریحات نے یورپی نشاۃ الثانیہ کو گہرا متاثر کیا۔'},
  33: {ar_name: 'صلاح الدين الأيوبي', ar_achievements: 'استعاد القدس من الصليبيين؛ يحظى باحترام عالمي لفروسيته وعبقريته العسكرية.', ur_name: 'صلاح الدین ایوبی', ur_achievements: 'صلیبیوں سے یروشلم واپس لیا؛ اپنی شرافت اور فوجی ذہانت کی وجہ سے عالمی سطح پر محترم مانے جاتے ہیں۔'},
  34: {ar_name: 'فريد الدين العطار', ar_achievements: 'مؤلف \"منطق الطير\"، وهي تحفة من الأدب الصوفي الفارسي.', ur_name: 'فرید الدین عطار', ur_achievements: 'فارسی صوفی ادب کے شاہکار \"منطق الطیر\" کے مصنف۔'},
  35: {ar_name: 'فخر الدين الرازي', ar_achievements: 'موسوعي كتب أعمالاً مكثفة في اللاهوت والفلسفة، وتفسيراً ضخماً للقرآن.', ur_name: 'فخر الدین رازی', ur_achievements: 'جامع العلوم، جنہوں نے علم الکلام، فلسفہ، اور قرآن کی ایک ضخیم تفسیر (تفسیر کبیر) پر وسیع کام لکھا۔'},
  36: {ar_name: 'محيي الدين بن عربي', ar_achievements: 'متصوف وفيلسوف صوفي شديد التأثير، يُشار إليه غالباً بـ \"الشيخ الأكبر\".', ur_name: 'محی الدین ابن عربی', ur_achievements: 'انتہائی بااثر صوفی بزرگ اور فلسفی، جنہیں اکثر \"الشیخ الاکبر\" (سب سے بڑا استاد) کہا جاتا ہے۔'},
  37: {ar_name: 'نصير الدين الطوسي', ar_achievements: 'عالم فلك ورياضيات ابتكر \"مزدوجة الطوسي\" التي استخدمها كوبرنيكوس لاحقاً.', ur_name: 'نصیر الدین طوسی', ur_achievements: 'ماہر فلکیات اور ریاضی دان جنہوں نے \"طوسی جوڑے\" (Tusi couple) ایجاد کیے، جنہیں بعد میں کوپرنیکس نے استعمال کیا۔'},
  38: {ar_name: 'سعدي الشيرازي', ar_achievements: 'شاعر فارسي عُرف عالمياً بأعماله \"بوستان\" و\"كلستان\"، مع التركيز على الفكر الاجتماعي والأخلاقي.', ur_name: 'شیخ سعدی شیرازی', ur_achievements: 'فارسی شاعر جو سماجی اور اخلاقی افکار پر مبنی اپنی تصانیف \"گلستان\" اور \"بوستان\" کی وجہ سے دنیا بھر میں مشہور ہیں۔'},
  39: {ar_name: 'جلال الدين الرومي', ar_achievements: 'مؤلف \"المثنوي\"؛ لا يزال شعره العميق عن الحب الإلهي يحظى بشعبية عالمية حتى اليوم.', ur_name: 'جلال الدین رومی', ur_achievements: '\"مثنوی\" کے مصنف؛ عشق الٰہی پر ان کی گہری شاعری آج بھی عالمی سطح پر مقبول ہے۔'},
  40: {ar_name: 'ابن النفيس', ar_achievements: 'طبيب كان أول من وصف الدورة الدموية الصغرى بدقة، قبل قرون من ويليام هارفي.', ur_name: 'ابن النفیس', ur_achievements: 'وہ معالج جس نے ولیم ہاروی سے صدیوں پہلے سب سے پہلے پھیپھڑوں کی خون کی گردش کو درست طریقے سے بیان کیا۔'},
  41: {ar_name: 'الجزري', ar_achievements: 'ألف \"الجامع بين العلم والعمل النافع في صناعة الحيل\"؛ اخترع العمود المرفقي.', ur_name: 'الجزری', ur_achievements: 'مکینیکل ڈیوائسز پر مشہور کتاب کے مصنف؛ کرینک شافٹ (crankshaft) ایجاد کیا۔'},
  42: {ar_name: 'الظاهر بيبرس', ar_achievements: 'سلطان مملوكي هزم جيش المغول الذي كان يبدو لا يُقهر في معركة عين جالوت.', ur_name: 'رکن الدین بیبرس', ur_achievements: 'مملوک سلطان جنہوں نے جنگِ عین جالوت میں ناقابل شکست سمجھی جانے والی منگول فوج کو شکست دی۔'},
  43: {ar_name: 'سيف الدين قطز', ar_achievements: 'سلطان مصر المملوكي الذي شارك في قيادة النصر الحاسم ضد المغول في عين جالوت.', ur_name: 'سیف الدین قطز', ur_achievements: 'مصر کے مملوک سلطان جنہوں نے عین جالوت میں منگولوں کے خلاف فیصلہ کن فتح کی مشترکہ قیادت کی۔'},
  44: {ar_name: 'يونس إمره', ar_achievements: 'رائد الشعر التركي؛ أثرت أبياته بعمق على ثقافة الأناضول.', ur_name: 'یونس امرہ', ur_achievements: 'ترکی شاعری کے علمبردار؛ ان کے اشعار نے اناطولیہ کی ثقافت کو گہرا متاثر کیا۔'},
  45: {ar_name: 'عثمان الأول', ar_achievements: 'مؤسس الإمبراطورية العثمانية، التي أصبحت قوة عالمية كبرى لستة قرون.', ur_name: 'عثمان اول', ur_achievements: 'سلطنت عثمانیہ کے بانی، جو بعد میں چھ صدیوں تک ایک بڑی عالمی طاقت بنی رہی۔'},
  46: {ar_name: 'مانسا موسى', ar_achievements: 'إمبراطور مالي؛ طوّر تمبكتو كمركز للتعليم؛ يُشار إليه غالباً كأغنى شخص في التاريخ.', ur_name: 'مانسا موسیٰ', ur_achievements: 'مالی کے شہنشاہ؛ ٹمبکٹو کو علم کا مرکز بنایا؛ اکثر تاریخ کے امیر ترین شخص کے طور پر جانے جاتے ہیں۔'},
  47: {ar_name: 'ابن بطوطة', ar_achievements: 'سافر أبعد من أي مستكشف في العصور الوسطى - أكثر من 75,000 ميل عبر إفريقيا وآسيا وأوروبا.', ur_name: 'ابن بطوطہ', ur_achievements: 'قرون وسطیٰ کے کسی بھی سیاح سے زیادہ طویل سفر کیا— افریقہ، ایشیا اور یورپ بھر میں 75,000 میل سے زیادہ۔'},
  48: {ar_name: 'ابن خلدون', ar_achievements: 'ألف \"المقدمة\"؛ أسس فعلياً تخصصات علم الاجتماع الحديث والتأريخ.', ur_name: 'ابن خلدون', ur_achievements: '\"مقدمہ\" کے مصنف؛ مؤثر طریقے سے جدید عمرانیات (sociology) اور تاریخ نگاری کی بنیاد رکھی۔'},
  49: {ar_name: 'حافظ الشيرازي', ar_achievements: 'من أشهر الشعراء الفرس، ويُعد \"ديوانه\" قمة في الشعر الغنائي.', ur_name: 'حافظ شیرازی', ur_achievements: 'مشہور ترین فارسی شعراء میں سے ایک، جن کا \"دیوان\" غزل گوئی کی معراج سمجھا جاتا ہے۔'},
  50: {ar_name: 'تيمورلنك', ar_achievements: 'أسس الإمبراطورية التيمورية الضخمة؛ كان تكتيكياً عسكرياً عبقرياً، وإن كان قاسياً.', ur_name: 'امیر تیمور (تیمور لنگ)', ur_achievements: 'وسیع تیموری سلطنت کے بانی؛ ایک ذہین، اگرچہ بے رحم، عسکری حکمت عملی کے ماہر۔'},
  51: {ar_name: 'تشينغ خه (محمود شمس الدين)', ar_achievements: 'أميرال من سلالة مينغ قاد أساطيل كنوز ضخمة عبر المحيط الهندي إلى إفريقيا والجزيرة العربية.', ur_name: 'ژینگ ہی (Zheng He)', ur_achievements: 'منگ خاندان کے مسلمان ایڈمرل جنہوں نے بحر ہند سے افریقہ اور عرب تک بڑے بحری بیڑوں کی قیادت کی۔'},
  52: {ar_name: 'أولوغ بيك', ar_achievements: 'حاكم تيموري وعالم فلك لامع بنى مرصداً ضخماً في سمرقند.', ur_name: 'الغ بیگ', ur_achievements: 'تیموری حکمران اور شاندار ماہر فلکیات جنہوں نے سمرقند میں ایک عظیم رصد گاہ تعمیر کی۔'},
  53: {ar_name: 'محمد الفاتح', ar_achievements: 'سلطان عثماني فتح القسطنطينية عام 1453، منهياً الإمبراطورية البيزنطية.', ur_name: 'سلطان محمد فاتح', ur_achievements: 'عثمانی سلطان جنہوں نے 1453ء میں قسطنطنیہ فتح کر کے بازنطینی سلطنت کا خاتمہ کیا۔'},
  54: {ar_name: 'بيري ريس', ar_achievements: 'رسام خرائط عثماني تُعد خريطته لعام 1513 من أقدم الخرائط الباقية التي تُظهر الأمريكتين.', ur_name: 'پیری رئیس', ur_achievements: 'عثمانی نقشہ نگار جن کا 1513 کا نقشہ براعظم امریکہ کو دکھانے والے قدیم ترین نقشوں میں سے ایک ہے۔'},
  55: {ar_name: 'ظهير الدين بابر', ar_achievements: 'فاتح من آسيا الوسطى أسس إمبراطورية المغول (مغول الهند) شديدة الثراء في شبه القارة الهندية.', ur_name: 'ظہیر الدین بابر', ur_achievements: 'وسطی ایشیا کے فاتح جنہوں نے برصغیر پاک و ہند میں بے پناہ امیر مغلیہ سلطنت کی بنیاد رکھی۔'},
  56: {ar_name: 'إسماعيل الأول', ar_achievements: 'مؤسس الإمبراطورية الصفوية، وجعل المذهب الشيعي الاثني عشري الدين الرسمي لإيران.', ur_name: 'اسماعیل صفوی (اول)', ur_achievements: 'صفوی سلطنت کے بانی، جنہوں نے اثنا عشری شیعہ عقیدے کو ایران کا سرکاری مذہب بنایا۔'},
  57: {ar_name: 'سليم الأول', ar_achievements: 'وسع الإمبراطورية العثمانية بشكل كبير، وقهر سلطنة المماليك في مصر والمدن المقدسة.', ur_name: 'سلیم اول', ur_achievements: 'سلطنت عثمانیہ کو نمایاں وسعت دی، مصر کی مملوک سلطنت اور مقدس شہروں کو فتح کیا۔'},
  58: {ar_name: 'سليمان القانوني', ar_achievements: 'ترأس ذروة القوة العسكرية والسياسية والاقتصادية العثمانية؛ أصلح القوانين الإسلامية.', ur_name: 'سلیمان اعظم (سلیمان قانونی)', ur_achievements: 'عثمانی فوجی، سیاسی اور اقتصادی طاقت کے عروج پر حکومت کی؛ اسلامی قوانین میں اہم ترامیم کیں۔'},
  59: {ar_name: 'خير الدين بربروسا', ar_achievements: 'قرصان وأميرال عثماني أسطوري أمّن الهيمنة البحرية العثمانية في البحر الأبيض المتوسط.', ur_name: 'خیر الدین باربروسا', ur_achievements: 'افسانوی عثمانی ایڈمرل جس نے بحیرہ روم میں عثمانی بحری بالادستی کو یقینی بنایا۔'},
  60: {ar_name: 'معمار سنان', ar_achievements: 'كبير المعماريين العثمانيين الذي صمم أكثر من 300 مبنى، بما في ذلك مسجد السليمانية المذهل.', ur_name: 'معمار سنان', ur_achievements: 'سلطنت عثمانیہ کے چیف آرکیٹیکٹ جنہوں نے شاندار جامع سلیمانیہ سمیت 300 سے زیادہ عمارتیں ڈیزائن کیں۔'},
  61: {ar_name: 'جلال الدين أكبر', ar_achievements: 'إمبراطور مغولي وسع الإمبراطورية بشكل كبير وأسس ثقافة التعددية والتسامح.', ur_name: 'جلال الدین اکبر', ur_achievements: 'مغل شہنشاہ جس نے سلطنت کو وسیع کیا اور تکثیریت اور رواداری کی ثقافت کو فروغ دیا۔'},
  62: {ar_name: 'الشاه عباس الأول', ar_achievements: 'أعظم حكام السلالة الصفوية؛ حوّل أصفهان إلى واحدة من أجمل مدن العالم.', ur_name: 'شاہ عباس اول', ur_achievements: 'صفوی خاندان کا عظیم ترین حکمران؛ اصفہان کو دنیا کے خوبصورت ترین شہروں میں سے ایک میں تبدیل کیا۔'},
  63: {ar_name: 'شاه جهان', ar_achievements: 'إمبراطور مغولي كان عهده العصر الذهبي للعمارة المغولية؛ أمر ببناء تاج محل.', ur_name: 'شاہ جہاں', ur_achievements: 'مغل شہنشاہ جس کا دور مغل فن تعمیر کا سنہری دور تھا؛ تاج محل کی تعمیر کا حکم دیا۔'},
  64: {ar_name: 'أورنكزيب', ar_achievements: 'وسع إمبراطورية المغول إلى أقصى امتداد إقليمي لها; قام بتجميع قانون \"الفتاوى العالمكيرية\".', ur_name: 'اورنگزیب عالمگیر', ur_achievements: 'مغلیہ سلطنت کو اس کی وسیع ترین علاقائی حدود تک پھیلایا؛ \"فتاویٰ عالمگیری\" نامی قانونی ضابطہ مرتب کرایا۔'},
  65: {ar_name: 'تيبو سلطان', ar_achievements: '\"نمر ميسور\"؛ ابتكر استخدام صواريخ المدفعية المغلفة بالحديد ضد القوات الاستعمارية البريطانية.', ur_name: 'ٹیپو سلطان', ur_achievements: '\"شیرِ میسور\"؛ برطانوی نوآبادیاتی افواج کے خلاف لوہے کی خول والی راکٹ آرٹلری کے استعمال کے علمبردار۔'},
  66: {ar_name: 'أبو حنيفة النعمان', ar_achievements: 'مؤسس المذهب الحنفي في الفقه الإسلامي، وهو المذهب الأكثر اتباعاً في العالم.', ur_name: 'امام ابو حنیفہ', ur_achievements: 'فقہ اسلامی کے حنفی مکتبہ فکر کے بانی، جو دنیا میں سب سے زیادہ پیروی کیا جانے والا فقہی مسلک ہے۔'},
  67: {ar_name: 'مالك بن أنس', ar_achievements: 'مؤسس المذهب المالكي في الفقه وجامع \"الموطأ\"، وهو نص قانوني تأسيسي.', ur_name: 'امام مالک بن انس', ur_achievements: 'فقہ مالکی کے بانی اور \"الموطأ\" (بنیادی قانونی و حدیثی متن) کے مرتب۔'},
  68: {ar_name: 'محمد بن إدريس الشافعي', ar_achievements: 'مهندس أصول الفقه الإسلامي ومؤسس المذهب الشافعي.', ur_name: 'امام شافعی', ur_achievements: 'اسلامی اصول فقہ کے معمار اور شافعی مکتبہ فکر کے بانی۔'},
  69: {ar_name: 'أحمد بن حنبل', ar_achievements: 'أبرز علماء اللاهوت التقليديين؛ مؤسس المذهب الحنبلي في الفقه.', ur_name: 'امام احمد بن حنبل', ur_achievements: 'نامور روایتی عالم دین؛ فقہ حنبلی کے بانی۔'},
  70: {ar_name: 'الإمام البخاري', ar_achievements: 'جمع \"صحيح البخاري\"، والذي يعتبره المسلمون السنّة عالمياً أصح كتاب لجمع الحديث.', ur_name: 'امام بخاری', ur_achievements: '\"صحیح بخاری\" مرتب کی، جسے سنی مسلمانوں کی جانب سے حدیث کی سب سے مستند کتاب مانا جاتا ہے۔'},
  71: {ar_name: 'الإمام مسلم', ar_achievements: 'جمع \"صحيح مسلم\"، وهو ثاني أكثر كتب الحديث السنية احتراماً.', ur_name: 'امام مسلم', ur_achievements: '\"صحیح مسلم\" مرتب کی، جو دوسری سب سے زیادہ قابل احترام سنی حدیث کی کتاب ہے۔'},
  72: {ar_name: 'فاطمة الفهرية', ar_achievements: 'أسست جامعة القرويين في المغرب، وهي أقدم جامعة تعمل باستمرار في العالم.', ur_name: 'فاطمہ الفہری', ur_achievements: 'مراکش میں جامعہ قرویین کی بنیاد رکھی، جو دنیا کی قدیم ترین مسلسل کام کرنے والی یونیورسٹی ہے۔'},
  73: {ar_name: 'شجرة الدر', ar_achievements: 'حاكمة مصرية حاسمة لعبت دوراً حيوياً في هزيمة الحملة الصليبية السابعة.', ur_name: 'شجر الدر', ur_achievements: 'مصر کی اہم خاتون حکمران جنہوں نے ساتویں صلیبی جنگ کو شکست دینے میں اہم کردار ادا کیا۔'},
  74: {ar_name: 'الملكة أمينة (زازاو)', ar_achievements: 'ملكة محاربة أسطورية من الهوسا وسعت أراضي مملكة زازاو في نيجيريا الحالية.', ur_name: 'ملکہ امینہ (زازاؤ)', ur_achievements: 'ہوسا قبیلے کی افسانوی جنگجو ملکہ جس نے موجودہ نائیجیریا میں زازاؤ کی سلطنت کو وسعت دی۔'},
  75: {ar_name: 'رضية سلطانة', ar_achievements: 'الحاكمة الأولى والوحيدة لسلطنة دلهي في شبه القارة الهندية.', ur_name: 'رضیہ سلطانہ', ur_achievements: 'برصغیر میں دہلی سلطنت کی پہلی اور واحد خاتون حکمران۔'},
  76: {ar_name: 'عثمان دان فوديو', ar_achievements: 'عالم إسلامي ومؤسس خلافة صكتو، أثر بعمق على تاريخ غرب إفريقيا.', ur_name: 'عثمان دان فودیو', ur_achievements: 'اسلامی اسکالر اور خلافت سوکوٹو کے بانی، جنہوں نے مغربی افریقہ کی تاریخ پر گہرا اثر ڈالا۔'},
  77: {ar_name: 'عمر المختار', ar_achievements: '\"أسد الصحراء\"؛ قاد المقاومة الوطنية ضد الاستعمار الإيطالي لليبيا لعقود.', ur_name: 'عمر مختار', ur_achievements: '\"صحرا کا شیر\"؛ کئی دہائیوں تک لیبیا پر اطالوی قبضے کے خلاف مقامی مزاحمت کی قیادت کی۔'},
  78: {ar_name: 'الأمير عبد القادر الجزائري', ar_achievements: 'قاد المقاومة الجزائرية ضد الغزو الفرنسي؛ يحظى باحترام عالمي لمبادئه في حقوق الإنسان.', ur_name: 'امیر عبدالقادر الجزائری', ur_achievements: 'فرانسیسی حملے کے خلاف الجزائر کی مزاحمت کی قیادت کی؛ انسانی حقوق کے اصولوں کے حوالے سے عالمی سطح پر قابل احترام ہیں۔'},
  79: {ar_name: 'الإمام شامل', ar_achievements: 'القائد السياسي والديني للقبائل المسلمة في شمال القوقاز ضد الإمبراطورية الروسية.', ur_name: 'امام شامل', ur_achievements: 'روسی سلطنت کے خلاف شمالی قفقاز کے مسلم قبائل کے سیاسی اور مذہبی رہنما۔'},
  80: {ar_name: 'جمال الدين الأفغاني', ar_achievements: 'ناشط سياسي ومفكر تأسيسي للحداثة الإسلامية والوحدة الإسلامية في القرن التاسع عشر.', ur_name: 'جمال الدین افغانی', ur_achievements: 'انیسویں صدی میں اسلامی جدیدیت اور پین اسلامزم کے بنیادی مفکر اور سیاسی کارکن۔'},
  81: {ar_name: 'محمد عبده', ar_achievements: 'مفتي الديار المصرية؛ شخصية مؤسسة رئيسية للحداثة الإسلامية التي تسعى للتوفيق بين الإيمان والعقل الحديث.', ur_name: 'محمد عبدہ', ur_achievements: 'مصر کے مفتی اعظم؛ اسلامی جدیدیت کے کلیدی بانی جو جدید عقل کے ساتھ ایمان کو ہم آہنگ کرنے کے خواہاں تھے۔'},
  82: {ar_name: 'شاه ولي الله الدهلوي', ar_achievements: 'مصلح إسلامي حاسم في شبه القارة الهندية ترجم القرآن إلى الفارسية.', ur_name: 'شاہ ولی اللہ دہلوی', ur_achievements: 'برصغیر کے اہم اسلامی مصلح جنہوں نے قرآن کا فارسی میں ترجمہ کیا۔'},
  83: {ar_name: 'محمد إقبال', ar_achievements: '\"الأب الروحي لباكستان\"؛ شاعر وفيلسوف لامع ألهم حركة باكستان.', ur_name: 'علامہ محمد اقبال', ur_achievements: '\"مفکر پاکستان\"؛ شاندار شاعر اور فلسفی جنہوں نے تحریک پاکستان کو فکری بنیاد فراہم کی۔'},
  84: {ar_name: 'محمد علي جناح', ar_achievements: 'سياسي ومؤسس باكستان، أمن دولة مستقلة لمسلمي شبه القارة الهندية.', ur_name: 'قائد اعظم محمد علی جناح', ur_achievements: 'پاکستان کے بانی اور سیاستدان، جنہوں نے برصغیر کے مسلمانوں کے لیے ایک آزاد ریاست حاصل کی۔'},
  85: {ar_name: 'عبد الغفار خان', ar_achievements: '\"غاندي الحدود\"؛ مسالم طوال حياته ومسلم متدين قاد مقاومة سلمية ضد الحكم البريطاني.', ur_name: 'عبدالغفار خان (باچا خان)', ur_achievements: '\"سرحدی گاندھی\"؛ تاحیات امن پسند مسلم رہنما جنہوں نے برطانوی راج کے خلاف عدم تشدد کی مزاحمت کی۔'},
  86: {ar_name: 'سوكارنو', ar_achievements: 'أول رئيس لإندونيسيا، حيث أمن استقلال الدولة التي تضم أكبر عدد من السكان المسلمين.', ur_name: 'سوکارنو', ur_achievements: 'انڈونیشیا کے پہلے صدر، جنہوں نے سب سے بڑی مسلم آبادی والے ملک کی آزادی کو یقینی بنایا۔'},
  87: {ar_name: 'الملك عبد العزيز آل سعود', ar_achievements: 'مؤسس المملكة العربية السعودية الحديثة، ووحد شبه الجزيرة العربية تحت قيادته.', ur_name: 'شاہ عبدالعزیز آل سعود', ur_achievements: 'جدید سعودی عرب کے بانی، جنہوں نے جزیرہ نما عرب کو اپنی قیادت میں متحد کیا۔'},
  88: {ar_name: 'مالكوم إكس', ar_achievements: 'زعيم حقوق إنسان أمريكي من أصل أفريقي شجاع وصوت مؤثر للغاية للعدالة العرقية.', ur_name: 'میلکم ایکس (Malcolm X)', ur_achievements: 'جرات مند افریقی نژاد امریکی انسانی حقوق کے رہنما اور نسلی انصاف کے لیے انتہائی بااثر آواز۔'},
  89: {ar_name: 'محمد علي كلاي', ar_achievements: 'بطل الملاكمة للوزن الثقيل \"الأعظم\"؛ أيقونة عالمية للحقوق المدنية والسلام ومعارضة الحرب.', ur_name: 'محمد علی کلے', ur_achievements: 'ہیوی ویٹ باکسنگ چیمپیئن؛ شہری حقوق، امن اور جنگ مخالف مہمات کے عالمی آئیکن۔'},
  90: {ar_name: 'فضل الرحمن خان', ar_achievements: '\"أينشتاين الهندسة الإنشائية\"؛ اخترع النظام الأنبوبي الذي جعل ناطحات السحاب الحديثة (مثل برج سيرز) ممكنة.', ur_name: 'فضل الرحمٰن خان', ur_achievements: '\"سٹرکچرل انجینئرنگ کے آئن سٹائن\"؛ ایسا ٹیوب نما نظام وضع کیا جس نے جدید فلک بوس عمارتوں (جیسے سیئرز ٹاور) کو ممکن بنایا۔'},
  91: {ar_name: 'محمد عبد السلام', ar_achievements: 'أول مسلم يفوز بجائزة نوبل في العلوم (الفيزياء، 1979) لعمله في نظرية التوحيد الكهروضعيف.', ur_name: 'ڈاکٹر عبدالسلام', ur_achievements: 'سائنس میں نوبل انعام (فزکس، 1979) جیتنے والے پہلے مسلمان، الیکٹروویک یونیفکیشن تھیوری پر ان کے کام کے لیے۔'},
  92: {ar_name: 'أحمد زويل', ar_achievements: 'الحائز على جائزة نوبل في الكيمياء (1999)؛ يُعرف بـ \"أبو كيمياء الفيمتو\".', ur_name: 'احمد زویل', ur_achievements: 'کیمسٹری میں نوبل انعام یافتہ (1999)؛ \"فیمٹو کیمسٹری کے بانی\" کے طور پر جانے جاتے ہیں۔'},
  93: {ar_name: 'نجيب محفوظ', ar_achievements: 'مؤلف مصري حائز على جائزة نوبل في الأدب لعام 1988، جلب الأدب العربي الحديث إلى المسرح العالمي.', ur_name: 'نجیب محفوظ', ur_achievements: 'مصری مصنف جنہوں نے 1988 کا ادب کا نوبل انعام جیتا، اور جدید عربی ادب کو عالمی سطح پر روشناس کرایا۔'},
  94: {ar_name: 'زها حديد', ar_achievements: 'مهندسة معمارية شهيرة (\"ملكة المنحنيات\")؛ أول امرأة تفوز بجائزة بريتزكر المرموقة للهندسة المعمارية.', ur_name: 'زہا حدید', ur_achievements: 'نامور ماہر تعمیرات (\"ملکہِ منحنی خطوط\")؛ فن تعمیر کا باوقار پرٹزکر (Pritzker) انعام جیتنے والی پہلی خاتون۔'},
  95: {ar_name: 'عبد الستار إيدهي', ar_achievements: 'أسس مؤسسة إيدهي في باكستان، التي تدير أكبر شبكة سيارات إسعاف تطوعية في العالم.', ur_name: 'عبدالستار ایدھی', ur_achievements: 'پاکستان میں ایدھی فاؤنڈیشن قائم کی، جو دنیا کا سب سے بڑا رضاکارانہ ایمبولینس نیٹ ورک چلاتی ہے۔'},
  96: {ar_name: 'علي عزت بيغوفيتش', ar_achievements: 'أول رئيس للبوسنة والهرسك؛ قاد شعبه بنجاح عبر حرب استقلال مدمرة.', ur_name: 'علیجا عزت بیگووچ', ur_achievements: 'بوسنیا اور ہرزیگوینا کے پہلے صدر؛ آزادی کی تباہ کن جنگ میں کامیابی سے اپنے عوام کی قیادت کی۔'},
  97: {ar_name: 'شيرين عبادي', ar_achievements: 'محامية وناشطة في مجال حقوق الإنسان إيرانية؛ أول امرأة مسلمة تحصل على جائزة نوبل للسلام (2003).', ur_name: 'شیریں عبادی', ur_achievements: 'ایرانی وکیل اور انسانی حقوق کی کارکن؛ نوبل امن انعام (2003) حاصل کرنے والی پہلی مسلمان خاتون۔'},
  98: {ar_name: 'ملالا يوسفزاي', ar_achievements: 'مدافعة شجاعة عن تعليم الإناث؛ أصغر حائزة على جائزة نوبل على الإطلاق (2014).', ur_name: 'ملالہ یوسفزئی', ur_achievements: 'لڑکیوں کی تعلیم کے لیے نڈر وکیل؛ نوبل انعام حاصل کرنے والی اب تک کی سب سے کم عمر شخصیت (2014)۔'},
  99: {ar_name: 'محمد يونس', ar_achievements: 'حائز على جائزة نوبل للسلام (2006) رائد في التمويل الأصغر والائتمان الأصغر، انتشل الملايين من براثن الفقر.', ur_name: 'محمد یونس', ur_achievements: 'نوبل امن انعام یافتہ (2006) جنہوں نے مائیکرو کریڈٹ اور مائیکرو فنانس کا آغاز کیا، اور لاکھوں لوگوں کو غربت سے نکالا۔'},
  100: {ar_name: 'مريم الأسطرلابي', ar_achievements: 'عالمة فلك مبتكرة في سوريا؛ اشتهرت بعملها المعقد في تطوير آلات الأسطرلاب.', ur_name: 'مریم اصطرلابی', ur_achievements: 'شام میں ایک اختراعی ماہر فلکیات؛ اسطرلاب تیار کرنے میں اپنے پیچیدہ اور نفیس کام کی وجہ سے مشہور ہیں۔'},
};
/* ─── Figure Translation Helpers ─── */

/**
 * Get figure name in current language.
 * Falls back to English if translation not available.
 */
function getFigureName(figure) {
  var lang = getCurrentLanguage();
  if (lang !== 'en' && FIGURE_TRANSLATIONS[figure.id]) {
    var key = lang + '_name';
    if (FIGURE_TRANSLATIONS[figure.id][key]) {
      return FIGURE_TRANSLATIONS[figure.id][key];
    }
  }
  return figure.name;
}

/**
 * Get figure achievements in current language.
 * Falls back to English if translation not available.
 */
function getFigureAchievements(figure) {
  var lang = getCurrentLanguage();
  if (lang !== 'en' && FIGURE_TRANSLATIONS[figure.id]) {
    var key = lang + '_achievements';
    if (FIGURE_TRANSLATIONS[figure.id][key]) {
      return FIGURE_TRANSLATIONS[figure.id][key];
    }
  }
  return figure.achievements;
}

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 2: I18N — Internationalization
   ═══════════════════════════════════════════════════════════════════════════════ */

var LANGUAGES = {
  en: { code: 'en', name: 'English',    nativeName: 'English', direction: 'ltr', locale: 'en-US' },
  ar: { code: 'ar', name: 'Arabic',     nativeName: '\u0627\u0644\u0639\u0631\u0628\u064A\u0629', direction: 'rtl', locale: 'ar-SA' },
  ur: { code: 'ur', name: 'Urdu',       nativeName: '\u0627\u0631\u062F\u0648', direction: 'rtl', locale: 'ur-PK' },
  ms: { code: 'ms', name: 'Malay',      nativeName: 'Bahasa Melayu', direction: 'ltr', locale: 'ms-MY' },
  fr: { code: 'fr', name: 'French',     nativeName: 'Français',     direction: 'ltr', locale: 'fr-FR' },
  tr: { code: 'tr', name: 'Turkish',    nativeName: 'Türkçe',      direction: 'ltr', locale: 'tr-TR' },
};

var DEFAULT_LANG = 'en';
var RTL_LANGUAGES = new Set(['ar', 'ur']);
var currentLang = null;

var ISLAMIC_HISTORY_DATA = {
  '01-01': [
    {en:{ev:'Independence of Sudan',desc:'Sudan officially gains independence from the UK and Egypt.',year:'1956'},ar:{ev:'استقلال السودان',desc:'يحصل السودان رسميًا على استقلاله من المملكة المتحدة ومصر.',year:'1956'},ur:{ev:'سوڈان کی آزادی',desc:'سوڈان نے باضابطہ طور پر برطانیہ اور مصر سے آزادی حاصل کی۔',year:'1956'}}
  ],
  '01-02': [
    {en:{ev:'Fall of Granada',desc:'The Emirate of Granada, the last Muslim state in Spain, surrenders to the Catholic Monarchs.',year:'1492'},ar:{ev:'سقوط غرناطة',desc:'تستسلم إمارة غرناطة، آخر دولة إسلامية في إسبانيا، للملوك الكاثوليك.',year:'1492'},ur:{ev:'گریناڈا کا سقوط',desc:'گریناڈا کا امارت، جو اسپین کی آخری مسلم ریاست تھی، کیتھولک بادشاہوں کے سامنے سرنڈر کر دی۔',year:'1492'}}
  ],
  '01-03': [
    {en:{ev:'Death of Al-Mu\'tasim',desc:'The eighth Abbasid caliph, known for creating a professional Turkish army, passes away.',year:'842'},ar:{ev:'وفاة المعتصم',desc:'وفاة الخليفة العباسي الثامن، المعروف بإنشاء جيش تركي محترف.',year:'842'},ur:{ev:'المعتصم کی وفات',desc:'آٹھویں عباسی خلیفہ، جو ایک پیشہ ور ترک فوج بنانے کے لیے مشہور تھا، وفات پا گیا۔',year:'842'}}
  ],
  '01-04': [
    {en:{ev:'Birth of Shah Waliullah',desc:'The prominent Islamic scholar and reformer of the Indian subcontinent is born.',year:'1703'},ar:{ev:'ميلاد شاه ولي الله',desc:'مولد العالم الإسلامي والمصلح البارز في شبه القارة الهندية.',year:'1703'},ur:{ev:'شاہ ولی اللہ کی ولادت',desc:'برصغیر کے معروف اسلامی عالم اور مصلح کی پیدائش ہوئی۔',year:'1703'}}
  ],
  '01-05': [
    {en:{ev:'Death of Al-Mu\'tasim',desc:'Death of Abbasid Caliph Al-Mu\'tasim, founder of Samarra.',year:'842'},ar:{ev:'وفاة المعتصم',desc:'وفاة الخليفة العباسي المعتصم، مؤسس سامراء.',year:'842'},ur:{ev:'المعتصم کی وفات',desc:'عباسی خلیفہ المعتصم کی وفات، جو سامراء کا بانی تھا۔',year:'842'}}
  ],
  '01-06': [
    {en:{ev:'Battle of Las Navas de Tolosa',desc:'(Traditional date used in some chronologies) A major turning point in the Reconquista against the Almohads.',year:'1212'},ar:{ev:'معركة لاس نافاس دي تولوسا',desc:'(التاريخ التقليدي المستخدم في بعض التواريخ) نقطة تحول رئيسية في الاسترداد ضد الموحدين.',year:'1212'},ur:{ev:'لاس ناواس دے تولوسہ کی جنگ',desc:'(کچھ تاریخوں میں روایتی تاریخ) الموحّدین کے خلاف ری کونکویستا میں ایک اہم موڑ۔',year:'1212'}}
  ],
  '01-07': [
    {en:{ev:'Birth of Eliezer Ben-Yehuda',desc:'Though not an Islamic event, this day saw the birth of the founder of modern Hebrew in the Ottoman Empire, impacting the region\'s future.',year:'1858'},ar:{ev:'ميلاد إيليعازر بن يهودا',desc:'على الرغم من أنه ليس حدثًا إسلاميًا، شهد هذا اليوم ميلاد مؤسس العبرية الحديثة في الإمبراطورية العثمانية، مما أثر على مستقبل المنطقة.',year:'1858'},ur:{ev:'ایلیزر بن یہودا کی ولادت',desc:'اگرچہ یہ اسلامی واقعہ نہیں، اس دن عثمانی سلطنت میں جدید عبرانی زبان کے بانی کی پیدائش ہوئی، جس کا خطے کے مستقبل پر اثر پڑا۔',year:'1858'}}
  ],
  '01-08': [
    {en:{ev:'Death of Al-Ghazali',desc:'The highly influential philosopher, theologian, and mystic passes away in Tus. (Traditional alternative date).',year:'1111'},ar:{ev:'وفاة الغزالي',desc:'وفاة الفيلسوف واللاهوتي والمتصوف المؤثر بشدة في توس. (تاريخ بديل تقليدي).',year:'1111'},ur:{ev:'الغزالی کی وفات',desc:'بہت مؤثر فلسفی، الہیات دان اور صوفی کا توس میں انتقال۔ (روایتی متبادل تاریخ)۔',year:'1111'}}
  ],
  '01-09': [
    {en:{ev:'Treaty of Jassy',desc:'The Ottoman Empire signs a treaty with Russia, ending the Russo-Turkish War.',year:'1792'},ar:{ev:'معاهدة ياش',desc:'توقيع الإمبراطورية العثمانية معاهدة مع روسيا، منهية الحرب الروسية-العثمانية.',year:'1792'},ur:{ev:'جاسی کا معاہدہ',desc:'عثمانی سلطنت نے روس کے ساتھ معاہدہ کیا، جس سے روسو-ترک جنگ ختم ہوئی۔',year:'1792'}}
  ],
  '01-10': [
    {en:{ev:'Death of Abu Yaqub Yusuf',desc:'The Almohad Caliph, a great builder in Seville, dies from wounds sustained in battle.',year:'1184'},ar:{ev:'وفاة أبو يعقوب يوسف',desc:'وفاة الخليفة الموحدي، الباني العظيم في إشبيلية، متأثرًا بجراحه في المعركة.',year:'1184'},ur:{ev:'ابو یعقوب یوسف کی وفات',desc:'الموحّدین کے خلیفہ، سیویل میں عظیم معمار، جنگ میں زخمی ہو کر انتقال کر گئے۔',year:'1184'}}
  ],
  '01-11': [
    {en:{ev:'Conquest of Mecca (Approx.)',desc:'Prophet Muhammad and his followers enter Mecca peacefully, establishing Islam in the city.',year:'630'},ar:{ev:'فتح مكة (تقريبًا)',desc:'دخول النبي محمد وأتباعه مكة سلمياً، وتثبيت الإسلام في المدينة.',year:'630'},ur:{ev:'مکہ کا فتح (تقریباً)',desc:'حضرت محمد اور ان کے پیروکاروں نے مکہ میں پرامن داخلہ کیا، اور شہر میں اسلام قائم کیا۔',year:'630'}}
  ],
  '01-12': [
    {en:{ev:'Capture of Toledo',desc:'King Alfonso VI captures Toledo from the Muslims, a major loss for Al-Andalus.',year:'1085'},ar:{ev:'احتلال طليطلة',desc:'استولى الملك ألفونسو السادس على طليطلة من المسلمين، وهو خسارة كبيرة للأندلس.',year:'1085'},ur:{ev:'تولیدو کا قبضہ',desc:'بادشاہ الفونسو ششم نے مسلمانوں سے تولیدو پر قبضہ کیا، جو الاندلس کے لیے بڑا نقصان تھا۔',year:'1085'}}
  ],
  '01-13': [
    {en:{ev:'Death of Al-Kindi',desc:'The \"Philosopher of the Arabs\" and polymath passes away in Baghdad.',year:'873'},ar:{ev:'وفاة الكندي',desc:'وفاة \"فيلسوف العرب\" والعالم الموسوعي في بغداد.',year:'873'},ur:{ev:'الکندی کی وفات',desc:'\"عربوں کے فلسفی\" اور جامع عالم بغداد میں وفات پا گئے۔',year:'873'}}
  ],
  '01-14': [
    {en:{ev:'Battle of Panipat (Third)',desc:'The Afghan Durrani Empire decisively defeats the Maratha Empire, impacting Mughal India.',year:'1761'},ar:{ev:'معركة بانيبات (الثالثة)',desc:'هزيمة حاسمة لإمبراطورية الدوراني الأفغانية للإمبراطورية الماراثية، مؤثرة على الهند المغولية.',year:'1761'},ur:{ev:'پانی پت کی تیسری جنگ',desc:'افغان درانی سلطنت نے ماراٹھا سلطنت کو فیصلہ کن شکست دی، جس کا مغلیہ ہندوستان پر اثر پڑا۔',year:'1761'}}
  ],
  '01-15': [
    {en:{ev:'Birth of Ibn Khaldun',desc:'The famous historiographer and historian, often considered a forefather of sociology, is born.',year:'1332'},ar:{ev:'ميلاد ابن خلدون',desc:'مولد المؤرخ الشهير ومؤرخ الاجتماع، الذي يُعتبر غالبًا أبًا لعلم الاجتماع.',year:'1332'},ur:{ev:'ابن خلدون کی ولادت',desc:'مشہور مورخ اور تاریخ نگار، جنہیں اکثر عمرانیات کا بانی سمجھا جاتا ہے، کی پیدائش ہوئی۔',year:'1332'}}
  ],
  '01-16': [
    {en:{ev:'Death of Al-Mansur',desc:'The second Abbasid Caliph and founder of Baghdad dies near Mecca.',year:'775'},ar:{ev:'وفاة المنصور',desc:'وفاة الخليفة العباسي الثاني ومؤسس بغداد قرب مكة.',year:'775'},ur:{ev:'المنصور کی وفات',desc:'دوسرے عباسی خلیفہ اور بغداد کے بانی کی مکہ کے قریب وفات۔',year:'775'}}
  ],
  '01-17': [
    {en:{ev:'Battle of Abu Klea',desc:'Mahdist Sudanese forces fight British troops in the Sudan Campaign.',year:'1885'},ar:{ev:'معركة أبو كليعة',desc:'قوات المهدي السودانية تقاتل القوات البريطانية في حملة السودان.',year:'1885'},ur:{ev:'ابو کلیا کی جنگ',desc:'مہدی سوڈانی افواج نے سوڈان مہم میں برطانوی فوجوں سے لڑائی کی۔',year:'1885'}}
  ],
  '01-18': [
    {en:{ev:'Birth of Al-Suyuti',desc:'The prolific Egyptian polymath and Islamic scholar is born.',year:'1445'},ar:{ev:'ميلاد السيوطي',desc:'مولد العالم الموسوعي المصري والعالم الإسلامي الغزير الإنتاج.',year:'1445'},ur:{ev:'السيوطي کی ولادت',desc:'مصری جامع عالم اور اسلامی عالم کی پیدائش ہوئی۔',year:'1445'}}
  ],
  '01-19': [
    {en:{ev:'Fall of Ciudad Rodrigo',desc:'A significant battle in the Peninsular War impacting Ottoman-allied French troops.',year:'1812'},ar:{ev:'سقوط سيوداد رودريغو',desc:'معركة مهمة في حرب شبه الجزيرة تؤثر على القوات الفرنسية الحليفة للعثمانيين.',year:'1812'},ur:{ev:'سیود روڈریگو کا سقوط',desc:'پیننسولر جنگ کی ایک اہم لڑائی جس نے عثمانی کے اتحادی فرانسیسی فوجوں کو متاثر کیا۔',year:'1812'}}
  ],
  '01-20': [
    {en:{ev:'Black January',desc:'Soviet troops crack down on Azerbaijani independence protesters in Baku.',year:'1990'},ar:{ev:'يناير الأسود',desc:'قوات سوفيتية تقمع متظاهري استقلال أذربيجان في باكو.',year:'1990'},ur:{ev:'کالا جنوری',desc:'سوویت فوجوں نے باکو میں آذربائیجانی آزادی کے مظاہرین پر کریک ڈاؤن کیا۔',year:'1990'}}
  ],
  '01-21': [
    {en:{ev:'Death of Tariq ibn Ziyad',desc:'The famed Umayyad commander who led the Islamic conquest of Visigothic Hispania dies.',year:'720'},ar:{ev:'وفاة طارق بن زياد',desc:'وفاة القائد الأموي الشهير الذي قاد الفتح الإسلامي لإسبانيا القوطية.',year:'720'},ur:{ev:'طارق بن زیاد کی وفات',desc:'مشہور اموی کمانڈر، جس نے ویزیگوٹھک ہسپانیا کی اسلامی فتح کی قیادت کی، وفات پا گئے۔',year:'720'}}
  ],
  '01-22': [
    {en:{ev:'Death of Shah Jahan',desc:'The Mughal Emperor, who commissioned the Taj Mahal, dies in captivity in Agra.',year:'1666'},ar:{ev:'وفاة شاه جهان',desc:'وفاة الإمبراطور المغولي، الذي أمر ببناء تاج محل، في الأسر في أغرا.',year:'1666'},ur:{ev:'شاہ جہاں کی وفات',desc:'مغلیہ بادشاہ، جنہوں نے تاج محل تعمیر کروایا، آگرہ میں قید میں وفات پا گئے۔',year:'1666'}}
  ],
  '01-23': [
    {en:{ev:'Capture of Al-Hasa',desc:'Ibn Saud captures the Al-Hasa oasis from the Ottoman Empire.',year:'1913'},ar:{ev:'احتلال الأحساء',desc:'استولى ابن سعود على واحة الأحساء من الإمبراطورية العثمانية.',year:'1913'},ur:{ev:'الہسا کا قبضہ',desc:'ابن سعود نے عثمانی سلطنت سے الہسا کا نخلستان قبضہ کیا۔',year:'1913'}}
  ],
  '01-24': [
    {en:{ev:'Assassination of Ali',desc:'(Approximate Gregorian date) The fourth Rashidun Caliph, Ali ibn Abi Talib, is struck by a poisoned sword in Kufa.',year:'661'},ar:{ev:'اغتيال علي',desc:'(تاريخ تقريبي حسب التقويم الغريغوري) الخليفة الراشدي الرابع، علي بن أبي طالب، يُضرب بسيف مسموم في الكوفة.',year:'661'},ur:{ev:'علی کی شہادت',desc:'(تقریباً گریگورین تاریخ) چوتھے راشدون خلیفہ، علی ابن ابی طالب، کو کوفہ میں زہریلے تلوار سے مارا گیا۔',year:'661'}}
  ],
  '01-25': [
    {en:{ev:'Egyptian Revolution Begins',desc:'The January 25 Revolution protests begin in Egypt, leading to the ousting of Hosni Mubarak.',year:'2011'},ar:{ev:'بداية الثورة المصرية',desc:'بدء احتجاجات ثورة 25 يناير في مصر، التي أدت إلى الإطاحة بحسني مبارك.',year:'2011'},ur:{ev:'مصری انقلاب کا آغاز',desc:'25 جنوری کے انقلاب کے احتجاجات مصر میں شروع ہوئے، جس کے نتیجے میں حسنی مبارک کا تختہ الٹ دیا گیا۔',year:'2011'}}
  ],
  '01-26': [
    {en:{ev:'Death of Humayun',desc:'The second Mughal Emperor dies after a fall in his library.',year:'1556'},ar:{ev:'وفاة همايون',desc:'يموت الإمبراطور المغولي الثاني بعد سقوطه في مكتبته.',year:'1556'},ur:{ev:'ہمایوں کا انتقال',desc:'دوسرے مغل بادشاہ کی موت ان کی لائبریری میں گرنے کے بعد ہوئی۔',year:'1556'}}
  ],
  '01-27': [
    {en:{ev:'Death of Ali ibn Abi Talib',desc:'The Caliph succumbs to his wounds two days after being assassinated.',year:'661'},ar:{ev:'وفاة علي بن أبي طالب',desc:'الخليفة يستسلم لجراحه بعد يومين من اغتياله.',year:'661'},ur:{ev:'علی ابن ابی طالب کا انتقال',desc:'خلیفہ دو دن بعد اپنے زخموں کی تاب نہ لاتے ہوئے وفات پا گئے۔',year:'661'}}
  ],
  '01-28': [
    {en:{ev:'Battle of Ayn al-Warda',desc:'A battle between the Umayyad army and the Penitents (Tawwabin) seeking to avenge Husayn.',year:'685'},ar:{ev:'معركة عين الوردة',desc:'معركة بين جيش الأمويين والتوابين الذين يسعون للانتقام للحسين.',year:'685'},ur:{ev:'معرکہ عین الوردا',desc:'اموی فوج اور توبہ کرنے والوں (توبہ بین) کے درمیان حسین کی انتقام لینے کی جنگ۔',year:'685'}}
  ],
  '01-29': [
    {en:{ev:'Death of Ismail I',desc:'The founder of the Safavid dynasty, which established Twelver Shi\'ism in Iran, passes away.',year:'1524'},ar:{ev:'وفاة إسماعيل الأول',desc:'مؤسس الدولة الصفوية التي أرست الشيعة الإثني عشرية في إيران، يتوفى.',year:'1524'},ur:{ev:'اسماعیل اول کا انتقال',desc:'صفوی سلطنت کے بانی، جنہوں نے ایران میں اثنا عشری شیعہ مذہب قائم کیا، کا انتقال۔',year:'1524'}}
  ],
  '01-30': [
    {en:{ev:'Battle of Ridaniya',desc:'Ottoman forces under Selim I defeat the Mamluks, leading to the fall of Egypt.',year:'1517'},ar:{ev:'معركة الردانية',desc:'قوات عثمانية بقيادة سليم الأول تهزم المماليك، مما يؤدي إلى سقوط مصر.',year:'1517'},ur:{ev:'معرکہ ریدانیا',desc:'سلطنت عثمانیہ کی فوج نے سلیم اول کی قیادت میں مملوکوں کو شکست دی، جس سے مصر کا زوال ہوا۔',year:'1517'}}
  ],
  '01-31': [
    {en:{ev:'Foundation of the Muslim Brotherhood',desc:'Hassan al-Banna founds the influential Islamic organization in Egypt.',year:'1928'},ar:{ev:'تأسيس جماعة الإخوان المسلمين',desc:'حسن البنا يؤسس المنظمة الإسلامية المؤثرة في مصر.',year:'1928'},ur:{ev:'مسلم برادران کی بنیاد',desc:'حسن البنا نے مصر میں ایک مؤثر اسلامی تنظیم کی بنیاد رکھی۔',year:'1928'}}
  ],
  '01-Feb': [
    {en:{ev:'Agadir Earthquake',desc:'A massive earthquake destroys Agadir, Morocco, killing over 12,000 people.',year:'1960'},ar:{ev:'زلزال أغادير',desc:'زلزال ضخم يدمر أغادير في المغرب ويقتل أكثر من 12,000 شخص.',year:'1960'},ur:{ev:'اگادیر زلزلہ',desc:'مغربی مراکش کے شہر اگادیر میں زبردست زلزلہ آتا ہے جس میں 12,000 سے زائد افراد ہلاک ہو جاتے ہیں۔',year:'1960'}}
  ],
  '02-01': [
    {en:{ev:'Return of Khomeini',desc:'Ayatollah Ruhollah Khomeini returns to Iran from exile, signaling the success of the Islamic Revolution.',year:'1979'},ar:{ev:'عودة الخميني',desc:'آية الله روح الله الخميني يعود إلى إيران من المنفى، معلناً نجاح الثورة الإسلامية.',year:'1979'},ur:{ev:'خمینی کی واپسی',desc:'آیت اللہ روح اللہ خمینی ایران سے جلاوطنی کے بعد واپس آئے، جو اسلامی انقلاب کی کامیابی کی علامت تھی۔',year:'1979'}}
  ],
  '02-02': [
    {en:{ev:'Hama Massacre Begins',desc:'Syrian forces launch a massive assault on the town of Hama to quell a Muslim Brotherhood uprising.',year:'1982'},ar:{ev:'بدء مجزرة حماة',desc:'القوات السورية تشن هجوماً واسعاً على مدينة حماة لقمع انتفاضة جماعة الإخوان المسلمين.',year:'1982'},ur:{ev:'ہما قتل عام کا آغاز',desc:'شامی فورسز نے مسلم برادران کے بغاوت کو دبانے کے لیے ہما شہر پر زبردست حملہ کیا۔',year:'1982'}}
  ],
  '02-03': [
    {en:{ev:'Battle of Diu',desc:'A Portuguese fleet defeats a combined Ottoman, Mamluk, and Gujarati fleet, ending Muslim naval dominance in the Indian Ocean.',year:'1509'},ar:{ev:'معركة ديو',desc:'أسطول برتغالي يهزم أسطولاً مشتركاً من العثمانيين والمماليك والغوجاراتيين، منهياً الهيمنة البحرية الإسلامية في المحيط الهندي.',year:'1509'},ur:{ev:'معرکہ دیو',desc:'ایک پرتگالی بیڑہ نے مشترکہ عثمانی، مملوک اور گجراتی بیڑے کو شکست دی، جس سے ہندوستانی سمندر میں مسلم بحری حکمرانی کا خاتمہ ہوا۔',year:'1509'}}
  ],
  '02-04': [
    {en:{ev:'Death of Al-Hajjaj ibn Yusuf',desc:'The powerful and controversial Umayyad governor of Iraq passes away.',year:'714'},ar:{ev:'وفاة الحجاج بن يوسف',desc:'حاكم العراق الأموي القوي والمثير للجدل يتوفى.',year:'714'},ur:{ev:'الحجاج ابن یوسف کا انتقال',desc:'عراق کے طاقتور اور متنازعہ اموی گورنر کا انتقال۔',year:'714'}}
  ],
  '02-05': [
    {en:{ev:'Death of Harun al-Rashid',desc:'The fifth Abbasid caliph, under whose rule the Islamic Golden Age flourished, dies.',year:'809'},ar:{ev:'وفاة هارون الرشيد',desc:'الخليفة العباسي الخامس، الذي ازدهرت في عهده العصر الذهبي الإسلامي، يموت.',year:'809'},ur:{ev:'ہارون الرشید کا انتقال',desc:'پانچویں عباسی خلیفہ، جن کے دور میں اسلامی سنہری دور عروج پر تھا، کا انتقال۔',year:'809'}}
  ],
  '02-06': [
    {en:{ev:'Death of Abd al-Rahman III',desc:'The Emir and first Caliph of Cordoba, who brought Al-Andalus to its zenith, passes away.',year:'961'},ar:{ev:'وفاة عبد الرحمن الثالث',desc:'الأمير والخليفة الأول في قرطبة، الذي بلغ الأندلس ذروتها، يتوفى.',year:'961'},ur:{ev:'عبدالرحمن سوم کا انتقال',desc:'قرطبہ کے امیر اور پہلے خلیفہ، جنہوں نے الاندلس کو عروج پر پہنچایا، کا انتقال۔',year:'961'}}
  ],
  '02-07': [
    {en:{ev:'Death of Nizam al-Mulk',desc:'The influential Seljuk vizier and patron of education is assassinated by the Hashashin.',year:'1092'},ar:{ev:'وفاة نظام الملك',desc:'الوزير السلجوقي المؤثر وراعي التعليم يُغتال على يد الحشاشين.',year:'1092'},ur:{ev:'نظام الملک کا قتل',desc:'سلجوقی وزیر اور تعلیم کے سرپرست کو حسن الشاشن نے قتل کر دیا۔',year:'1092'}}
  ],
  '02-08': [
    {en:{ev:'Overthrow of the Iraqi Monarchy',desc:'(Ramadan Revolution date) The Ba\'ath Party overthrows the Qasim government in Iraq.',year:'1963'},ar:{ev:'الإطاحة بالملكية العراقية',desc:'(تاريخ ثورة رمضان) حزب البعث يطيح بحكومة القاسم في العراق.',year:'1963'},ur:{ev:'عراقی بادشاہت کا خاتمہ',desc:'(رمضان انقلاب کی تاریخ) بعث پارٹی نے عراق میں قاسم حکومت کا تختہ الٹ دیا۔',year:'1963'}}
  ],
  '02-09': [
    {en:{ev:'Death of Al-Ma\'mun',desc:'The seventh Abbasid caliph, known for promoting the translation movement and science, passes away.',year:'833'},ar:{ev:'وفاة المأمون',desc:'الخليفة العباسي السابع، المعروف بدعمه لحركة الترجمة والعلوم، يتوفى.',year:'833'},ur:{ev:'المأمون کا انتقال',desc:'ساتویں عباسی خلیفہ، جو ترجمہ تحریک اور سائنس کو فروغ دینے کے لیے معروف تھے، کا انتقال۔',year:'833'}}
  ],
  '02-10': [
    {en:{ev:'Fall of Baghdad',desc:'The Mongols under Hulagu Khan sack Baghdad, destroying the Abbasid Caliphate and the House of Wisdom.',year:'1258'},ar:{ev:'سقوط بغداد',desc:'المغول تحت قيادة هولاكو خان يغزون بغداد، مدمرين الخلافة العباسية وبيت الحكمة.',year:'1258'},ur:{ev:'بغداد کا سقوط',desc:'ہلاکو خان کی قیادت میں منگولوں نے بغداد کو لوٹا، عباسی خلافت اور دارالحکمت کو تباہ کر دیا۔',year:'1258'}}
  ],
  '02-11': [
    {en:{ev:'Victory of the Islamic Revolution',desc:'The Iranian military declares neutrality, finalizing the collapse of the Pahlavi dynasty.',year:'1979'},ar:{ev:'انتصار الثورة الإسلامية',desc:'الجيش الإيراني يعلن الحياد، مما ينهى حكم أسرة بهلوي.',year:'1979'},ur:{ev:'اسلامی انقلاب کی فتح',desc:'ایرانی فوج نے غیر جانبداری کا اعلان کیا، جس سے پہلوی خاندان کا خاتمہ یقینی ہوا۔',year:'1979'}}
  ],
  '02-12': [
    {en:{ev:'Assassination of Hasan al-Banna',desc:'The founder of the Muslim Brotherhood is assassinated in Cairo.',year:'1949'},ar:{ev:'اغتيال حسن البنا',desc:'مؤسس جماعة الإخوان المسلمين يُغتال في القاهرة.',year:'1949'},ur:{ev:'حسن البنا کا قتل',desc:'مسلم برادران کے بانی کو قاہرہ میں قتل کر دیا گیا۔',year:'1949'}}
  ],
  '02-13': [
    {en:{ev:'Birth of Ibn Tumart',desc:'The founder of the Almohad movement in North Africa is born.',year:'1080'},ar:{ev:'ميلاد ابن تومرت',desc:'مؤسس الحركة الموحدية في شمال أفريقيا يولد.',year:'1080'},ur:{ev:'ابن تمارت کی پیدائش',desc:'شمالی افریقہ میں الموحدین تحریک کے بانی کی پیدائش۔',year:'1080'}}
  ],
  '02-14': [
    {en:{ev:'Death of Babur',desc:'The founder and first Emperor of the Mughal Dynasty dies in Agra. (Wait, tradition says Dec 26. Assassination of Rafik Hariri in Lebanon).',year:'2005'},ar:{ev:'وفاة بابر',desc:'مؤسس وأول إمبراطور للدولة المغولية يموت في أغرا. (انتظار، التقليد يقول 26 ديسمبر. اغتيال رفيق الحريري في لبنان).',year:'2005'},ur:{ev:'بابر کا انتقال',desc:'مغل سلطنت کے بانی اور پہلے بادشاہ کا آگرہ میں انتقال۔ (انتظار کریں، روایت کے مطابق 26 دسمبر۔ لبنان میں رفیق حریری کا قتل)۔',year:'2005'}}
  ],
  '02-15': [
    {en:{ev:'Soviet Withdrawal from Afghanistan',desc:'The Soviet Union officially completes its troop withdrawal from Afghanistan.',year:'1989'},ar:{ev:'انسحاب السوفييت من أفغانستان',desc:'الاتحاد السوفيتي يكمل رسمياً انسحاب قواته من أفغانستان.',year:'1989'},ur:{ev:'افغانستان سے سوویت انخلا',desc:'سوویت یونین نے باضابطہ طور پر افغانستان سے اپنی فوجی انخلا مکمل کیا۔',year:'1989'}}
  ],
  '02-16': [
    {en:{ev:'Independence of Lithuania',desc:'Though European, Tatar Muslims in the region recognized their rights in the new state.',year:'1918'},ar:{ev:'استقلال ليتوانيا',desc:'رغم كونها أوروبية، اعترف المسلمون التتار في المنطقة بحقوقهم في الدولة الجديدة.',year:'1918'},ur:{ev:'لتھوانیا کی آزادی',desc:'اگرچہ یورپی ہے، علاقے کے تاتار مسلمانوں نے نئے ملک میں اپنے حقوق تسلیم کیے۔',year:'1918'}}
  ],
  '02-17': [
    {en:{ev:'Libyan Revolution Begins',desc:'Protests break out against Muammar Gaddafi\'s rule in Benghazi.',year:'2011'},ar:{ev:'بداية الثورة الليبية',desc:'اندلاع احتجاجات ضد حكم معمر القذافي في بنغازي.',year:'2011'},ur:{ev:'لیبیا کا انقلاب شروع',desc:'بن غازی میں معمر قذافی کے خلاف احتجاج شروع ہوئے۔',year:'2011'}}
  ],
  '02-18': [
    {en:{ev:'Death of Timur (Tamerlane)',desc:'The Turco-Mongol conqueror and founder of the Timurid Empire dies during a campaign against China.',year:'1405'},ar:{ev:'وفاة تيمور (تيمورلنك)',desc:'الفاتح التركومغولي ومؤسس الإمبراطورية التيمورية يموت خلال حملة ضد الصين.',year:'1405'},ur:{ev:'تیمور (تیمورلنگ) کا انتقال',desc:'ترکومغول فاتح اور تیموری سلطنت کے بانی چین کے خلاف مہم کے دوران وفات پا گئے۔',year:'1405'}}
  ],
  '02-19': [
    {en:{ev:'Al-Aqsa Mosque Opening',desc:'Modern renovations of the Dome of the Rock and Al-Aqsa are completed and presented.',year:'1992'},ar:{ev:'افتتاح المسجد الأقصى',desc:'تكتمل وتُعرض التجديدات الحديثة لقبة الصخرة والمسجد الأقصى.',year:'1992'},ur:{ev:'مسجد الاقصیٰ کا افتتاح',desc:'گنبد الصخرہ اور مسجد الاقصیٰ کی جدید تزئین و آرائش مکمل ہو کر پیش کی گئی۔',year:'1992'}}
  ],
  '02-20': [
    {en:{ev:'Assassination of Boutros Ghali',desc:'The Egyptian Prime Minister is assassinated.',year:'1910'},ar:{ev:'اغتيال بطرس غالي',desc:'اغتيال رئيس وزراء مصر.',year:'1910'},ur:{ev:'بطرس غالی کا قتل',desc:'مصری وزیر اعظم کا قتل کیا جاتا ہے۔',year:'1910'}}
  ],
  '02-21': [
    {en:{ev:'Language Movement Day (Bangladesh)',desc:'Bengali students are killed protesting for their language rights in East Pakistan.',year:'1952'},ar:{ev:'يوم حركة اللغة (بنغلاديش)',desc:'قتل طلاب البنغالية أثناء احتجاجهم من أجل حقوق لغتهم في شرق باكستان.',year:'1952'},ur:{ev:'زبان تحریک کا دن (بنگلہ دیش)',desc:'بنگالی طلباء اپنی زبان کے حقوق کے لیے مشرقی پاکستان میں احتجاج کرتے ہوئے مارے جاتے ہیں۔',year:'1952'}}
  ],
  '02-22': [
    {en:{ev:'Unification of Egypt and Syria',desc:'The United Arab Republic is formed under Gamal Abdel Nasser.',year:'1958'},ar:{ev:'توحيد مصر وسوريا',desc:'تشكيل الجمهورية العربية المتحدة تحت قيادة جمال عبد الناصر.',year:'1958'},ur:{ev:'مصر اور شام کا اتحاد',desc:'جمہوریہ عرب متحدہ جمال عبدالناصر کے تحت قائم ہوتی ہے۔',year:'1958'}}
  ],
  '02-23': [
    {en:{ev:'Death of Pope Eugenius IV',desc:'Crusader Pope who launched the Crusade of Varna against the Ottoman Empire passes away.',year:'1447'},ar:{ev:'وفاة البابا يوجين الرابع',desc:'وفاة البابا الصليبي الذي أطلق حملة فارنا الصليبية ضد الدولة العثمانية.',year:'1447'},ur:{ev:'پوپ یو جینیئس چہارم کا انتقال',desc:'عیسائی صلیبی پوپ جو عثمانی سلطنت کے خلاف وارنا کی صلیبی جنگ شروع کرنے والا تھا، انتقال کر گیا۔',year:'1447'}}
  ],
  '02-24': [
    {en:{ev:'Death of Al-Mutanabbi',desc:'One of the greatest poets in the Arabic language is killed by bandits.',year:'965'},ar:{ev:'وفاة المتنبي',desc:'قتل أحد أعظم شعراء اللغة العربية على يد قطاع طرق.',year:'965'},ur:{ev:'المتنبی کا انتقال',desc:'عربی زبان کے عظیم ترین شاعروں میں سے ایک ڈاکوؤں کے ہاتھوں مارا جاتا ہے۔',year:'965'}}
  ],
  '02-25': [
    {en:{ev:'Massacre of the Cave of the Patriarchs',desc:'Baruch Goldstein massacres 29 Palestinian Muslims at prayer in Hebron.',year:'1994'},ar:{ev:'مجزرة مغارة الآباء',desc:'باروخ غولدشتاين يذبح 29 مسلمًا فلسطينيًا أثناء الصلاة في الخليل.',year:'1994'},ur:{ev:'غارِ ابراہیم کا قتل عام',desc:'باروخ گولڈسٹین نے حبرون میں نماز کے دوران 29 فلسطینی مسلمانوں کا قتل عام کیا۔',year:'1994'}}
  ],
  '02-26': [
    {en:{ev:'Kuwait Liberation Day',desc:'Iraqi forces are driven out of Kuwait at the end of the Gulf War.',year:'1991'},ar:{ev:'يوم تحرير الكويت',desc:'طرد القوات العراقية من الكويت في نهاية حرب الخليج.',year:'1991'},ur:{ev:'یوم آزادی کویت',desc:'خلیجی جنگ کے اختتام پر عراقی افواج کو کویت سے نکال دیا جاتا ہے۔',year:'1991'}}
  ],
  '02-27': [
    {en:{ev:'Death of Salah ad-Din (Saladin)',desc:'The first Sultan of Egypt and Syria, and conqueror of Jerusalem, dies in Damascus.',year:'1193'},ar:{ev:'وفاة صلاح الدين الأيوبي',desc:'وفاة السلطان الأول لمصر وسوريا، وقاهر القدس، في دمشق.',year:'1193'},ur:{ev:'صلاح الدین ایوبی کا انتقال',desc:'مصر اور شام کے پہلے سلطان اور یروشلم کے فاتح دمشق میں انتقال کر گئے۔',year:'1193'}}
  ],
  '02-28': [
    {en:{ev:'Post-modern Coup (Turkey)',desc:'The Turkish military issues a memorandum leading to the resignation of PM Necmettin Erbakan.',year:'1997'},ar:{ev:'الانقلاب ما بعد الحداثة (تركيا)',desc:'إصدار الجيش التركي مذكرة أدت إلى استقالة رئيس الوزراء نجم الدين أربكان.',year:'1997'},ur:{ev:'بعد از جدید فوجی بغاوت (ترکی)',desc:'ترک فوج نے ایک یادداشت جاری کی جس کے نتیجے میں وزیراعظم نجم الدین اربکان استعفیٰ دے دیتے ہیں۔',year:'1997'}}
  ],
  '03-01': [
    {en:{ev:'Mamluk Massacre',desc:'Muhammad Ali Pasha massacres the Mamluk leaders at the Citadel in Cairo, consolidating power.',year:'1811'},ar:{ev:'مجزرة المماليك',desc:'محمد علي باشا يذبح قادة المماليك في القلعة بالقاهرة لتوطيد سلطته.',year:'1811'},ur:{ev:'مملوک قتل عام',desc:'محمد علی پاشا نے قاہرہ کے قلعے میں مملوک رہنماؤں کا قتل عام کر کے اقتدار مضبوط کیا۔',year:'1811'}}
  ],
  '03-02': [
    {en:{ev:'Declaration of the Jamahiriya',desc:'Muammar Gaddafi declares Libya a \"Jamahiriya\" (State of the masses).',year:'1977'},ar:{ev:'إعلان الجماهيرية',desc:'معمر القذافي يعلن ليبيا \"جماهيرية\" (دولة الجماهير).',year:'1977'},ur:{ev:'جمہوریہ کا اعلان',desc:'معمر قذافی نے لیبیا کو \"جمہوریہ\" (عوام کی ریاست) قرار دیا۔',year:'1977'}}
  ],
  '03-03': [
    {en:{ev:'Abolition of the Caliphate',desc:'The Grand National Assembly of Turkey abolishes the Ottoman Caliphate under Mustafa Kemal Atatürk.',year:'1924'},ar:{ev:'إلغاء الخلافة',desc:'المجلس الوطني الكبير في تركيا يلغي الخلافة العثمانية تحت قيادة مصطفى كمال أتاتورك.',year:'1924'},ur:{ev:'خلافت کا خاتمہ',desc:'ترکی کی عظیم قومی اسمبلی نے مصطفیٰ کمال اتاترک کے تحت عثمانی خلافت کو ختم کر دیا۔',year:'1924'}}
  ],
  '03-04': [
    {en:{ev:'Death of Saladin',desc:'Alternative/Traditional recorded date of Saladin\'s passing in Damascus.',year:'1193'},ar:{ev:'وفاة صلاح الدين',desc:'التاريخ البديل/التقليدي المسجل لوفاة صلاح الدين في دمشق.',year:'1193'},ur:{ev:'صلاح الدین کا انتقال',desc:'دمشق میں صلاح الدین کے انتقال کی متبادل/روایتی تاریخ۔',year:'1193'}}
  ],
  '03-05': [
    {en:{ev:'Death of Al-Farabi',desc:'The renowned Muslim philosopher and polymath passes away in Damascus. (Approximate date).',year:'950'},ar:{ev:'وفاة الفارابي',desc:'وفاة الفيلسوف المسلم الشهير والعالم الموسوعي في دمشق. (تاريخ تقريبي).',year:'950'},ur:{ev:'الفارابی کا انتقال',desc:'معروف مسلم فلسفی اور دانشور دمشق میں انتقال کر گئے۔ (تقریبی تاریخ)۔',year:'950'}}
  ],
  '03-06': [
    {en:{ev:'Algiers Agreement',desc:'Iran and Iraq sign a treaty to settle border disputes (later broken leading to the Iran-Iraq war).',year:'1975'},ar:{ev:'اتفاقية الجزائر',desc:'إيران والعراق توقعان معاهدة لتسوية النزاعات الحدودية (تم خرقها لاحقًا مما أدى إلى حرب إيران والعراق).',year:'1975'},ur:{ev:'الجزائر معاہدہ',desc:'ایران اور عراق نے سرحدی تنازعات کو حل کرنے کے لیے معاہدہ کیا (بعد میں ٹوٹ گیا جس سے ایران-عراق جنگ شروع ہوئی)۔',year:'1975'}}
  ],
  '03-07': [
    {en:{ev:'Death of Al-Ash\'ari',desc:'Founder of the Ash\'ari school of Islamic theology passes away.',year:'936'},ar:{ev:'وفاة الأشعري',desc:'وفاة مؤسس المدرسة الأشعرية في علم الكلام الإسلامي.',year:'936'},ur:{ev:'الاشعری کا انتقال',desc:'اسلامی الہیات کے اشعری مکتب فکر کے بانی کا انتقال۔',year:'936'}}
  ],
  '03-08': [
    {en:{ev:'Syrian Revolution Day',desc:'The Ba\'ath Party seizes power in Syria in a coup d\'état.',year:'1963'},ar:{ev:'يوم الثورة السورية',desc:'حزب البعث يستولي على السلطة في سوريا بانقلاب عسكري.',year:'1963'},ur:{ev:'شامی انقلاب کا دن',desc:'بعتھ پارٹی نے شام میں بغاوت کر کے اقتدار سنبھالا۔',year:'1963'}}
  ],
  '03-09': [
    {en:{ev:'Death of Jamal al-Din al-Afghani',desc:'The prominent Islamic ideologist and political activist passes away in Istanbul.',year:'1897'},ar:{ev:'وفاة جمال الدين الأفغاني',desc:'وفاة المفكر الإسلامي البارز والناشط السياسي في إسطنبول.',year:'1897'},ur:{ev:'جمال الدین افغانی کا انتقال',desc:'معروف اسلامی نظریہ ساز اور سیاسی کارکن استنبول میں انتقال کر گئے۔',year:'1897'}}
  ],
  '03-10': [
    {en:{ev:'Fall of Edessa',desc:'Zengi\'s capture of the Crusader state of Edessa shocks Europe and triggers the Second Crusade.',year:'1144'},ar:{ev:'سقوط الرها',desc:'استيلاء زنكي على دولة الرها الصليبية يصدم أوروبا ويؤدي إلى الحملة الصليبية الثانية.',year:'1144'},ur:{ev:'ادسا کا سقوط',desc:'زنگی کی طرف سے صلیبی ریاست ادسا کا قبضہ یورپ کو ہلا کر رکھ دیتا ہے اور دوسری صلیبی جنگ کا آغاز ہوتا ہے۔',year:'1144'}}
  ],
  '03-11': [
    {en:{ev:'Capture of Baghdad',desc:'British forces under General Maude capture Baghdad from the Ottoman Empire during WWI.',year:'1917'},ar:{ev:'احتلال بغداد',desc:'القوات البريطانية بقيادة الجنرال مود تحتل بغداد من الدولة العثمانية خلال الحرب العالمية الأولى.',year:'1917'},ur:{ev:'بغداد کا قبضہ',desc:'برطانوی افواج نے جنرل ماڈ کی قیادت میں پہلی جنگ عظیم کے دوران عثمانی سلطنت سے بغداد کا قبضہ کر لیا۔',year:'1917'}}
  ],
  '03-12': [
    {en:{ev:'Turkish National Anthem Adopted',desc:'\"İstiklâl Marşı\" is adopted by the Grand National Assembly.',year:'1921'},ar:{ev:'اعتماد النشيد الوطني التركي',desc:'اعتماد \"إستقلال مارشي\" من قبل المجلس الوطني الكبير.',year:'1921'},ur:{ev:'ترک قومی ترانہ اپنایا گیا',desc:'\"استقلال مارشی\" کو عظیم قومی اسمبلی نے اپنایا۔',year:'1921'}}
  ],
  '03-13': [
    {en:{ev:'Battle of Badr',desc:'(Traditional Gregorian mapping) The first major battle between the early Muslims and the Quraysh.',year:'624'},ar:{ev:'معركة بدر',desc:'(التقويم الغريغوري التقليدي) أول معركة كبرى بين المسلمين الأوائل وقريش.',year:'624'},ur:{ev:'معرکہ بدر',desc:'(روایتی گریگورین تاریخ) ابتدائی مسلمانوں اور قریش کے درمیان پہلی بڑی لڑائی۔',year:'624'}}
  ],
  '03-14': [
    {en:{ev:'Death of Ibn Hisham',desc:'The famous editor of the biography of the Prophet Muhammad passes away.',year:'833'},ar:{ev:'وفاة ابن هشام',desc:'وفاة المحرر الشهير لسيرة النبي محمد.',year:'833'},ur:{ev:'ابن ہشام کا انتقال',desc:'سیرت النبی کے مشہور مدیر کا انتقال۔',year:'833'}}
  ],
  '03-15': [
    {en:{ev:'Syrian Civil War Begins',desc:'Protests in Daraa escalate, marking the beginning of the ongoing Syrian conflict.',year:'2011'},ar:{ev:'بداية الحرب الأهلية السورية',desc:'تصاعد الاحتجاجات في درعا، مما يشير إلى بداية الصراع السوري المستمر.',year:'2011'},ur:{ev:'شامی خانہ جنگی کا آغاز',desc:'درعا میں احتجاجات شدت اختیار کرتے ہیں، جو جاری شامی تنازعہ کی ابتدا ہے۔',year:'2011'}}
  ],
  '03-16': [
    {en:{ev:'Halabja Massacre',desc:'The Iraqi regime uses chemical weapons against the Kurdish town of Halabja.',year:'1988'},ar:{ev:'مجزرة حلبجة',desc:'النظام العراقي يستخدم الأسلحة الكيميائية ضد مدينة حلبجة الكردية.',year:'1988'},ur:{ev:'حلبجہ قتل عام',desc:'عراقی حکومت نے کرد شہر حلبجہ پر کیمیائی ہتھیار استعمال کیے۔',year:'1988'}}
  ],
  '03-17': [
    {en:{ev:'Death of Ibn Khaldun',desc:'The great Arab sociologist, philosopher, and historian dies in Cairo.',year:'1406'},ar:{ev:'وفاة ابن خلدون',desc:'وفاة العالم الاجتماعي والفيلسوف والمؤرخ العربي العظيم في القاهرة.',year:'1406'},ur:{ev:'ابن خلدون کا انتقال',desc:'عظیم عرب ماہرِ معاشرت، فلسفی اور مورخ قاہرہ میں وفات پا گئے۔',year:'1406'}}
  ],
  '03-18': [
    {en:{ev:'Gallipoli Naval Victory',desc:'The Ottoman Empire defeats the Allied naval attack at the Dardanelles.',year:'1915'},ar:{ev:'انتصار جاليبولي البحري',desc:'الإمبراطورية العثمانية تهزم الهجوم البحري للحلفاء عند الدردنيل.',year:'1915'},ur:{ev:'گلیپولی بحری فتح',desc:'عثمانی سلطنت نے درڈانلز میں اتحادی بحری حملے کو شکست دی۔',year:'1915'}}
  ],
  '03-19': [
    {en:{ev:'Battle of Hattin (Pre-skirmishes)',desc:'Saladin begins movements that will eventually lead to the destruction of the Crusader army.',year:'1187'},ar:{ev:'معركة حطين (المناوشات الأولية)',desc:'صلاح الدين يبدأ تحركات تؤدي في النهاية إلى تدمير جيش الصليبيين.',year:'1187'},ur:{ev:'معرکہ حطین (ابتدائی جھڑپیں)',desc:'صلاح الدین نے وہ اقدامات شروع کیے جو بالآخر صلیبی فوج کے خاتمے کا باعث بنے۔',year:'1187'}}
  ],
  '03-20': [
    {en:{ev:'Independence of Tunisia',desc:'Tunisia officially gains independence from France.',year:'1956'},ar:{ev:'استقلال تونس',desc:'تونس تحصل رسمياً على استقلالها من فرنسا.',year:'1956'},ur:{ev:'تیونس کی آزادی',desc:'تیونس نے باضابطہ طور پر فرانس سے آزادی حاصل کی۔',year:'1956'}}
  ],
  '03-21': [
    {en:{ev:'Battle of Karameh',desc:'Jordanian forces and the PLO repel an Israeli raid in the town of Karameh.',year:'1968'},ar:{ev:'معركة الكرامة',desc:'القوات الأردنية ومنظمة التحرير الفلسطينية تصد هجومًا إسرائيليًا في بلدة الكرامة.',year:'1968'},ur:{ev:'معرکہ کرمہ',desc:'اردنی افواج اور پی ایل او نے کرمہ شہر میں اسرائیلی حملے کو پسپا کیا۔',year:'1968'}}
  ],
  '03-22': [
    {en:{ev:'Arab League Founded',desc:'The Arab League is formed in Cairo with Egypt, Iraq, Transjordan, Lebanon, Saudi Arabia, and Syria.',year:'1945'},ar:{ev:'تأسيس جامعة الدول العربية',desc:'تأسيس جامعة الدول العربية في القاهرة بمشاركة مصر والعراق والأردن ولبنان والسعودية وسوريا.',year:'1945'},ur:{ev:'عرب لیگ کا قیام',desc:'عرب لیگ قاہرہ میں مصر، عراق، ٹرانس جارڈن، لبنان، سعودی عرب اور شام کے ساتھ قائم ہوئی۔',year:'1945'}}
  ],
  '03-23': [
    {en:{ev:'Lahore Resolution',desc:'The All-India Muslim League demands a separate nation for Muslims, leading to the creation of Pakistan.',year:'1940'},ar:{ev:'قرار لاهور',desc:'رابطة المسلمين في الهند تطالب بدولة مستقلة للمسلمين، مما أدى إلى إنشاء باكستان.',year:'1940'},ur:{ev:'قرارداد لاہور',desc:'آل انڈیا مسلم لیگ نے مسلمانوں کے لیے علیحدہ ملک کا مطالبہ کیا، جس سے پاکستان کا قیام ممکن ہوا۔',year:'1940'}}
  ],
  '03-24': [
    {en:{ev:'Death of Harun al-Rashid',desc:'Alternative accepted Gregorian date for the death of the famous Abbasid Caliph.',year:'809'},ar:{ev:'وفاة هارون الرشيد',desc:'التاريخ الميلادي البديل المقبول لوفاة الخليفة العباسي الشهير.',year:'809'},ur:{ev:'ہارون الرشید کا انتقال',desc:'مشہور عباسی خلیفہ کے انتقال کی متبادل قبول شدہ گریگورین تاریخ۔',year:'809'}}
  ],
  '03-25': [
    {en:{ev:'Assassination of King Faisal',desc:'King Faisal of Saudi Arabia is assassinated by his nephew.',year:'1975'},ar:{ev:'اغتيال الملك فيصل',desc:'اغتيال الملك فيصل ملك السعودية على يد ابن أخيه.',year:'1975'},ur:{ev:'بادشاہ فیصل کا قتل',desc:'سعودی عرب کے بادشاہ فیصل کو ان کے بھتیجے نے قتل کر دیا۔',year:'1975'}}
  ],
  '03-26': [
    {en:{ev:'Independence of Bangladesh',desc:'Sheikh Mujibur Rahman declares the independence of Bangladesh from Pakistan.',year:'1971'},ar:{ev:'استقلال بنغلاديش',desc:'الشيخ مجيب الرحمن يعلن استقلال بنغلاديش عن باكستان.',year:'1971'},ur:{ev:'بنگلہ دیش کی آزادی',desc:'شیخ مجیب الرحمان نے پاکستان سے بنگلہ دیش کی آزادی کا اعلان کیا۔',year:'1971'}}
  ],
  '03-27': [
    {en:{ev:'Death of Sir Syed Ahmed Khan',desc:'The Indian Muslim pragmatist, Islamic reformist, and philosopher passes away.',year:'1898'},ar:{ev:'وفاة سير سيد أحمد خان',desc:'وفاة المفكر الإسلامي الإصلاحي والبراغماتي المسلم الهندي.',year:'1898'},ur:{ev:'سر سید احمد خان کا انتقال',desc:'ہندوستانی مسلم عمل پسند، اصلاح پسند اور فلسفی کا انتقال ہوا۔',year:'1898'}}
  ],
  '03-28': [
    {en:{ev:'Birth of Qasim Amin',desc:'The Egyptian jurist and early advocate of women\'s rights in the Islamic world is born.',year:'1863'},ar:{ev:'ميلاد قاسم أمين',desc:'ميلاد الفقيه المصري والمناصر المبكر لحقوق المرأة في العالم الإسلامي.',year:'1863'},ur:{ev:'قاسم امین کی پیدائش',desc:'مصری قانون دان اور اسلامی دنیا میں خواتین کے حقوق کے ابتدائی حامی کی پیدائش۔',year:'1863'}}
  ],
  '03-29': [
    {en:{ev:'Death of Sultan Mehmed VI',desc:'The last Sultan of the Ottoman Empire dies in exile in Italy.',year:'1926'},ar:{ev:'وفاة السلطان محمد السادس',desc:'وفاة آخر سلاطين الدولة العثمانية في المنفى بإيطاليا.',year:'1926'},ur:{ev:'سلطان محمد ششم کا انتقال',desc:'عثمانی سلطنت کے آخری سلطان کا اٹلی میں جلاوطنی میں انتقال ہوا۔',year:'1926'}}
  ],
  '03-30': [
    {en:{ev:'Land Day',desc:'Palestinians protest Israeli land confiscation; marked annually as Land Day.',year:'1976'},ar:{ev:'يوم الأرض',desc:'احتجاج الفلسطينيين على مصادرة الأراضي الإسرائيلية؛ يُحتفل به سنويًا كيوم الأرض.',year:'1976'},ur:{ev:'یومِ زمین',desc:'فلسطینیوں نے اسرائیلی زمین کی ضبطگی کے خلاف احتجاج کیا؛ ہر سال یومِ زمین کے طور پر منایا جاتا ہے۔',year:'1976'}}
  ],
  '03-31': [
    {en:{ev:'Expulsion from Spain',desc:'The Alhambra Decree is issued, expelling Jews from Spain; Muslims would face similar decrees shortly after.',year:'1492'},ar:{ev:'الطرد من إسبانيا',desc:'صدور مرسوم الحمراء بطرد اليهود من إسبانيا؛ والمسلمون سيواجهون مراسيم مماثلة بعد ذلك بوقت قصير.',year:'1492'},ur:{ev:'سپین سے اخراج',desc:'الہمبرا فرمان جاری ہوا، جس کے تحت یہودیوں کو سپین سے نکالا گیا؛ مسلمانوں کو بھی جلد ہی ایسے احکامات کا سامنا کرنا پڑا۔',year:'1492'}}
  ],
  '04-01': [
    {en:{ev:'Independence of Senegal',desc:'Senegal merges with the Sudanese Republic to form the Mali Federation.',year:'1960'},ar:{ev:'استقلال السنغال',desc:'اندماج السنغال مع جمهورية السودان لتشكيل اتحاد مالي.',year:'1960'},ur:{ev:'سینیگال کی آزادی',desc:'سینیگال نے سوڈانیہ جمہوریہ کے ساتھ مل کر مالی فیڈریشن قائم کی۔',year:'1960'}}
  ],
  '04-02': [
    {en:{ev:'Death of Fatih Sultan Mehmed',desc:'(May 3 is actual, April 2 used in some older Julian calendars). Arab revolt captures Aqaba.',year:'1917'},ar:{ev:'وفاة فاتح السلطان محمد',desc:'(3 مايو هو التاريخ الفعلي، 2 أبريل مستخدم في بعض التقويمات اليوليانية القديمة). الثورة العربية تستولي على العقبة.',year:'1917'},ur:{ev:'فاتح سلطان محمد کا انتقال',desc:'(اصل تاریخ 3 مئی ہے، 2 اپریل کچھ پرانے جولین کیلنڈرز میں استعمال ہوتی ہے) عرب بغاوت نے عقابہ پر قبضہ کیا۔',year:'1917'}}
  ],
  '04-03': [
    {en:{ev:'Death of Al-Biruni',desc:'The great Khwarazmian scholar and polymath passes away.',year:'1048'},ar:{ev:'وفاة البيروني',desc:'وفاة العالم الكبير الخوارزمي والموسوعي.',year:'1048'},ur:{ev:'البیرونی کا انتقال',desc:'عظیم خوارزمی عالم اور دانشور کا انتقال ہوا۔',year:'1048'}}
  ],
  '04-04': [
    {en:{ev:'Execution of Zulfikar Ali Bhutto',desc:'The former Prime Minister of Pakistan is executed by the military regime.',year:'1979'},ar:{ev:'إعدام ذو الفقار علي بوتو',desc:'إعدام رئيس وزراء باكستان السابق على يد النظام العسكري.',year:'1979'},ur:{ev:'ذوالفقار علی بھٹو کی پھانسی',desc:'پاکستان کے سابق وزیر اعظم کو فوجی حکومت نے پھانسی دی۔',year:'1979'}}
  ],
  '04-05': [
    {en:{ev:'Death of Ibn Hazm',desc:'The Andalusian polymath, historian, and Zahiri jurist dies.',year:'1064'},ar:{ev:'وفاة ابن حزم',desc:'وفاة الموسوعي الأندلسي والمؤرخ والفقهي الظاهري.',year:'1064'},ur:{ev:'ابن حزم کا انتقال',desc:'اندلس کے دانشور، مورخ اور ظاہری فقہ کے عالم کا انتقال ہوا۔',year:'1064'}}
  ],
  '04-06': [
    {en:{ev:'Siege of Constantinople Begins',desc:'Ottoman forces under Sultan Mehmed II begin the siege of the Byzantine capital.',year:'1453'},ar:{ev:'بداية حصار القسطنطينية',desc:'قوات عثمانية بقيادة السلطان محمد الثاني تبدأ حصار عاصمة البيزنطيين.',year:'1453'},ur:{ev:'قسطنطنیہ کا محاصرہ شروع',desc:'سلطان محمد دوم کی قیادت میں عثمانی افواج نے بازنطینی دارالحکومت کا محاصرہ شروع کیا۔',year:'1453'}}
  ],
  '04-07': [
    {en:{ev:'Birth of Al-Dhahabi',desc:'The prominent Shafi\'i scholar and historian of Islam is born in Damascus.',year:'1274'},ar:{ev:'ميلاد الذهبي',desc:'ميلاد العالم الشافعي والمؤرخ الإسلامي البارز في دمشق.',year:'1274'},ur:{ev:'الذهبی کی پیدائش',desc:'دمشق میں مشہور شافعی عالم اور اسلامی مورخ کی پیدائش۔',year:'1274'}}
  ],
  '04-08': [
    {en:{ev:'Bahr al-Baqar Massacre',desc:'Israeli Air Force bombs an Egyptian primary school during the War of Attrition.',year:'1970'},ar:{ev:'مجزرة بحر البقر',desc:'القوات الجوية الإسرائيلية تقصف مدرسة ابتدائية مصرية خلال حرب الاستنزاف.',year:'1970'},ur:{ev:'بحر البقر قتل عام',desc:'اسرائیلی فضائیہ نے جنگِ خستگی کے دوران ایک مصری پرائمری اسکول کو بمباری کی۔',year:'1970'}}
  ],
  '04-09': [
    {en:{ev:'Fall of Baghdad (Modern)',desc:'US forces capture Baghdad, effectively ending the rule of Saddam Hussein.',year:'2003'},ar:{ev:'سقوط بغداد (الحديث)',desc:'قوات الولايات المتحدة تسيطر على بغداد، منهية حكم صدام حسين.',year:'2003'},ur:{ev:'بغداد کا سقوط (جدید)',desc:'امریکی افواج نے بغداد پر قبضہ کیا، جس سے صدام حسین کی حکومت کا خاتمہ ہوا۔',year:'2003'}}
  ],
  '04-10': [
    {en:{ev:'Death of Khadija',desc:'(Traditional approximate Gregorian) The first wife of Prophet Muhammad and first convert to Islam passes away.',year:'619'},ar:{ev:'وفاة خديجة',desc:'(التقويم الميلادي التقريبي التقليدي) وفاة أول زوجة للنبي محمد وأول من أسلم من النساء.',year:'619'},ur:{ev:'خدیجہ کا انتقال',desc:'(روایتی اندازہ شدہ گریگورین) پیغمبر محمد کی پہلی زوجہ اور اسلام قبول کرنے والی پہلی خاتون کا انتقال ہو گیا۔',year:'619'}}
  ],
  '04-11': [
    {en:{ev:'Treaty of Erzurum',desc:'A border treaty is signed between the Ottoman and Qajar (Persian) empires.',year:'1847'},ar:{ev:'معاهدة أرضروم',desc:'توقيع معاهدة حدود بين الإمبراطورية العثمانية والإمبراطورية القاجارية (الفارسية).',year:'1847'},ur:{ev:'معاہدہ ارز روم',desc:'عثمانی اور قاجار (فارسی) سلطنتوں کے درمیان سرحدی معاہدہ طے پایا۔',year:'1847'}}
  ],
  '04-12': [
    {en:{ev:'Birth of Al-Ghazali',desc:'Alternative traditional birth date for the influential Islamic theologian.',year:'1058'},ar:{ev:'ميلاد الغزالي',desc:'تاريخ ميلاد تقليدي بديل للعالم الإسلامي المؤثر في علم الكلام.',year:'1058'},ur:{ev:'الغزالی کی پیدائش',desc:'مؤثر اسلامی الہیات دان کی متبادل روایتی تاریخ پیدائش۔',year:'1058'}}
  ],
  '04-13': [
    {en:{ev:'Jallianwala Bagh Massacre',desc:'British troops massacre hundreds of unarmed Indians, including many Muslims, in Amritsar.',year:'1919'},ar:{ev:'مجزرة جاليانوالا باغ',desc:'قوات بريطانية تقتل المئات من الهنود العزل، بمن فيهم العديد من المسلمين، في أمريتسار.',year:'1919'},ur:{ev:'جلیانوالہ باغ قتل عام',desc:'برطانوی فوج نے امرتسر میں سینکڑوں بے ہتھیار ہندوستانیوں بشمول بہت سے مسلمانوں کا قتل عام کیا۔',year:'1919'}}
  ],
  '04-14': [
    {en:{ev:'Al-Anfal Campaign',desc:'The Iraqi Ba\'athist regime begins the most intense phase of its genocidal campaign against the Kurds.',year:'1988'},ar:{ev:'حملة الأنفال',desc:'يبدأ النظام البعثي العراقي المرحلة الأكثر شدة من حملته الإبادة الجماعية ضد الأكراد.',year:'1988'},ur:{ev:'الانفال مہم',desc:'عراقی بعثی حکومت کردوں کے خلاف اپنے نسل کش حملے کے سب سے شدید مرحلے کا آغاز کرتی ہے۔',year:'1988'}}
  ],
  '04-15': [
    {en:{ev:'Al-Aqsa Clashes',desc:'Major clashes begin between Palestinians and Israeli police at the Al-Aqsa compound (frequent occurrence on this day in recent years).',year:'2022'},ar:{ev:'اشتباكات الأقصى',desc:'تبدأ اشتباكات كبيرة بين الفلسطينيين والشرطة الإسرائيلية في مجمع الأقصى (تكرار متكرر في هذا اليوم في السنوات الأخيرة).',year:'2022'},ur:{ev:'اقصیٰ کے جھڑپیں',desc:'فلسطینیوں اور اسرائیلی پولیس کے درمیان اقصیٰ کمپاؤنڈ میں شدید جھڑپیں شروع ہو جاتی ہیں (حالیہ سالوں میں اس دن اکثر وقوع پزیر)۔',year:'2022'}}
  ],
  '04-16': [
    {en:{ev:'Battle of Mount Tabor',desc:'Napoleon\'s French army defeats a larger Ottoman force in the Middle East.',year:'1799'},ar:{ev:'معركة جبل الطابور',desc:'هزمت قوات نابليون الفرنسية قوة عثمانية أكبر في الشرق الأوسط.',year:'1799'},ur:{ev:'معرکہ جبل طابور',desc:'نیپولین کی فرانسیسی فوج نے مشرق وسطیٰ میں بڑی عثمانی فوج کو شکست دی۔',year:'1799'}}
  ],
  '04-17': [
    {en:{ev:'Evacuation Day (Syria)',desc:'The last French troops leave Syria, marking full independence.',year:'1946'},ar:{ev:'يوم الإجلاء (سوريا)',desc:'تغادر آخر القوات الفرنسية سوريا، معلنة الاستقلال الكامل.',year:'1946'},ur:{ev:'دنِ انخلا (شام)',desc:'آخری فرانسیسی فوجی شام سے روانہ ہو جاتے ہیں، مکمل آزادی کا نشان۔',year:'1946'}}
  ],
  '04-18': [
    {en:{ev:'Death of Al-Zamakhshari',desc:'The Mu\'tazilite scholar and author of the tafsir Al-Kashshaf dies.',year:'1144'},ar:{ev:'وفاة الزمخشري',desc:'وفاة العالم المعتزلي ومؤلف تفسير الكشاف.',year:'1144'},ur:{ev:'الزمخشری کا انتقال',desc:'معتزلہ عالم اور تفسیر الکشاف کے مصنف کا انتقال۔',year:'1144'}}
  ],
  '04-19': [
    {en:{ev:'Arab Revolt in Palestine',desc:'The 1936-1939 Arab revolt against British mandate and Jewish immigration begins.',year:'1936'},ar:{ev:'الثورة العربية في فلسطين',desc:'بداية الثورة العربية 1936-1939 ضد الانتداب البريطاني والهجرة اليهودية.',year:'1936'},ur:{ev:'فلسطین میں عرب بغاوت',desc:'1936-1939 کی عرب بغاوت برطانوی مینڈیٹ اور یہودی ہجرت کے خلاف شروع ہوتی ہے۔',year:'1936'}}
  ],
  '04-20': [
    {en:{ev:'Birth of Muhammad',desc:'Some historians suggest April 20 as the Gregorian equivalent of 12 Rabi\' al-Awwal in the Year of the Elephant.',year:'570'},ar:{ev:'ميلاد محمد',desc:'يقترح بعض المؤرخين 20 أبريل كمعادل ميلادي لـ 12 ربيع الأول في عام الفيل.',year:'570'},ur:{ev:'محمد کی پیدائش',desc:'کچھ مورخین 20 اپریل کو ہاتھی کے سال میں 12 ربیع الاول کے برابر گریگورین تاریخ کے طور پر تجویز کرتے ہیں۔',year:'570'}}
  ],
  '04-21': [
    {en:{ev:'Death of Muhammad Iqbal',desc:'The poet, philosopher, and ideological founder of Pakistan passes away.',year:'1938'},ar:{ev:'وفاة محمد إقبال',desc:'وفاة الشاعر والفيلسوف والمؤسس الأيديولوجي لباكستان.',year:'1938'},ur:{ev:'محمد اقبال کا انتقال',desc:'شاعر، فلسفی اور پاکستان کے نظریاتی بانی کا انتقال۔',year:'1938'}}
  ],
  '04-22': [
    {en:{ev:'Ottoman Ships Moved Overland',desc:'Sultan Mehmed II dramatically orders his ships dragged overland into the Golden Horn to bypass Byzantine chains.',year:'1453'},ar:{ev:'نقل السفن العثمانية بريًا',desc:'أمر السلطان محمد الثاني بسحب سفنه بريًا إلى القرن الذهبي لتجاوز سلاسل البيزنطيين.',year:'1453'},ur:{ev:'عثمانی جہازوں کی زمینی منتقلی',desc:'سلطان محمد دوم نے اپنے جہازوں کو بازنطینی زنجیروں کو عبور کرنے کے لیے گولڈن ہارن تک زمینی راستے سے کھینچنے کا حکم دیا۔',year:'1453'}}
  ],
  '04-23': [
    {en:{ev:'Turkish Grand National Assembly',desc:'The TBMM is founded in Ankara, rejecting the authority of the Sultan in Istanbul.',year:'1920'},ar:{ev:'الجمعية الوطنية الكبرى التركية',desc:'تأسيس الجمعية الوطنية الكبرى التركية في أنقرة، رافضة سلطة السلطان في إسطنبول.',year:'1920'},ur:{ev:'ترکی کی عظیم قومی اسمبلی',desc:'ٹی بی ایم ایم انقرہ میں قائم کی گئی، استنبول میں سلطان کی اتھارٹی کو مسترد کیا۔',year:'1920'}}
  ],
  '04-24': [
    {en:{ev:'Russo-Turkish War Begins',desc:'The Russian Empire declares war on the Ottoman Empire.',year:'1877'},ar:{ev:'بداية الحرب الروسية التركية',desc:'إعلان الإمبراطورية الروسية الحرب على الإمبراطورية العثمانية.',year:'1877'},ur:{ev:'روسی-عثمانی جنگ کا آغاز',desc:'روسی سلطنت نے عثمانی سلطنت پر جنگ کا اعلان کیا۔',year:'1877'}}
  ],
  '04-25': [
    {en:{ev:'Battle of Gallipoli Begins',desc:'Allied troops land at Gallipoli; they face fierce Ottoman resistance led by Mustafa Kemal.',year:'1915'},ar:{ev:'بداية معركة جاليبولي',desc:'هبوط قوات الحلفاء في جاليبولي؛ تواجه مقاومة عثمانية شرسة بقيادة مصطفى كمال.',year:'1915'},ur:{ev:'معرکہ گلیپولی کا آغاز',desc:'متحدہ افواج گلیپولی میں اترتی ہیں؛ وہ مصطفیٰ کمال کی قیادت میں شدید عثمانی مزاحمت کا سامنا کرتی ہیں۔',year:'1915'}}
  ],
  '04-26': [
    {en:{ev:'Birth of Nizam al-Mulk',desc:'The influential vizier of the Seljuk Empire is born.',year:'1018'},ar:{ev:'ميلاد نظام الملك',desc:'ميلاد الوزير المؤثر في الدولة السلجوقية.',year:'1018'},ur:{ev:'نظام الملک کی پیدائش',desc:'سلجوقی سلطنت کے مؤثر وزیر کی پیدائش۔',year:'1018'}}
  ],
  '04-27': [
    {en:{ev:'Saur Revolution',desc:'The communist People\'s Democratic Party of Afghanistan overthrows the government, sparking long-term conflict.',year:'1978'},ar:{ev:'ثورة ثور',desc:'انقلاب الحزب الديمقراطي الشعبي الشيوعي في أفغانستان، مما أشعل صراعًا طويل الأمد.',year:'1978'},ur:{ev:'سور انقلاب',desc:'افغانستان کی کمیونسٹ پیپلز ڈیموکریٹک پارٹی حکومت کا تختہ الٹتی ہے، طویل مدتی تنازعہ شروع ہوتا ہے۔',year:'1978'}}
  ],
  '04-28': [
    {en:{ev:'Battle of Qarqar',desc:'(Ancient history, but region relevant) Death of Shajar al-Durr, the female Sultan of Egypt.',year:'1257'},ar:{ev:'معركة قرقر',desc:'(تاريخ قديم، لكن ذو صلة بالمنطقة) وفاة شجر الدر، السلطانة المصرية.',year:'1257'},ur:{ev:'معرکہ قرقر',desc:'(قدیم تاریخ، مگر متعلقہ خطہ) مصر کی خاتون سلطان شجر الدر کا انتقال۔',year:'1257'}}
  ],
  '04-29': [
    {en:{ev:'Fall of Kut',desc:'British forces surrender to the Ottoman army at Kut al-Amara in Mesopotamia during WWI.',year:'1916'},ar:{ev:'سقوط الكوت',desc:'استسلام القوات البريطانية للجيش العثماني في الكوت بالعراق خلال الحرب العالمية الأولى.',year:'1916'},ur:{ev:'کوت کا سقوط',desc:'برطانوی افواج پہلی جنگ عظیم کے دوران میسوپوٹیمیا کے کوٹ الامارہ میں عثمانی فوج کے سامنے ہتھیار ڈال دیتی ہیں۔',year:'1916'}}
  ],
  '04-30': [
    {en:{ev:'Death of Mahmud of Ghazni',desc:'The ruler of the Ghaznavid Empire, who launched numerous campaigns into India, passes away.',year:'1030'},ar:{ev:'وفاة محمود الغزنوي',desc:'وفاة حاكم الدولة الغزنوية الذي شن حملات عديدة على الهند.',year:'1030'},ur:{ev:'محمود غزنوی کا انتقال',desc:'غزنوی سلطنت کے حکمران، جنہوں نے بھارت پر متعدد حملے کیے، کا انتقال۔',year:'1030'}}
  ],
  '05-01': [
    {en:{ev:'Assassination of Umar II',desc:'The highly revered Umayyad Caliph, often called the 5th Rashidun, dies (likely poisoned).',year:'720'},ar:{ev:'اغتيال عمر الثاني',desc:'وفاة الخليفة الأموي المحترم جدًا، الذي يُطلق عليه غالبًا خامس الخلفاء الراشدين (على الأرجح مسموم).',year:'720'},ur:{ev:'عمر دوم کا قتل',desc:'بہت معزز اموی خلیفہ، جنہیں پانچویں راشدون بھی کہا جاتا ہے، کا انتقال (ممکنہ طور پر زہر دیا گیا)۔',year:'720'}}
  ],
  '05-02': [
    {en:{ev:'Death of Osama bin Laden',desc:'The founder of Al-Qaeda is killed by US forces in Abbottabad, Pakistan.',year:'2011'},ar:{ev:'وفاة أسامة بن لادن',desc:'مقتل مؤسس القاعدة على يد القوات الأمريكية في أبوت آباد، باكستان.',year:'2011'},ur:{ev:'اسامہ بن لادن کا قتل',desc:'القاعدہ کے بانی کو امریکی افواج نے ایبٹ آباد، پاکستان میں ہلاک کیا۔',year:'2011'}}
  ],
  '05-03': [
    {en:{ev:'Death of Mehmed the Conqueror',desc:'Sultan Mehmed II, who conquered Constantinople, passes away.',year:'1481'},ar:{ev:'وفاة محمد الفاتح',desc:'وفاة السلطان محمد الثاني، فاتح القسطنطينية.',year:'1481'},ur:{ev:'فتح محمد دوم کا انتقال',desc:'سلطان محمد دوم، جنہوں نے قسطنطنیہ فتح کیا، کا انتقال۔',year:'1481'}}
  ],
  '05-04': [
    {en:{ev:'Capture of Seringapatam',desc:'Tipu Sultan, the Tiger of Mysore, is killed defending his capital against the British.',year:'1799'},ar:{ev:'احتلال سيرينجاباتام',desc:'مقتل تيبو سلطان، نمر ميسور، أثناء دفاعه عن عاصمته ضد البريطانيين.',year:'1799'},ur:{ev:'سیرنگا پاٹم کی گرفتاری',desc:'میسور کے شیر تیپو سلطان اپنی راجدھانی کی دفاع کرتے ہوئے برطانویوں کے ہاتھوں مارے جاتے ہیں۔',year:'1799'}}
  ],
  '05-05': [
    {en:{ev:'Death of Napoleon (Impact on Egypt)',desc:'Though not Muslim, his death marked the end of an era that profoundly shook Mamluk Egypt.',year:'1821'},ar:{ev:'وفاة نابليون (تأثيره على مصر)',desc:'على الرغم من أنه لم يكن مسلماً، إلا أن وفاته مثلت نهاية عصر هز مصر المملوكية بشكل عميق.',year:'1821'},ur:{ev:'نیپولین کا انتقال (مصر پر اثرات)',desc:'اگرچہ مسلمان نہیں تھا، اس کی موت نے ایک دور کا خاتمہ کیا جس نے مملوک مصر کو گہرائی سے ہلا کر رکھ دیا۔',year:'1821'}}
  ],
  '05-06': [
    {en:{ev:'Martyrs\' Day (Lebanon/Syria)',desc:'Commemorates the Arab nationalists executed in Damascus and Beirut by Ottoman Jamal Pasha.',year:'1916'},ar:{ev:'يوم الشهداء (لبنان/سوريا)',desc:'يحيي ذكرى القوميين العرب الذين أُعدموا في دمشق وبيروت على يد جمال باشا العثماني.',year:'1916'},ur:{ev:'یوم شہداء (لبنان/شام)',desc:'دمشق اور بیروت میں عثمانی جمال پاشا کے ہاتھوں پھانسی دیے گئے عرب قوم پرستوں کی یاد میں منایا جاتا ہے۔',year:'1916'}}
  ],
  '05-07': [
    {en:{ev:'Death of Al-Tabari',desc:'The highly influential Persian scholar, historian, and exegete passes away.',year:'923'},ar:{ev:'وفاة الطبري',desc:'وفاة العالم الفارسي المؤثر جداً والمؤرخ والمفسر.',year:'923'},ur:{ev:'الطبری کا انتقال',desc:'بہت مؤثر فارسی عالم، مورخ، اور مفسر کا انتقال ہوا۔',year:'923'}}
  ],
  '05-08': [
    {en:{ev:'Setif Massacre',desc:'French forces massacre thousands of Algerians following protests demanding independence.',year:'1945'},ar:{ev:'مجزرة سطيف',desc:'قوات فرنسية تقتل آلاف الجزائريين بعد احتجاجات تطالب بالاستقلال.',year:'1945'},ur:{ev:'سیٹیف قتل عام',desc:'فرانسیسی افواج نے آزادی کے مطالبے پر احتجاج کرنے والے ہزاروں الجزائریوں کا قتل عام کیا۔',year:'1945'}}
  ],
  '05-09': [
    {en:{ev:'Sykes-Picot Agreement',desc:'Britain and France secretly agree to divide the Arab territories of the Ottoman Empire.',year:'1916'},ar:{ev:'اتفاقية سايكس بيكو',desc:'اتفاق سري بين بريطانيا وفرنسا لتقسيم الأراضي العربية في الإمبراطورية العثمانية.',year:'1916'},ur:{ev:'سائکس-پیکو معاہدہ',desc:'برطانیہ اور فرانس نے خفیہ طور پر عثمانی سلطنت کی عرب زمینوں کو تقسیم کرنے پر اتفاق کیا۔',year:'1916'}}
  ],
  '05-10': [
    {en:{ev:'Indian Rebellion of 1857',desc:'Sepoys, including many Muslims trying to restore the Mughal Emperor, mutiny against the British.',year:'1857'},ar:{ev:'ثورة الهند عام 1857',desc:'تمرد الجنود الهنود، بمن فيهم العديد من المسلمين الذين حاولوا استعادة الإمبراطور المغولي، ضد البريطانيين.',year:'1857'},ur:{ev:'1857 کی بھارتی بغاوت',desc:'سپاہیوں نے، جن میں بہت سے مسلمان تھے جو مغل بادشاہ کو بحال کرنا چاہتے تھے، برطانوی حکومت کے خلاف بغاوت کی۔',year:'1857'}}
  ],
  '05-11': [
    {en:{ev:'Death of Ghazan Khan',desc:'The Mongol Ilkhanate ruler who converted to Islam passes away.',year:'1304'},ar:{ev:'وفاة غازان خان',desc:'وفاة حاكم الإلخان المغولي الذي اعتنق الإسلام.',year:'1304'},ur:{ev:'غزن خان کا انتقال',desc:'منگول ایلخان سلطنت کے حکمران جو اسلام قبول کر چکے تھے، کا انتقال ہوا۔',year:'1304'}}
  ],
  '05-12': [
    {en:{ev:'Conquest of Ceuta',desc:'The Portuguese capture Ceuta from the Marinid Sultanate, beginning European expansion in Africa.',year:'1415'},ar:{ev:'فتح سبتة',desc:'البرتغاليون يستولون على سبتة من السلطنة المرينية، بداية التوسع الأوروبي في أفريقيا.',year:'1415'},ur:{ev:'سیوٹا کا فتح',desc:'پرتگالیوں نے مارنڈ سلطانیت سے سیوٹا پر قبضہ کیا، جو افریقہ میں یورپی توسیع کا آغاز تھا۔',year:'1415'}}
  ],
  '05-13': [
    {en:{ev:'Death of Hasan ibn Ali',desc:'(Traditional Gregorian approximate) The grandson of Prophet Muhammad passes away in Medina.',year:'670'},ar:{ev:'وفاة الحسن بن علي',desc:'(تقريب تقليدي بالتقويم الميلادي) وفاة حفيد النبي محمد في المدينة.',year:'670'},ur:{ev:'حسن ابن علی کا انتقال',desc:'(روایتی گریگورین اندازہ) پیغمبر محمد کے نواسے کا مدینہ میں انتقال ہوا۔',year:'670'}}
  ],
  '05-14': [
    {en:{ev:'Declaration of the State of Israel',desc:'The establishment of Israel leads to the First Arab-Israeli War (Nakba).',year:'1948'},ar:{ev:'إعلان دولة إسرائيل',desc:'تأسيس إسرائيل يؤدي إلى الحرب العربية الإسرائيلية الأولى (النكبة).',year:'1948'},ur:{ev:'دولت اسرائیل کا اعلان',desc:'اسرائیل کے قیام سے پہلی عرب-اسرائیلی جنگ (نکبہ) شروع ہوئی۔',year:'1948'}}
  ],
  '05-15': [
    {en:{ev:'Nakba Day',desc:'Palestinians commemorate the displacement of hundreds of thousands of Arabs during the 1948 war.',year:'1948'},ar:{ev:'يوم النكبة',desc:'الفلسطينيون يحيون ذكرى تهجير مئات الآلاف من العرب خلال حرب 1948.',year:'1948'},ur:{ev:'یوم نکبہ',desc:'فلسطینی 1948 کی جنگ کے دوران لاکھوں عربوں کی بے دخلی کو یاد کرتے ہیں۔',year:'1948'}}
  ],
  '05-16': [
    {en:{ev:'Arab Revolt',desc:'Sharif Hussein of Mecca officially declares the Arab Revolt against the Ottoman Empire.',year:'1916'},ar:{ev:'الثورة العربية',desc:'الشريف حسين من مكة يعلن رسمياً الثورة العربية ضد الإمبراطورية العثمانية.',year:'1916'},ur:{ev:'عرب بغاوت',desc:'مکہ کے شریف حسین نے باضابطہ طور پر عثمانی سلطنت کے خلاف عرب بغاوت کا اعلان کیا۔',year:'1916'}}
  ],
  '05-17': [
    {en:{ev:'Treaty of London',desc:'Ends the First Balkan War, resulting in massive territorial losses for the Ottoman Empire in Europe.',year:'1913'},ar:{ev:'معاهدة لندن',desc:'تنهي الحرب البلقانية الأولى، مما يؤدي إلى خسائر إقليمية ضخمة للإمبراطورية العثمانية في أوروبا.',year:'1913'},ur:{ev:'لندن کا معاہدہ',desc:'پہلی بلقان جنگ کا خاتمہ، جس کے نتیجے میں عثمانی سلطنت کو یورپ میں وسیع علاقائی نقصان ہوا۔',year:'1913'}}
  ],
  '05-18': [
    {en:{ev:'Fall of Acre',desc:'The Mamluk Sultanate captures Acre, the last major Crusader stronghold in the Levant.',year:'1291'},ar:{ev:'سقوط عكا',desc:'السلطنة المملوكية تستولي على عكا، آخر معقل صليبي كبير في الشام.',year:'1291'},ur:{ev:'عکر کا سقوط',desc:'مملوک سلطنت نے عکر پر قبضہ کیا، جو مشرق وسطیٰ میں آخری بڑے صلیبی قلعہ تھا۔',year:'1291'}}
  ],
  '05-19': [
    {en:{ev:'Start of Turkish War of Independence',desc:'Mustafa Kemal lands in Samsun to organize resistance against the partition of the Ottoman Empire.',year:'1919'},ar:{ev:'بداية حرب الاستقلال التركية',desc:'مصطفى كمال ينزل في سامسون لتنظيم المقاومة ضد تقسيم الإمبراطورية العثمانية.',year:'1919'},ur:{ev:'ترک جنگ آزادی کا آغاز',desc:'مصطفیٰ کمال نے عثمانی سلطنت کی تقسیم کے خلاف مزاحمت کے لیے سامسون میں قدم رکھا۔',year:'1919'}}
  ],
  '05-20': [
    {en:{ev:'Treaty of Jeddah',desc:'The UK recognizes the sovereignty of King Ibn Saud over Hejaz and Nejd.',year:'1927'},ar:{ev:'معاهدة جدة',desc:'المملكة المتحدة تعترف بسيادة الملك ابن سعود على الحجاز ونجد.',year:'1927'},ur:{ev:'جدہ کا معاہدہ',desc:'برطانیہ نے حجاز اور نجد پر بادشاہ ابن سعود کی خودمختاری کو تسلیم کیا۔',year:'1927'}}
  ],
  '05-21': [
    {en:{ev:'Circassian Exile',desc:'Commemorates the mass expulsion and genocide of Circassian Muslims by the Russian Empire.',year:'1864'},ar:{ev:'نفي الشركس',desc:'يحيي ذكرى الطرد الجماعي والإبادة الجماعية للمسلمين الشركس على يد الإمبراطورية الروسية.',year:'1864'},ur:{ev:'چرکس قبیلے کی جلاوطنی',desc:'روسی سلطنت کی طرف سے چرکس مسلمانوں کی بڑے پیمانے پر بے دخلی اور نسل کشی کی یاد میں۔',year:'1864'}}
  ],
  '05-22': [
    {en:{ev:'Unification of Yemen',desc:'North Yemen and South Yemen merge to form the Republic of Yemen.',year:'1990'},ar:{ev:'توحيد اليمن',desc:'اندماج شمال اليمن وجنوب اليمن لتشكيل جمهورية اليمن.',year:'1990'},ur:{ev:'یمن کا اتحاد',desc:'شمالی یمن اور جنوبی یمن کا انضمام ہو کر جمہوریہ یمن قائم ہوئی۔',year:'1990'}}
  ],
  '05-23': [
    {en:{ev:'Bab\'s Declaration',desc:'(Bahai history, but originates in Shia context). Independence of Eritrea from Ethiopia (has large Muslim pop).',year:'1993'},ar:{ev:'إعلان الباب',desc:'(تاريخ بهائي، لكنه ينشأ في سياق شيعي). استقلال إريتريا عن إثيوبيا (ذات سكان مسلمين كثر).',year:'1993'},ur:{ev:'باب کا اعلان',desc:'(بہائی تاریخ، لیکن شیعہ سیاق و سباق سے ماخوذ) اریٹیریا کی ایتھوپیا سے آزادی (جہاں بڑی مسلم آبادی ہے)۔',year:'1993'}}
  ],
  '05-24': [
    {en:{ev:'Liberation of South Lebanon',desc:'Israeli troops withdraw from southern Lebanon after 22 years of occupation.',year:'2000'},ar:{ev:'تحرير جنوب لبنان',desc:'انسحاب القوات الإسرائيلية من جنوب لبنان بعد 22 عاماً من الاحتلال.',year:'2000'},ur:{ev:'جنوبی لبنان کی آزادی',desc:'اسرائیلی فوج نے 22 سال کی قبضے کے بعد جنوبی لبنان سے انخلا کیا۔',year:'2000'}}
  ],
  '05-25': [
    {en:{ev:'Independence of Jordan',desc:'The Emirate of Transjordan becomes the independent Hashemite Kingdom of Jordan.',year:'1946'},ar:{ev:'استقلال الأردن',desc:'إمارة شرق الأردن تصبح المملكة الهاشمية الأردنية المستقلة.',year:'1946'},ur:{ev:'اردن کی آزادی',desc:'امارت ٹرانسجورڈن نے آزاد ہاشمی بادشاہت اردن کا روپ دھارا۔',year:'1946'}}
  ],
  '05-26': [
    {en:{ev:'Treaty of Turkmenchay',desc:'Qajar Iran loses the Erivan, Nakhchivan, and Talysh khanates to Russia.',year:'1828'},ar:{ev:'معاهدة تركمانشاي',desc:'إيران القاجارية تفقد خانات إيريفان، نخجوان، وتاليش لصالح روسيا.',year:'1828'},ur:{ev:'ترکمانچائے کا معاہدہ',desc:'قاجار ایران نے ایروان، نخجوان، اور تالش خانوں کو روس کو دے دیا۔',year:'1828'}}
  ],
  '05-27': [
    {en:{ev:'Turkish Coup d\'État',desc:'The Turkish military overthrows the democratically elected government of Adnan Menderes.',year:'1960'},ar:{ev:'الانقلاب العسكري التركي',desc:'الجيش التركي يطيح بالحكومة المنتخبة ديمقراطياً برئاسة عدنان مندريس.',year:'1960'},ur:{ev:'ترک فوجی بغاوت',desc:'ترک فوج نے عدنان مندریس کی جمہوری منتخب حکومت کا تختہ الٹ دیا۔',year:'1960'}}
  ],
  '05-28': [
    {en:{ev:'Republic Day (Azerbaijan)',desc:'The Azerbaijan Democratic Republic is founded, the first secular democratic Muslim-majority state.',year:'1918'},ar:{ev:'يوم الجمهورية (أذربيجان)',desc:'تأسيس جمهورية أذربيجان الديمقراطية، أول دولة ذات أغلبية مسلمة علمانية ديمقراطية.',year:'1918'},ur:{ev:'جمہوریہ کا دن (آذربائیجان)',desc:'آذربائیجان جمہوریہ کا قیام، جو پہلی سیکولر جمہوری مسلم اکثریتی ریاست تھی۔',year:'1918'}}
  ],
  '05-29': [
    {en:{ev:'Conquest of Constantinople',desc:'Sultan Mehmed II\'s Ottoman army captures the Byzantine capital, renaming it Istanbul.',year:'1453'},ar:{ev:'فتح القسطنطينية',desc:'جيش السلطان محمد الثاني العثماني يستولي على عاصمة البيزنطيين، ويعيد تسميتها إسطنبول.',year:'1453'},ur:{ev:'قسطنطنیہ کا فتح',desc:'سلطان محمد دوم کی عثمانی فوج نے بازنطینی دارالحکومت پر قبضہ کیا اور اسے استنبول کا نام دیا۔',year:'1453'}}
  ],
  '05-30': [
    {en:{ev:'Death of Ibn Khallikan',desc:'The prominent Shafi\'i Islamic scholar and biographer passes away.',year:'1282'},ar:{ev:'وفاة ابن خلكان',desc:'وفاة العالم الإسلامي الشافعي البارز والمؤرخ.',year:'1282'},ur:{ev:'ابن خلکان کا انتقال',desc:'معروف شافعی اسلامی عالم اور سوانح نگار کا انتقال ہو گیا۔',year:'1282'}}
  ],
  '05-31': [
    {en:{ev:'Mavi Marmara Incident',desc:'Israeli commandos board a Turkish flotilla bringing aid to Gaza, killing 10 activists.',year:'2010'},ar:{ev:'حادثة مافي مرمرة',desc:'قوات كوماندوز إسرائيلية تصعد على أسطول تركي يحمل مساعدات إلى غزة، وتقتل 10 ناشطين.',year:'2010'},ur:{ev:'ماوی مارمارا واقعہ',desc:'اسرائیلی کمانڈوز نے غزہ کی امداد لے جانے والے ترک بیڑے پر چڑھائی کی، 10 کارکنان کو ہلاک کیا۔',year:'2010'}}
  ],
  '06-01': [
    {en:{ev:'Assassination of Rashid Karami',desc:'The Lebanese Prime Minister is assassinated during the Lebanese Civil War.',year:'1987'},ar:{ev:'اغتيال رشيد كرامي',desc:'اغتيال رئيس وزراء لبنان خلال الحرب الأهلية اللبنانية.',year:'1987'},ur:{ev:'رشید کرامی کا قتل',desc:'لبنانی وزیر اعظم کو لبنانی خانہ جنگی کے دوران قتل کر دیا گیا۔',year:'1987'}}
  ],
  '06-02': [
    {en:{ev:'Fall of Jerusalem (Crusaders)',desc:'Wait, July 15. Death of Al-Maqqari, prominent Algerian historian of Al-Andalus.',year:'1632'},ar:{ev:'سقوط القدس (الصليبيون)',desc:'انتظر، 15 يوليو. وفاة المقري، المؤرخ الجزائري البارز للأندلس.',year:'1632'},ur:{ev:'یروشلم کا سقوط (صلیبی جنگجو)',desc:'رک جائیے، 15 جولائی۔ المقری کا انتقال، جو الاندلس کے معروف الجزائری مورخ تھے۔',year:'1632'}}
  ],
  '06-03': [
    {en:{ev:'Death of Ayatollah Khomeini',desc:'The Supreme Leader of Iran and founder of the Islamic Republic passes away.',year:'1989'},ar:{ev:'وفاة آية الله الخميني',desc:'وفاة القائد الأعلى لإيران ومؤسس الجمهورية الإسلامية.',year:'1989'},ur:{ev:'آیت اللہ خمینی کا انتقال',desc:'ایران کے سپریم لیڈر اور اسلامی جمہوریہ کے بانی کا انتقال ہو گیا۔',year:'1989'}}
  ],
  '06-04': [
    {en:{ev:'Treaty of Karlowitz (Preparations)',desc:'The first issue of the influential Egyptian newspaper Al-Ahram is published.',year:'1876'},ar:{ev:'معاهدة كارلوفيتش (التحضيرات)',desc:'صدور العدد الأول من صحيفة الأهرام المصرية المؤثرة.',year:'1876'},ur:{ev:'معاہدہ کارلووٹز (تیاری)',desc:'مصر کے بااثر اخبار الاہرام کا پہلا شمارہ شائع ہوا۔',year:'1876'}}
  ],
  '06-05': [
    {en:{ev:'Six-Day War Begins',desc:'Israel launches preemptive strikes against Egypt, Syria, and Jordan.',year:'1967'},ar:{ev:'بداية حرب الأيام الستة',desc:'إسرائيل تشن ضربات استباقية ضد مصر وسوريا والأردن.',year:'1967'},ur:{ev:'چھ روزہ جنگ کا آغاز',desc:'اسرائیل نے مصر، شام اور اردن پر پیشگی حملے کیے۔',year:'1967'}}
  ],
  '06-06': [
    {en:{ev:'First Lebanon War',desc:'Israel invades southern Lebanon to expel the PLO.',year:'1982'},ar:{ev:'الحرب اللبنانية الأولى',desc:'غزو إسرائيل جنوب لبنان لطرد منظمة التحرير الفلسطينية.',year:'1982'},ur:{ev:'پہلی لبنان جنگ',desc:'اسرائیل نے پی ایل او کو نکالنے کے لیے جنوبی لبنان پر حملہ کیا۔',year:'1982'}}
  ],
  '06-07': [
    {en:{ev:'Capture of the Old City',desc:'Israeli forces capture the Old City of Jerusalem, including Al-Aqsa Mosque, during the Six-Day War.',year:'1967'},ar:{ev:'احتلال المدينة القديمة',desc:'قوات إسرائيلية تحتل المدينة القديمة في القدس، بما في ذلك المسجد الأقصى، خلال حرب الأيام الستة.',year:'1967'},ur:{ev:'پرانے شہر کا قبضہ',desc:'چھ روزہ جنگ کے دوران اسرائیلی فوج نے یروشلم کے پرانے شہر اور مسجد اقصیٰ پر قبضہ کر لیا۔',year:'1967'}}
  ],
  '06-08': [
    {en:{ev:'Death of Prophet Muhammad',desc:'Prophet Muhammad passes away in Medina. (Traditional Gregorian date 12 Rabi\' al-Awwal, 11 AH).',year:'632'},ar:{ev:'وفاة النبي محمد',desc:'وفاة النبي محمد في المدينة المنورة. (التاريخ الميلادي التقليدي 12 ربيع الأول، 11 هـ).',year:'632'},ur:{ev:'حضرت محمد ﷺ کا انتقال',desc:'حضرت محمد ﷺ مدینہ میں وفات پا گئے۔ (روایتی گریگورین تاریخ 12 ربیع الاول، 11 ہجری)۔',year:'632'}}
  ],
  '06-09': [
    {en:{ev:'Death of Abu Talib',desc:'The uncle and protector of Prophet Muhammad passes away in Mecca.',year:'619'},ar:{ev:'وفاة أبو طالب',desc:'وفاة عم وحامي النبي محمد في مكة.',year:'619'},ur:{ev:'ابو طالب کا انتقال',desc:'حضرت محمد ﷺ کے چچا اور محافظ کا مکہ میں انتقال ہو گیا۔',year:'619'}}
  ],
  '06-10': [
    {en:{ev:'Arab Revolt Commences',desc:'Hussein bin Ali, Sharif of Mecca, officially launches the Arab Revolt against the Ottomans in Mecca.',year:'1916'},ar:{ev:'بدء الثورة العربية',desc:'الحسين بن علي، شريف مكة، يعلن رسميًا الثورة العربية ضد العثمانيين في مكة.',year:'1916'},ur:{ev:'عرب بغاوت کا آغاز',desc:'حسین بن علی، مکہ کے شریف، نے عثمانیوں کے خلاف مکہ میں عرب بغاوت کا باضابطہ آغاز کیا۔',year:'1916'}}
  ],
  '06-11': [
    {en:{ev:'Death of Al-Biruni',desc:'Alternative date for the death of the renowned scholar.',year:'1048'},ar:{ev:'وفاة البيروني',desc:'تاريخ بديل لوفاة العالم الشهير.',year:'1048'},ur:{ev:'البیرونی کا انتقال',desc:'معروف عالم کے انتقال کی متبادل تاریخ۔',year:'1048'}}
  ],
  '06-12': [
    {en:{ev:'Elections in Iran',desc:'Contentious presidential elections lead to the \"Green Movement\" protests.',year:'2009'},ar:{ev:'الانتخابات في إيران',desc:'انتخابات رئاسية مثيرة للجدل تؤدي إلى احتجاجات \"الحركة الخضراء\".',year:'2009'},ur:{ev:'ایران میں انتخابات',desc:'متنازعہ صدارتی انتخابات کے بعد \"گرین موومنٹ\" احتجاج شروع ہوا۔',year:'2009'}}
  ],
  '06-13': [
    {en:{ev:'Birth of Agricola',desc:'Defeat of the Ottoman army by Safavids at Battle of Sufiyan.',year:'1605'},ar:{ev:'ميلاد أجريكولا',desc:'هزيمة الجيش العثماني على يد الصفويين في معركة صفيان.',year:'1605'},ur:{ev:'ایگریکولا کی پیدائش',desc:'صفویوں نے معرکہ سفیان میں عثمانی فوج کو شکست دی۔',year:'1605'}}
  ],
  '06-14': [
    {en:{ev:'Battle of Marengo',desc:'Death of Sulayman al-Halabi, who assassinated French General Kléber in Egypt.',year:'1800'},ar:{ev:'معركة مارينغو',desc:'وفاة سليمان الحلبي، الذي اغتال الجنرال الفرنسي كليبر في مصر.',year:'1800'},ur:{ev:'معرکہ مارینگو',desc:'سلیمان الحلبي کا انتقال، جنہوں نے مصر میں فرانسیسی جنرل کلیبر کو قتل کیا تھا۔',year:'1800'}}
  ],
  '06-15': [
    {en:{ev:'Battle of Kosovo',desc:'A pivotal battle between the Ottoman Empire and an alliance of Serbian and Balkan forces.',year:'1389'},ar:{ev:'معركة كوسوفو',desc:'معركة حاسمة بين الإمبراطورية العثمانية وتحالف القوات الصربية والبلقانية.',year:'1389'},ur:{ev:'معرکہ کوسوو',desc:'عثمانی سلطنت اور سربیا و بلقان کی اتحادی افواج کے درمیان اہم جنگ۔',year:'1389'}}
  ],
  '06-16': [
    {en:{ev:'Death of Fakhr al-Din al-Razi',desc:'The prominent Persian Sunni Muslim theologian and philosopher passes away.',year:'1210'},ar:{ev:'وفاة فخر الدين الرازي',desc:'وفاة العالم الفارسي السني البارز والفيلسوف.',year:'1210'},ur:{ev:'فخر الدین الرازی کا انتقال',desc:'معروف فارسی سنی مسلم الہیات دان اور فلسفی کا انتقال ہو گیا۔',year:'1210'}}
  ],
  '06-17': [
    {en:{ev:'Death of Mumtaz Mahal',desc:'Empress consort of the Mughal Empire passes away; the Taj Mahal was built for her.',year:'1631'},ar:{ev:'وفاة ممتاز محل',desc:'وفاة زوجة الإمبراطور في الإمبراطورية المغولية؛ تم بناء تاج محل لها.',year:'1631'},ur:{ev:'ممتاز محل کا انتقال',desc:'مغل سلطنت کی ملکہ کا انتقال؛ تاج محل انہی کے لیے بنایا گیا تھا۔',year:'1631'}}
  ],
  '06-18': [
    {en:{ev:'Republic of Egypt Declared',desc:'The Egyptian monarchy is officially abolished, and a republic is declared.',year:'1953'},ar:{ev:'إعلان جمهورية مصر',desc:'إلغاء الملكية المصرية رسميًا وإعلان الجمهورية.',year:'1953'},ur:{ev:'مصر کی جمہوریہ کا اعلان',desc:'مصری بادشاہت کو باضابطہ طور پر ختم کر کے جمہوریہ کا اعلان کیا گیا۔',year:'1953'}}
  ],
  '06-19': [
    {en:{ev:'Independence of Kuwait',desc:'Kuwait formally declares independence from the United Kingdom.',year:'1961'},ar:{ev:'استقلال الكويت',desc:'الكويت تعلن استقلالها رسميًا عن المملكة المتحدة.',year:'1961'},ur:{ev:'کویت کی آزادی',desc:'کویت نے برطانیہ سے رسمی طور پر آزادی کا اعلان کیا۔',year:'1961'}}
  ],
  '06-20': [
    {en:{ev:'Battle of Naisus',desc:'Black Hole of Calcutta (involved Nawab of Bengal Siraj ud-Daulah).',year:'1756'},ar:{ev:'معركة نيسوس',desc:'الثقب الأسود في كلكتا (شمل نقيب البنغال سراج الدوله).',year:'1756'},ur:{ev:'معرکہ نیسس',desc:'کالکتہ کا بلیک ہول (جس میں بنگال کے نواب سراج الدولہ شامل تھے)۔',year:'1756'}}
  ],
  '06-21': [
    {en:{ev:'Battle of Vitoria',desc:'Death of Ibn Sina (Avicenna), the brilliant Persian polymath and physician.',year:'1037'},ar:{ev:'معركة فيتوريا',desc:'وفاة ابن سينا، العالم الفارسي العبقري والطبيب.',year:'1037'},ur:{ev:'معرکہ وٹوریا',desc:'ابن سینا (اویسینا) کا انتقال، جو ایک ذہین فارسی عالم اور طبیب تھے۔',year:'1037'}}
  ],
  '06-22': [
    {en:{ev:'Independence of Morocco',desc:'A French protectorate ends, recognizing the full independence of the nation. (Declaration).',year:'1956'},ar:{ev:'استقلال المغرب',desc:'نهاية الحماية الفرنسية، مع الاعتراف بالاستقلال الكامل للأمة. (إعلان).',year:'1956'},ur:{ev:'مراکشی آزادی',desc:'فرانسیسی سرپرستی کا خاتمہ، ملک کی مکمل آزادی کا اعلان۔',year:'1956'}}
  ],
  '06-23': [
    {en:{ev:'Battle of Plassey',desc:'The British East India Company defeats the Nawab of Bengal, marking the start of British rule in India.',year:'1757'},ar:{ev:'معركة بلاسّي',desc:'شركة الهند الشرقية البريطانية تهزم نقيب البنغال، مما يمثل بداية الحكم البريطاني في الهند.',year:'1757'},ur:{ev:'معرکہ پلاسی',desc:'برٹش ایسٹ انڈیا کمپنی نے بنگال کے نواب کو شکست دی، جو بھارت میں برطانوی حکمرانی کی ابتدا تھی۔',year:'1757'}}
  ],
  '06-24': [
    {en:{ev:'Battle of Zappolino',desc:'Ottoman Sultan Abdülaziz is deposed by his ministers.',year:'1876'},ar:{ev:'معركة زابلينو',desc:'إقالة السلطان العثماني عبد العزيز من قبل وزرائه.',year:'1876'},ur:{ev:'زاپولینو کی جنگ',desc:'عثمانی سلطان عبدالعزیز کو ان کے وزراء نے برطرف کر دیا۔',year:'1876'}}
  ],
  '06-25': [
    {en:{ev:'Death of Al-Razi',desc:'The influential Persian physician and polymath Rhazes dies.',year:'925'},ar:{ev:'وفاة الرازي',desc:'وفاة الطبيب الفارسي المؤثر والعالم الموسوعي الرازي.',year:'925'},ur:{ev:'الرازی کا انتقال',desc:'معروف فارسی طبیب اور دانشور رازی کا انتقال ہوا۔',year:'925'}}
  ],
  '06-26': [
    {en:{ev:'Independence of Madagascar',desc:'Signing of the UN Charter (Egypt, Iran, Iraq, Lebanon, Saudi Arabia, Syria, Turkey sign).',year:'1945'},ar:{ev:'استقلال مدغشقر',desc:'توقيع ميثاق الأمم المتحدة (مصر، إيران، العراق، لبنان، السعودية، سوريا، تركيا يوقعون).',year:'1945'},ur:{ev:'مڈغاسکر کی آزادی',desc:'اقوام متحدہ کے منشور پر دستخط (مصر، ایران، عراق، لبنان، سعودی عرب، شام، ترکی نے دستخط کیے)۔',year:'1945'}}
  ],
  '06-27': [
    {en:{ev:'Independence of Djibouti',desc:'Djibouti officially gains independence from France.',year:'1977'},ar:{ev:'استقلال جيبوتي',desc:'تحصل جيبوتي رسميًا على استقلالها من فرنسا.',year:'1977'},ur:{ev:'جبوتی کی آزادی',desc:'جبوتی نے باضابطہ طور پر فرانس سے آزادی حاصل کی۔',year:'1977'}}
  ],
  '06-28': [
    {en:{ev:'Assassination of Archduke Franz Ferdinand',desc:'Occurs in Sarajevo, sparking WWI and deeply involving the Ottoman Empire.',year:'1914'},ar:{ev:'اغتيال الأرشيدوق فرانز فرديناند',desc:'يحدث في سراييفو، مما يشعل الحرب العالمية الأولى ويشرك الإمبراطورية العثمانية بعمق.',year:'1914'},ur:{ev:'آرچ ڈیوک فرینز فرڈینینڈ کا قتل',desc:'یہ واقعہ سراجیو میں پیش آیا، جس نے پہلی جنگ عظیم کو جنم دیا اور عثمانی سلطنت کو گہرائی سے متاثر کیا۔',year:'1914'}}
  ],
  '06-29': [
    {en:{ev:'Caliphate Declared by ISIS',desc:'The terrorist group ISIS falsely declares a \"Caliphate\" in Iraq and Syria, widely condemned by Muslim scholars.',year:'2014'},ar:{ev:'إعلان الخلافة من قبل داعش',desc:'تعلن الجماعة الإرهابية داعش زورًا \"الخلافة\" في العراق وسوريا، مدانة على نطاق واسع من قبل العلماء المسلمين.',year:'2014'},ur:{ev:'داعش کی طرف سے خلافت کا اعلان',desc:'دہشت گرد تنظیم داعش نے عراق اور شام میں جھوٹے طور پر \"خلافت\" کا اعلان کیا، جس کی مسلم علماء نے سخت مذمت کی۔',year:'2014'}}
  ],
  '06-30': [
    {en:{ev:'Egyptian Protests',desc:'Massive protests against President Mohamed Morsi lead to a military coup.',year:'2013'},ar:{ev:'الاحتجاجات المصرية',desc:'احتجاجات ضخمة ضد الرئيس محمد مرسي تؤدي إلى انقلاب عسكري.',year:'2013'},ur:{ev:'مصر میں احتجاجات',desc:'صدر محمد مرسی کے خلاف وسیع احتجاجات کے نتیجے میں فوجی بغاوت ہوئی۔',year:'2013'}}
  ],
  '07-01': [
    {en:{ev:'Battle of the Boyne',desc:'Abd al-Rahman I\'s arrival in Al-Andalus. (Wait, Founding of the modern Saudi state by Ibn Saud).',year:'1932'},ar:{ev:'معركة البوين',desc:'وصول عبد الرحمن الأول إلى الأندلس. (انتظر، تأسيس الدولة السعودية الحديثة على يد ابن سعود).',year:'1932'},ur:{ev:'دی بائن کی جنگ',desc:'عبدالرحمن اول کا الاندلس میں آمد۔ (رکیں، ابن سعود کے ذریعے جدید سعودی ریاست کی بنیاد)۔',year:'1932'}}
  ],
  '07-02': [
    {en:{ev:'Burning of the Al-Aqsa Mosque',desc:'(Wait, that\'s August 21). Death of the influential Sufi master Rumi\'s father, Baha ud-Din Walad.',year:'1231'},ar:{ev:'حرق المسجد الأقصى',desc:'(انتظر، هذا في 21 أغسطس). وفاة والد الصوفي المؤثر الرومي، بهاء الدين ولد.',year:'1231'},ur:{ev:'مسجد الاقصیٰ کی آگ لگنا',desc:'(رکیں، یہ واقعہ 21 اگست کو ہوا) معروف صوفی استاد رومی کے والد بہاء الدین ولد کا انتقال۔',year:'1231'}}
  ],
  '07-03': [
    {en:{ev:'Egyptian Coup d\'État',desc:'The Egyptian military overthrows President Mohamed Morsi.',year:'2013'},ar:{ev:'الانقلاب العسكري المصري',desc:'الجيش المصري يطيح بالرئيس محمد مرسي.',year:'2013'},ur:{ev:'مصر میں فوجی بغاوت',desc:'مصری فوج نے صدر محمد مرسی کو برطرف کر دیا۔',year:'2013'}}
  ],
  '07-04': [
    {en:{ev:'Battle of Hattin',desc:'Saladin\'s Ayyubid forces decisively defeat the Crusader army, leading to the capture of Jerusalem.',year:'1187'},ar:{ev:'معركة حطين',desc:'قوات صلاح الدين الأيوبي تهزم جيش الصليبيين بشكل حاسم، مما يؤدي إلى استعادة القدس.',year:'1187'},ur:{ev:'حطین کی جنگ',desc:'صلاح الدین ایوبی کی فوج نے صلیبیوں کی فوج کو فیصلہ کن شکست دی، جس کے نتیجے میں یروشلم کا قبضہ ہوا۔',year:'1187'}}
  ],
  '07-05': [
    {en:{ev:'Independence of Algeria',desc:'Algeria officially gains independence from France after a brutal, 8-year war.',year:'1962'},ar:{ev:'استقلال الجزائر',desc:'تحصل الجزائر رسميًا على استقلالها من فرنسا بعد حرب دموية استمرت 8 سنوات.',year:'1962'},ur:{ev:'الجزائر کی آزادی',desc:'الجزائر نے فرانس سے 8 سالہ سخت جنگ کے بعد باضابطہ آزادی حاصل کی۔',year:'1962'}}
  ],
  '07-06': [
    {en:{ev:'Death of Richard the Lionheart',desc:'The Battle of Yarmouk (Wait, August). Execution of Thomas More. (Wait). Death of Mimar Sinan, the chief Ottoman architect.',year:'1588'},ar:{ev:'وفاة ريتشارد قلب الأسد',desc:'معركة اليرموك (انتظر، أغسطس). إعدام توماس مور. (انتظر). وفاة المعماري العثماني الرئيسي ميمار سنان.',year:'1588'},ur:{ev:'رچرڈ شیر دل کا انتقال',desc:'یارموک کی جنگ (رکیں، اگست)۔ تھامس مور کی پھانسی۔ (رکیں) معمار سنان، عثمانی کے چیف معمار کا انتقال۔',year:'1588'}}
  ],
  '07-07': [
    {en:{ev:'Bombings in London',desc:'Extremist attacks in London widely condemned by the global Islamic community.',year:'2005'},ar:{ev:'تفجيرات في لندن',desc:'هجمات متطرفة في لندن مدانة على نطاق واسع من قبل المجتمع الإسلامي العالمي.',year:'2005'},ur:{ev:'لندن میں بم دھماکے',desc:'لندن میں انتہا پسند حملوں کی عالمی اسلامی برادری نے سخت مذمت کی۔',year:'2005'}}
  ],
  '07-08': [
    {en:{ev:'Treaty of Hünkâr İskelesi',desc:'A treaty of alliance is signed between the Russian and Ottoman Empires.',year:'1833'},ar:{ev:'معاهدة هونكار إسكليسي',desc:'توقيع معاهدة تحالف بين الإمبراطورية الروسية والعثمانية.',year:'1833'},ur:{ev:'ہنکر اسکلیسی کا معاہدہ',desc:'روسی اور عثمانی سلطنتوں کے درمیان اتحاد کا معاہدہ طے پایا۔',year:'1833'}}
  ],
  '07-09': [
    {en:{ev:'Organization of African Unity',desc:'South Sudan Independence (Affects Muslim-majority Sudan).',year:'2011'},ar:{ev:'منظمة الوحدة الأفريقية',desc:'استقلال جنوب السودان (يؤثر على السودان ذي الأغلبية المسلمة).',year:'2011'},ur:{ev:'افریقی اتحاد کی تنظیم',desc:'جنوبی سوڈان کی آزادی (مسلم اکثریتی سوڈان پر اثر انداز)۔',year:'2011'}}
  ],
  '07-10': [
    {en:{ev:'Death of Abbas ibn Abd al-Muttalib',desc:'Uncle of Prophet Muhammad and ancestor of the Abbasid dynasty passes away.',year:'653'},ar:{ev:'وفاة العباس بن عبد المطلب',desc:'وفاة عم النبي محمد وأجداد الدولة العباسية.',year:'653'},ur:{ev:'عباس ابن عبدالمطلب کا انتقال',desc:'حضرت محمد ﷺ کے چچا اور عباسی خاندان کے جد کا انتقال۔',year:'653'}}
  ],
  '07-11': [
    {en:{ev:'Srebrenica Massacre',desc:'Over 8,000 Bosniak Muslim men and boys are massacred by Bosnian Serb forces.',year:'1995'},ar:{ev:'مجزرة سربرنيتشا',desc:'مجزرة لأكثر من 8000 رجل وصبي مسلم بوسني على يد قوات الصرب البوسنيين.',year:'1995'},ur:{ev:'سربرینیکا قتل عام',desc:'8000 سے زائد بوسنیاک مسلم مرد اور لڑکوں کا بوسنیا کے سرب فوجیوں نے قتل عام کیا۔',year:'1995'}}
  ],
  '07-12': [
    {en:{ev:'Start of the 2006 Lebanon War',desc:'Conflict begins between Israel and Hezbollah in Lebanon.',year:'2006'},ar:{ev:'بداية حرب لبنان 2006',desc:'اندلاع الصراع بين إسرائيل وحزب الله في لبنان.',year:'2006'},ur:{ev:'2006 لبنان جنگ کا آغاز',desc:'اسرائیل اور حزب اللہ کے درمیان لبنان میں تصادم شروع ہوا۔',year:'2006'}}
  ],
  '07-13': [
    {en:{ev:'Congress of Berlin',desc:'Redraws the map of the Balkans, significantly reducing Ottoman territory in Europe.',year:'1878'},ar:{ev:'مؤتمر برلين',desc:'إعادة رسم خريطة البلقان، مما يقلص بشكل كبير الأراضي العثمانية في أوروبا.',year:'1878'},ur:{ev:'برلن کانگریس',desc:'بلقان کا نقشہ دوبارہ بنایا گیا، جس سے یورپ میں عثمانی علاقے میں نمایاں کمی آئی۔',year:'1878'}}
  ],
  '07-14': [
    {en:{ev:'Revolution in Iraq',desc:'The 14 July Revolution overthrows the Hashemite monarchy in Iraq, establishing a republic.',year:'1958'},ar:{ev:'الثورة في العراق',desc:'ثورة 14 تموز تطيح بالملكية الهاشمية في العراق وتؤسس جمهورية.',year:'1958'},ur:{ev:'عراق میں انقلاب',desc:'14 جولائی کا انقلاب ہاشمی بادشاہت کو ختم کر کے جمہوریہ قائم کرتا ہے۔',year:'1958'}}
  ],
  '07-15': [
    {en:{ev:'Fall of Jerusalem (First Crusade)',desc:'Crusader forces breach the walls of Jerusalem and massacre its Muslim and Jewish inhabitants.',year:'1099'},ar:{ev:'سقوط القدس (الحملة الصليبية الأولى)',desc:'قوات الصليبيين تخترق أسوار القدس وتذبح سكانها المسلمين واليهود.',year:'1099'},ur:{ev:'یروشلم کا سقوط (پہلی صلیبی جنگ)',desc:'صلیبی فوج نے یروشلم کی دیواریں توڑ کر اس کے مسلم اور یہودی باشندوں کا قتل عام کیا۔',year:'1099'}}
  ],
  '07-16': [
    {en:{ev:'The Hijra Begins',desc:'(Approximate Gregorian) Prophet Muhammad begins the migration from Mecca to Medina; marks the start of the Islamic calendar.',year:'622'},ar:{ev:'بداية الهجرة',desc:'(تقريبًا بالتقويم الميلادي) يبدأ النبي محمد الهجرة من مكة إلى المدينة؛ وتعتبر بداية التقويم الإسلامي.',year:'622'},ur:{ev:'ہجرت کا آغاز',desc:'(تقریبی گریگورین) حضرت محمد ﷺ نے مکہ سے مدینہ کی ہجرت شروع کی؛ اسلامی کیلنڈر کا آغاز۔',year:'622'}}
  ],
  '07-17': [
    {en:{ev:'Ba\'athist Coup in Iraq',desc:'A bloodless coup brings the Ba\'ath Party, led by Ahmed Hassan al-Bakr, to power in Iraq.',year:'1968'},ar:{ev:'انقلاب البعث في العراق',desc:'انقلاب دموي يضع حزب البعث بقيادة أحمد حسن البكر في السلطة في العراق.',year:'1968'},ur:{ev:'عراق میں بعثی بغاوت',desc:'ایک بغیر خونریزی کے بغاوت نے احمد حسن البکر کی قیادت میں بعث پارٹی کو عراق میں اقتدار میں لایا۔',year:'1968'}}
  ],
  '07-18': [
    {en:{ev:'Bombing in AMIA',desc:'Death of the Umayyad Caliph Mu\'awiya I .',year:'680'},ar:{ev:'تفجير في أميّا',desc:'وفاة الخليفة الأموي معاوية الأول.',year:'680'},ur:{ev:'ایمیا میں بم دھماکہ',desc:'اموی خلیفہ معاویہ اول کا انتقال۔',year:'680'}}
  ],
  '07-19': [
    {en:{ev:'Tariq ibn Ziyad\'s Victory',desc:'Battle of Guadalete: Umayyad forces decisively defeat the Visigothic King Roderic, opening Spain to Muslim rule.',year:'711'},ar:{ev:'نصر طارق بن زياد',desc:'معركة وادي لكة: قوات الأمويين تهزم بشكل حاسم ملك القوط الغربي رودريك، فاتحة إسبانيا للحكم الإسلامي.',year:'711'},ur:{ev:'طارق بن زیاد کی فتح',desc:'معرکہ گوادالیت: اموی فوجوں نے ویزیگوٹھک بادشاہ روڈریک کو فیصلہ کن شکست دی، جس سے اسپین پر مسلم حکمرانی کا آغاز ہوا۔',year:'711'}}
  ],
  '07-20': [
    {en:{ev:'Turkish Invasion of Cyprus',desc:'Turkish military intervenes in Cyprus following a Greek-backed coup.',year:'1974'},ar:{ev:'الغزو التركي لقبرص',desc:'تدخل عسكري تركي في قبرص عقب انقلاب مدعوم من اليونان.',year:'1974'},ur:{ev:'قبرص پر ترک حملہ',desc:'یونانی حمایت یافتہ بغاوت کے بعد ترک فوجی قبرص میں مداخلت کرتے ہیں۔',year:'1974'}}
  ],
  '07-21': [
    {en:{ev:'Battle of the Pyramids',desc:'Napoleon\'s French forces defeat the Mamluk army in Egypt.',year:'1798'},ar:{ev:'معركة الأهرامات',desc:'قوات نابليون الفرنسية تهزم جيش المماليك في مصر.',year:'1798'},ur:{ev:'معرکہ اہرام',desc:'نیپولین کی فرانسیسی فوج نے مصر میں مملوک فوج کو شکست دی۔',year:'1798'}}
  ],
  '07-22': [
    {en:{ev:'Assassination of Naji al-Ali',desc:'The prominent Palestinian political cartoonist is shot in London.',year:'1987'},ar:{ev:'اغتيال ناجي العلي',desc:'رسم الكاريكاتير السياسي الفلسطيني البارز يُطلق عليه النار في لندن.',year:'1987'},ur:{ev:'ناجی العلی کا قتل',desc:'معروف فلسطینی سیاسی کارٹونسٹ کو لندن میں گولی مار دی گئی۔',year:'1987'}}
  ],
  '07-23': [
    {en:{ev:'Egyptian Revolution of 1952',desc:'The Free Officers Movement overthrows King Farouk of Egypt.',year:'1952'},ar:{ev:'ثورة مصر 1952',desc:'حركة الضباط الأحرار تطيح بالملك فاروق في مصر.',year:'1952'},ur:{ev:'مصر کا انقلاب 1952',desc:'فری آفیسرز تحریک نے مصر کے بادشاہ فاروق کو برطرف کیا۔',year:'1952'}}
  ],
  '07-24': [
    {en:{ev:'Treaty of Lausanne',desc:'Settles the borders of modern Turkey, officially ending the Ottoman Empire.',year:'1923'},ar:{ev:'معاهدة لوزان',desc:'تحدد حدود تركيا الحديثة، منهية رسميًا الإمبراطورية العثمانية.',year:'1923'},ur:{ev:'معاہدہ لوزان',desc:'جدید ترکی کی سرحدوں کا تعین کرتا ہے، اور سلطنت عثمانیہ کا باضابطہ خاتمہ کرتا ہے۔',year:'1923'}}
  ],
  '07-25': [
    {en:{ev:'Republic of Tunisia Declared',desc:'The monarchy is abolished and Habib Bourguiba becomes the first President of Tunisia.',year:'1957'},ar:{ev:'إعلان جمهورية تونس',desc:'إلغاء الملكية وتولي الحبيب بورقيبة أول رئيس لتونس.',year:'1957'},ur:{ev:'جمہوریہ تونس کا اعلان',desc:'بادشاہت ختم کی گئی اور حبیب بورقیبہ تونس کے پہلے صدر بنے۔',year:'1957'}}
  ],
  '07-26': [
    {en:{ev:'Nationalization of the Suez Canal',desc:'Gamal Abdel Nasser nationalizes the Suez Canal Company, precipitating the Suez Crisis.',year:'1956'},ar:{ev:'تأميم قناة السويس',desc:'جمال عبد الناصر يؤمم شركة قناة السويس، مما أدى إلى أزمة السويس.',year:'1956'},ur:{ev:'سوئز نہر کی قومی ملکیت',desc:'جمال عبدالناصر نے سوئز نہر کمپنی کو قومی ملکیت میں لے لیا، جس سے سوئز بحران شروع ہوا۔',year:'1956'}}
  ],
  '07-27': [
    {en:{ev:'Battle of Bapheus',desc:'Osman I defeats a Byzantine army, heralding the rise of the Ottoman state.',year:'1302'},ar:{ev:'معركة بفهيوس',desc:'عثمان الأول يهزم جيش بيزنطي، معلنًا صعود الدولة العثمانية.',year:'1302'},ur:{ev:'معرکہ بفیوس',desc:'عثمان اول نے بازنطینی فوج کو شکست دی، جس سے سلطنت عثمانیہ کا آغاز ہوا۔',year:'1302'}}
  ],
  '07-28': [
    {en:{ev:'Death of Timur\'s son Miran Shah',desc:'The Battle of Ankara (Timur defeats Ottoman Sultan Bayezid I, capturing him).',year:'1402'},ar:{ev:'وفاة ميران شاه ابن تيمور',desc:'معركة أنقرة (تيمور يهزم السلطان العثماني بايزيد الأول ويأسره).',year:'1402'},ur:{ev:'تیمور کے بیٹے میران شاہ کا انتقال',desc:'معرکہ انقرہ (تیمور نے عثمانی سلطان بایزید اول کو شکست دی اور گرفتار کیا)۔',year:'1402'}}
  ],
  '07-29': [
    {en:{ev:'Death of Shahab al-Din Yahya Suhrawardi',desc:'The founder of Illuminationist philosophy is executed in Aleppo.',year:'1191'},ar:{ev:'وفاة شهاب الدين يحيى السهروردي',desc:'مؤسس فلسفة الإشراق يُعدم في حلب.',year:'1191'},ur:{ev:'شہاب الدین یحییٰ سہروردی کا انتقال',desc:'روشنیات کے فلسفہ کے بانی کو حلب میں قتل کیا گیا۔',year:'1191'}}
  ],
  '07-30': [
    {en:{ev:'Death of Al-Kisa\'i',desc:'The prominent Muslim scholar of Arabic grammar passes away.',year:'804'},ar:{ev:'وفاة الكِسائي',desc:'وفاة العالم المسلم البارز في النحو العربي.',year:'804'},ur:{ev:'الکِسائی کا انتقال',desc:'عربی نحو کے معروف مسلم عالم کا انتقال ہوا۔',year:'804'}}
  ],
  '07-31': [
    {en:{ev:'Signing of the Taif Agreement',desc:'(Wait, October). Death of Abbas I of Persia.',year:'1629'},ar:{ev:'توقيع اتفاق الطائف',desc:'(انتظر، أكتوبر). وفاة عباس الأول الصفوي.',year:'1629'},ur:{ev:'معاہدہ طائف پر دستخط',desc:'(انتظار کریں، اکتوبر)۔ ایران کے عباس اول کا انتقال۔',year:'1629'}}
  ],
  '08-01': [
    {en:{ev:'Death of King Fahd',desc:'King Fahd of Saudi Arabia passes away, and Abdullah succeeds him.',year:'2005'},ar:{ev:'وفاة الملك فهد',desc:'وفاة الملك فهد ملك السعودية وتولي عبدالله الحكم.',year:'2005'},ur:{ev:'بادشاہ فہد کا انتقال',desc:'سعودی عرب کے بادشاہ فہد کا انتقال ہوا، اور عبداللہ نے ان کی جگہ لی۔',year:'2005'}}
  ],
  '08-02': [
    {en:{ev:'Iraqi Invasion of Kuwait',desc:'Saddam Hussein\'s Iraqi forces invade and annex Kuwait, starting the Gulf War crisis.',year:'1990'},ar:{ev:'الغزو العراقي للكويت',desc:'قوات صدام حسين العراقية تغزو وتضم الكويت، مما يبدأ أزمة حرب الخليج.',year:'1990'},ur:{ev:'عراق کا کویت پر حملہ',desc:'صدام حسین کی عراقی فوجوں نے کویت پر حملہ کیا اور اسے ضم کر لیا، جس سے خلیجی جنگ کا بحران شروع ہوا۔',year:'1990'}}
  ],
  '08-03': [
    {en:{ev:'Independence of Niger',desc:'Niger gains full independence from France.',year:'1960'},ar:{ev:'استقلال النيجر',desc:'النيجر تحصل على استقلالها الكامل من فرنسا.',year:'1960'},ur:{ev:'نائجر کی آزادی',desc:'نائجر نے فرانس سے مکمل آزادی حاصل کی۔',year:'1960'}}
  ],
  '08-04': [
    {en:{ev:'Beirut Port Explosion',desc:'A massive explosion of ammonium nitrate devastates the capital of Lebanon.',year:'2020'},ar:{ev:'انفجار مرفأ بيروت',desc:'انفجار ضخم لنترات الأمونيوم يدمر عاصمة لبنان.',year:'2020'},ur:{ev:'بیروت بندرگاہ کا دھماکہ',desc:'امونیم نائٹریٹ کے زبردست دھماکے نے لبنان کے دارالحکومت کو تباہ کر دیا۔',year:'2020'}}
  ],
  '08-05': [
    {en:{ev:'Revocation of Kashmir\'s Autonomy',desc:'India revokes the special autonomous status of Muslim-majority Jammu and Kashmir.',year:'2019'},ar:{ev:'إلغاء حكم كشمير الذاتي',desc:'الهند تلغي الوضع الخاص الذاتي لجامو وكشمير ذات الأغلبية المسلمة.',year:'2019'},ur:{ev:'کشمیر کی خودمختاری کا خاتمہ',desc:'بھارت نے مسلم اکثریتی جموں و کشمیر کی خصوصی خودمختار حیثیت ختم کر دی۔',year:'2019'}}
  ],
  '08-06': [
    {en:{ev:'Death of Al-Jahiz',desc:'The famous Mu\'tazili scholar, zoologist, and writer passes away in Basra.',year:'868'},ar:{ev:'وفاة الجاحظ',desc:'وفاة العالم المعتزلي الشهير وعالم الحيوان والكاتب في البصرة.',year:'868'},ur:{ev:'الجہیز کا انتقال',desc:'مشہور معتزلہ عالم، حیوانیات دان اور مصنف کا بصرہ میں انتقال ہوا۔',year:'868'}}
  ],
  '08-07': [
    {en:{ev:'US Embassy Bombings',desc:'Al-Qaeda bombs US embassies in Kenya and Tanzania.',year:'1998'},ar:{ev:'تفجيرات سفارات الولايات المتحدة',desc:'القاعدة تفجر سفارات الولايات المتحدة في كينيا وتنزانيا.',year:'1998'},ur:{ev:'امریکی سفارت خانوں پر بمباری',desc:'القاعدہ نے کینیا اور تنزانیہ میں امریکی سفارت خانوں کو بم سے نشانہ بنایا۔',year:'1998'}}
  ],
  '08-08': [
    {en:{ev:'End of the Iran-Iraq War',desc:'A UN-brokered ceasefire officially ends the devastating eight-year war.',year:'1988'},ar:{ev:'نهاية الحرب الإيرانية العراقية',desc:'وقف إطلاق النار برعاية الأمم المتحدة ينهي رسميًا الحرب المدمرة التي استمرت ثماني سنوات.',year:'1988'},ur:{ev:'ایران-عراق جنگ کا خاتمہ',desc:'اقوام متحدہ کے ثالثی سے آٹھ سالہ تباہ کن جنگ کا باضابطہ خاتمہ ہوا۔',year:'1988'}}
  ],
  '08-09': [
    {en:{ev:'Battle of Adrianople',desc:'(Roman). Death of Mahmoud Darwish, the Palestinian national poet.',year:'2008'},ar:{ev:'معركة أدريانوبل',desc:'(روماني). وفاة محمود درويش، الشاعر الوطني الفلسطيني.',year:'2008'},ur:{ev:'معرکہ ایڈریاناپول',desc:'(رومی)۔ فلسطینی قومی شاعر محمود درویش کا انتقال۔',year:'2008'}}
  ],
  '08-10': [
    {en:{ev:'Treaty of Sèvres',desc:'The victorious Allies attempt to partition the defeated Ottoman Empire (later overturned by Lausanne).',year:'1920'},ar:{ev:'معاهدة سيفر',desc:'حاول الحلفاء المنتصرون تقسيم الإمبراطورية العثمانية المهزومة (تم إلغاؤها لاحقًا بمعاهدة لوزان).',year:'1920'},ur:{ev:'معاہدہ سیور',desc:'فاتح اتحادیوں نے شکست خوردہ سلطنت عثمانیہ کو تقسیم کرنے کی کوشش کی (بعد میں لوزان نے اسے کالعدم قرار دیا)۔',year:'1920'}}
  ],
  '08-11': [
    {en:{ev:'Death of Al-Hasan al-Basri',desc:'The eminent early Islamic scholar and ascetic passes away.',year:'728'},ar:{ev:'وفاة الحسن البصري',desc:'وفاة العالم الإسلامي المبكر والزاهد البارز.',year:'728'},ur:{ev:'الہسن البصری کا انتقال',desc:'ابتدائی اسلامی عالم اور زاہد کا انتقال ہوا۔',year:'728'}}
  ],
  '08-12': [
    {en:{ev:'Battle of Ascalon',desc:'The Crusader army surprises and defeats the Fatimid forces sent to relieve Jerusalem.',year:'1099'},ar:{ev:'معركة عسقلان',desc:'جيش الصليبيين يفاجئ ويهزم قوات الفاطميين المرسلة لإنقاذ القدس.',year:'1099'},ur:{ev:'معرکہ اسقلون',desc:'صلیبی فوج نے یروشلم کی مدد کے لیے بھیجی گئی فاطمی فوج کو حیران کر کے شکست دی۔',year:'1099'}}
  ],
  '08-13': [
    {en:{ev:'Fall of Tenochtitlan',desc:'Death of Sultan Süleyman the Magnificent during the Siege of Szigetvár.',year:'1566'},ar:{ev:'سقوط تينوشتيتلان',desc:'وفاة السلطان سليمان القانوني خلال حصار سيغيتفار.',year:'1566'},ur:{ev:'ٹینوشٹٹلان کا سقوط',desc:'سزگیٹ وار کے محاصرے کے دوران سلطان سلیمان عظیم کا انتقال۔',year:'1566'}}
  ],
  '08-14': [
    {en:{ev:'Independence of Pakistan',desc:'Pakistan achieves independence from British rule as a homeland for Indian Muslims.',year:'1947'},ar:{ev:'استقلال باكستان',desc:'تحقق باكستان الاستقلال عن الحكم البريطاني كوطن للمسلمين الهنود.',year:'1947'},ur:{ev:'پاکستان کی آزادی',desc:'پاکستان نے برطانوی حکومت سے آزادی حاصل کی اور ہندوستانی مسلمانوں کے لیے وطن بنا۔',year:'1947'}}
  ],
  '08-15': [
    {en:{ev:'Battle of Yarmouk Starts',desc:'The decisive 6-day battle begins between Rashidun Caliphate and Byzantine Empire.',year:'636'},ar:{ev:'بداية معركة اليرموك',desc:'تبدأ المعركة الحاسمة التي استمرت 6 أيام بين الخلافة الراشدة والإمبراطورية البيزنطية.',year:'636'},ur:{ev:'معرکہ یرموک کا آغاز',desc:'رشیدون خلافت اور بازنطینی سلطنت کے درمیان فیصلہ کن چھ روزہ جنگ شروع ہوتی ہے۔',year:'636'}}
  ],
  '08-16': [
    {en:{ev:'Death of Idi Amin',desc:'Former Ugandan dictator, who adopted Islam, dies in exile in Saudi Arabia.',year:'2003'},ar:{ev:'وفاة عيدي أمين',desc:'وفاة الديكتاتور الأوغندي السابق، الذي اعتنق الإسلام، في المنفى بالسعودية.',year:'2003'},ur:{ev:'عیدی امین کا انتقال',desc:'یوگنڈا کے سابق آمر، جنہوں نے اسلام قبول کیا، سعودی عرب میں جلاوطنی میں انتقال پا گئے۔',year:'2003'}}
  ],
  '08-17': [
    {en:{ev:'İzmit Earthquake',desc:'A massive earthquake strikes Turkey, killing over 17,000 people.',year:'1999'},ar:{ev:'زلزال إزميت',desc:'ضرب زلزال هائل تركيا، مما أسفر عن مقتل أكثر من 17,000 شخص.',year:'1999'},ur:{ev:'ازمت زلزلہ',desc:'ترکی میں ایک زبردست زلزلہ آتا ہے جس میں 17,000 سے زائد افراد ہلاک ہو جاتے ہیں۔',year:'1999'}}
  ],
  '08-18': [
    {en:{ev:'Death of Genghis Khan',desc:'(His conquests heavily impacted the Islamic world).',year:'1227'},ar:{ev:'وفاة جنكيز خان',desc:'(فتوحاته أثرت بشكل كبير على العالم الإسلامي).',year:'1227'},ur:{ev:'چنگیز خان کا انتقال',desc:'(ان کی فتوحات نے اسلامی دنیا پر گہرا اثر ڈالا)۔',year:'1227'}}
  ],
  '08-19': [
    {en:{ev:'Overthrow of Mosaddegh',desc:'The CIA and MI6 orchestrate a coup to overthrow Iran\'s democratically elected Prime Minister.',year:'1953'},ar:{ev:'الإطاحة بمصدق',desc:'وكالة الاستخبارات المركزية الأمريكية (CIA) والمخابرات البريطانية (MI6) يدبران انقلابًا للإطاحة برئيس وزراء إيران المنتخب ديمقراطيًا.',year:'1953'},ur:{ev:'مسدق کا تختہ الٹنا',desc:'سی آئی اے اور ایم آئی 6 نے ایران کے جمہوری طور پر منتخب وزیر اعظم کو ہٹانے کے لیے بغاوت کا منصوبہ بنایا۔',year:'1953'}}
  ],
  '08-20': [
    {en:{ev:'Battle of Yarmouk Ends',desc:'Muslim forces decisively defeat the Byzantines, leading to the conquest of the Levant.',year:'636'},ar:{ev:'نهاية معركة اليرموك',desc:'هزيمة حاسمة للقوات الإسلامية للبيزنطيين، مما أدى إلى فتح بلاد الشام.',year:'636'},ur:{ev:'معرکہ یرموک کا اختتام',desc:'مسلم افواج نے بازنطینیوں کو فیصلہ کن شکست دی، جس کے نتیجے میں شام و فلسطین کا فتح حاصل ہوئی۔',year:'636'}}
  ],
  '08-21': [
    {en:{ev:'Burning of Al-Aqsa Mosque',desc:'An Australian Christian extremist sets fire to the Al-Aqsa Mosque, heavily damaging it and the Minbar of Saladin.',year:'1969'},ar:{ev:'حرق المسجد الأقصى',desc:'متطرف مسيحي أسترالي يشعل النار في المسجد الأقصى، مما ألحق أضرارًا بالغة به وبمنبر صلاح الدين.',year:'1969'},ur:{ev:'مسجد الاقصیٰ کی آگ',desc:'ایک آسٹریلوی عیسائی انتہا پسند نے مسجد الاقصیٰ میں آگ لگا دی، جس سے مسجد اور صلاح الدین کے منبر کو شدید نقصان پہنچا۔',year:'1969'}}
  ],
  '08-22': [
    {en:{ev:'Death of Abu Bakr',desc:'The first Rashidun Caliph passes away in Medina.',year:'634'},ar:{ev:'وفاة أبو بكر',desc:'وفاة أول خليفة راشدي في المدينة المنورة.',year:'634'},ur:{ev:'ابو بکر کا انتقال',desc:'پہلے راشدون خلیفہ مدینہ میں وفات پا گئے۔',year:'634'}}
  ],
  '08-23': [
    {en:{ev:'Battle of Chaldiran',desc:'The Ottoman Empire decisively defeats the Safavid Empire, halting Shia expansion.',year:'1514'},ar:{ev:'معركة جالديران',desc:'انتصار حاسم للإمبراطورية العثمانية على الإمبراطورية الصفوية، مما أوقف توسع الشيعة.',year:'1514'},ur:{ev:'معرکہ چالدیران',desc:'عثمانی سلطنت نے صفوی سلطنت کو فیصلہ کن شکست دی، جس سے شیعہ توسیع رک گئی۔',year:'1514'}}
  ],
  '08-24': [
    {en:{ev:'Battle of Marj Dabiq',desc:'Ottoman forces under Selim I defeat the Mamluks, gaining control of Syria and the Levant.',year:'1516'},ar:{ev:'معركة مرج دابق',desc:'انتصار القوات العثمانية بقيادة سليم الأول على المماليك، والسيطرة على سوريا وبلاد الشام.',year:'1516'},ur:{ev:'معرکہ مرج دابق',desc:'سلطان سلیم اول کی قیادت میں عثمانی افواج نے مملوکوں کو شکست دی، شام اور فلسطین پر قبضہ حاصل کیا۔',year:'1516'}}
  ],
  '08-25': [
    {en:{ev:'Assassination of Ali Sayyad Shirazi',desc:'Capture of Belgrade by Sultan Suleiman the Magnificent.',year:'1521'},ar:{ev:'اغتيال علي صياد شيرازي',desc:'استيلاء السلطان سليمان القانوني على بلغراد.',year:'1521'},ur:{ev:'علی سیاد شیرازی کا قتل',desc:'سلطان سلیمان عظیم کی قیادت میں بیلگراد کا قبضہ۔',year:'1521'}}
  ],
  '08-26': [
    {en:{ev:'Battle of Manzikert',desc:'Seljuk Turks under Alp Arslan decisively defeat the Byzantine army, opening Anatolia to Turkish settlement.',year:'1071'},ar:{ev:'معركة ملاذكرد',desc:'انتصار حاسم للترك السلاجقة بقيادة ألب أرسلان على الجيش البيزنطي، مما فتح الأناضول للاستيطان التركي.',year:'1071'},ur:{ev:'معرکہ منزیکرت',desc:'الپ ارسلان کی قیادت میں سلجوق ترکوں نے بازنطینی فوج کو فیصلہ کن شکست دی، جس سے اناطولیہ ترک آباد ہوا۔',year:'1071'}}
  ],
  '08-27': [
    {en:{ev:'Bombing of Alexandria',desc:'Assassination of Lebanese leader Musa al-Sadr in Libya (disappearance date approx).',year:'1978'},ar:{ev:'قصف الإسكندرية',desc:'اغتيال الزعيم اللبناني موسى الصدر في ليبيا (تاريخ الاختفاء تقريبي).',year:'1978'},ur:{ev:'اسکندریہ پر بمباری',desc:'لبنانی رہنما موسی الصدر کا قتل (تقریباً لاپتہ ہونے کی تاریخ)۔',year:'1978'}}
  ],
  '08-28': [
    {en:{ev:'Death of Imam Ali',desc:'(Alternative Gregorian dating). Abdullah Gül becomes President of Turkey.',year:'2007'},ar:{ev:'وفاة الإمام علي',desc:'(تاريخ ميلادي بديل). عبدالله غول يصبح رئيس تركيا.',year:'2007'},ur:{ev:'امام علی کا انتقال',desc:'(متبادل گریگورین تاریخ)۔ عبداللہ گل ترکی کے صدر بنے۔',year:'2007'}}
  ],
  '08-29': [
    {en:{ev:'Battle of Mohács',desc:'Ottoman forces under Suleiman the Magnificent decisively defeat Hungary.',year:'1526'},ar:{ev:'معركة موهاجس',desc:'انتصار حاسم للقوات العثمانية بقيادة سليمان القانوني على المجر.',year:'1526'},ur:{ev:'معرکہ موہاچ',desc:'سلطان سلیمان عظیم کی قیادت میں عثمانی افواج نے ہنگری کو فیصلہ کن شکست دی۔',year:'1526'}}
  ],
  '08-30': [
    {en:{ev:'Victory Day (Turkey)',desc:'Commemorates the final decisive victory in the Turkish War of Independence at Dumlupınar.',year:'1922'},ar:{ev:'يوم النصر (تركيا)',desc:'يحيي ذكرى النصر الحاسم النهائي في حرب الاستقلال التركية في دوملوبينار.',year:'1922'},ur:{ev:'یوم فتح (ترکی)',desc:'ترکی کی جنگ آزادی میں دم لوپنر کی آخری فیصلہ کن فتح کی یاد منائی جاتی ہے۔',year:'1922'}}
  ],
  '08-31': [
    {en:{ev:'Independence of Malaysia',desc:'The Federation of Malaya (a Muslim-majority nation) gains independence from the UK.',year:'1957'},ar:{ev:'استقلال ماليزيا',desc:'تحقق اتحاد الملايو (دولة ذات أغلبية مسلمة) الاستقلال عن المملكة المتحدة.',year:'1957'},ur:{ev:'ملائشیا کی آزادی',desc:'فیڈریشن آف ملا یا (مسلم اکثریتی ملک) نے برطانیہ سے آزادی حاصل کی۔',year:'1957'}}
  ],
  '09-01': [
    {en:{ev:'Libyan Revolution',desc:'Muammar Gaddafi leads a bloodless military coup against King Idris of Libya.',year:'1969'},ar:{ev:'الثورة الليبية',desc:'قاد معمر القذافي انقلابًا عسكريًا غير دموي ضد الملك إدريس في ليبيا.',year:'1969'},ur:{ev:'لیبیا کی انقلاب',desc:'معمر قذافی نے لیبیا کے بادشاہ ادریس کے خلاف بغیر خونریزی کے فوجی بغاوت کی قیادت کی۔',year:'1969'}}
  ],
  '09-02': [
    {en:{ev:'Battle of Omdurman',desc:'British forces decisively defeat the Mahdist army in Sudan.',year:'1898'},ar:{ev:'معركة أم درمان',desc:'انتصار حاسم للقوات البريطانية على جيش المهدي في السودان.',year:'1898'},ur:{ev:'معرکہ امدرمان',desc:'برطانوی افواج نے سوڈان میں مہدی فوج کو فیصلہ کن شکست دی۔',year:'1898'}}
  ],
  '09-03': [
    {en:{ev:'Battle of Ain Jalut',desc:'The Mamluk Sultanate decisively defeats the Mongol army, halting their westward expansion.',year:'1260'},ar:{ev:'معركة عين جالوت',desc:'انتصار حاسم للدولة المملوكية على الجيش المغولي، مما أوقف توسعهم غربًا.',year:'1260'},ur:{ev:'معرکہ عین جالوت',desc:'مملوک سلطنت نے منگول فوج کو فیصلہ کن شکست دی، ان کی مغربی توسیع کو روکا۔',year:'1260'}}
  ],
  '09-04': [
    {en:{ev:'Sivas Congress',desc:'A pivotal meeting of the Turkish National Movement led by Mustafa Kemal.',year:'1919'},ar:{ev:'مؤتمر سيفاس',desc:'اجتماع محوري للحركة الوطنية التركية بقيادة مصطفى كمال.',year:'1919'},ur:{ev:'سیواس کانگریس',desc:'مصطفیٰ کمال کی قیادت میں ترک قومی تحریک کا ایک اہم اجلاس۔',year:'1919'}}
  ],
  '09-05': [
    {en:{ev:'Munich Massacre',desc:'Palestinian group Black September takes Israeli athletes hostage at the Munich Olympics.',year:'1972'},ar:{ev:'مجزرة ميونيخ',desc:'مجموعة سبتمبر الأسود الفلسطينية تأسر رياضيين إسرائيليين في أولمبياد ميونيخ.',year:'1972'},ur:{ev:'منیخ قتل عام',desc:'فلسطینی گروپ بلیک ستمبر نے منیخ اولمپکس میں اسرائیلی کھلاڑیوں کو یرغمال بنا لیا۔',year:'1972'}}
  ],
  '09-06': [
    {en:{ev:'Defense of Pakistan Day',desc:'Marks the anniversary of the 1965 war between India and Pakistan.',year:'1965'},ar:{ev:'يوم الدفاع عن باكستان',desc:'يحيي ذكرى حرب 1965 بين الهند وباكستان.',year:'1965'},ur:{ev:'یوم دفاع پاکستان',desc:'1965 کی بھارت اور پاکستان کی جنگ کی سالگرہ منائی جاتی ہے۔',year:'1965'}}
  ],
  '09-07': [
    {en:{ev:'Death of Suleiman the Magnificent',desc:'Alternate/official recorded death date of the longest-reigning Ottoman Sultan.',year:'1566'},ar:{ev:'وفاة سليمان القانوني',desc:'التاريخ البديل/الرسمي لوفاة أطول سلاطين الدولة العثمانية حكمًا.',year:'1566'},ur:{ev:'سلطان سلیمان اعظم کا انتقال',desc:'طویل ترین حکمرانی کرنے والے عثمانی سلطان کی متبادل/سرکاری موت کی تاریخ۔',year:'1566'}}
  ],
  '09-08': [
    {en:{ev:'Death of Tariq ibn Ziyad',desc:'(Alternative traditional date). Battle of Orsha. First Arab League summit in Egypt.',year:'1964'},ar:{ev:'وفاة طارق بن زياد',desc:'(تاريخ تقليدي بديل). معركة أورشا. أول قمة لجامعة الدول العربية في مصر.',year:'1964'},ur:{ev:'طارق بن زیاد کا انتقال',desc:'(متبادل روایتی تاریخ)۔ معرکہ اورشا۔ مصر میں پہلی عرب لیگ سربراہی اجلاس۔',year:'1964'}}
  ],
  '09-09': [
    {en:{ev:'Liberation of Izmir',desc:'Turkish nationalist forces capture Izmir, effectively ending the Greco-Turkish War.',year:'1922'},ar:{ev:'تحرير إزمير',desc:'قوات القوميين الأتراك تستولي على إزمير، منهيةً فعليًا الحرب اليونانية التركية.',year:'1922'},ur:{ev:'ازمیر کی آزادی',desc:'ترک قوم پرست افواج نے ازمیر پر قبضہ کیا، جس سے یونانی-ترک جنگ کا خاتمہ ہوا۔',year:'1922'}}
  ],
  '09-10': [
    {en:{ev:'Assassination of Empress Elisabeth',desc:'Battle of Pinkie. Foundation of the Organization of the Islamic Conference (OIC). (Actually Sept 25, Death of Ottoman Sultan Bayezid II).',year:'1512'},ar:{ev:'اغتيال الإمبراطورة إليزابيث',desc:'معركة بينكي. تأسيس منظمة المؤتمر الإسلامي (منظمة التعاون الإسلامي الآن). (في الواقع 25 سبتمبر، وفاة السلطان العثماني بايزيد الثاني).',year:'1512'},ur:{ev:'امپریس الزبتھ کا قتل',desc:'معرکہ پنکی۔ تنظیم اسلامی کانفرنس (OIC) کی بنیاد۔ (درحقیقت 25 ستمبر، عثمانی سلطان بایزید دوم کا انتقال)۔',year:'1512'}}
  ],
  '09-11': [
    {en:{ev:'9/11 Attacks',desc:'Al-Qaeda terrorists hijack planes in the US, leading to the global War on Terror that heavily impacted the Islamic world.',year:'2001'},ar:{ev:'هجمات 11 سبتمبر',desc:'إرهابيو القاعدة يخطفون طائرات في الولايات المتحدة، مما أدى إلى الحرب العالمية على الإرهاب التي أثرت بشدة على العالم الإسلامي.',year:'2001'},ur:{ev:'9/11 حملے',desc:'القاعدہ دہشت گردوں نے امریکہ میں طیارے ہائی جیک کیے، جس سے عالمی جنگِ دہشت شروع ہوئی جس نے اسلامی دنیا کو شدید متاثر کیا۔',year:'2001'}}
  ],
  '09-12': [
    {en:{ev:'Turkish Coup d\'État',desc:'A military coup in Turkey led by Kenan Evren overthrows the civilian government.',year:'1980'},ar:{ev:'الانقلاب العسكري التركي',desc:'انقلاب عسكري في تركيا بقيادة كنان إفرين يطيح بالحكومة المدنية.',year:'1980'},ur:{ev:'ترکی میں فوجی بغاوت',desc:'کینان ایورین کی قیادت میں ترکی میں فوجی بغاوت نے سول حکومت کا تختہ الٹ دیا۔',year:'1980'}}
  ],
  '09-13': [
    {en:{ev:'Oslo Accords',desc:'The PLO and Israel sign an agreement in Washington D.C., officially recognizing each other.',year:'1993'},ar:{ev:'اتفاقيات أوسلو',desc:'منظمة التحرير الفلسطينية وإسرائيل توقعان اتفاقًا في واشنطن العاصمة، يعترف كل منهما بالآخر رسميًا.',year:'1993'},ur:{ev:'اوسلو معاہدے',desc:'پی ایل او اور اسرائیل نے واشنگٹن ڈی سی میں ایک معاہدہ کیا، جس میں باضابطہ طور پر ایک دوسرے کو تسلیم کیا۔',year:'1993'}}
  ],
  '09-14': [
    {en:{ev:'Assassination of Bashir Gemayel',desc:'The Lebanese President-elect is assassinated, triggering the Sabra and Shatila massacres.',year:'1982'},ar:{ev:'اغتيال بشير الجميل',desc:'اغتيال رئيس لبنان المنتخب، مما أدى إلى مجازر صبرا وشاتيلا.',year:'1982'},ur:{ev:'بشیر جمیّل کا قتل',desc:'لبنانی منتخب صدر کا قتل، جس سے صبرا اور شتیلا کے قتل عام کا آغاز ہوا۔',year:'1982'}}
  ],
  '09-15': [
    {en:{ev:'Omar Mukhtar Executed',desc:'The leader of the Libyan resistance against Italian colonization is hanged by Italian forces.',year:'1931'},ar:{ev:'إعدام عمر المختار',desc:'زعيم المقاومة الليبية ضد الاستعمار الإيطالي يُشنق على يد القوات الإيطالية.',year:'1931'},ur:{ev:'عمر مختار کی پھانسی',desc:'اطالوی نوآبادیات کے خلاف لیبیا کی مزاحمتی قیادت عمر مختار کو اطالوی افواج نے پھانسی دی۔',year:'1931'}}
  ],
  '09-16': [
    {en:{ev:'Sabra and Shatila Massacre',desc:'Lebanese Christian Phalangist militias massacre Palestinians in refugee camps as Israeli forces watch.',year:'1982'},ar:{ev:'مجزرة صبرا وشاتيلا',desc:'ميليشيات الفالانج المسيحية اللبنانية تقتل الفلسطينيين في مخيمات اللاجئين بينما تراقب القوات الإسرائيلية.',year:'1982'},ur:{ev:'صبرا اور شتیلا کا قتل عام',desc:'لبنانی عیسائی فالانجسٹ ملیشیا نے فلسطینی مہاجر کیمپوں میں قتل عام کیا جبکہ اسرائیلی افواج نے نظارہ کیا۔',year:'1982'}}
  ],
  '09-17': [
    {en:{ev:'Black September Starts',desc:'Open warfare begins between the Jordanian army and Palestinian guerrilla factions.',year:'1970'},ar:{ev:'بداية سبتمبر الأسود',desc:'اندلاع الحرب المفتوحة بين الجيش الأردني والفصائل الفلسطينية المسلحة.',year:'1970'},ur:{ev:'بلیک ستمبر کا آغاز',desc:'اردنی فوج اور فلسطینی گوریلا گروہوں کے درمیان کھلی جنگ شروع ہوئی۔',year:'1970'}}
  ],
  '09-18': [
    {en:{ev:'Death of Al-Mansur',desc:'The second Abbasid caliph who founded Baghdad passes away.',year:'775'},ar:{ev:'وفاة المنصور',desc:'وفاة الخليفة العباسي الثاني مؤسس بغداد.',year:'775'},ur:{ev:'المنصور کا انتقال',desc:'دوسرے عباسی خلیفہ جنہوں نے بغداد کی بنیاد رکھی، انتقال کر گئے۔',year:'775'}}
  ],
  '09-19': [
    {en:{ev:'Battle of Poitiers (Tours)',desc:'(Wait, October). Ottoman army defeats Christian alliance at the Battle of Rymnik.',year:'1789'},ar:{ev:'معركة بواتييه (تور)',desc:'(انتظار، أكتوبر). الجيش العثماني يهزم التحالف المسيحي في معركة ريمنيك.',year:'1789'},ur:{ev:'معرکہ پوئٹیئرز (ٹورز)',desc:'(انتظار کریں، اکتوبر)۔ عثمانی فوج نے ریمنک کی لڑائی میں عیسائی اتحاد کو شکست دی۔',year:'1789'}}
  ],
  '09-20': [
    {en:{ev:'Execution of Baghdad Pact',desc:'Capture of Saladin\'s capital. Death of the legendary Muslim warrior Saladin (Wait, March). Death of Ibn Majah, compiler of Hadith.',year:'887'},ar:{ev:'تنفيذ ميثاق بغداد',desc:'احتلال عاصمة صلاح الدين. وفاة القائد المسلم الأسطوري صلاح الدين (انتظار، مارس). وفاة ابن ماجه جامع الحديث.',year:'887'},ur:{ev:'بغداد معاہدے کا نفاذ',desc:'صلاح الدین کے دارالحکومت کا قبضہ۔ مشہور مسلم جنگجو صلاح الدین کا انتقال (انتظار کریں، مارچ)۔ امام ابن ماجہ، محدث کی وفات۔',year:'887'}}
  ],
  '09-21': [
    {en:{ev:'Creation of Saudi Arabia',desc:'King Abdulaziz Al Saud signs a decree to unify the Kingdom of Nejd and Hejaz into Saudi Arabia (effective Sep 23).',year:'1932'},ar:{ev:'تأسيس المملكة العربية السعودية',desc:'الملك عبدالعزيز آل سعود يوقع مرسوم توحيد مملكة نجد والحجاز لتصبح المملكة العربية السعودية (ساري المفعول 23 سبتمبر).',year:'1932'},ur:{ev:'سعودی عرب کا قیام',desc:'بادشاہ عبدالعزیز آل سعود نے مملکت نجد و حجاز کو متحد کر کے سعودی عرب کا اعلان کیا (موثر 23 ستمبر)۔',year:'1932'}}
  ],
  '09-22': [
    {en:{ev:'Iran-Iraq War Begins',desc:'Iraq invades Iran, starting a brutal eight-year conflict.',year:'1980'},ar:{ev:'بداية الحرب الإيرانية العراقية',desc:'غزو العراق لإيران، بداية صراع دموي استمر ثماني سنوات.',year:'1980'},ur:{ev:'ایران-عراق جنگ کا آغاز',desc:'عراق نے ایران پر حملہ کیا، ایک ظالمانہ آٹھ سالہ جنگ شروع ہوئی۔',year:'1980'}}
  ],
  '09-23': [
    {en:{ev:'Saudi National Day',desc:'The Kingdom of Saudi Arabia is officially declared and unified.',year:'1932'},ar:{ev:'اليوم الوطني السعودي',desc:'الإعلان الرسمي عن توحيد المملكة العربية السعودية.',year:'1932'},ur:{ev:'سعودی قومی دن',desc:'مملکت سعودی عرب باضابطہ طور پر اعلان اور متحد کی گئی۔',year:'1932'}}
  ],
  '09-24': [
    {en:{ev:'Arrival in Medina',desc:'Prophet Muhammad reaches Medina, completing the Hijra (traditional dating).',year:'622'},ar:{ev:'الوصول إلى المدينة',desc:'وصول النبي محمد إلى المدينة، إتمام الهجرة (تاريخ تقليدي).',year:'622'},ur:{ev:'مدینہ کی آمد',desc:'حضرت محمد صلی اللہ علیہ وسلم مدینہ پہنچے، ہجرت مکمل ہوئی (روایتی تاریخ)۔',year:'622'}}
  ],
  '09-25': [
    {en:{ev:'OIC Founded',desc:'The Organization of the Islamic Conference (now Cooperation) is founded in Rabat, Morocco.',year:'1969'},ar:{ev:'تأسيس منظمة التعاون الإسلامي',desc:'تأسيس منظمة المؤتمر الإسلامي (التي أصبحت منظمة التعاون الإسلامي) في الرباط، المغرب.',year:'1969'},ur:{ev:'تنظیم اسلامی کانفرنس کا قیام',desc:'تنظیم اسلامی کانفرنس (اب تعاون) کا قیام رباط، مراکش میں ہوا۔',year:'1969'}}
  ],
  '09-26': [
    {en:{ev:'North Yemen Civil War',desc:'A military coup overthrows the Mutawakkilite Kingdom of Yemen, declaring a republic.',year:'1962'},ar:{ev:'الحرب الأهلية في شمال اليمن',desc:'انقلاب عسكري يطيح بمملكة المتوكلين في اليمن ويعلن الجمهورية.',year:'1962'},ur:{ev:'شمالی یمن کی خانہ جنگی',desc:'فوجی بغاوت نے متوکل سلطنت یمن کا تختہ الٹ کر جمہوریہ کا اعلان کیا۔',year:'1962'}}
  ],
  '09-27': [
    {en:{ev:'Fall of Kabul',desc:'The Taliban capture Kabul, establishing the Islamic Emirate of Afghanistan.',year:'1996'},ar:{ev:'سقوط كابول',desc:'استيلاء طالبان على كابول وتأسيس الإمارة الإسلامية في أفغانستان.',year:'1996'},ur:{ev:'کابل کا سقوط',desc:'طالبان نے کابل پر قبضہ کیا، اسلامی امارت افغانستان قائم کی۔',year:'1996'}}
  ],
  '09-28': [
    {en:{ev:'Death of Gamal Abdel Nasser',desc:'The pan-Arab leader and Egyptian President dies of a heart attack.',year:'1970'},ar:{ev:'وفاة جمال عبد الناصر',desc:'وفاة الزعيم القومي العربي ورئيس مصر بنوبة قلبية.',year:'1970'},ur:{ev:'جمال عبدالناصر کا انتقال',desc:'عرب قوم پرست رہنما اور مصر کے صدر کا دل کا دورہ پڑنے سے انتقال ہوا۔',year:'1970'}}
  ],
  '09-29': [
    {en:{ev:'Battle of Preveza',desc:'The Ottoman fleet under Hayreddin Barbarossa defeats a Holy League fleet, securing Mediterranean dominance.',year:'1538'},ar:{ev:'معركة بريفزا',desc:'أسطول العثماني تحت قيادة خير الدين بربروس يهزم أسطول الرابطة المقدسة، مؤمنًا السيطرة على البحر المتوسط.',year:'1538'},ur:{ev:'معرکہ پریویزا',desc:'حیدرالدین بارباروسہ کی قیادت میں عثمانی بحریہ نے ہولی لیگ کی بحریہ کو شکست دے کر بحیرہ روم پر غلبہ حاصل کیا۔',year:'1538'}}
  ],
  '09-30': [
    {en:{ev:'Muhammad al-Durrah Incident',desc:'A Palestinian boy is killed in Gaza during the Second Intifada, becoming a symbol of the conflict.',year:'2000'},ar:{ev:'حادثة محمد الدرة',desc:'مقتل طفل فلسطيني في غزة خلال الانتفاضة الثانية، وأصبح رمزًا للصراع.',year:'2000'},ur:{ev:'محمد الدُرہ واقعہ',desc:'دوسری انتفاضہ کے دوران غزہ میں ایک فلسطینی لڑکا مارا گیا، جو تنازعہ کی علامت بن گیا۔',year:'2000'}}
  ],
  '10-01': [
    {en:{ev:'Independence of Nigeria',desc:'Nigeria, a country with a massive Muslim population, gains independence from the UK.',year:'1960'},ar:{ev:'استقلال نيجيريا',desc:'نيجيريا، الدولة ذات الكثافة السكانية المسلمة الكبيرة، تحصل على استقلالها من المملكة المتحدة.',year:'1960'},ur:{ev:'نائجیریا کی آزادی',desc:'نائجیریا، جس کی بڑی مسلم آبادی ہے، برطانیہ سے آزادی حاصل کرتا ہے۔',year:'1960'}}
  ],
  '10-02': [
    {en:{ev:'Fall of Jerusalem (Saladin)',desc:'Saladin captures Jerusalem from the Crusaders, ending 88 years of Christian rule.',year:'1187'},ar:{ev:'سقوط القدس (صلاح الدين)',desc:'يستولي صلاح الدين على القدس من الصليبيين، منهياً 88 عاماً من الحكم المسيحي.',year:'1187'},ur:{ev:'یروشلم کا سقوط (صلاح الدین)',desc:'صلاح الدین نے صلیبیوں سے یروشلم قبضہ کر لیا، مسیحی حکمرانی کے 88 سال ختم ہو گئے۔',year:'1187'}}
  ],
  '10-03': [
    {en:{ev:'Independence of Iraq',desc:'The Kingdom of Iraq gains full independence from British mandate administration.',year:'1932'},ar:{ev:'استقلال العراق',desc:'يحصل مملكة العراق على الاستقلال الكامل من إدارة الانتداب البريطاني.',year:'1932'},ur:{ev:'عراق کی آزادی',desc:'عراق کی بادشاہت نے برطانوی مینڈیٹ انتظامیہ سے مکمل آزادی حاصل کی۔',year:'1932'}}
  ],
  '10-04': [
    {en:{ev:'Death of Al-Suyuti',desc:'The prolific Egyptian polymath and Islamic scholar passes away.',year:'1505'},ar:{ev:'وفاة السيوطي',desc:'وفاة العالم المصري الموسوعي والعالم الإسلامي النابغ.',year:'1505'},ur:{ev:'السیوطی کا انتقال',desc:'مصری عالم اور اسلامی دانشور کا انتقال ہوا۔',year:'1505'}}
  ],
  '10-05': [
    {en:{ev:'Death of Al-Fabi',desc:'Yom Kippur War pre-skirmishes. Beginning of the Arab Spring protests in Syria (Wait). Death of Ottoman Sultan Mahmud I.',year:'1754'},ar:{ev:'وفاة الفابي',desc:'مقدمات حرب يوم كيبور. بداية احتجاجات الربيع العربي في سوريا (انتظار). وفاة السلطان العثماني محمود الأول.',year:'1754'},ur:{ev:'الفابی کا انتقال',desc:'یوم کیپور جنگ کے قبل جھڑپیں۔ شام میں عرب بہار احتجاجات کا آغاز (انتظار کریں)۔ عثمانی سلطان محمود اول کا انتقال۔',year:'1754'}}
  ],
  '10-06': [
    {en:{ev:'Yom Kippur War',desc:'Egypt and Syria launch a surprise attack on Israel on Yom Kippur to reclaim lost territories.',year:'1973'},ar:{ev:'حرب يوم كيبور',desc:'تشن مصر وسوريا هجومًا مفاجئًا على إسرائيل في يوم كيبور لاستعادة الأراضي المفقودة.',year:'1973'},ur:{ev:'یوم کیپور جنگ',desc:'مصر اور شام نے یوم کیپور پر اسرائیل پر اچانک حملہ کیا تاکہ کھوئے ہوئے علاقے واپس حاصل کیے جا سکیں۔',year:'1973'}}
  ],
  '10-07': [
    {en:{ev:'Battle of Lepanto',desc:'A Holy League fleet decisively defeats the Ottoman Navy in the Gulf of Patras.',year:'1571'},ar:{ev:'معركة ليبانتو',desc:'أسطول الرابطة المقدسة يهزم بشكل حاسم البحرية العثمانية في خليج باتراس.',year:'1571'},ur:{ev:'لپانٹو کی جنگ',desc:'ہولی لیگ کے بحری بیڑے نے خلیج پاتراس میں عثمانی بحریہ کو فیصلہ کن شکست دی۔',year:'1571'}}
  ],
  '10-08': [
    {en:{ev:'Kashmir Earthquake',desc:'A devastating 7.6 magnitude earthquake strikes Pakistani-administered Kashmir.',year:'2005'},ar:{ev:'زلزال كشمير',desc:'ضرب زلزال مدمر بقوة 7.6 درجة منطقة كشمير التي تديرها باكستان.',year:'2005'},ur:{ev:'کشمیر زلزلہ',desc:'پاکستان کے زیر انتظام کشمیر میں 7.6 شدت کا تباہ کن زلزلہ آیا۔',year:'2005'}}
  ],
  '10-09': [
    {en:{ev:'Death of Pope Pius XII',desc:'Attempted assassination of Malala Yousafzai by the Taliban in Pakistan.',year:'2012'},ar:{ev:'وفاة البابا بيوس الثاني عشر',desc:'محاولة اغتيال ملالا يوسفزاي من قبل طالبان في باكستان.',year:'2012'},ur:{ev:'پوپ پیوس بارہویں کا انتقال',desc:'پاکستان میں طالبان کی جانب سے ملالہ یوسفزئی پر قاتلانہ حملہ۔',year:'2012'}}
  ],
  '10-10': [
    {en:{ev:'Battle of Karbala',desc:'Imam Husayn, grandson of the Prophet, is martyred by Umayyad forces at Karbala.',year:'680'},ar:{ev:'معركة كربلاء',desc:'استشهاد الإمام الحسين، حفيد النبي، على يد قوات الأمويين في كربلاء.',year:'680'},ur:{ev:'کربلا کی جنگ',desc:'امام حسین، نواسہ رسول، کو اموی فوجوں نے کربلا میں شہید کیا۔',year:'680'}}
  ],
  '10-11': [
    {en:{ev:'First Balkan War',desc:'Montenegro declares war on the Ottoman Empire, starting a war that strips the Ottomans of European land.',year:'1912'},ar:{ev:'الحرب البلقانية الأولى',desc:'مونتينيغرو تعلن الحرب على الإمبراطورية العثمانية، بدء حرب تجرد العثمانيين من أراضيهم الأوروبية.',year:'1912'},ur:{ev:'پہلی بلقان جنگ',desc:'مونٹینیگرو نے عثمانی سلطنت کے خلاف جنگ کا اعلان کیا، جس سے عثمانیوں کی یورپی زمینیں چھن گئیں۔',year:'1912'}}
  ],
  '10-12': [
    {en:{ev:'USS Cole Bombing',desc:'Al-Qaeda attacks the US Navy destroyer USS Cole in the Yemeni port of Aden.',year:'2000'},ar:{ev:'تفجير يو إس إس كول',desc:'تنفذ القاعدة هجومًا على مدمرة البحرية الأمريكية يو إس إس كول في ميناء عدن اليمني.',year:'2000'},ur:{ev:'یو ایس ایس کول بمباری',desc:'القاعدہ نے یمن کے بندرگاہ عدن میں امریکی بحری جہاز یو ایس ایس کول پر حملہ کیا۔',year:'2000'}}
  ],
  '10-13': [
    {en:{ev:'Fall of Baghdad (Persians)',desc:'Death of the prominent Sufi scholar and poet Ibn Arabi in Damascus .',year:'1240'},ar:{ev:'سقوط بغداد (الفرس)',desc:'وفاة العالم الصوفي والشاعر البارز ابن عربي في دمشق.',year:'1240'},ur:{ev:'بغداد کا سقوط (فارسیوں کے ہاتھ)',desc:'دمشق میں معروف صوفی عالم اور شاعر ابن عربی کا انتقال۔',year:'1240'}}
  ],
  '10-14': [
    {en:{ev:'Qibya Massacre',desc:'Israeli forces massacre Palestinian civilians in the West Bank village of Qibya.',year:'1953'},ar:{ev:'مجزرة قبية',desc:'قوات إسرائيلية ترتكب مجزرة بحق المدنيين الفلسطينيين في قرية قبية بالضفة الغربية.',year:'1953'},ur:{ev:'قبیا قتل عام',desc:'اسرائیلی فورسز نے مغربی کنارے کے گاؤں قبیا میں فلسطینی شہریوں کا قتل عام کیا۔',year:'1953'}}
  ],
  '10-15': [
    {en:{ev:'Assassination of Thomas Sankara',desc:'Death of prominent Muslim philosopher Al-Kindi .',year:'873'},ar:{ev:'اغتيال توماس سانكارا',desc:'وفاة الفيلسوف المسلم البارز الكندي.',year:'873'},ur:{ev:'توماس سانکارا کا قتل',desc:'معروف مسلم فلسفی الکندی کا انتقال۔',year:'873'}}
  ],
  '10-16': [
    {en:{ev:'Assassination of Liaquat Ali Khan',desc:'The first Prime Minister of Pakistan is assassinated in Rawalpindi.',year:'1951'},ar:{ev:'اغتيال لياقت علي خان',desc:'اغتيال أول رئيس وزراء لباكستان في روالبندي.',year:'1951'},ur:{ev:'لیاقت علی خان کا قتل',desc:'پاکستان کے پہلے وزیر اعظم کو راولپنڈی میں قتل کیا گیا۔',year:'1951'}}
  ],
  '10-17': [
    {en:{ev:'Arab Oil Embargo',desc:'OAPEC begins an oil embargo against nations supporting Israel in the Yom Kippur War.',year:'1973'},ar:{ev:'حظر النفط العربي',desc:'تبدأ منظمة الدول العربية المصدرة للبترول حظر نفطي على الدول الداعمة لإسرائيل في حرب يوم كيبور.',year:'1973'},ur:{ev:'عرب تیل کا بائیکاٹ',desc:'اوپیک نے یوم کیپور جنگ میں اسرائیل کی حمایت کرنے والے ممالک کے خلاف تیل کا بائیکاٹ شروع کیا۔',year:'1973'}}
  ],
  '10-18': [
    {en:{ev:'Death of Al-Biruni',desc:'Release of Gilad Shalit in exchange for 1,027 Palestinian prisoners.',year:'2011'},ar:{ev:'وفاة البيروني',desc:'إطلاق سراح جلعاد شاليط مقابل 1027 أسير فلسطيني.',year:'2011'},ur:{ev:'البیرونی کا انتقال',desc:'گیلاد شالِٹ کو 1,027 فلسطینی قیدیوں کے بدلے رہا کیا گیا۔',year:'2011'}}
  ],
  '10-19': [
    {en:{ev:'Battle of Zama',desc:'Death of President of Bosnia and Herzegovina, Alija Izetbegović.',year:'2003'},ar:{ev:'معركة زاما',desc:'وفاة رئيس البوسنة والهرسك عليا إزتبيغوفيتش.',year:'2003'},ur:{ev:'زاما کی جنگ',desc:'بوسنیا اور ہرزیگووینا کے صدر علیہ ایزت بیگووچ کا انتقال۔',year:'2003'}}
  ],
  '10-20': [
    {en:{ev:'Death of Muammar Gaddafi',desc:'The Libyan dictator is captured and killed by rebel forces in Sirte.',year:'2011'},ar:{ev:'وفاة معمر القذافي',desc:'يتم القبض على الديكتاتور الليبي وقتله على يد قوات المتمردين في سرت.',year:'2011'},ur:{ev:'معمر قذافی کا انتقال',desc:'لیبیا کے آمر کو سرت میں باغی فورسز نے گرفتار کر کے قتل کر دیا۔',year:'2011'}}
  ],
  '10-21': [
    {en:{ev:'Battle of Trafalgar',desc:'Foundation of the UAE (Wait, Dec). First Arab state established in Damascus.',year:'1918'},ar:{ev:'معركة ترافالغار',desc:'تأسيس دولة الإمارات العربية المتحدة (انتظار، ديسمبر). أول دولة عربية تأسست في دمشق.',year:'1918'},ur:{ev:'ٹرافلگر کی جنگ',desc:'متحدہ عرب امارات کی بنیاد (انتظار کریں، دسمبر)۔ دمشق میں پہلا عرب ریاست قائم۔',year:'1918'}}
  ],
  '10-22': [
    {en:{ev:'Taif Agreement Signed',desc:'The treaty ending the 15-year Lebanese Civil War is signed in Saudi Arabia.',year:'1989'},ar:{ev:'توقيع اتفاق الطائف',desc:'توقيع معاهدة إنهاء الحرب الأهلية اللبنانية التي استمرت 15 عاماً في السعودية.',year:'1989'},ur:{ev:'معاہدہ طائف پر دستخط',desc:'لبنانی خانہ جنگی کے 15 سالہ دور کا خاتمہ کرنے والا معاہدہ سعودی عرب میں دستخط ہوا۔',year:'1989'}}
  ],
  '10-23': [
    {en:{ev:'Beirut Barracks Bombings',desc:'Truck bombs kill 241 US Marines and 58 French paratroopers in Beirut.',year:'1983'},ar:{ev:'تفجيرات ثكنات بيروت',desc:'تفجيرات شاحنات تقتل 241 من مشاة البحرية الأمريكية و58 من المظليين الفرنسيين في بيروت.',year:'1983'},ur:{ev:'بیروت بارکس بمباری',desc:'بیروت میں ٹرک بم دھماکوں میں 241 امریکی میرینز اور 58 فرانسیسی پیراٹروپرز ہلاک۔',year:'1983'}}
  ],
  '10-24': [
    {en:{ev:'Battle of Ain Jalut (Aftermath)',desc:'Suez Crisis starts (Wait). Death of Ottoman Sultan Mustafa I.',year:'1639'},ar:{ev:'معركة عين جالوت (النتائج)',desc:'بدء أزمة السويس (انتظار). وفاة السلطان العثماني مصطفى الأول.',year:'1639'},ur:{ev:'عین جالوت کی جنگ (نتائج)',desc:'سوئز بحران کا آغاز (انتظار کریں)۔ عثمانی سلطان مصطفیٰ اول کا انتقال۔',year:'1639'}}
  ],
  '10-25': [
    {en:{ev:'Battle of Agincourt',desc:'The signing of the peace treaty of Amasya between the Ottoman Empire and Safavid Iran. (Wait, May 29). Death of Ziya Gökalp, Turkish sociologist.',year:'1924'},ar:{ev:'معركة أجينكور',desc:'توقيع معاهدة السلام في أماسيا بين الإمبراطورية العثمانية وإيران الصفوية. (انتظار، 29 مايو). وفاة زياء جوكالپ، عالم الاجتماع التركي.',year:'1924'},ur:{ev:'ایجنکورٹ کی جنگ',desc:'عثمانی سلطنت اور صفوی ایران کے درمیان امن معاہدہ اماسیا پر دستخط (انتظار کریں، 29 مئی)۔ ترک ماہرِ معاشرت ضیا گوکالپ کا انتقال۔',year:'1924'}}
  ],
  '10-26': [
    {en:{ev:'Treaty of Wadi Araba',desc:'Jordan and Israel sign a peace treaty, making Jordan the second Arab nation to recognize Israel.',year:'1994'},ar:{ev:'معاهدة وادي عربة',desc:'توقيع الأردن وإسرائيل معاهدة سلام، مما يجعل الأردن ثاني دولة عربية تعترف بإسرائيل.',year:'1994'},ur:{ev:'وادی عربہ کا معاہدہ',desc:'اردن اور اسرائیل نے امن معاہدہ کیا، جس سے اردن دوسرا عرب ملک بنا جس نے اسرائیل کو تسلیم کیا۔',year:'1994'}}
  ],
  '10-27': [
    {en:{ev:'Kashmir Accession',desc:'The Maharaja of Kashmir signs the Instrument of Accession to India, sparking the Kashmir conflict.',year:'1947'},ar:{ev:'الانضمام إلى كشمير',desc:'يوقع مهراجا كشمير على وثيقة الانضمام إلى الهند، مما يثير نزاع كشمير.',year:'1947'},ur:{ev:'کشمیر کا الحاق',desc:'مہاراجہ کشمیر نے بھارت کے ساتھ الحاق کا دستاویز پر دستخط کیے، جس سے کشمیر تنازعہ شروع ہوا۔',year:'1947'}}
  ],
  '10-28': [
    {en:{ev:'Al-Aqsa Intifada escalates',desc:'Death of the prominent Islamic philosopher Averroes (Ibn Rushd) in Marrakesh. (Wait, Dec 10). Birth of Egyptian author Taha Hussein.',year:'1889'},ar:{ev:'تصعيد انتفاضة الأقصى',desc:'وفاة الفيلسوف الإسلامي البارز ابن رشد في مراكش. (انتظر، 10 ديسمبر). ميلاد الكاتب المصري طه حسين.',year:'1889'},ur:{ev:'الاقصیٰ انتفاضہ میں شدت',desc:'معروف اسلامی فلسفی ابن رشد (ایوروس) کا مراکش میں انتقال۔ (انتظار کریں، 10 دسمبر)۔ مصری مصنف طہ حسین کی پیدائش۔',year:'1889'}}
  ],
  '10-29': [
    {en:{ev:'Turkish Republic Day',desc:'Mustafa Kemal Atatürk declares the Republic of Turkey, abolishing the remnants of the Ottoman Empire.',year:'1923'},ar:{ev:'عيد الجمهورية التركية',desc:'يعلن مصطفى كمال أتاتورك جمهورية تركيا، ملغيًا بقايا الإمبراطورية العثمانية.',year:'1923'},ur:{ev:'ترکی کا یوم جمہوریہ',desc:'مصطفیٰ کمال اتاترک نے ترکی جمہوریہ کا اعلان کیا، اور سلطنت عثمانیہ کے باقیات کو ختم کیا۔',year:'1923'}}
  ],
  '10-30': [
    {en:{ev:'Armistice of Mudros',desc:'Ends hostilities between the Ottoman Empire and the Allies in World War I.',year:'1918'},ar:{ev:'هدنة مودروس',desc:'تنهي الأعمال العدائية بين الإمبراطورية العثمانية والحلفاء في الحرب العالمية الأولى.',year:'1918'},ur:{ev:'مودروس کا معاہدہ',desc:'پہلی جنگ عظیم میں سلطنت عثمانیہ اور اتحادیوں کے درمیان لڑائی ختم ہوئی۔',year:'1918'}}
  ],
  '10-31': [
    {en:{ev:'Assassination of Indira Gandhi',desc:'Tripartite Aggression (Suez Crisis) - UK and France bomb Egypt.',year:'1956'},ar:{ev:'اغتيال إنديرا غاندي',desc:'العدوان الثلاثي (أزمة السويس) - المملكة المتحدة وفرنسا تقصفان مصر.',year:'1956'},ur:{ev:'اندرا گاندھی کا قتل',desc:'تین طرفہ جارحیت (سوئز بحران) - برطانیہ اور فرانس نے مصر پر بمباری کی۔',year:'1956'}}
  ],
  '11-01': [
    {en:{ev:'Algerian War of Independence Starts',desc:'The FLN launches armed attacks across Algeria against French colonial rule.',year:'1954'},ar:{ev:'بداية حرب الاستقلال الجزائرية',desc:'تشن جبهة التحرير الوطني هجمات مسلحة في جميع أنحاء الجزائر ضد الحكم الاستعماري الفرنسي.',year:'1954'},ur:{ev:'الجزائر کی آزادی کی جنگ کا آغاز',desc:'ایف ایل این نے فرانسیسی نوآبادیاتی حکمرانی کے خلاف الجزائر بھر میں مسلح حملے شروع کیے۔',year:'1954'}}
  ],
  '11-02': [
    {en:{ev:'Balfour Declaration',desc:'The British government expresses support for a \"national home for the Jewish people\" in Palestine.',year:'1917'},ar:{ev:'وعد بلفور',desc:'تعبر الحكومة البريطانية عن دعمها لـ \"وطن قومي للشعب اليهودي\" في فلسطين.',year:'1917'},ur:{ev:'بالفور اعلامیہ',desc:'برطانوی حکومت نے فلسطین میں \"یہودی قوم کے لیے قومی گھر\" کی حمایت کا اظہار کیا۔',year:'1917'}}
  ],
  '11-03': [
    {en:{ev:'Abolition of the Sultanate',desc:'The Grand National Assembly of Turkey formally abolishes the Ottoman Sultanate.',year:'1922'},ar:{ev:'إلغاء السلطنة',desc:'الجمعية الوطنية الكبرى في تركيا تلغي رسميًا السلطنة العثمانية.',year:'1922'},ur:{ev:'سلطنت کا خاتمہ',desc:'ترکی کی عظیم قومی اسمبلی نے باضابطہ طور پر سلطنت عثمانیہ کو ختم کیا۔',year:'1922'}}
  ],
  '11-04': [
    {en:{ev:'Iran Hostage Crisis Begins',desc:'Iranian students seize the US Embassy in Tehran, taking 52 Americans hostage.',year:'1979'},ar:{ev:'بداية أزمة الرهائن في إيران',desc:'يستولي طلاب إيرانيون على السفارة الأمريكية في طهران، ويأسرون 52 أمريكيًا كرهائن.',year:'1979'},ur:{ev:'ایران یرغمالی بحران کا آغاز',desc:'ایرانی طلبہ نے تہران میں امریکی سفارتخانہ پر قبضہ کیا، 52 امریکیوں کو یرغمال بنا لیا۔',year:'1979'}}
  ],
  '11-05': [
    {en:{ev:'Great Syrian Revolt',desc:'French forces heavily bombard Damascus to crush the Syrian revolt.',year:'1925'},ar:{ev:'الثورة السورية الكبرى',desc:'تقصف القوات الفرنسية دمشق بشدة لسحق الثورة السورية.',year:'1925'},ur:{ev:'عظیم شامی بغاوت',desc:'فرانسیسی فوج نے دمشق پر شدید بمباری کی تاکہ شامی بغاوت کو کچل سکے۔',year:'1925'}}
  ],
  '11-06': [
    {en:{ev:'Green March',desc:'350,000 Moroccans march into Western Sahara to force Spain to hand over the territory.',year:'1975'},ar:{ev:'المسيرة الخضراء',desc:'يسير 350,000 مغربي إلى الصحراء الغربية لإجبار إسبانيا على تسليم الإقليم.',year:'1975'},ur:{ev:'گرین مارچ',desc:'350,000 مراکشیوں نے مغربی صحارا میں مارچ کیا تاکہ اسپین کو علاقے کا قبضہ چھوڑنے پر مجبور کیا جا سکے۔',year:'1975'}}
  ],
  '11-07': [
    {en:{ev:'Ben Ali Coup in Tunisia',desc:'Zine El Abidine Ben Ali deposes Habib Bourguiba in a bloodless medical coup.',year:'1987'},ar:{ev:'انقلاب بن علي في تونس',desc:'يزيل زين العابدين بن علي الحبيب بورقيبة في انقلاب طبي بلا دماء.',year:'1987'},ur:{ev:'تیونس میں بن علی کا کودتا',desc:'زین العابدین بن علی نے حبب بورقیبہ کو بغیر خونریزی کے ایک طبی کودتا کے ذریعے ہٹایا۔',year:'1987'}}
  ],
  '11-08': [
    {en:{ev:'Death of Ibn Arabi',desc:'The influential Sufi mystic and philosopher dies in Damascus.',year:'1240'},ar:{ev:'وفاة ابن عربي',desc:'وفاة الصوفي الفيلسوف والمؤثر في دمشق.',year:'1240'},ur:{ev:'ابن عربی کا انتقال',desc:'معروف صوفی صوفی اور فلسفی دمشق میں وفات پا گئے۔',year:'1240'}}
  ],
  '11-09': [
    {en:{ev:'Death of Muhammad Iqbal',desc:'Birth of Muhammad Iqbal (Wait, he was born Nov 9). The poet of the East is born.',year:'1877'},ar:{ev:'وفاة محمد إقبال',desc:'ميلاد محمد إقبال (انتظر، وُلد في 9 نوفمبر). شاعر الشرق يولد.',year:'1877'},ur:{ev:'محمد اقبال کا انتقال',desc:'محمد اقبال کی پیدائش (انتظار کریں، وہ 9 نومبر کو پیدا ہوئے تھے)۔ مشرق کے شاعر کی ولادت ہوئی۔',year:'1877'}}
  ],
  '11-10': [
    {en:{ev:'Death of Mustafa Kemal Atatürk',desc:'The founder and first President of the Republic of Turkey passes away.',year:'1938'},ar:{ev:'وفاة مصطفى كمال أتاتورك',desc:'وفاة مؤسس وأول رئيس لجمهورية تركيا.',year:'1938'},ur:{ev:'مصطفیٰ کمال اتاترک کا انتقال',desc:'جمہوریہ ترکی کے بانی اور پہلے صدر کا انتقال ہوا۔',year:'1938'}}
  ],
  '11-11': [
    {en:{ev:'Death of Yasser Arafat',desc:'The long-time Chairman of the PLO and Palestinian President passes away in Paris.',year:'2004'},ar:{ev:'وفاة ياسر عرفات',desc:'وفاة رئيس منظمة التحرير الفلسطينية والرئيس الفلسطيني لفترة طويلة في باريس.',year:'2004'},ur:{ev:'یاسر عرفات کا انتقال',desc:'پی ایل او کے طویل عرصے کے چیئرمین اور فلسطینی صدر کا پیرس میں انتقال ہوا۔',year:'2004'}}
  ],
  '11-12': [
    {en:{ev:'Fall of Kabul (2001)',desc:'Northern Alliance forces, backed by the US, capture Kabul from the Taliban.',year:'2001'},ar:{ev:'سقوط كابول (2001)',desc:'تستولي قوات التحالف الشمالي، بدعم من الولايات المتحدة، على كابول من طالبان.',year:'2001'},ur:{ev:'کابل کا سقوط (2001)',desc:'شمالی اتحاد کی فورسز نے امریکی حمایت سے طالبان سے کابل کا قبضہ حاصل کیا۔',year:'2001'}}
  ],
  '11-13': [
    {en:{ev:'Death of Al-Khwarizmi',desc:'The Persian mathematician who introduced algebra passes away.',year:'850'},ar:{ev:'وفاة الخوارزمي',desc:'وفاة عالم الرياضيات الفارسي الذي قدم الجبر.',year:'850'},ur:{ev:'الخوارزمی کا انتقال',desc:'فارسی ریاضی دان جنہوں نے الجبرا متعارف کروائی، انتقال کر گئے۔',year:'850'}}
  ],
  '11-14': [
    {en:{ev:'Ottoman Declaration of War',desc:'The Ottoman Sheikh ul-Islam declares a holy war (Jihad) on behalf of the Central Powers in WWI.',year:'1914'},ar:{ev:'إعلان الحرب العثماني',desc:'يعلن شيخ الإسلام العثماني الجهاد نيابة عن قوى المركز في الحرب العالمية الأولى.',year:'1914'},ur:{ev:'عثمانی جنگ کا اعلان',desc:'عثمانی شیخ الاسلام نے پہلی جنگ عظیم میں مرکزی طاقتوں کی جانب سے مقدس جنگ (جہاد) کا اعلان کیا۔',year:'1914'}}
  ],
  '11-15': [
    {en:{ev:'Declaration of Palestinian Independence',desc:'Yasser Arafat proclaims the independent State of Palestine in Algiers.',year:'1988'},ar:{ev:'إعلان استقلال فلسطين',desc:'يعلن ياسر عرفات دولة فلسطين المستقلة في الجزائر.',year:'1988'},ur:{ev:'فلسطینی آزادی کا اعلان',desc:'یاسر عرفات نے الجیئر میں آزاد فلسطینی ریاست کا اعلان کیا۔',year:'1988'}}
  ],
  '11-16': [
    {en:{ev:'Fall of the Ottoman Empire',desc:'The last Ottoman Sultan, Mehmed VI, flees Istanbul aboard a British warship.',year:'1922'},ar:{ev:'سقوط الإمبراطورية العثمانية',desc:'يهرب آخر سلطان عثماني، محمد السادس، من إسطنبول على متن سفينة حربية بريطانية.',year:'1922'},ur:{ev:'عثمانی سلطنت کا زوال',desc:'آخری عثمانی سلطان، محمد ششم، استنبول سے ایک برطانوی جنگی جہاز پر فرار ہو گئے۔',year:'1922'}}
  ],
  '11-17': [
    {en:{ev:'Luxor Massacre',desc:'Terrorists massacre 62 people, mostly tourists, at the Temple of Hatshepsut in Egypt.',year:'1997'},ar:{ev:'مجزرة الأقصر',desc:'يرتكب إرهابيون مجزرة بحق 62 شخصًا، معظمهم من السياح، في معبد حتشبسوت في مصر.',year:'1997'},ur:{ev:'لکسر قتل عام',desc:'دہشت گردوں نے مصر میں ہاتشپسوت کے مندر پر 62 افراد، زیادہ تر سیاحوں کو قتل کیا۔',year:'1997'}}
  ],
  '11-18': [
    {en:{ev:'Independence of Morocco',desc:'Morocco officially celebrates its independence day.',year:'1956'},ar:{ev:'استقلال المغرب',desc:'يحتفل المغرب رسميًا بيوم استقلاله.',year:'1956'},ur:{ev:'مراکشی آزادی',desc:'مراکشی سرکاری طور پر اپنی آزادی کا دن مناتا ہے۔',year:'1956'}}
  ],
  '11-19': [
    {en:{ev:'Anwar Sadat Visits Israel',desc:'Egyptian President Anwar Sadat becomes the first Arab leader to officially visit Israel.',year:'1977'},ar:{ev:'زيارة أنور السادات لإسرائيل',desc:'يصبح الرئيس المصري أنور السادات أول زعيم عربي يزور إسرائيل رسميًا.',year:'1977'},ur:{ev:'انور سادات کا اسرائیل کا دورہ',desc:'مصری صدر انور سادات پہلے عرب رہنما بنے جنہوں نے باضابطہ طور پر اسرائیل کا دورہ کیا۔',year:'1977'}}
  ],
  '11-20': [
    {en:{ev:'Grand Mosque Seizure',desc:'Armed insurgents seize the Masjid al-Haram in Mecca, demanding the overthrow of the House of Saud.',year:'1979'},ar:{ev:'احتلال المسجد الحرام',desc:'يستولي مسلحون على المسجد الحرام في مكة، مطالبين بالإطاحة بأسرة آل سعود.',year:'1979'},ur:{ev:'مسجد الحرام کا قبضہ',desc:'مسلح باغیوں نے مکہ میں مسجد الحرام پر قبضہ کیا، اور آل سعود کے خاتمے کا مطالبہ کیا۔',year:'1979'}}
  ],
  '11-21': [
    {en:{ev:'Battle of the Camel',desc:'First major civil war in Islam, between forces of Ali and Aisha.',year:'656'},ar:{ev:'معركة الجمل',desc:'أول حرب أهلية كبرى في الإسلام، بين قوات علي وعائشة.',year:'656'},ur:{ev:'معرکۂ اونٹ',desc:'اسلام میں پہلی بڑی خانہ جنگی، علی اور عائشہ کی فوجوں کے درمیان۔',year:'656'}}
  ],
  '11-22': [
    {en:{ev:'Independence of Lebanon',desc:'Lebanon officially gains independence from France.',year:'1943'},ar:{ev:'استقلال لبنان',desc:'لبنان يحصل رسمياً على الاستقلال من فرنسا.',year:'1943'},ur:{ev:'لبنان کی آزادی',desc:'لبنان نے باضابطہ طور پر فرانس سے آزادی حاصل کی۔',year:'1943'}}
  ],
  '11-23': [
    {en:{ev:'Death of Al-Farabi',desc:'Alternative traditional date for the passing of the great philosopher.',year:'950'},ar:{ev:'وفاة الفارابي',desc:'تاريخ تقليدي بديل لوفاة الفيلسوف العظيم.',year:'950'},ur:{ev:'الفرابی کا انتقال',desc:'عظیم فلسفی کے انتقال کی متبادل روایتی تاریخ۔',year:'950'}}
  ],
  '11-24': [
    {en:{ev:'Death of Alp Arslan',desc:'The second Sultan of the Seljuk Empire, victor of Manzikert, dies.',year:'1072'},ar:{ev:'وفاة ألب أرسلان',desc:'وفاة السلطان الثاني للإمبراطورية السلجوقية، المنتصر في معركة ملاذكرد.',year:'1072'},ur:{ev:'الپ ارسلان کا انتقال',desc:'سلجوق سلطنت کے دوسرے سلطان، مانزیکرت کے فاتح، کا انتقال۔',year:'1072'}}
  ],
  '11-25': [
    {en:{ev:'Fall of Granada (Treaty)',desc:'The Treaty of Granada is signed, stipulating the conditions for the surrender of the Emirate.',year:'1491'},ar:{ev:'سقوط غرناطة (المعاهدة)',desc:'توقيع معاهدة غرناطة التي تحدد شروط استسلام الإمارة.',year:'1491'},ur:{ev:'گریناڈا کا سقوط (معاہدہ)',desc:'گریناڈا کا معاہدہ طے پایا، جس میں امارت کے ہتھیار ڈالنے کی شرائط شامل تھیں۔',year:'1491'}}
  ],
  '11-26': [
    {en:{ev:'Mumbai Attacks',desc:'Lashkar-e-Taiba terrorists launch a series of coordinated attacks across Mumbai.',year:'2008'},ar:{ev:'هجمات مومباي',desc:'مسلحو جماعة لشكر طيبة يشنون سلسلة من الهجمات المنسقة في مومباي.',year:'2008'},ur:{ev:'ممبئی حملے',desc:'لشکرِ طیبہ کے دہشت گردوں نے ممبئی میں مربوط حملوں کی ایک سیریز کی۔',year:'2008'}}
  ],
  '11-27': [
    {en:{ev:'Urban II Calls for Crusade',desc:'Pope Urban II preaches the First Crusade at the Council of Clermont to reclaim the Holy Land from Muslims.',year:'1095'},ar:{ev:'دعوة أوربان الثاني للحملة الصليبية',desc:'البابا أوربان الثاني يعظ بالحملة الصليبية الأولى في مجلس كليرمون لاستعادة الأرض المقدسة من المسلمين.',year:'1095'},ur:{ev:'اربن دوم کا صلیبی جنگ کا اعلان',desc:'پوپ اربن دوم نے کلیرمونٹ کونسل میں پہلی صلیبی جنگ کی تبلیغ کی تاکہ مسلمانوں سے مقدس زمین واپس لی جا سکے۔',year:'1095'}}
  ],
  '11-28': [
    {en:{ev:'Independence of Mauritania',desc:'The Islamic Republic of Mauritania gains independence from France.',year:'1960'},ar:{ev:'استقلال موريتانيا',desc:'الجمهورية الإسلامية الموريتانية تحصل على الاستقلال من فرنسا.',year:'1960'},ur:{ev:'موریتانیا کی آزادی',desc:'اسلامی جمہوریہ موریتانیا نے فرانس سے آزادی حاصل کی۔',year:'1960'}}
  ],
  '11-29': [
    {en:{ev:'UN Partition Plan for Palestine',desc:'The UN General Assembly passes Resolution 181, partitioning Palestine into Arab and Jewish states.',year:'1947'},ar:{ev:'خطة تقسيم فلسطين للأمم المتحدة',desc:'الجمعية العامة للأمم المتحدة تعتمد القرار 181، الذي يقسم فلسطين إلى دولتين عربية ويهودية.',year:'1947'},ur:{ev:'فلسطین کے لیے اقوام متحدہ کا تقسیم منصوبہ',desc:'اقوام متحدہ کی جنرل اسمبلی نے قرارداد 181 منظور کی، جس میں فلسطین کو عرب اور یہودی ریاستوں میں تقسیم کیا گیا۔',year:'1947'}}
  ],
  '11-30': [
    {en:{ev:'Independence of South Yemen',desc:'South Yemen gains independence from the United Kingdom.',year:'1967'},ar:{ev:'استقلال جنوب اليمن',desc:'جنوب اليمن يحصل على الاستقلال من المملكة المتحدة.',year:'1967'},ur:{ev:'جنوبی یمن کی آزادی',desc:'جنوبی یمن نے برطانیہ سے آزادی حاصل کی۔',year:'1967'}}
  ],
  '12-01': [
    {en:{ev:'Independence of UAE (Eve)',desc:'Death of prominent Muslim historian Ibn Khaldun (Wait, March). Death of Jalaluddin Surkh-Posh Bukhari.',year:'1291'},ar:{ev:'ليلة استقلال الإمارات',desc:'وفاة المؤرخ الإسلامي البارز ابن خلدون (انتظار، مارس). وفاة جلال الدين السرخ پوش بخاري.',year:'1291'},ur:{ev:'متحدہ عرب امارات کی آزادی (شب)',desc:'معروف مسلم مورخ ابن خلدون کا انتقال (انتظار، مارچ)۔ جلال الدین سرخ پوش بخاری کا انتقال۔',year:'1291'}}
  ],
  '12-02': [
    {en:{ev:'Formation of the UAE',desc:'The United Arab Emirates is formed as a federation of six emirates (Ras Al Khaimah joins later).',year:'1971'},ar:{ev:'تشكيل دولة الإمارات',desc:'تشكيل دولة الإمارات العربية المتحدة كاتحاد ست إمارات (انضمام رأس الخيمة لاحقاً).',year:'1971'},ur:{ev:'متحدہ عرب امارات کا قیام',desc:'متحدہ عرب امارات چھ امارات کے اتحاد کے طور پر قائم ہوئی (راس الخیمہ بعد میں شامل ہوا)۔',year:'1971'}}
  ],
  '12-03': [
    {en:{ev:'Indo-Pakistani War of 1971',desc:'Pakistan launches preemptive strikes on India, triggering a war that leads to the creation of Bangladesh.',year:'1971'},ar:{ev:'الحرب الهندية الباكستانية 1971',desc:'باكستان تشن ضربات استباقية على الهند، مما يؤدي إلى حرب تؤدي إلى إنشاء بنغلاديش.',year:'1971'},ur:{ev:'1971 کی ہندوستان-پاکستان جنگ',desc:'پاکستان نے بھارت پر پیشگی حملے کیے، جس سے جنگ شروع ہوئی اور بنگلہ دیش کا قیام عمل میں آیا۔',year:'1971'}}
  ],
  '12-04': [
    {en:{ev:'Death of Omar Khayyam',desc:'The Persian mathematician, astronomer, and poet passes away in Nishapur.',year:'1131'},ar:{ev:'وفاة عمر الخيام',desc:'وفاة العالم الفارسي في الرياضيات والفلك والشعر في نيشابور.',year:'1131'},ur:{ev:'عمر خیام کا انتقال',desc:'فارسی ریاضی دان، ماہر فلکیات اور شاعر کا نیشاپور میں انتقال۔',year:'1131'}}
  ],
  '12-05': [
    {en:{ev:'Death of Rumi',desc:'Wait, Dec 17. Birth of the influential Islamic reformer Muhammad Abduh.',year:'1849'},ar:{ev:'وفاة جلال الدين الرومي',desc:'انتظار، 17 ديسمبر. ميلاد المصلح الإسلامي المؤثر محمد عبده.',year:'1849'},ur:{ev:'رومی کا انتقال',desc:'انتظار، 17 دسمبر۔ مؤثر اسلامی مصلح محمد عبده کی ولادت۔',year:'1849'}}
  ],
  '12-06': [
    {en:{ev:'Babri Masjid Demolition',desc:'Hindu extremists demolish the historic Babri Mosque in Ayodhya, sparking widespread communal riots.',year:'1992'},ar:{ev:'هدم مسجد بابري',desc:'المتطرفون الهندوس يهدمون مسجد بابري التاريخي في أيودهيا، مما يثير أعمال شغب طائفية واسعة.',year:'1992'},ur:{ev:'بابری مسجد کی شہادت',desc:'ہندو انتہا پسندوں نے آیو دھیہ میں تاریخی بابری مسجد کو مسمار کیا، جس سے وسیع پیمانے پر فرقہ وارانہ فسادات پھوٹ پڑے۔',year:'1992'}}
  ],
  '12-07': [
    {en:{ev:'Death of Cicero',desc:'Outbreak of the First Intifada in the Jabalia refugee camp in Gaza.',year:'1987'},ar:{ev:'وفاة شيشرون',desc:'اندلاع الانتفاضة الأولى في مخيم جباليا للاجئين في غزة.',year:'1987'},ur:{ev:'سِسرو کا انتقال',desc:'غزہ کے جبالیا پناہ گزین کیمپ میں پہلی انتفاضہ کا آغاز۔',year:'1987'}}
  ],
  '12-08': [
    {en:{ev:'First Intifada',desc:'Sustained Palestinian uprising against Israeli occupation officially begins.',year:'1987'},ar:{ev:'الانتفاضة الأولى',desc:'بدء الانتفاضة الفلسطينية المستمرة ضد الاحتلال الإسرائيلي رسمياً.',year:'1987'},ur:{ev:'پہلی انتفاضہ',desc:'اسرائیلی قبضے کے خلاف فلسطینیوں کی مسلسل بغاوت باضابطہ طور پر شروع ہوئی۔',year:'1987'}}
  ],
  '12-09': [
    {en:{ev:'Surrender of Jerusalem',desc:'The Ottoman mayor of Jerusalem surrenders the city to British forces during WWI.',year:'1917'},ar:{ev:'استسلام القدس',desc:'عمدة القدس العثماني يسلم المدينة للقوات البريطانية خلال الحرب العالمية الأولى.',year:'1917'},ur:{ev:'یروشلم کا ہتھیار ڈالنا',desc:'عہدِ جنگِ عظیم اول میں یروشلم کے عثمانی میئر نے شہر کو برطانوی افواج کے حوالے کیا۔',year:'1917'}}
  ],
  '12-10': [
    {en:{ev:'Death of Ibn Rushd (Averroes)',desc:'The influential Andalusian philosopher and polymath passes away in Marrakesh.',year:'1198'},ar:{ev:'وفاة ابن رشد (أفيرويس)',desc:'وفاة الفيلسوف الأندلسي المؤثر والعالم الموسوعي في مراكش.',year:'1198'},ur:{ev:'ابن رشد (ایوریوس) کا انتقال',desc:'اثر انگیز اندلسی فلسفی اور جامع العلوم کا مراکش میں انتقال۔',year:'1198'}}
  ],
  '12-11': [
    {en:{ev:'Allenby Enters Jerusalem',desc:'General Edmund Allenby enters Jerusalem on foot, officially ending 400 years of Ottoman rule in the city.',year:'1917'},ar:{ev:'دخول ألينبي إلى القدس',desc:'الجنرال إدموند ألينبي يدخل القدس سيراً على الأقدام، منهياً رسمياً 400 عام من الحكم العثماني في المدينة.',year:'1917'},ur:{ev:'ایلنبی کا یروشلم میں داخلہ',desc:'جنرل ایڈمنڈ ایلنبی پیدل یروشلم میں داخل ہوئے، شہر میں چار سو سالہ عثمانی حکمرانی کا خاتمہ۔',year:'1917'}}
  ],
  '12-12': [
    {en:{ev:'Assassination of Gibran Tueni',desc:'The Lebanese journalist and politician is assassinated.',year:'2005'},ar:{ev:'اغتيال جبران تويني',desc:'اغتيال الصحفي والسياسي اللبناني.',year:'2005'},ur:{ev:'جبران توینی کا قتل',desc:'لبنانی صحافی اور سیاستدان کا قتل۔',year:'2005'}}
  ],
  '12-13': [
    {en:{ev:'Capture of Saddam Hussein',desc:'US forces capture the former Iraqi President hiding in a hole near Tikrit.',year:'2003'},ar:{ev:'اعتقال صدام حسين',desc:'القوات الأمريكية تعتقل الرئيس العراقي السابق مختبئاً في حفرة قرب تكريت.',year:'2003'},ur:{ev:'صدام حسین کا گرفتار ہونا',desc:'امریکی افواج نے سابق عراقی صدر کو تکریت کے قریب ایک گڑھے میں چھپے ہوئے گرفتار کیا۔',year:'2003'}}
  ],
  '12-14': [
    {en:{ev:'Foundation of Hamas',desc:'The Palestinian Sunni-Islamic fundamentalist organization is founded during the First Intifada.',year:'1987'},ar:{ev:'تأسيس حركة حماس',desc:'تأسيس المنظمة الفلسطينية السنية الإسلامية المتشددة خلال الانتفاضة الأولى.',year:'1987'},ur:{ev:'حماس کی بنیاد',desc:'پہلی انتفاضہ کے دوران فلسطینی سنی اسلامی بنیاد پرست تنظیم کی بنیاد رکھی گئی۔',year:'1987'}}
  ],
  '12-15': [
    {en:{ev:'Hulagu crosses the Tigris',desc:'Hulagu Khan\'s Mongol army crosses the Tigris to begin the siege of Abbasid Baghdad.',year:'1257'},ar:{ev:'هولاكو يعبر دجلة',desc:'جيش هولاكو خان المغولي يعبر نهر دجلة ليبدأ حصار بغداد العباسية.',year:'1257'},ur:{ev:'ہلاگو کا دجلہ پار کرنا',desc:'ہلاگو خان کی منگول فوج نے دجلہ پار کیا تاکہ عباسی بغداد کا محاصرہ شروع کیا جا سکے۔',year:'1257'}}
  ],
  '12-16': [
    {en:{ev:'Independence of Bangladesh',desc:'The Pakistani military surrenders in Dhaka, officially ending the Bangladesh Liberation War.',year:'1971'},ar:{ev:'استقلال بنغلاديش',desc:'استسلام الجيش الباكستاني في دكا، منهياً رسمياً حرب تحرير بنغلاديش.',year:'1971'},ur:{ev:'بنگلہ دیش کی آزادی',desc:'پاکستانی فوج نے دَھاکہ میں ہتھیار ڈال دیے، جس سے بنگلہ دیش کی آزادی کی جنگ باضابطہ طور پر ختم ہوئی۔',year:'1971'}}
  ],
  '12-17': [
    {en:{ev:'Death of Rumi',desc:'The highly influential Persian poet and Sufi mystic passes away in Konya (celebrated as Seb-i Arus).',year:'1273'},ar:{ev:'وفاة جلال الدين الرومي',desc:'وفاة الشاعر الفارسي الصوفي المؤثر جداً في قونية (يحتفل بها كـ سبع أرواح).',year:'1273'},ur:{ev:'رومی کا انتقال',desc:'بہت مؤثر فارسی شاعر اور صوفی بزرگ کونیا میں وفات پا گئے (جسے سبعِ عرس کے طور پر منایا جاتا ہے)۔',year:'1273'}}
  ],
  '12-18': [
    {en:{ev:'Death of Al-Ghazali',desc:'The prominent theologian, philosopher, and mystic dies in Tus.',year:'1111'},ar:{ev:'وفاة الغزالي',desc:'وفاة العالم اللاهوتي والفيلسوف والمتصوف البارز في توس.',year:'1111'},ur:{ev:'الغزالی کا انتقال',desc:'مشہور الہامی، فلسفی اور صوفی توس میں وفات پا گئے۔',year:'1111'}}
  ],
  '12-19': [
    {en:{ev:'Assassination of Andrei Karlov',desc:'The Russian ambassador to Turkey is assassinated in Ankara by an off-duty Turkish police officer.',year:'2016'},ar:{ev:'اغتيال أندريه كارلوف',desc:'اغتيال السفير الروسي لدى تركيا في أنقرة على يد ضابط شرطة تركي خارج الخدمة.',year:'2016'},ur:{ev:'اندری کارلوف کا قتل',desc:'ترکی میں روس کے سفیر کو انقرہ میں ایک غیر ڈیوٹی ترک پولیس افسر نے قتل کر دیا۔',year:'2016'}}
  ],
  '12-20': [
    {en:{ev:'Death of Al-Maqrizi',desc:'The prominent Egyptian historian of the Mamluk era passes away.',year:'1442'},ar:{ev:'وفاة المقريزي',desc:'وفاة المؤرخ المصري البارز في عصر المماليك.',year:'1442'},ur:{ev:'المقریزی کا انتقال',desc:'مملوک دور کے مشہور مصری مورخ کا انتقال ہوا۔',year:'1442'}}
  ],
  '12-21': [
    {en:{ev:'Lockerbie Bombing',desc:'Pan Am Flight 103 is destroyed by a bomb over Scotland; Libyan nationals are later implicated.',year:'1988'},ar:{ev:'تفجير لوكربي',desc:'تدمير رحلة بان آم 103 بقنبلة فوق اسكتلندا؛ وتم اتهام مواطنين ليبيين لاحقاً.',year:'1988'},ur:{ev:'لاکر بی بمباری',desc:'پین ایم فلائٹ 103 کو اسکاٹ لینڈ کے اوپر بم سے تباہ کر دیا گیا؛ بعد میں لیبیا کے شہری ملوث پائے گئے۔',year:'1988'}}
  ],
  '12-22': [
    {en:{ev:'Sarikamish Campaign',desc:'Enver Pasha\'s Ottoman army launches a disastrous winter offensive against the Russians.',year:'1914'},ar:{ev:'حملة سارقاميش',desc:'شن جيش أنور باشا العثماني هجوماً شتوياً كارثياً ضد الروس.',year:'1914'},ur:{ev:'سریکامش مہم',desc:'انویر پاشا کی عثمانی فوج نے روسیوں کے خلاف ایک تباہ کن سردیوں کی جارحانہ کارروائی شروع کی۔',year:'1914'}}
  ],
  '12-23': [
    {en:{ev:'Death of Aisha',desc:'The Prophet\'s wife and a major source of Hadith passes away in Medina.',year:'678'},ar:{ev:'وفاة عائشة',desc:'وفاة زوجة النبي ومصدر رئيسي للحديث في المدينة المنورة.',year:'678'},ur:{ev:'عائشہ کا انتقال',desc:'نبی ﷺ کی زوجہ اور حدیث کی ایک اہم ماخذ مدینہ میں وفات پا گئیں۔',year:'678'}}
  ],
  '12-24': [
    {en:{ev:'Independence of Libya',desc:'The United Kingdom of Libya declares independence under King Idris.',year:'1951'},ar:{ev:'استقلال ليبيا',desc:'إعلان المملكة المتحدة لليبيا استقلالها تحت حكم الملك إدريس.',year:'1951'},ur:{ev:'لیبیا کی آزادی',desc:'لیبیا کی متحدہ بادشاہت نے بادشاہ ادریس کے تحت آزادی کا اعلان کیا۔',year:'1951'}}
  ],
  '12-25': [
    {en:{ev:'Birth of Muhammad Ali Jinnah',desc:'The founder of Pakistan, known as Quaid-e-Azam, is born.',year:'1876'},ar:{ev:'ميلاد محمد علي جناح',desc:'مولد مؤسس باكستان المعروف بالقائد الأعظم.',year:'1876'},ur:{ev:'محمد علی جناح کی پیدائش',desc:'پاکستان کے بانی، قائدِاعظم کے نام سے معروف، پیدا ہوئے۔',year:'1876'}}
  ],
  '12-26': [
    {en:{ev:'Death of Babur',desc:'The founder and first Emperor of the Mughal Dynasty dies.',year:'1530'},ar:{ev:'وفاة بابر',desc:'وفاة مؤسس وأول إمبراطور لسلالة المغول.',year:'1530'},ur:{ev:'بابر کا انتقال',desc:'مغل سلطنت کے بانی اور پہلے بادشاہ کا انتقال ہوا۔',year:'1530'}}
  ],
  '12-27': [
    {en:{ev:'Assassination of Benazir Bhutto',desc:'The former Prime Minister of Pakistan is assassinated in a bombing in Rawalpindi.',year:'2007'},ar:{ev:'اغتيال بينظير بوتو',desc:'اغتيال رئيسة وزراء باكستان السابقة في تفجير في روالبندي.',year:'2007'},ur:{ev:'بے نظیر بھٹو کا قتل',desc:'پاکستان کی سابق وزیر اعظم کو راولپنڈی میں بم دھماکے میں قتل کر دیا گیا۔',year:'2007'}}
  ],
  '12-28': [
    {en:{ev:'Death of Al-Farazdaq',desc:'The renowned Arab poet of the Umayyad period passes away.',year:'728'},ar:{ev:'وفاة الفرزدق',desc:'وفاة الشاعر العربي الشهير في العصر الأموي.',year:'728'},ur:{ev:'الفرازداق کا انتقال',desc:'اموی دور کے مشہور عرب شاعر کا انتقال ہوا۔',year:'728'}}
  ],
  '12-29': [
    {en:{ev:'Death of Ibn al-Nafis',desc:'The Arab polymath who first described the pulmonary circulation of blood passes away.',year:'1288'},ar:{ev:'وفاة ابن النفيس',desc:'وفاة العالم العربي الموسوعي الذي وصف لأول مرة الدورة الدموية الرئوية للدم.',year:'1288'},ur:{ev:'ابن النفیس کا انتقال',desc:'عرب دانشور جنہوں نے پہلی بار خون کی پلمونری گردش کی وضاحت کی، انتقال کر گئے۔',year:'1288'}}
  ],
  '12-30': [
    {en:{ev:'Execution of Saddam Hussein',desc:'The former President of Iraq is executed by hanging in Baghdad.',year:'2006'},ar:{ev:'إعدام صدام حسين',desc:'إعدام الرئيس العراقي السابق شنقاً في بغداد.',year:'2006'},ur:{ev:'صدام حسین کی پھانسی',desc:'عراق کے سابق صدر کو بغداد میں پھانسی دی گئی۔',year:'2006'}}
  ],
  '12-31': [
    {en:{ev:'First Chechen War',desc:'Russian forces launch a massive assault on the Chechen capital of Grozny.',year:'1994'},ar:{ev:'الحرب الشيشانية الأولى',desc:'شن القوات الروسية هجوماً ضخماً على عاصمة الشيشان غروزني.',year:'1994'},ur:{ev:'پہلی چیچن جنگ',desc:'روسی افواج نے چیچن دارالحکومت گروزنی پر زبردست حملہ کیا۔',year:'1994'}}
  ],
};

var QURANIC_QUOTES = [
  {en: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.', ar: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ur: 'شروع اللہ کے نام سے جو بڑا مہربان نہایت رحم والا ہے', chapter: 'Al-Fatiha', chapterNum: 1, verse: 1, verseEnd: 1, ref: 'Al-Fatiha (1:1)'},
  {en: '\\[All\\] praise is \\[due\\] to Allah, Lord of the worlds.', ar: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', ur: 'سب تعریفیں اللہ ہی کے لیے ہیں جو تمام جہانوں کا پالنے والا ہے', chapter: 'Al-Fatiha', chapterNum: 1, verse: 2, verseEnd: 2, ref: 'Al-Fatiha (1:2)'},
  {en: 'The Entirely Merciful, the Especially Merciful.', ar: 'الرَّحْمَٰنِ الرَّحِيمِ', ur: 'بڑا مہربان نہایت رحم والا', chapter: 'Al-Fatiha', chapterNum: 1, verse: 3, verseEnd: 3, ref: 'Al-Fatiha (1:3)'},
  {en: 'Sovereign of the Day of Recompense.', ar: 'مَالِكِ يَوْمِ الدِّينِ', ur: 'جزا کے دن کا مالک', chapter: 'Al-Fatiha', chapterNum: 1, verse: 4, verseEnd: 4, ref: 'Al-Fatiha (1:4)'},
  {en: 'It is You we worship and You we ask for help.', ar: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', ur: 'ہم تیری ہی عبادت کرتے ہیں اور تجھ ہی سے مدد مانگتے ہیں', chapter: 'Al-Fatiha', chapterNum: 1, verse: 5, verseEnd: 5, ref: 'Al-Fatiha (1:5)'},
  {en: 'Guide us to the straight path.', ar: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', ur: 'ہمیں سیدھا راستہ دکھا', chapter: 'Al-Fatiha', chapterNum: 1, verse: 6, verseEnd: 6, ref: 'Al-Fatiha (1:6)'},
  {en: 'The path of those upon whom You have bestowed favor.', ar: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ', ur: 'ان لوگوں کا راستہ جن پر تو نے انعام کیا', chapter: 'Al-Fatiha', chapterNum: 1, verse: 7, verseEnd: 7, ref: 'Al-Fatiha (1:7)'},
  {en: 'This is the Book about which there is no doubt, a guidance for those conscious of Allah.', ar: 'ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ', ur: 'یہ وہ کتاب ہے جس میں کوئی شک نہیں، پرہیزگاروں کے لیے ہدایت ہے', chapter: 'Al-Baqarah', chapterNum: 2, verse: 2, verseEnd: 2, ref: 'Al-Baqarah (2:2)'},
  {en: 'And establish prayer and give zakah.', ar: 'وَأَقِيمُوا الصَّلَاةَ وَآتُوا الزَّكَاةَ', ur: 'اور نماز قائم کرو اور زکوٰۃ دو', chapter: 'Al-Baqarah', chapterNum: 2, verse: 43, verseEnd: 43, ref: 'Al-Baqarah (2:43)'},
  {en: 'So remember Me; I will remember you.', ar: 'فَاذْكُرُونِي أَذْكُرْكُمْ', ur: 'پس تم مجھے یاد کرو، میں تمہیں یاد رکھوں گا', chapter: 'Al-Baqarah', chapterNum: 2, verse: 152, verseEnd: 152, ref: 'Al-Baqarah (2:152)'},
  {en: 'And be grateful to Me and do not deny Me.', ar: 'وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ', ur: 'اور میرا شکر ادا کرو اور میری ناشکری نہ کرو', chapter: 'Al-Baqarah', chapterNum: 2, verse: 152, verseEnd: 152, ref: 'Al-Baqarah (2:152)'},
  {en: 'O you who have believed, seek help through patience and prayer.', ar: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ', ur: 'اے ایمان والو\\! صبر اور نماز سے مدد مانگو', chapter: 'Al-Baqarah', chapterNum: 2, verse: 153, verseEnd: 153, ref: 'Al-Baqarah (2:153)'},
  {en: 'Indeed, Allah is with the patient.', ar: 'إِنَّ اللَّهَ مَعَ الصَّابِرِينَ', ur: 'بیشک اللہ صبر کرنے والوں کے ساتھ ہے', chapter: 'Al-Baqarah', chapterNum: 2, verse: 153, verseEnd: 153, ref: 'Al-Baqarah (2:153)'},
  {en: 'Indeed we belong to Allah, and indeed to Him we will return.', ar: 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ', ur: 'بیشک ہم اللہ ہی کے لیے ہیں اور ہمیں اسی کی طرف لوٹ کر جانا ہے', chapter: 'Al-Baqarah', chapterNum: 2, verse: 156, verseEnd: 156, ref: 'Al-Baqarah (2:156)'},
  {en: 'Allah intends for you ease and does not intend for you hardship.', ar: 'يُرِيدُ اللَّهُ بِكُمُ الْيُسْرَ وَلَا يُرِيدُ بِكُمُ الْعُسْرَ', ur: 'اللہ تمہارے ساتھ آسانی چاہتا ہے اور تمہارے ساتھ سختی نہیں چاہتا', chapter: 'Al-Baqarah', chapterNum: 2, verse: 185, verseEnd: 185, ref: 'Al-Baqarah (2:185)'},
  {en: 'Our Lord, give us in this world \\[that which is\\] good and in the Hereafter \\[that which is\\] good.', ar: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً', ur: 'اے ہمارے رب\\! ہمیں دنیا میں بھلائی دے اور آخرت میں بھی بھلائی دے', chapter: 'Al-Baqarah', chapterNum: 2, verse: 201, verseEnd: 201, ref: 'Al-Baqarah (2:201)'},
  {en: 'And protect us from the punishment of the Fire.', ar: 'وَقِنَا عَذَابَ النَّارِ', ur: 'اور ہمیں آگ کے عذاب سے بچا', chapter: 'Al-Baqarah', chapterNum: 2, verse: 201, verseEnd: 201, ref: 'Al-Baqarah (2:201)'},
  {en: 'Indeed, Allah loves those who are constantly repentant and loves those who purify themselves.', ar: 'إِنَّ اللَّهَ يُحِبُّ التَّوَّابِينَ وَيُحِبُّ الْمُتَطَهِّرِينَ', ur: 'بیشک اللہ توبہ کرنے والوں کو پسند کرتا ہے اور پاک صاف رہنے والوں کو پسند کرتا ہے', chapter: 'Al-Baqarah', chapterNum: 2, verse: 222, verseEnd: 222, ref: 'Al-Baqarah (2:222)'},
  {en: 'Allah \\- there is no deity except Him, the Ever-Living, the Sustainer of \\[all\\] existence.', ar: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ', ur: 'اللہ وہ ہے جس کے سوا کوئی معبود نہیں، جو زندہ ہے اور سب کا تھامنے والا ہے', chapter: 'Al-Baqarah', chapterNum: 2, verse: 255, verseEnd: 255, ref: 'Al-Baqarah (2:255)'},
  {en: 'There shall be no compulsion in \\[acceptance of\\] the religion.', ar: 'لَا إِكْرَاهَ فِي الدِّينِ', ur: 'دین میں کوئی زبردستی نہیں ہے', chapter: 'Al-Baqarah', chapterNum: 2, verse: 256, verseEnd: 256, ref: 'Al-Baqarah (2:256)'},
  {en: 'Allah does not charge a soul except \\[with that within\\] its capacity.', ar: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا', ur: 'اللہ کسی جان پر اس کی طاقت سے زیادہ بوجھ نہیں ڈالتا', chapter: 'Al-Baqarah', chapterNum: 2, verse: 286, verseEnd: 286, ref: 'Al-Baqarah (2:286)'},
  {en: 'Our Lord, do not impose blame upon us if we have forgotten or erred.', ar: 'رَبَّنَا لَا تُؤَاخِذْنَا إِن نَّسِينَا أَوْ أَخْطَأْنَا', ur: 'اے ہمارے رب\\! اگر ہم بھول جائیں یا چوک جائیں تو ہماری گرفت نہ کر', chapter: 'Al-Baqarah', chapterNum: 2, verse: 286, verseEnd: 286, ref: 'Al-Baqarah (2:286)'},
  {en: 'He is the One who forms you in the wombs however He wills.', ar: 'هُوَ الَّذِي يُصَوِّرُكُمْ فِي الْأَرْحَامِ كَيْفَ يَشَاءُ', ur: 'وہی ہے جو ماؤں کے پیٹ میں تمہاری صورتیں جیسی چاہتا ہے بناتا ہے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 6, verseEnd: 6, ref: 'Ali \'Imran (3:6)'},
  {en: 'Our Lord, let not our hearts deviate after You have guided us.', ar: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا', ur: 'اے ہمارے رب\\! ہمارے دلوں کو ٹیڑھا نہ کر اس کے بعد کہ تو نے ہمیں ہدایت دی ہے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 8, verseEnd: 8, ref: 'Ali \'Imran (3:8)'},
  {en: 'And grant us from Yourself mercy. Indeed, You are the Bestower.', ar: 'وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً ۚ إِنَّكَ أَنتَ الْوَهَّابُ', ur: 'اور ہمیں اپنی طرف سے رحمت عطا فرما، بیشک تو ہی بہت دینے والا ہے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 8, verseEnd: 8, ref: 'Ali \'Imran (3:8)'},
  {en: 'Indeed, the religion in the sight of Allah is Islam.', ar: 'إِنَّ الدِّينَ عِندَ اللَّهِ الْإِسْلَامُ', ur: 'بیشک اللہ کے نزدیک دین صرف اسلام ہے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 19, verseEnd: 19, ref: 'Ali \'Imran (3:19)'},
  {en: 'Say, \'O Allah, Owner of Sovereignty, You give sovereignty to whom You will.\'', ar: 'قُلِ اللَّهُمَّ مَالِكَ الْمُلْكِ تُؤْتِي الْمُلْكَ مَن تَشَاءُ', ur: 'کہہ دو، اے اللہ\\! بادشاہی کے مالک، تو جسے چاہے بادشاہی دے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 26, verseEnd: 26, ref: 'Ali \'Imran (3:26)'},
  {en: 'And You honor whom You will and You humble whom You will.', ar: 'وَتُعِزُّ مَن تَشَاءُ وَتُذِلُّ مَن تَشَاءُ', ur: 'اور تو جسے چاہے عزت دے اور جسے چاہے ذلیل کرے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 26, verseEnd: 26, ref: 'Ali \'Imran (3:26)'},
  {en: 'In Your hand is \\[all\\] good. Indeed, You are over all things competent.', ar: 'بِيَدِكَ الْخَيْرُ ۖ إِنَّكَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', ur: 'تیرے ہی ہاتھ میں بھلائی ہے، بیشک تو ہر چیز پر قادر ہے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 26, verseEnd: 26, ref: 'Ali \'Imran (3:26)'},
  {en: 'Every soul will taste death.', ar: 'كُلُّ نَفْسٍ ذَائِقَةُ الْمَوْتِ', ur: 'ہر جان موت کا مزہ چکھنے والی ہے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 185, verseEnd: 185, ref: 'Ali \'Imran (3:185)'},
  {en: 'And hold firmly to the rope of Allah all together and do not become divided.', ar: 'وَاعْتَصِمُوا بِحَبْلِ اللَّهِ جَمِيعًا وَلَا تَفَرَّقُوا', ur: 'اور اللہ کی رسی کو سب مل کر مضبوطی سے پکڑ لو اور تفرقہ نہ ڈالو', chapter: 'Ali \'Imran', chapterNum: 3, verse: 103, verseEnd: 103, ref: 'Ali \'Imran (3:103)'},
  {en: 'And whatever you do of good \\- indeed, Allah is Knowing of it.', ar: 'وَمَا تَفْعَلُوا مِنْ خَيْرٍ فَإِنَّ اللَّهَ بِهِ عَلِيمٌ', ur: 'اور تم جو بھی بھلائی کرتے ہو، بیشک اللہ اسے خوب جانتا ہے', chapter: 'Al-Baqarah', chapterNum: 2, verse: 215, verseEnd: 215, ref: 'Al-Baqarah (2:215)'},
  {en: 'Sufficient for us is Allah, and \\[He is\\] the best Disposer of affairs.', ar: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ', ur: 'ہمیں اللہ کافی ہے اور وہ بہت اچھا کارساز ہے', chapter: 'Ali \'Imran', chapterNum: 3, verse: 173, verseEnd: 173, ref: 'Ali \'Imran (3:173)'},
  {en: 'O mankind, fear your Lord, who created you from one soul.', ar: 'يَا أَيُّهَا النَّاسُ اتَّقُوا رَبَّكُمُ الَّذِي خَلَقَكُم مِّن نَّفْسٍ وَاحِدَةٍ', ur: 'اے لوگو\\! اپنے رب سے ڈرو جس نے تمہیں ایک جان سے پیدا کیا', chapter: 'An-Nisa', chapterNum: 4, verse: 1, verseEnd: 1, ref: 'An-Nisa (4:1)'},
  {en: 'Indeed, Allah loves those who act justly.', ar: 'إِنَّ اللَّهَ يُحِبُّ الْمُقْسِطِينَ', ur: 'بیشک اللہ انصاف کرنے والوں کو پسند کرتا ہے', chapter: 'Al-Ma\'idah', chapterNum: 5, verse: 42, verseEnd: 42, ref: 'Al-Ma\'idah (5:42)'},
  {en: 'And cooperate in righteousness and piety.', ar: 'وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَىٰ', ur: 'اور نیکی اور پرہیزگاری کے کاموں میں ایک دوسرے کی مدد کرو', chapter: 'Al-Ma\'idah', chapterNum: 5, verse: 2, verseEnd: 2, ref: 'Al-Ma\'idah (5:2)'},
  {en: 'But do not cooperate in sin and aggression.', ar: 'وَلَا تَعَاوَنُوا عَلَى الْإِثْمِ وَالْعُدْوَانِ', ur: 'اور گناہ اور زیادتی کے کاموں میں ایک دوسرے کی مدد نہ کرو', chapter: 'Al-Ma\'idah', chapterNum: 5, verse: 2, verseEnd: 2, ref: 'Al-Ma\'idah (5:2)'},
  {en: 'To Allah belongs the dominion of the heavens and the earth and whatever is within them.', ar: 'لِلَّهِ مُلْكُ السَّمَاوَاتِ وَالْأَرْضِ وَمَا فِيهِنَّ', ur: 'آسمانوں اور زمین اور جو کچھ ان میں ہے اس کی بادشاہی اللہ ہی کے لیے ہے', chapter: 'Al-Ma\'idah', chapterNum: 5, verse: 120, verseEnd: 120, ref: 'Al-Ma\'idah (5:120)'},
  {en: 'He is Allah, other than whom there is no deity, Knower of the unseen and the witnessed.', ar: 'هُوَ اللَّهُ الَّذِي لَا إِلَٰهَ إِلَّا هُوَ ۖ عَالِمُ الْغَيْبِ وَالشَّهَادَةِ', ur: 'وہی اللہ ہے جس کے سوا کوئی معبود نہیں، چھپے اور کھلے کا جاننے والا ہے', chapter: 'Al-Hashr', chapterNum: 59, verse: 22, verseEnd: 22, ref: 'Al-Hashr (59:22)'},
  {en: 'And He is the Forgiving, the Merciful.', ar: 'وَهُوَ الْغَفُورُ الرَّحِيمُ', ur: 'اور وہ بہت بخشنے والا، بڑا مہربان ہے', chapter: 'Yunus', chapterNum: 10, verse: 107, verseEnd: 107, ref: 'Yunus (10:107)'},
  {en: 'And with Him are the keys of the unseen; none knows them except Him.', ar: 'وَعِندَهُ مَفَاتِحُ الْغَيْبِ لَا يَعْلَمُهَا إِلَّا هُوَ', ur: 'اور غیب کی کنجیاں اسی کے پاس ہیں، انہیں اس کے سوا کوئی نہیں جانتا', chapter: 'Al-An\'am', chapterNum: 6, verse: 59, verseEnd: 59, ref: 'Al-An\'am (6:59)'},
  {en: 'And He knows what is on the land and in the sea.', ar: 'وَيَعْلَمُ مَا فِي الْبَرِّ وَالْبَحْرِ', ur: 'اور وہ جانتا ہے جو کچھ خشکی اور تری میں ہے', chapter: 'Al-An\'am', chapterNum: 6, verse: 59, verseEnd: 59, ref: 'Al-An\'am (6:59)'},
  {en: 'Not a leaf falls but that He knows it.', ar: 'وَمَا تَسْقُطُ مِن وَرَقَةٍ إِلَّا يَعْلَمُهَا', ur: 'اور کوئی پتہ نہیں گرتا مگر وہ اسے جانتا ہے', chapter: 'Al-An\'am', chapterNum: 6, verse: 59, verseEnd: 59, ref: 'Al-An\'am (6:59)'},
  {en: 'My Lord, forgive me and my parents.', ar: 'رَّبِّ اغْفِرْ لِي وَلِوَالِدَيَّ', ur: 'اے میرے رب\\! مجھے اور میرے والدین کو بخش دے', chapter: 'Nuh', chapterNum: 71, verse: 28, verseEnd: 28, ref: 'Nuh (71:28)'},
  {en: 'Say, \'Indeed, my prayer, my rites of sacrifice, my living and my dying are for Allah, Lord of the worlds.\'', ar: 'قُلْ إِنَّ صَلَاتِي وَنُسُكِي وَمَحْيَايَ وَمَمَاتِي لِلَّهِ رَبِّ الْعَالَمِينَ', ur: 'کہہ دو کہ میری نماز اور میری قربانی اور میرا جینا اور میرا مرنا سب اللہ ہی کے لیے ہے جو تمام جہانوں کا رب ہے', chapter: 'Al-An\'am', chapterNum: 6, verse: 162, verseEnd: 162, ref: 'Al-An\'am (6:162)'},
  {en: 'And He is the Most Merciful of the merciful.', ar: 'وَهُوَ أَرْحَمُ الرَّاحِمِينَ', ur: 'اور وہ سب رحم کرنے والوں سے بڑھ کر رحم کرنے والا ہے', chapter: 'Yusuf', chapterNum: 12, verse: 64, verseEnd: 64, ref: 'Yusuf (12:64)'},
  {en: 'If Allah should touch you with adversity, there is no remover of it except Him.', ar: 'وَإِن يَمْسَسْكَ اللَّهُ بِضُرٍّ فَلَا كَاشِفَ لَهُ إِلَّا هُوَ', ur: 'اور اگر اللہ تمہیں کوئی تکلیف پہنچائے تو اس کے سوا اسے دور کرنے والا کوئی نہیں', chapter: 'Al-An\'am', chapterNum: 6, verse: 17, verseEnd: 17, ref: 'Al-An\'am (6:17)'},
  {en: 'And if He touches you with good \\- then He is over all things competent.', ar: 'وَإِن يَمْسَسْكَ بِخَيْرٍ فَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', ur: 'اور اگر وہ تمہیں کوئی بھلائی پہنچائے تو وہ ہر چیز پر قادر ہے', chapter: 'Al-An\'am', chapterNum: 6, verse: 17, verseEnd: 17, ref: 'Al-An\'am (6:17)'},
  {en: 'Indeed, the mercy of Allah is near to the doers of good.', ar: 'إِنَّ رَحْمَتَ اللَّهِ قَرِيبٌ مِّنَ الْمُحْسِنِينَ', ur: 'بیشک اللہ کی رحمت نیکی کرنے والوں کے قریب ہے', chapter: 'Al-A\'raf', chapterNum: 7, verse: 56, verseEnd: 56, ref: 'Al-A\'raf (7:56)'},
  {en: 'And We send down of the Qur\'an that which is healing and mercy for the believers.', ar: 'وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِّلْمُؤْمِنِينَ', ur: 'اور ہم قرآن میں سے وہ چیز نازل کرتے ہیں جو شفا اور رحمت ہے مومنوں کے لیے', chapter: 'Al-Isra', chapterNum: 17, verse: 82, verseEnd: 82, ref: 'Al-Isra (17:82)'},
  {en: 'O my Lord, expand for me my breast \\[with assurance\\].', ar: 'رَبِّ اشْرَحْ لِي صَدْرِي', ur: 'اے میرے رب\\! میرا سینہ میرے لیے کھول دے', chapter: 'Taha', chapterNum: 20, verse: 25, verseEnd: 25, ref: 'Taha (20:25)'},
  {en: 'And ease for me my task.', ar: 'وَيَسِّرْ لِي أَمْرِي', ur: 'اور میرا کام میرے لیے آسان کر دے', chapter: 'Taha', chapterNum: 20, verse: 26, verseEnd: 26, ref: 'Taha (20:26)'},
  {en: 'And untie the knot from my tongue.', ar: 'وَاحْلُلْ عُقْدَةً مِّن لِّسَانِي', ur: 'اور میری زبان کی گرہ کھول دے', chapter: 'Taha', chapterNum: 20, verse: 27, verseEnd: 27, ref: 'Taha (20:27)'},
  {en: 'That they may understand my speech.', ar: 'يَفْقَهُوا قَوْلِي', ur: 'تاکہ وہ میری بات سمجھ سکیں', chapter: 'Taha', chapterNum: 20, verse: 28, verseEnd: 28, ref: 'Taha (20:28)'},
  {en: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.', ar: 'لَّا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ', ur: 'تیرے سوا کوئی معبود نہیں، تو پاک ہے، بیشک میں ہی ظالموں میں سے تھا', chapter: 'Al-Anbiya', chapterNum: 21, verse: 87, verseEnd: 87, ref: 'Al-Anbiya (21:87)'},
  {en: 'My Lord, increase me in knowledge.', ar: 'رَّبِّ زِدْنِي عِلْمًا', ur: 'اے میرے رب\\! میرے علم میں اضافہ فرما', chapter: 'Taha', chapterNum: 20, verse: 114, verseEnd: 114, ref: 'Taha (20:114)'},
  {en: 'And We have not sent you, \\[O Muhammad\\], except as a mercy to the worlds.', ar: 'وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِّلْعَالَمِينَ', ur: 'اور ہم نے آپ کو تمام جہانوں کے لیے رحمت بنا کر ہی بھیجا ہے', chapter: 'Al-Anbiya', chapterNum: 21, verse: 107, verseEnd: 107, ref: 'Al-Anbiya (21:107)'},
  {en: 'Every soul will taste death. And We test you with evil and with good as trial.', ar: 'كُلُّ نَفْسٍ ذَائِقَةُ الْمَوْتِ ۗ وَنَبْلُوكُم بِالشَّرِّ وَالْخَيْرِ فِتْنَةً', ur: 'ہر جان کو موت کا مزہ چکھنا ہے، اور ہم تمہیں برائی اور بھلائی میں آزما کر پرکھتے ہیں', chapter: 'Al-Anbiya', chapterNum: 21, verse: 35, verseEnd: 35, ref: 'Al-Anbiya (21:35)'},
  {en: 'And to Us you will be returned.', ar: 'وَإِلَيْنَا تُرْجَعُونَ', ur: 'اور تم ہماری ہی طرف لوٹائے جاؤ گے', chapter: 'Al-Anbiya', chapterNum: 21, verse: 35, verseEnd: 35, ref: 'Al-Anbiya (21:35)'},
  {en: 'Allah is the Light of the heavens and the earth.', ar: 'اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ', ur: 'اللہ آسمانوں اور زمین کا نور ہے', chapter: 'An-Nur', chapterNum: 24, verse: 35, verseEnd: 35, ref: 'An-Nur (24:35)'},
  {en: 'And rely upon the Ever-Living who does not die.', ar: 'وَتَوَكَّلْ عَلَى الْحَيِّ الَّذِي لَا يَمُوتُ', ur: 'اور اس زندہ (اللہ) پر بھروسہ رکھو جو کبھی نہیں مرے گا', chapter: 'Al-Furqan', chapterNum: 25, verse: 58, verseEnd: 58, ref: 'Al-Furqan (25:58)'},
  {en: 'And exalt \\[Allah\\] with His praise. And sufficient is He to be, with the sins of His servants, Acquainted.', ar: 'وَسَبِّحْ بِحَمْدِهِ ۚ وَكَفَىٰ بِهِ بِذُنُوبِ عِبَادِهِ خَبِيرًا', ur: 'اور اس کی حمد کے ساتھ تسبیح کرو، اور وہ اپنے بندوں کے گناہوں سے باخبر ہونے کے لیے کافی ہے', chapter: 'Al-Furqan', chapterNum: 25, verse: 58, verseEnd: 58, ref: 'Al-Furqan (25:58)'},
  {en: 'Your wealth and your children are but a trial, and Allah has with Him a great reward.', ar: 'إِنَّمَا أَمْوَالُكُمْ وَأَوْلَادُكُمْ فِتْنَةٌ ۚ وَاللَّهُ عِندَهُ أَجْرٌ عَظِيمٌ', ur: 'تمہارے مال اور تمہاری اولاد تو بس ایک آزمائش ہیں، اور اللہ ہی کے پاس بڑا اجر ہے', chapter: 'At-Taghabun', chapterNum: 64, verse: 15, verseEnd: 15, ref: 'At-Taghabun (64:15)'},
  {en: 'So fear Allah as much as you are able.', ar: 'فَاتَّقُوا اللَّهَ مَا اسْتَطَعْتُمْ', ur: 'پس جہاں تک ہو سکے اللہ سے ڈرو', chapter: 'At-Taghabun', chapterNum: 64, verse: 16, verseEnd: 16, ref: 'At-Taghabun (64:16)'},
  {en: 'And listen and obey and spend \\[in the way of Allah\\]; it is better for your selves.', ar: 'وَاسْمَعُوا وَأَطِيعُوا وَأَنفِقُوا خَيْرًا لِّأَنفُسِكُمْ', ur: 'اور سنو اور اطاعت کرو اور (اللہ کی راہ میں) خرچ کرو، یہ تمہارے لیے بہتر ہے', chapter: 'At-Taghabun', chapterNum: 64, verse: 16, verseEnd: 16, ref: 'At-Taghabun (64:16)'},
  {en: 'And whoever is protected from the stinginess of his soul \\- it is those who will be the successful.', ar: 'وَمَن يُوقَ شُحَّ نَفْسِهِ فَأُولَٰئِكَ هُمُ الْمُفْلِحُونَ', ur: 'اور جو اپنے نفس کے لالچ سے بچا لیا گیا، تو وہی لوگ کامیاب ہونے والے ہیں', chapter: 'At-Taghabun', chapterNum: 64, verse: 16, verseEnd: 16, ref: 'At-Taghabun (64:16)'},
  {en: 'If you loan Allah a goodly loan, He will multiply it for you and forgive you.', ar: 'إِن تُقْرِضُوا اللَّهَ قَرْضًا حَسَنًا يُضَاعِفْهُ لَكُمْ وَيَغْفِرْ لَكُمْ', ur: 'اگر تم اللہ کو اچھا قرض دو گے تو وہ اسے تمہارے لیے بڑھا دے گا اور تمہیں بخش دے گا', chapter: 'At-Taghabun', chapterNum: 64, verse: 17, verseEnd: 17, ref: 'At-Taghabun (64:17)'},
  {en: 'And Allah is Most Appreciative and Forbearing.', ar: 'وَاللَّهُ شَكُورٌ حَلِيمٌ', ur: 'اور اللہ قدردان ہے، بردبار ہے', chapter: 'At-Taghabun', chapterNum: 64, verse: 17, verseEnd: 17, ref: 'At-Taghabun (64:17)'},
  {en: 'Knower of the unseen and the witnessed, the Exalted in Might, the Wise.', ar: 'عَالِمُ الْغَيْبِ وَالشَّهَادَةِ الْعَزِيزُ الْحَكِيمُ', ur: 'غیب اور ظاہر کا جاننے والا، غالب اور حکمت والا ہے', chapter: 'At-Taghabun', chapterNum: 64, verse: 18, verseEnd: 18, ref: 'At-Taghabun (64:18)'},
  {en: 'Say, \'O My servants who have transgressed against themselves, do not despair of the mercy of Allah.\'', ar: 'قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ', ur: 'کہہ دو، اے میرے بندو جنہوں نے اپنی جانوں پر زیادتی کی ہے\\! اللہ کی رحمت سے مایوس نہ ہو', chapter: 'Az-Zumar', chapterNum: 39, verse: 53, verseEnd: 53, ref: 'Az-Zumar (39:53)'},
  {en: 'Indeed, Allah forgives all sins. Indeed, it is He who is the Forgiving, the Merciful.', ar: 'إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا ۚ إِنَّهُ هُوَ الْغَفُورُ الرَّحِيمُ', ur: 'بیشک اللہ تمام گناہوں کو بخش دیتا ہے، بیشک وہی بڑا بخشنے والا، مہربان ہے', chapter: 'Az-Zumar', chapterNum: 39, verse: 53, verseEnd: 53, ref: 'Az-Zumar (39:53)'},
  {en: 'And return \\[in repentance\\] to your Lord and submit to Him.', ar: 'وَأَنِيبُوا إِلَىٰ رَبِّكُمْ وَأَسْلِمُوا لَهُ', ur: 'اور اپنے رب کی طرف رجوع کرو اور اس کے فرماں بردار بن جاؤ', chapter: 'Az-Zumar', chapterNum: 39, verse: 54, verseEnd: 54, ref: 'Az-Zumar (39:54)'},
  {en: 'Allah is the Creator of all things, and He is, over all things, Disposer of affairs.', ar: 'اللَّهُ خَالِقُ كُلِّ شَيْءٍ ۖ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ وَكِيلٌ', ur: 'اللہ ہر چیز کا پیدا کرنے والا ہے، اور وہ ہر چیز کا نگہبان ہے', chapter: 'Az-Zumar', chapterNum: 39, verse: 62, verseEnd: 62, ref: 'Az-Zumar (39:62)'},
  {en: 'And those who feared their Lord will be driven to Paradise in groups.', ar: 'وَسِيقَ الَّذِينَ اتَّقَوْا رَبَّهُمْ إِلَى الْجَنَّةِ زُمَرًا', ur: 'اور جو لوگ اپنے رب سے ڈرتے تھے انہیں گروہ در گروہ جنت کی طرف لے جایا جائے گا', chapter: 'Az-Zumar', chapterNum: 39, verse: 73, verseEnd: 73, ref: 'Az-Zumar (39:73)'},
  {en: 'And they will say, \'Praise to Allah, who has fulfilled for us His promise.\'', ar: 'وَقَالُوا الْحَمْدُ لِلَّهِ الَّذِي صَدَقَنَا وَعْدَهُ', ur: 'اور وہ کہیں گے کہ سب تعریفیں اللہ کے لیے ہیں جس نے اپنا وعدہ ہم سے سچا کر دکھایا', chapter: 'Az-Zumar', chapterNum: 39, verse: 74, verseEnd: 74, ref: 'Az-Zumar (39:74)'},
  {en: 'Read in the name of your Lord who created.', ar: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ', ur: 'پڑھو اپنے رب کے نام سے جس نے پیدا کیا', chapter: 'Al-Alaq', chapterNum: 96, verse: 1, verseEnd: 1, ref: 'Al-Alaq (96:1)'},
  {en: 'Created man from a clinging substance.', ar: 'خَلَقَ الْإِنسَانَ مِنْ عَلَقٍ', ur: 'اس نے انسان کو جمے ہوئے خون سے پیدا کیا', chapter: 'Al-Alaq', chapterNum: 96, verse: 2, verseEnd: 2, ref: 'Al-Alaq (96:2)'},
  {en: 'Read, and your Lord is the most Generous.', ar: 'اقْرَأْ وَرَبُّكَ الْأَكْرَمُ', ur: 'پڑھو، اور تمہارا رب بڑا کریم ہے', chapter: 'Al-Alaq', chapterNum: 96, verse: 3, verseEnd: 3, ref: 'Al-Alaq (96:3)'},
  {en: 'Who taught by the pen.', ar: 'الَّذِي عَلَّمَ بِالْقَلَمِ', ur: 'جس نے قلم کے ذریعے علم سکھایا', chapter: 'Al-Alaq', chapterNum: 96, verse: 4, verseEnd: 4, ref: 'Al-Alaq (96:4)'},
  {en: 'Taught man that which he knew not.', ar: 'عَلَّمَ الْإِنسَانَ مَا لَمْ يَعْلَمْ', ur: 'انسان کو وہ سکھایا جو وہ نہیں جانتا تھا', chapter: 'Al-Alaq', chapterNum: 96, verse: 5, verseEnd: 5, ref: 'Al-Alaq (96:5)'},
  {en: 'Indeed, with hardship \\[will be\\] ease.', ar: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', ur: 'بیشک مشکل کے ساتھ آسانی ہے', chapter: 'Ash-Sharh', chapterNum: 94, verse: 6, verseEnd: 6, ref: 'Ash-Sharh (94:6)'},
  {en: 'So when you have finished \\[your duties\\], then stand up \\[for worship\\].', ar: 'فَإِذَا فَرَغْتَ فَانصَبْ', ur: 'پس جب تم فارغ ہو جاؤ تو محنت کرو (عبادت میں)', chapter: 'Ash-Sharh', chapterNum: 94, verse: 7, verseEnd: 7, ref: 'Ash-Sharh (94:7)'},
  {en: 'And to your Lord direct \\[your\\] longing.', ar: 'وَإِلَىٰ رَبِّكَ فَارْغَب', ur: 'اور اپنے رب ہی کی طرف رغبت کرو', chapter: 'Ash-Sharh', chapterNum: 94, verse: 8, verseEnd: 8, ref: 'Ash-Sharh (94:8)'},
  {en: 'Did He not find you an orphan and give \\[you\\] refuge?', ar: 'أَلَمْ يَجِدْكَ يَتِيمًا فَآوَىٰ', ur: 'کیا اس نے آپ کو یتیم نہیں پایا اور پھر ٹھکانہ دیا؟', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 6, verseEnd: 6, ref: 'Ad-Duhaa (93:6)'},
  {en: 'And He found you lost and guided \\[you\\].', ar: 'وَوَجَدَكَ ضَالًّا فَهَدَىٰ', ur: 'اور اس نے آپ کو ناواقف پایا تو راستہ دکھایا', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 7, verseEnd: 7, ref: 'Ad-Duhaa (93:7)'},
  {en: 'And He found you poor and made \\[you\\] self-sufficient.', ar: 'وَوَجَدَكَ عَائِلًا فَأَغْنَىٰ', ur: 'اور اس نے آپ کو غریب پایا تو غنی کر دیا', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 8, verseEnd: 8, ref: 'Ad-Duhaa (93:8)'},
  {en: 'So as for the orphan, do not oppress \\[him\\].', ar: 'فَأَمَّا الْيَتِيمَ فَلَا تَقْهَرْ', ur: 'پس یتیم پر سختی نہ کرو', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 9, verseEnd: 9, ref: 'Ad-Duhaa (93:9)'},
  {en: 'And as for the petitioner, do not repel \\[him\\].', ar: 'وَأَمَّا السَّائِلَ فَلَا تَنْهَرْ', ur: 'اور مانگنے والے کو نہ جھڑکو', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 10, verseEnd: 10, ref: 'Ad-Duhaa (93:10)'},
  {en: 'And as for the favor of your Lord, report \\[it\\].', ar: 'وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ', ur: 'اور اپنے رب کی نعمت کا بیان کرتے رہو', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 11, verseEnd: 11, ref: 'Ad-Duhaa (93:11)'},
  {en: 'Indeed, to your Lord is the return.', ar: 'إِنَّ إِلَىٰ رَبِّكَ الرُّجْعَىٰ', ur: 'بیشک تمہارے رب ہی کی طرف لوٹنا ہے', chapter: 'Al-Alaq', chapterNum: 96, verse: 8, verseEnd: 8, ref: 'Al-Alaq (96:8)'},
  {en: 'By time,', ar: 'وَالْعَصْرِ', ur: 'زمانے کی قسم،', chapter: 'Al-Asr', chapterNum: 103, verse: 1, verseEnd: 1, ref: 'Al-Asr (103:1)'},
  {en: 'Indeed, mankind is in loss,', ar: 'إِنَّ الْإِنسَانَ لَفِي خُسْرٍ', ur: 'بیشک انسان خسارے میں ہے،', chapter: 'Al-Asr', chapterNum: 103, verse: 2, verseEnd: 2, ref: 'Al-Asr (103:2)'},
  {en: 'Except for those who have believed and done righteous deeds and advised each other to truth and advised each other to patience.', ar: 'إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ', ur: 'سوائے ان لوگوں کے جو ایمان لائے اور نیک عمل کیے، اور ایک دوسرے کو حق کی وصیت کی اور صبر کی تلقین کی', chapter: 'Al-Asr', chapterNum: 103, verse: 3, verseEnd: 3, ref: 'Al-Asr (103:3)'},
  {en: 'So whoever does an atom\'s weight of good will see it,', ar: 'فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ', ur: 'پس جس نے ذرہ بھر نیکی کی ہوگی وہ اسے دیکھ لے گا', chapter: 'Az-Zalzalah', chapterNum: 99, verse: 7, verseEnd: 7, ref: 'Az-Zalzalah (99:7)'},
  {en: 'And whoever does an atom\'s weight of evil will see it.', ar: 'وَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ شَرًّا يَرَهُ', ur: 'اور جس نے ذرہ بھر برائی کی ہوگی وہ اسے دیکھ لے گا', chapter: 'Az-Zalzalah', chapterNum: 99, verse: 8, verseEnd: 8, ref: 'Az-Zalzalah (99:8)'},
  {en: 'Indeed, We have given you, \\[O Muhammad\\], al-Kawthar.', ar: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ', ur: 'بیشک ہم نے آپ کو حوضِ کوثر عطا کیا ہے', chapter: 'Al-Kawthar', chapterNum: 108, verse: 1, verseEnd: 1, ref: 'Al-Kawthar (108:1)'},
  {en: 'So pray to your Lord and sacrifice \\[to Him alone\\].', ar: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ', ur: 'پس اپنے رب کے لیے نماز پڑھو اور قربانی کرو', chapter: 'Al-Kawthar', chapterNum: 108, verse: 2, verseEnd: 2, ref: 'Al-Kawthar (108:2)'},
  {en: 'Indeed, your enemy is the one cut off.', ar: 'إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ', ur: 'بیشک تمہارا دشمن ہی بے نام و نشان رہے گا', chapter: 'Al-Kawthar', chapterNum: 108, verse: 3, verseEnd: 3, ref: 'Al-Kawthar (108:3)'},
  {en: 'Say, \'He is Allah, \\[who is\\] One,\'', ar: 'قُلْ هُوَ اللَّهُ أَحَدٌ', ur: 'کہہ دو، وہ اللہ ایک ہے', chapter: 'Al-Ikhlas', chapterNum: 112, verse: 1, verseEnd: 1, ref: 'Al-Ikhlas (112:1)'},
  {en: 'Allah, the Eternal Refuge.', ar: 'اللَّهُ الصَّمَدُ', ur: 'اللہ بے نیاز ہے', chapter: 'Al-Ikhlas', chapterNum: 112, verse: 2, verseEnd: 2, ref: 'Al-Ikhlas (112:2)'},
  {en: 'He neither begets nor is born,', ar: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', ur: 'نہ اس نے کسی کو جنا اور نہ وہ کسی سے جنا گیا', chapter: 'Al-Ikhlas', chapterNum: 112, verse: 3, verseEnd: 3, ref: 'Al-Ikhlas (112:3)'},
  {en: 'Nor is there to Him any equivalent.', ar: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', ur: 'اور کوئی اس کے برابر کا نہیں ہے', chapter: 'Al-Ikhlas', chapterNum: 112, verse: 4, verseEnd: 4, ref: 'Al-Ikhlas (112:4)'},
  {en: 'Say, \'I seek refuge in the Lord of daybreak\'', ar: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', ur: 'کہہ دو، میں صبح کے رب کی پناہ مانگتا ہوں', chapter: 'Al-Falaq', chapterNum: 113, verse: 1, verseEnd: 1, ref: 'Al-Falaq (113:1)'},
  {en: 'From the evil of that which He created', ar: 'مِن شَرِّ مَا خَلَقَ', ur: 'ہر اس چیز کے شر سے جو اس نے پیدا کی ہے', chapter: 'Al-Falaq', chapterNum: 113, verse: 2, verseEnd: 2, ref: 'Al-Falaq (113:2)'},
  {en: 'And from the evil of darkness when it settles', ar: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ', ur: 'اور اندھیری رات کے شر سے جب وہ چھا جائے', chapter: 'Al-Falaq', chapterNum: 113, verse: 3, verseEnd: 3, ref: 'Al-Falaq (113:3)'},
  {en: 'And from the evil of the blowers in knots', ar: 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ', ur: 'اور گرہوں میں پھونکنے والیوں کے شر سے', chapter: 'Al-Falaq', chapterNum: 113, verse: 4, verseEnd: 4, ref: 'Al-Falaq (113:4)'},
  {en: 'And from the evil of an envier when he envies.', ar: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ', ur: 'اور حسد کرنے والے کے شر سے جب وہ حسد کرے', chapter: 'Al-Falaq', chapterNum: 113, verse: 5, verseEnd: 5, ref: 'Al-Falaq (113:5)'},
  {en: 'Say, \'I seek refuge in the Lord of mankind,\'', ar: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ', ur: 'کہہ دو، میں انسانوں کے رب کی پناہ مانگتا ہوں', chapter: 'An-Nas', chapterNum: 114, verse: 1, verseEnd: 1, ref: 'An-Nas (114:1)'},
  {en: 'The Sovereign of mankind.', ar: 'مَلِكِ النَّاسِ', ur: 'جو انسانوں کا بادشاہ ہے', chapter: 'An-Nas', chapterNum: 114, verse: 2, verseEnd: 2, ref: 'An-Nas (114:2)'},
  {en: 'The God of mankind,', ar: 'إِلَٰهِ النَّاسِ', ur: 'جو انسانوں کا معبود ہے', chapter: 'An-Nas', chapterNum: 114, verse: 3, verseEnd: 3, ref: 'An-Nas (114:3)'},
  {en: 'From the evil of the retreating whisperer', ar: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', ur: 'وسوسہ ڈالنے والے، پیچھے ہٹ جانے والے کے شر سے', chapter: 'An-Nas', chapterNum: 114, verse: 4, verseEnd: 4, ref: 'An-Nas (114:4)'},
  {en: 'Who whispers \\[evil\\] into the breasts of mankind', ar: 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ', ur: 'جو لوگوں کے سینوں میں وسوسہ ڈالتا ہے', chapter: 'An-Nas', chapterNum: 114, verse: 5, verseEnd: 5, ref: 'An-Nas (114:5)'},
  {en: 'From among the jinn and mankind.', ar: 'مِنَ الْجِنَّةِ وَالنَّاسِ', ur: 'جنوں میں سے ہو یا انسانوں میں سے', chapter: 'An-Nas', chapterNum: 114, verse: 6, verseEnd: 6, ref: 'An-Nas (114:6)'},
  {en: 'Say, \'O disbelievers,\'', ar: 'قُلْ يَا أَيُّهَا الْكَافِرُونَ', ur: 'کہہ دو، اے کافرو\\!', chapter: 'Al-Kafirun', chapterNum: 109, verse: 1, verseEnd: 1, ref: 'Al-Kafirun (109:1)'},
  {en: 'I do not worship what you worship.', ar: 'لَا أَعْبُدُ مَا تَعْبُدُونَ', ur: 'میں اس کی عبادت نہیں کرتا جس کی تم عبادت کرتے ہو', chapter: 'Al-Kafirun', chapterNum: 109, verse: 2, verseEnd: 2, ref: 'Al-Kafirun (109:2)'},
  {en: 'Nor are you worshippers of what I worship.', ar: 'وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ', ur: 'اور نہ تم اس کی عبادت کرنے والے ہو جس کی میں عبادت کرتا ہوں', chapter: 'Al-Kafirun', chapterNum: 109, verse: 3, verseEnd: 3, ref: 'Al-Kafirun (109:3)'},
  {en: 'Nor will I be a worshipper of what you worship.', ar: 'وَلَا أَنَا عَابِدٌ مَّا عَبَدتُّمْ', ur: 'اور نہ میں اس کی عبادت کروں گا جس کی تم نے عبادت کی', chapter: 'Al-Kafirun', chapterNum: 109, verse: 4, verseEnd: 4, ref: 'Al-Kafirun (109:4)'},
  {en: 'Nor will you be worshippers of what I worship.', ar: 'وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ', ur: 'اور نہ تم اس کی عبادت کرنے والے ہو جس کی میں عبادت کرتا ہوں', chapter: 'Al-Kafirun', chapterNum: 109, verse: 5, verseEnd: 5, ref: 'Al-Kafirun (109:5)'},
  {en: 'For you is your religion, and for me is my religion.', ar: 'لَكُمْ دِينُكُمْ وَلِيَ دِينِ', ur: 'تمہارے لیے تمہارا دین اور میرے لیے میرا دین', chapter: 'Al-Kafirun', chapterNum: 109, verse: 6, verseEnd: 6, ref: 'Al-Kafirun (109:6)'},
  {en: 'When the victory of Allah has come and the conquest,', ar: 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ', ur: 'جب اللہ کی مدد اور فتح آ جائے،', chapter: 'An-Nasr', chapterNum: 110, verse: 1, verseEnd: 1, ref: 'An-Nasr (110:1)'},
  {en: 'And you see the people entering into the religion of Allah in multitudes,', ar: 'وَرَأَيْتَ النَّاسَ يَدْخُلُونَ فِي دِينِ اللَّهِ أَفْوَاجًا', ur: 'اور تم لوگوں کو دیکھو کہ اللہ کے دین میں جوق در جوق داخل ہو رہے ہیں،', chapter: 'An-Nasr', chapterNum: 110, verse: 2, verseEnd: 2, ref: 'An-Nasr (110:2)'},
  {en: 'Then exalt \\[Him\\] with praise of your Lord and ask forgiveness of Him. Indeed, He is ever Accepting of repentance.', ar: 'فَسَبِّحْ بِحَمْدِ رَبِّكَ وَاسْتَغْفِرْهُ ۚ إِنَّهُ كَانَ تَوَّابًا', ur: 'تو اپنے رب کی حمد کے ساتھ تسبیح کرو اور اس سے بخشش مانگو، بیشک وہ بڑا توبہ قبول کرنے والا ہے', chapter: 'An-Nasr', chapterNum: 110, verse: 3, verseEnd: 3, ref: 'An-Nasr (110:3)'},
  {en: 'Have you seen the one who denies the Recompense?', ar: 'أَرَأَيْتَ الَّذِي يُكَذِّبُ بِالدِّينِ', ur: 'کیا تم نے اسے دیکھا جو جزا و سزا کو جھٹلاتا ہے؟', chapter: 'Al-Ma\'un', chapterNum: 107, verse: 1, verseEnd: 1, ref: 'Al-Ma\'un (107:1)'},
  {en: 'For that is the one who drives away the orphan', ar: 'فَذَٰلِكَ الَّذِي يَدُعُّ الْيَتِيمَ', ur: 'تو یہ وہی ہے جو یتیم کو دھکے دیتا ہے', chapter: 'Al-Ma\'un', chapterNum: 107, verse: 2, verseEnd: 2, ref: 'Al-Ma\'un (107:2)'},
  {en: 'And does not encourage the feeding of the poor.', ar: 'وَلَا يَحُضُّ عَلَىٰ طَعَامِ الْمِسْكِينِ', ur: 'اور مسکین کو کھانا کھلانے کی ترغیب نہیں دیتا', chapter: 'Al-Ma\'un', chapterNum: 107, verse: 3, verseEnd: 3, ref: 'Al-Ma\'un (107:3)'},
  {en: 'So woe to those who pray', ar: 'فَوَيْلٌ لِّلْمُصَلِّينَ', ur: 'پس ہلاکت ہے ان نماز پڑھنے والوں کے لیے', chapter: 'Al-Ma\'un', chapterNum: 107, verse: 4, verseEnd: 4, ref: 'Al-Ma\'un (107:4)'},
  {en: '\\[But\\] who are heedless of their prayer', ar: 'الَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ', ur: 'جو اپنی نماز سے غافل ہیں', chapter: 'Al-Ma\'un', chapterNum: 107, verse: 5, verseEnd: 5, ref: 'Al-Ma\'un (107:5)'},
  {en: 'Those who make show \\[of their deeds\\]', ar: 'الَّذِينَ هُمْ يُرَاءُونَ', ur: 'جو دکھاوا کرتے ہیں', chapter: 'Al-Ma\'un', chapterNum: 107, verse: 6, verseEnd: 6, ref: 'Al-Ma\'un (107:6)'},
  {en: 'And withhold \\[simple\\] assistance.', ar: 'وَيَمْنَعُونَ الْمَاعُونَ', ur: 'اور عام استعمال کی چیزیں بھی مانگے نہیں دیتے', chapter: 'Al-Ma\'un', chapterNum: 107, verse: 7, verseEnd: 7, ref: 'Al-Ma\'un (107:7)'},
  {en: 'For the accustomed security of the Quraysh \\-', ar: 'لِإِيلَافِ قُرَيْشٍ', ur: 'قریش کو مانوس کرنے کے لیے،', chapter: 'Quraysh', chapterNum: 106, verse: 1, verseEnd: 1, ref: 'Quraysh (106:1)'},
  {en: 'Their accustomed security \\[in\\] the caravan of winter and summer \\-', ar: 'إِيلَافِهِمْ رِحْلَةَ الشِّتَاءِ وَالصَّيْفِ', ur: 'انہیں سردی اور گرمی کے سفر سے مانوس کرنے کے لیے،', chapter: 'Quraysh', chapterNum: 106, verse: 2, verseEnd: 2, ref: 'Quraysh (106:2)'},
  {en: 'Let them worship the Lord of this House,', ar: 'فَلْيَعْبُدُوا رَبَّ هَٰذَا الْبَيْتِ', ur: 'پس انہیں چاہیے کہ اس گھر کے رب کی عبادت کریں', chapter: 'Quraysh', chapterNum: 106, verse: 3, verseEnd: 3, ref: 'Quraysh (106:3)'},
  {en: 'Who has fed them, \\[saving them\\] from hunger and made them safe, \\[saving them\\] from fear.', ar: 'الَّذِي أَطْعَمَهُم مِّن جُوعٍ وَآمَنَهُم مِّنْ خَوْفٍ', ur: 'جس نے انہیں بھوک میں کھانا دیا اور خوف سے امن بخشا', chapter: 'Quraysh', chapterNum: 106, verse: 4, verseEnd: 4, ref: 'Quraysh (106:4)'},
  {en: 'Have you not considered, \\[O Muhammad\\], how your Lord dealt with the companions of the elephant?', ar: 'أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَابِ الْفِيلِ', ur: 'کیا تم نے نہیں دیکھا کہ تمہارے رب نے ہاتھی والوں کے ساتھ کیا سلوک کیا؟', chapter: 'Al-Fil', chapterNum: 105, verse: 1, verseEnd: 1, ref: 'Al-Fil (105:1)'},
  {en: 'Did He not make their plan into ruin?', ar: 'أَلَمْ يَجْعَلْ كَيْدَهُمْ فِي تَضْلِيلٍ', ur: 'کیا اس نے ان کی تدبیر کو بے کار نہیں کر دیا؟', chapter: 'Al-Fil', chapterNum: 105, verse: 2, verseEnd: 2, ref: 'Al-Fil (105:2)'},
  {en: 'And He sent against them birds in flocks,', ar: 'وَأَرْسَلَ عَلَيْهِمْ طَيْرًا أَبَابِيلَ', ur: 'اور ان پر غول کے غول پرندے بھیجے،', chapter: 'Al-Fil', chapterNum: 105, verse: 3, verseEnd: 3, ref: 'Al-Fil (105:3)'},
  {en: 'Striking them with stones of hard clay,', ar: 'تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ', ur: 'جو ان پر کنکر کی پتھریاں پھینکتے تھے،', chapter: 'Al-Fil', chapterNum: 105, verse: 4, verseEnd: 4, ref: 'Al-Fil (105:4)'},
  {en: 'And He made them like eaten straw.', ar: 'فَجَعَلَهُمْ كَعَصْفٍ مَّأْكُولٍ', ur: 'پھر انہیں کھائے ہوئے بھوسے کی طرح کر دیا', chapter: 'Al-Fil', chapterNum: 105, verse: 5, verseEnd: 5, ref: 'Al-Fil (105:5)'},
  {en: 'Woe to every scorner and mocker', ar: 'وَيْلٌ لِّكُلِّ هُمَزَةٍ لُّمَزَةٍ', ur: 'ہلاکت ہے ہر طعنہ دینے والے، عیب جوئی کرنے والے کے لیے', chapter: 'Al-Humazah', chapterNum: 104, verse: 1, verseEnd: 1, ref: 'Al-Humazah (104:1)'},
  {en: 'Who collects wealth and \\[continuously\\] counts it.', ar: 'الَّذِي جَمَعَ مَالًا وَعَدَّدَهُ', ur: 'جس نے مال جمع کیا اور اسے گن گن کر رکھا', chapter: 'Al-Humazah', chapterNum: 104, verse: 2, verseEnd: 2, ref: 'Al-Humazah (104:2)'},
  {en: 'He thinks that his wealth will make him immortal.', ar: 'يَحْسَبُ أَنَّ مَالَهُ أَخْلَدَهُ', ur: 'وہ گمان کرتا ہے کہ اس کا مال اسے ہمیشہ زندہ رکھے گا', chapter: 'Al-Humazah', chapterNum: 104, verse: 3, verseEnd: 3, ref: 'Al-Humazah (104:3)'},
  {en: 'No\\! He will surely be thrown into the Crusher.', ar: 'كَلَّا ۖ لَيُنبَذَنَّ فِي الْحُطَمَةِ', ur: 'ہرگز نہیں\\! وہ ضرور حطمہ (توڑ پھوڑ دینے والی آگ) میں ڈالا جائے گا', chapter: 'Al-Humazah', chapterNum: 104, verse: 4, verseEnd: 4, ref: 'Al-Humazah (104:4)'},
  {en: 'And what can make you know what is the Crusher?', ar: 'وَمَا أَدْرَاكَ مَا الْحُطَمَةُ', ur: 'اور تم کیا جانو کہ حطمہ کیا ہے؟', chapter: 'Al-Humazah', chapterNum: 104, verse: 5, verseEnd: 5, ref: 'Al-Humazah (104:5)'},
  {en: 'It is the fire of Allah, \\[eternally\\] fueled,', ar: 'نَارُ اللَّهِ الْمُوقَدَةُ', ur: 'وہ اللہ کی بھڑکائی ہوئی آگ ہے،', chapter: 'Al-Humazah', chapterNum: 104, verse: 6, verseEnd: 6, ref: 'Al-Humazah (104:6)'},
  {en: 'Which mounts directed at the hearts.', ar: 'الَّتِي تَطَّلِعُ عَلَى الْأَفْئِدَةِ', ur: 'جو دلوں تک جا پہنچے گی', chapter: 'Al-Humazah', chapterNum: 104, verse: 7, verseEnd: 7, ref: 'Al-Humazah (104:7)'},
  {en: 'Competition in \\[worldly\\] increase diverts you', ar: 'أَلْهَاكُمُ التَّكَاثُرُ', ur: 'تمہیں مال کی کثرت کی ہوس نے غافل کر دیا', chapter: 'At-Takathur', chapterNum: 102, verse: 1, verseEnd: 1, ref: 'At-Takathur (102:1)'},
  {en: 'Until you visit the graveyards.', ar: 'حَتَّىٰ زُرْتُمُ الْمَقَابِرَ', ur: 'یہاں تک کہ تم نے قبریں جا دیکھیں', chapter: 'At-Takathur', chapterNum: 102, verse: 2, verseEnd: 2, ref: 'At-Takathur (102:2)'},
  {en: 'Then you will surely be asked that Day about pleasure.', ar: 'ثُمَّ لَتُسْأَلُنَّ يَوْمَئِذٍ عَنِ النَّعِيمِ', ur: 'پھر اس دن تم سے نعمتوں کے بارے میں ضرور پوچھا جائے گا', chapter: 'At-Takathur', chapterNum: 102, verse: 8, verseEnd: 8, ref: 'At-Takathur (102:8)'},
  {en: 'The Striking Calamity \\-', ar: 'الْقَارِعَةُ', ur: 'کھڑکھڑانے والی (قیامت)', chapter: 'Al-Qari\'ah', chapterNum: 101, verse: 1, verseEnd: 1, ref: 'Al-Qari\'ah (101:1)'},
  {en: 'What is the Striking Calamity?', ar: 'مَا الْقَارِعَةُ', ur: 'کیا ہے وہ کھڑکھڑانے والی؟', chapter: 'Al-Qari\'ah', chapterNum: 101, verse: 2, verseEnd: 2, ref: 'Al-Qari\'ah (101:2)'},
  {en: 'Then as for one whose scales are heavy \\[with good deeds\\],', ar: 'فَأَمَّا مَن ثَقُلَتْ مَوَازِينُهُ', ur: 'پس جس کے پلڑے (نیکیوں سے) بھاری ہوں گے،', chapter: 'Al-Qari\'ah', chapterNum: 101, verse: 6, verseEnd: 6, ref: 'Al-Qari\'ah (101:6)'},
  {en: 'He will be in a pleasant life.', ar: 'فَهُوَ فِي عِيشَةٍ رَّاضِيَةٍ', ur: 'تو وہ من پسند زندگی میں ہوگا', chapter: 'Al-Qari\'ah', chapterNum: 101, verse: 7, verseEnd: 7, ref: 'Al-Qari\'ah (101:7)'},
  {en: 'But as for one whose scales are light,', ar: 'وَأَمَّا مَنْ خَفَّتْ مَوَازِينُهُ', ur: 'اور جس کے پلڑے ہلکے ہوں گے،', chapter: 'Al-Qari\'ah', chapterNum: 101, verse: 8, verseEnd: 8, ref: 'Al-Qari\'ah (101:8)'},
  {en: 'His refuge will be an abyss.', ar: 'فَأُمُّهُ هَاوِيَةٌ', ur: 'اس کا ٹھکانہ ہاویہ (گہرا گڑھا) ہے', chapter: 'Al-Qari\'ah', chapterNum: 101, verse: 9, verseEnd: 9, ref: 'Al-Qari\'ah (101:9)'},
  {en: 'By the fig and the olive', ar: 'وَالتِّينِ وَالزَّيْتُونِ', ur: 'انجیر کی اور زیتون کی قسم', chapter: 'At-Tin', chapterNum: 95, verse: 1, verseEnd: 1, ref: 'At-Tin (95:1)'},
  {en: 'And \\[by\\] Mount Sinai', ar: 'وَطُورِ سِينِينَ', ur: 'اور طورِ سینا کی قسم', chapter: 'At-Tin', chapterNum: 95, verse: 2, verseEnd: 2, ref: 'At-Tin (95:2)'},
  {en: 'And \\[by\\] this secure city \\[Makkah\\],', ar: 'وَهَٰذَا الْبَلَدِ الْأَمِينِ', ur: 'اور اس امن والے شہر (مکہ) کی قسم،', chapter: 'At-Tin', chapterNum: 95, verse: 3, verseEnd: 3, ref: 'At-Tin (95:3)'},
  {en: 'We have certainly created man in the best of stature;', ar: 'لَقَدْ خَلَقْنَا الْإِنسَانَ فِي أَحْسَنِ تَقْوِيمٍ', ur: 'بیشک ہم نے انسان کو بہترین ساخت پر پیدا کیا', chapter: 'At-Tin', chapterNum: 95, verse: 4, verseEnd: 4, ref: 'At-Tin (95:4)'},
  {en: 'Then We return him to the lowest of the low,', ar: 'ثُمَّ رَدَدْنَاهُ أَسْفَلَ سَافِلِينَ', ur: 'پھر ہم نے اسے نیچوں سے نیچا کر دیا،', chapter: 'At-Tin', chapterNum: 95, verse: 5, verseEnd: 5, ref: 'At-Tin (95:5)'},
  {en: 'Except for those who believe and do righteous deeds, for they will have a reward uninterrupted.', ar: 'إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ فَلَهُمْ أَجْرٌ غَيْرُ مَمْنُونٍ', ur: 'سوائے ان کے جو ایمان لائے اور نیک عمل کیے، پس ان کے لیے کبھی نہ ختم ہونے والا اجر ہے', chapter: 'At-Tin', chapterNum: 95, verse: 6, verseEnd: 6, ref: 'At-Tin (95:6)'},
  {en: 'Is not Allah the most just of judges?', ar: 'أَلَيْسَ اللَّهُ بِأَحْكَمِ الْحَاكِمِينَ', ur: 'کیا اللہ سب حاکموں سے بڑا حاکم نہیں ہے؟', chapter: 'At-Tin', chapterNum: 95, verse: 8, verseEnd: 8, ref: 'At-Tin (95:8)'},
  {en: 'Indeed, We sent the Qur\'an down during the Night of Decree.', ar: 'إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ', ur: 'بیشک ہم نے اس (قرآن) کو شبِ قدر میں نازل کیا', chapter: 'Al-Qadr', chapterNum: 97, verse: 1, verseEnd: 1, ref: 'Al-Qadr (97:1)'},
  {en: 'And what can make you know what is the Night of Decree?', ar: 'وَمَا أَدْرَاكَ مَا لَيْلَةُ الْقَدْرِ', ur: 'اور تم کیا جانو کہ شبِ قدر کیا ہے؟', chapter: 'Al-Qadr', chapterNum: 97, verse: 2, verseEnd: 2, ref: 'Al-Qadr (97:2)'},
  {en: 'The Night of Decree is better than a thousand months.', ar: 'لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ', ur: 'شبِ قدر ہزار مہینوں سے بہتر ہے', chapter: 'Al-Qadr', chapterNum: 97, verse: 3, verseEnd: 3, ref: 'Al-Qadr (97:3)'},
  {en: 'Peace it is until the emergence of dawn.', ar: 'سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ', ur: 'وہ رات سلامتی ہے صبح طلوع ہونے تک', chapter: 'Al-Qadr', chapterNum: 97, verse: 5, verseEnd: 5, ref: 'Al-Qadr (97:5)'},
  {en: 'So which of the favors of your Lord would you deny?', ar: 'فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ', ur: 'پس تم اپنے رب کی کن کن نعمتوں کو جھٹلاؤ گے؟', chapter: 'Ar-Rahman', chapterNum: 55, verse: 13, verseEnd: 13, ref: 'Ar-Rahman (55:13)'},
  {en: 'Every upon the earth will perish,', ar: 'كُلُّ مَنْ عَلَيْهَا فَانٍ', ur: 'زمین پر جو بھی ہے فنا ہونے والا ہے،', chapter: 'Ar-Rahman', chapterNum: 55, verse: 26, verseEnd: 26, ref: 'Ar-Rahman (55:26)'},
  {en: 'And there will remain the Face of your Lord, Owner of Majesty and Honor.', ar: 'وَيَبْقَىٰ وَجْهُ رَبِّكَ ذُو الْجَلَالِ وَالْإِكْرَامِ', ur: 'اور صرف تمہارے رب کی ذات باقی رہے گی جو عظمت اور جلال والی ہے', chapter: 'Ar-Rahman', chapterNum: 55, verse: 27, verseEnd: 27, ref: 'Ar-Rahman (55:27)'},
  {en: 'Is the reward for good \\[anything\\] but good?', ar: 'هَلْ جَزَاءُ الْإِحْسَانِ إِلَّا الْإِحْسَانُ', ur: 'احسان کا بدلہ احسان کے سوا اور کیا ہے؟', chapter: 'Ar-Rahman', chapterNum: 55, verse: 60, verseEnd: 60, ref: 'Ar-Rahman (55:60)'},
  {en: 'And indeed, you are of a great moral character.', ar: 'وَإِنَّكَ لَعَلَىٰ خُلُقٍ عَظِيمٍ', ur: 'اور بیشک آپ اخلاق کے اعلیٰ مرتبے پر ہیں', chapter: 'Al-Qalam', chapterNum: 68, verse: 4, verseEnd: 4, ref: 'Al-Qalam (68:4)'},
  {en: 'O you who have believed, repent to Allah with sincere repentance.', ar: 'يَا أَيُّهَا الَّذِينَ آمَنُوا تُوبُوا إِلَى اللَّهِ تَوْبَةً نَّصُوحًا', ur: 'اے ایمان والو\\! اللہ کی طرف سچی توبہ کرو', chapter: 'At-Tahrim', chapterNum: 66, verse: 8, verseEnd: 8, ref: 'At-Tahrim (66:8)'},
  {en: 'Allah does not burden a soul beyond that it can bear.', ar: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا مَا آتَاهَا', ur: 'اللہ کسی جان پر اس سے زیادہ بوجھ نہیں ڈالتا جتنا اس نے اسے دیا ہے', chapter: 'At-Talaq', chapterNum: 65, verse: 7, verseEnd: 7, ref: 'At-Talaq (65:7)'},
  {en: 'And whoever fears Allah \\- He will make for him a way out.', ar: 'وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا', ur: 'اور جو اللہ سے ڈرتا ہے وہ اس کے لیے کوئی راستہ نکال دیتا ہے', chapter: 'At-Talaq', chapterNum: 65, verse: 2, verseEnd: 2, ref: 'At-Talaq (65:2)'},
  {en: 'And will provide for him from where he does not expect.', ar: 'وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ', ur: 'اور اسے وہاں سے رزق دیتا ہے جہاں سے اسے گمان بھی نہیں ہوتا', chapter: 'At-Talaq', chapterNum: 65, verse: 3, verseEnd: 3, ref: 'At-Talaq (65:3)'},
  {en: 'And whoever relies upon Allah \\- then He is sufficient for him.', ar: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ', ur: 'اور جو اللہ پر توکل کرے تو وہ اس کے لیے کافی ہے', chapter: 'At-Talaq', chapterNum: 65, verse: 3, verseEnd: 3, ref: 'At-Talaq (65:3)'},
  {en: 'Has the story reached you of the overwhelming \\[event\\]?', ar: 'هَلْ أَتَاكَ حَدِيثُ الْغَاشِيَةِ', ur: 'کیا تمہارے پاس چھا جانے والی (قیامت) کی خبر آئی ہے؟', chapter: 'Al-Ghashiyah', chapterNum: 88, verse: 1, verseEnd: 1, ref: 'Al-Ghashiyah (88:1)'},
  {en: 'Indeed, to Us is their return.', ar: 'إِنَّ إِلَيْنَا إِيَابَهُمْ', ur: 'بیشک ہماری ہی طرف ان کا لوٹنا ہے', chapter: 'Al-Ghashiyah', chapterNum: 88, verse: 25, verseEnd: 25, ref: 'Al-Ghashiyah (88:25)'},
  {en: 'Then indeed, upon Us is their account.', ar: 'ثُمَّ إِنَّ عَلَيْنَا حِسَابَهُم', ur: 'پھر بیشک ان کا حساب لینا ہمارے ذمے ہے', chapter: 'Al-Ghashiyah', chapterNum: 88, verse: 26, verseEnd: 26, ref: 'Al-Ghashiyah (88:26)'},
  {en: 'By the morning brightness', ar: 'وَالضُّحَىٰ', ur: 'چاشت کے وقت کی قسم', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 1, verseEnd: 1, ref: 'Ad-Duhaa (93:1)'},
  {en: 'And \\[by\\] the night when it covers with darkness,', ar: 'وَاللَّيْلِ إِذَا سَجَىٰ', ur: 'اور رات کی قسم جب وہ چھا جائے', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 2, verseEnd: 2, ref: 'Ad-Duhaa (93:2)'},
  {en: 'Your Lord has not taken leave of you, \\[O Muhammad\\], nor has He detested \\[you\\].', ar: 'مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ', ur: 'تمہارے رب نے تمہیں نہیں چھوڑا اور نہ وہ ناراض ہوا', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 3, verseEnd: 3, ref: 'Ad-Duhaa (93:3)'},
  {en: 'And the Hereafter is better for you than the first \\[life\\].', ar: 'وَلَلْآخِرَةُ خَيْرٌ لَّكَ مِنَ الْأُولَىٰ', ur: 'اور یقیناً آخرت تمہارے لیے دنیا سے بہتر ہے', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 4, verseEnd: 4, ref: 'Ad-Duhaa (93:4)'},
  {en: 'And your Lord is going to give you, and you will be satisfied.', ar: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ', ur: 'اور تمہارا رب تمہیں اتنا دے گا کہ تم راضی ہو جاؤ گے', chapter: 'Ad-Duhaa', chapterNum: 93, verse: 5, verseEnd: 5, ref: 'Ad-Duhaa (93:5)'},
  {en: 'Woe to those who give less \\[than due\\],', ar: 'وَيْلٌ لِّلْمُطَفِّفِينَ', ur: 'ہلاکت ہے ناپ تول میں کمی کرنے والوں کے لیے', chapter: 'Al-Mutaffifin', chapterNum: 83, verse: 1, verseEnd: 1, ref: 'Al-Mutaffifin (83:1)'},
  {en: 'Who, when they take a measure from people, take in full.', ar: 'الَّذِينَ إِذَا اكْتَالُوا عَلَى النَّاسِ يَسْتَوْفُونَ', ur: 'جو جب لوگوں سے ناپ کر لیتے ہیں تو پورا لیتے ہیں', chapter: 'Al-Mutaffifin', chapterNum: 83, verse: 2, verseEnd: 2, ref: 'Al-Mutaffifin (83:2)'},
  {en: 'But if they give by measure or by weight to them, they cause loss.', ar: 'وَإِذَا كَالُوهُمْ أَو وَّزَنُوهُمْ يُخْسِرُونَ', ur: 'اور جب انہیں ناپ کر یا تول کر دیتے ہیں تو کم دیتے ہیں', chapter: 'Al-Mutaffifin', chapterNum: 83, verse: 3, verseEnd: 3, ref: 'Al-Mutaffifin (83:3)'},
  {en: 'Do they not think that they will be resurrected', ar: 'أَلَا يَظُنُّ أُولَٰئِكَ أَنَّهُم مَّبْعُوثُونَ', ur: 'کیا یہ لوگ نہیں گمان کرتے کہ وہ اٹھائے جائیں گے؟', chapter: 'Al-Mutaffifin', chapterNum: 83, verse: 4, verseEnd: 4, ref: 'Al-Mutaffifin (83:4)'},
  {en: 'For a tremendous Day \\-', ar: 'لِيَوْمٍ عَظِيمٍ', ur: 'ایک بڑے دن کے لیے،', chapter: 'Al-Mutaffifin', chapterNum: 83, verse: 5, verseEnd: 5, ref: 'Al-Mutaffifin (83:5)'},
  {en: 'The Day when mankind will stand before the Lord of the worlds?', ar: 'يَوْمَ يَقُومُ النَّاسُ لِرَبِّ الْعَالَمِينَ', ur: 'جس دن تمام لوگ جہانوں کے رب کے سامنے کھڑے ہوں گے؟', chapter: 'Al-Mutaffifin', chapterNum: 83, verse: 6, verseEnd: 6, ref: 'Al-Mutaffifin (83:6)'},
  {en: 'Does he not know that Allah sees?', ar: 'أَلَمْ يَعْلَم بِأَنَّ اللَّهَ يَرَىٰ', ur: 'کیا اس نے نہیں جانا کہ اللہ دیکھ رہا ہے؟', chapter: 'Al-Alaq', chapterNum: 96, verse: 14, verseEnd: 14, ref: 'Al-Alaq (96:14)'},
  {en: 'And they were not commanded except to worship Allah, \\[being\\] sincere to Him in religion,', ar: 'وَمَا أُمِرُوا إِلَّا لِيَعْبُدُوا اللَّهَ مُخْلِصِينَ لَهُ الدِّينَ', ur: 'اور انہیں اس کے سوا کوئی حکم نہیں دیا گیا تھا کہ وہ خالصتاً اللہ ہی کی بندگی کریں', chapter: 'Al-Bayyinah', chapterNum: 98, verse: 5, verseEnd: 5, ref: 'Al-Bayyinah (98:5)'},
  {en: 'Inclining to truth, and to establish prayer and to give zakah. And that is the correct religion.', ar: 'حُنَفَاءَ وَيُقِيمُوا الصَّلَاةَ وَيُؤْتُوا الزَّكَاةَ ۚ وَذَٰلِكَ دِينُ الْقَيِّمَةِ', ur: 'یکسو ہو کر، اور نماز قائم کریں اور زکوٰۃ دیں، اور یہی سیدھا دین ہے', chapter: 'Al-Bayyinah', chapterNum: 98, verse: 5, verseEnd: 5, ref: 'Al-Bayyinah (98:5)'},
  {en: 'And your Lord says, \'Call upon Me; I will respond to you.\'', ar: 'وَقَالَ رَبُّكُمُ ادْعُونِي أَسْتَجِبْ لَكُمْ', ur: 'اور تمہارے رب نے فرمایا ہے، مجھ سے دعا کرو میں تمہاری دعا قبول کروں گا', chapter: 'Ghafir', chapterNum: 40, verse: 60, verseEnd: 60, ref: 'Ghafir (40:60)'},
  {en: 'And hold firmly to the rope of Allah all together and do not become divided.', ar: 'وَاعْتَصِمُوا بِحَبْلِ اللَّهِ جَمِيعًا وَلَا تَفَرَّقُوا', ur: 'اور اللہ کی رسی کو مضبوطی سے پکڑ لو اور تفرقہ نہ ڈالو', chapter: 'Ali \'Imran', chapterNum: 3, verse: 103, verseEnd: 103, ref: 'Ali \'Imran (3:103)'},
  {en: 'Indeed, Allah and His angels send blessings upon the Prophet.', ar: 'إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ', ur: 'بیشک اللہ اور اس کے فرشتے نبی پر درود بھیجتے ہیں', chapter: 'Al-Ahzab', chapterNum: 33, verse: 56, verseEnd: 56, ref: 'Al-Ahzab (33:56)'},
  {en: 'O you who have believed, ask \\[Allah to confer\\] blessing upon him and ask \\[Allah to grant him\\] peace.', ar: 'يَا أَيُّهَا الَّذِينَ آمَنُوا صَلُّوا عَلَيْهِ وَسَلِّمُوا تَسْلِيمًا', ur: 'اے ایمان والو\\! تم بھی ان پر درود اور خوب سلام بھیجا کرو', chapter: 'Al-Ahzab', chapterNum: 33, verse: 56, verseEnd: 56, ref: 'Al-Ahzab (33:56)'},
  {en: 'And whoever turns away from My remembrance \\- indeed, he will have a depressed life.', ar: 'وَمَنْ أَعْرَضَ عَن ذِكْرِي فَإِنَّ لَهُ مَعِيشَةً ضَنكًا', ur: 'اور جو میری یاد سے منہ موڑے گا، تو بیشک اس کی زندگی تنگ کر دی جائے گی', chapter: 'Taha', chapterNum: 20, verse: 124, verseEnd: 124, ref: 'Taha (20:124)'},
  {en: 'Those who have believed and whose hearts are assured by the remembrance of Allah.', ar: 'الَّذِينَ آمَنُوا وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ اللَّهِ', ur: 'جو لوگ ایمان لائے اور ان کے دلوں کو اللہ کے ذکر سے اطمینان نصیب ہوتا ہے', chapter: 'Ar-Ra\'d', chapterNum: 13, verse: 28, verseEnd: 28, ref: 'Ar-Ra\'d (13:28)'},
  {en: 'Unquestionably, by the remembrance of Allah hearts are assured.', ar: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', ur: 'سن لو\\! اللہ کے ذکر ہی سے دلوں کو اطمینان نصیب ہوتا ہے', chapter: 'Ar-Ra\'d', chapterNum: 13, verse: 28, verseEnd: 28, ref: 'Ar-Ra\'d (13:28)'},
  {en: 'And peace will be upon the messengers. And praise to Allah, Lord of the worlds.', ar: 'وَسَلَامٌ عَلَى الْمُرْسَلِينَ. وَالْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', ur: 'اور پیغمبروں پر سلام ہو۔ اور سب تعریفیں اللہ ہی کے لیے ہیں جو تمام جہانوں کا رب ہے', chapter: 'As-Saffat', chapterNum: 37, verse: 181, verseEnd: 182, ref: 'As-Saffat (37:181-182)'}
];

var DAILY_HADITHS = [
  {ar:'عَنْ أَبِي عَبْدِ الرَّحْمَنِ عَبْدِ اللَّهِ بْنِ عُمَرَ بْنِ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُمَا قَالَ: سَمِعْت رَسُولَ اللَّهِ صلى الله عليه و سلم يَقُولُ: " بُنِيَ الْإِسْلَامُ عَلَى خَمْسٍ: شَهَادَةِ أَنْ لَا إلَهَ إلَّا اللَّهُ وَأَنَّ مُحَمَّدًا رَسُولُ اللَّهِ، وَإِقَامِ الصَّلَاةِ، وَإِيتَاءِ الزَّكَاةِ، وَحَجِّ الْبَيْتِ، وَصَوْمِ رَمَضَانَ".  .',en:'I heard the Messenger of Allah (ﷺ) say, "Islam has been built on five : testifying that there is no deity worthy of worship except Allah and that Muhammad is the Messenger of Allah, establishing the salah (prayer), paying the zakat (obligatory charity), making the hajj (pilgrimage) to the House, and fasting in Ramadhan."',enNarrator:'On the authority of Abdullah, the son of Umar ibn al-Khattab (ra), who said:',ref:'The Forty Hadith of Imam Nawawi #3'},
  {ar:'عَنْ أُمِّ الْمُؤْمِنِينَ أُمِّ عَبْدِ اللَّهِ عَائِشَةَ رَضِيَ اللَّهُ عَنْهَا، قَالَتْ: قَالَ: رَسُولُ اللَّهِ صلى الله عليه و سلم "مَنْ أَحْدَثَ فِي أَمْرِنَا هَذَا مَا لَيْسَ مِنْهُ فَهُوَ رَدٌّ   وَفِي رِوَايَةٍ لِمُسْلِمٍ: مَنْ عَمِلَ عَمَلًا لَيْسَ عَلَيْهِ أَمْرُنَا فَهُوَ رَدٌّ".',en:'The Messenger of Allah (ﷺ) said, “He who innovates something in this matter of ours (i.e., Islam) that is not of it will have it rejected (by Allah).”   In another version in Muslim it reads: “He who does an act which we have not commanded, will have it rejected (by Allah).”',enNarrator:'On the authority of the mother of the faithful, Aisha (ra), who said:',ref:'The Forty Hadith of Imam Nawawi #5'},
  {ar:'عَنْ أَبِي رُقَيَّةَ تَمِيمِ بْنِ أَوْسٍ الدَّارِيِّ رَضِيَ اللهُ عَنْهُ أَنَّ النَّبِيَّ صلى الله عليه وسلم قَالَ: "الدِّينُ النَّصِيحَةُ." قُلْنَا: لِمَنْ؟ قَالَ: "لِلَّهِ، وَلِكِتَابِهِ، وَلِرَسُولِهِ، وَلِأَئِمَّةِ الْمُسْلِمِينَ وَعَامَّتِهِمْ."',en:'The Prophet (ﷺ) said, “The deen (religion) is naseehah (advice, sincerity).” We said, “To whom?” He (ﷺ) said, “To Allah, His Book, His Messenger, and to the leaders of the Muslims and their common folk.”',enNarrator:'On the authority of Tameem ibn Aus ad-Daree (ra):',ref:'The Forty Hadith of Imam Nawawi #7'},
  {ar:'عَنْ ابْنِ عُمَرَ رَضِيَ اللَّهُ عَنْهُمَا، أَنَّ رَسُولَ اللَّهِ صلى الله عليه و سلم قَالَ: "أُمِرْتُ أَنْ أُقَاتِلَ النَّاسَ حَتَّى يَشْهَدُوا أَنْ لَا إلَهَ إلَّا اللَّهُ وَأَنَّ مُحَمَّدًا رَسُولُ اللَّهِ، وَيُقِيمُوا الصَّلَاةَ، وَيُؤْتُوا الزَّكَاةَ؛ فَإِذَا فَعَلُوا ذَلِكَ عَصَمُوا مِنِّي دِمَاءَهُمْ وَأَمْوَالَهُمْ إلَّا بِحَقِّ الْإِسْلَامِ، وَحِسَابُهُمْ عَلَى اللَّهِ تَعَالَى" .',en:'The Messenger of Allah (ﷺ) said, "I have been ordered to fight against the people until they testify that there is none worthy of worship except Allah and that Muhammad is the Messenger of Allah, and until they establish the salah and pay the zakat. And if they do that then they will have gained protection from me for their lives and property, unless  in Islam, and their reckoning will be with Allah."',enNarrator:'On the authority of Abdullah ibn Umar (ra):',ref:'The Forty Hadith of Imam Nawawi #8'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ عَبْدِ الرَّحْمَنِ بْنِ صَخْرٍ رَضِيَ اللهُ عَنْهُ قَالَ: سَمِعْت رَسُولَ اللَّهِ صلى الله عليه و سلم يَقُولُ: "مَا نَهَيْتُكُمْ عَنْهُ فَاجْتَنِبُوهُ، وَمَا أَمَرْتُكُمْ بِهِ فَأْتُوا مِنْهُ مَا اسْتَطَعْتُمْ، فَإِنَّمَا أَهْلَكَ الَّذِينَ مِنْ قَبْلِكُمْ كَثْرَةُ مَسَائِلِهِمْ وَاخْتِلَافُهُمْ عَلَى أَنْبِيَائِهِمْ ".',en:'I heard the Messenger of Allah (ﷺ) say, “What I have forbidden for you, avoid. What I have ordered you  who were before you.”',enNarrator:'On the authority of Abu Hurayrah (ra):',ref:'The Forty Hadith of Imam Nawawi #9'},
  {ar:'عَنْ أَبِي مُحَمَّدٍ الْحَسَنِ بْنِ عَلِيِّ بْنِ أَبِي طَالِبٍ سِبْطِ رَسُولِ اللَّهِ صلى الله عليه و سلم وَرَيْحَانَتِهِ رَضِيَ اللَّهُ عَنْهُمَا، قَالَ: حَفِظْت مِنْ رَسُولِ اللَّهِ صلى الله عليه و سلم "دَعْ مَا يُرِيبُك إلَى مَا لَا يُرِيبُك".  رَوَاهُ التِّرْمِذِيُّ ،    وَقَالَ التِّرْمِذِيُّ: حَدِيثٌ حَسَنٌ صَحِيحٌ.',en:'I memorised from the Messenger of Allah (peace and blessings of Allah be upon him): “Leave that which makes you doubt for that which does not make you doubt.”    At-Tirmidhi said that it was a good and sound (hasan saheeh) hadeeth.',enNarrator:'On the authority of Abu Muhammad al-Hasan ibn Ali ibn Abee Talib (may Allah be pleased with him), the grandson of the Messenger of Allah (peace and blessings of Allah be upon him), and the one much loved by him, who said:',ref:'The Forty Hadith of Imam Nawawi #11'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللهُ عَنْهُ قَالَ: قَالَ رَسُولُ اللَّهِ صلى الله عليه و سلم "مِنْ حُسْنِ إسْلَامِ الْمَرْءِ تَرْكُهُ مَا لَا يَعْنِيهِ".  حَدِيثٌ حَسَنٌ، رَوَاهُ التِّرْمِذِيُّ .',en:'The Messenger of Allah (peace and blessings of Allah be upon him) said, “Part of the perfection of one’s Islam is his leaving that which does not concern him.”  A hasan (good) hadeeth which was related by at-Tirmidhi and others in this fashion.',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him) who said:',ref:'The Forty Hadith of Imam Nawawi #12'},
  {ar:'عَنْ أَبِي حَمْزَةَ أَنَسِ بْنِ مَالِكٍ رَضِيَ اللهُ عَنْهُ خَادِمِ رَسُولِ اللَّهِ صلى الله عليه و سلم عَنْ النَّبِيِّ صلى الله عليه و سلم قَالَ: "لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ".  رَوَاهُ الْبُخَارِيُّ .     ،',en:'None of you  believes until he loves for his brother that which he loves for himself.',enNarrator:'On the authority of Abu Hamzah Anas bin Malik (may Allah be pleased with him) — the servant of the Messenger of Allah (peace and blessings of Allah be upon him) — that the Prophet (peace and blessings of Allah be upon him) said:',ref:'The Forty Hadith of Imam Nawawi #13'},
  {ar:'عَنْ ابْنِ مَسْعُودٍ رَضِيَ اللهُ عَنْهُ قَالَ: قَالَ رَسُولُ اللَّهِ صلى الله عليه و سلم "لَا يَحِلُّ دَمُ امْرِئٍ مُسْلِمٍ  إلَّا بِإِحْدَى ثَلَاثٍ: الثَّيِّبُ الزَّانِي، وَالنَّفْسُ بِالنَّفْسِ، وَالتَّارِكُ لِدِينِهِ الْمُفَارِقُ لِلْجَمَاعَةِ".      ،',en:'The Messenger of Allah (peace and blessings of Allah be upon him) said, “It is not permissible to spill the blood of a Muslim except in three : the married person who commits adultery, a life for a life, and the one who forsakes his religion and separates from the community.”',enNarrator:'On the authority of Ibn Masood (may Allah be pleased with him) who said:',ref:'The Forty Hadith of Imam Nawawi #14'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللهُ عَنْهُ أَنَّ رَسُولَ اللَّهِ صلى الله عليه و سلم قَالَ: "مَنْ كَانَ يُؤْمِنُ بِاَللَّهِ وَالْيَوْمِ الْآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ، وَمَنْ كَانَ يُؤْمِنُ بِاَللَّهِ وَالْيَوْمِ الْآخِرِ فَلْيُكْرِمْ جَارَهُ، وَمَنْ كَانَ يُؤْمِنُ بِاَللَّهِ وَالْيَوْمِ الْآخِرِ فَلْيُكْرِمْ ضَيْفَهُ".      ،',en:'Let him who believes in Allah and the Last Day speak good, or keep silent; and let him who believes in Allah and the Last Day be generous to his neighbour; and let him who believes in Allah and the Last Day be generous to his guest.',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), that the Messenger of Allah (peace and blessings of Allah be upon him) said:',ref:'The Forty Hadith of Imam Nawawi #15'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللهُ عَنْهُ أَنَّ رَجُلًا قَالَ لِلنَّبِيِّ صلى الله عليه و سلم أَوْصِنِي. قَالَ: لَا تَغْضَبْ، فَرَدَّدَ مِرَارًا، قَالَ: لَا تَغْضَبْ" .     .',en:'A man said to the Prophet (peace and blessings of Allah be upon him), “Counsel me,” so he (peace and blessings of Allah be upon him) said, “Do not become angry.” The man repeated  he (peace and blessings of Allah be upon him) said, “Do not become angry.”',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him):',ref:'The Forty Hadith of Imam Nawawi #16'},
  {ar:'عَنْ أَبِي يَعْلَى شَدَّادِ بْنِ أَوْسٍ رَضِيَ اللهُ عَنْهُ عَنْ رَسُولِ اللَّهِ صلى الله عليه و سلم قَالَ: "إنَّ اللَّهَ كَتَبَ الْإِحْسَانَ عَلَى كُلِّ شَيْءٍ، فَإِذَا قَتَلْتُمْ فَأَحْسِنُوا الْقِتْلَةَ، وَإِذَا ذَبَحْتُمْ فَأَحْسِنُوا الذِّبْحَةَ، وَلْيُحِدَّ أَحَدُكُمْ شَفْرَتَهُ، وَلْيُرِحْ ذَبِيحَتَهُ".  .',en:'Verily Allah has prescribed ihsan (proficiency, perfection) in all things. So if you kill then kill well; and if you slaughter, then slaughter well. Let each one of you sharpen his blade and let him spare suffering to the animal he slaughters.”',enNarrator:'On the authority of Abu Ya’la Shaddad bin Aws (may Allah be pleased with him), that the Messenger of Allah (peace and blessings of Allah be upon him) said:',ref:'The Forty Hadith of Imam Nawawi #17'},
  {ar:'عَنْ أَبِي ذَرٍّ جُنْدَبِ بْنِ جُنَادَةَ، وَأَبِي عَبْدِ الرَّحْمَنِ مُعَاذِ بْنِ جَبَلٍ رَضِيَ اللَّهُ عَنْهُمَا، عَنْ رَسُولِ اللَّهِ صلى الله عليه و سلم قَالَ: "اتَّقِ اللَّهَ حَيْثُمَا كُنْت، وَأَتْبِعْ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا، وَخَالِقْ النَّاسَ بِخُلُقٍ حَسَنٍ" .  رَوَاهُ التِّرْمِذِيُّ  وَقَالَ: حَدِيثٌ حَسَنٌ، وَفِي بَعْضِ النُّسَخِ: حَسَنٌ صَحِيحٌ.',en:'Have taqwa (fear) of Allah wherever you may be, and follow up a bad deed with a good deed which will wipe it out, and behave well towards the people.  It was related by at-Tirmidhi, who said it was a hasan (good) hadeeth, and in some copies it is stated to be a hasan saheeh hadeeth.',enNarrator:'On the authority of Abu Dharr Jundub ibn Junadah, and Abu Abdur-Rahman Muadh bin Jabal (may Allah be pleased with him), that the Messenger of Allah (peace and blessings of Allah be upon him) said:',ref:'The Forty Hadith of Imam Nawawi #18'},
  {ar:'عَنْ أَبِي مَسْعُودٍ عُقْبَةَ بْنِ عَمْرٍو الْأَنْصَارِيِّ الْبَدْرِيِّ رَضِيَ اللهُ عَنْهُ قَالَ: قَالَ رَسُولُ اللَّهِ صلى الله عليه و سلم "إنَّ مِمَّا أَدْرَكَ النَّاسُ مِنْ كَلَامِ النُّبُوَّةِ الْأُولَى: إذَا لَمْ تَسْتَحِ فَاصْنَعْ مَا شِئْت" .   .',en:'The Messenger of Allah (peace and blessings of Allah be upon him) said, “Verily, from what was learnt by the people from the speech of the earliest prophecy is: If you feel no shame, then do as you wish.”',enNarrator:'On the authority of Abu Masood Uqbah bin ’Amr al-Ansaree al-Badree (may Allah be pleased with him) who said:',ref:'The Forty Hadith of Imam Nawawi #20'},
  {ar:'عَنْ أَبِي عَمْرٍو وَقِيلَ: أَبِي عَمْرَةَ سُفْيَانَ بْنِ عَبْدِ اللَّهِ رَضِيَ اللهُ عَنْهُ قَالَ: "قُلْت: يَا رَسُولَ اللَّهِ! قُلْ لِي فِي الْإِسْلَامِ قَوْلًا لَا أَسْأَلُ عَنْهُ أَحَدًا غَيْرَك؛ قَالَ: قُلْ: آمَنْت بِاَللَّهِ ثُمَّ اسْتَقِمْ" .  .',en:'I said, "O Messenger of Allah, tell me something about al-Islam which I can ask of no one but you." He (peace and blessings of Allah be upon him) said, "Say I believe in Allah — and then be steadfast."',enNarrator:'On the authority of Abu `Amr — and he is also called Abu `Amrah — Sufyan bin Abdullah ath- Thaqafee (may Allah be pleased with him) who said:',ref:'The Forty Hadith of Imam Nawawi #21'},
  {ar:'عَنْ أَبِي عَبْدِ اللَّهِ جَابِرِ بْنِ عَبْدِ اللَّهِ الْأَنْصَارِيِّ رَضِيَ اللَّهُ عَنْهُمَا: "أَنَّ رَجُلًا سَأَلَ رَسُولَ اللَّهِ صلى الله عليه و سلم فَقَالَ: أَرَأَيْت إذَا صَلَّيْت الْمَكْتُوبَاتِ، وَصُمْت رَمَضَانَ، وَأَحْلَلْت الْحَلَالَ، وَحَرَّمْت الْحَرَامَ، وَلَمْ أَزِدْ عَلَى ذَلِكَ شَيْئًا؛ أَأَدْخُلُ الْجَنَّةَ؟ قَالَ: نَعَمْ".  .',en:'A man questioned the Messenger of Allah (peace and blessings of Allah be upon him) and said, “Do you think that if I perform the obligatory prayers, fast in Ramadhan, treat as lawful that which is halal, and treat as forbidden that which is haram, and do not increase upon that , then I shall enter Paradise?” He (peace and blessings of Allah be upon him) replied, “Yes.”',enNarrator:'On the authority of Abu Abdullah Jabir bin Abdullah al-Ansaree (may Allah be pleased with him) that:',ref:'The Forty Hadith of Imam Nawawi #22'},
  {ar:'عَنْ أَبِي سَعِيدٍ سَعْدِ بْنِ مَالِكِ بْنِ سِنَانٍ الْخُدْرِيّ رَضِيَ اللهُ عَنْهُ أَنَّ رَسُولَ اللَّهِ صلى الله عليه و سلم قَالَ: " لَا ضَرَرَ وَلَا ضِرَارَ" .  حَدِيثٌ حَسَنٌ، رَوَاهُ ابْنُ مَاجَهْ  فِي "الْمُوَطَّإِ" عَنْ عَمْرِو بْنِ يَحْيَى عَنْ أَبِيهِ عَنْ النَّبِيِّ صلى الله عليه و سلم مُرْسَلًا، فَأَسْقَطَ أَبَا سَعِيدٍ، وَلَهُ طُرُقٌ يُقَوِّي بَعْضُهَا بَعْضًا.',en:'There should be neither harming (darar) nor reciprocating harm (dirar).  A hasan hadeeth related by Ibn Majah, ad-Daraqutnee and others as a musnad hadeeth. It was also related by Malik in al-Muwatta in mursal form from Amr bin Yahya, from his father from the Prophet (peace and blessings of Allah be upon him), but leaving Abu Sa’eed from the chain. And it has other chains of narrations that strengthen one another.',enNarrator:'On the authority of Abu Sa’eed al-Khudree (may Allah be pleased with him), that the Messenger of Allah (peace and blessings of Allah be upon him) said:',ref:'The Forty Hadith of Imam Nawawi #32'},
  {ar:'عَنْ ابْنِ عَبَّاسٍ رَضِيَ اللَّهُ عَنْهُمَا أَنَّ رَسُولَ اللَّهِ صلى الله عليه و سلم قَالَ: "لَوْ يُعْطَى النَّاسُ بِدَعْوَاهُمْ لَادَّعَى رِجَالٌ أَمْوَالَ قَوْمٍ وَدِمَاءَهُمْ، لَكِنَّ الْبَيِّنَةَ عَلَى الْمُدَّعِي، وَالْيَمِينَ عَلَى مَنْ أَنْكَرَ" .  حَدِيثٌ حَسَنٌ، رَوَاهُ الْبَيْهَقِيّ ، وَغَيْرُهُ هَكَذَا، وَبَعْضُهُ فِي "الصَّحِيحَيْنِ".',en:'Were people to be given everything that they claimed, men would  people. But, the onus of proof is upon the claimant, and the taking of an oath is upon him who denies.  A hasan hadeeth narrated by al-Baihaqee and others in this form, and part of it is in the two Saheehs.',enNarrator:'On the authority of Ibn Abbas (may Allah be pleased with him), that the Messenger of Allah (peace and blessings of Allah be upon him) said:',ref:'The Forty Hadith of Imam Nawawi #33'},
  {ar:'عَنْ أَبِي سَعِيدٍ الْخُدْرِيّ رَضِيَ اللهُ عَنْهُ قَالَ سَمِعْت رَسُولَ اللَّهِ صلى الله عليه و سلم يَقُولُ: "مَنْ رَأَى مِنْكُمْ مُنْكَرًا فَلْيُغَيِّرْهُ بِيَدِهِ، فَإِنْ لَمْ يَسْتَطِعْ فَبِلِسَانِهِ، فَإِنْ لَمْ يَسْتَطِعْ فَبِقَلْبِهِ، وَذَلِكَ أَضْعَفُ الْإِيمَانِ" .  .',en:'I heard the Messenger of Allah (ﷺ) say, “Whosoever of you sees an evil, let him change it with his hand; and if he is not able to do so, then  with his tongue; and if he is not able to do so, then with his heart — and that is the weakest of faith.”',enNarrator:'On the authority of Abu Sa`eed al-Khudree (may Allah be pleased with him) who said:',ref:'The Forty Hadith of Imam Nawawi #34'},
  {ar:'عَنْ ابْنِ عَبَّاسٍ رَضِيَ اللَّهُ عَنْهُمَا أَنَّ رَسُولَ اللَّهِ صلى الله عليه و سلم قَالَ: "إنَّ اللَّهَ تَجَاوَزَ لِي عَنْ أُمَّتِي الْخَطَأَ وَالنِّسْيَانَ وَمَا اسْتُكْرِهُوا عَلَيْهِ" .  حَدِيثٌ حَسَنٌ، رَوَاهُ ابْنُ مَاجَهْ .',en:'Verily Allah has pardoned  for me my ummah: their mistakes, their forgetfulness, and that which they have been forced to do under duress.  A hasan hadeeth related by Ibn Majah, and al-Bayhaqee and others.',enNarrator:'On the authority of Ibn Abbas (may Allah be pleased with him), that the Messenger of Allah (peace and blessings of Allah be upon him) said:',ref:'The Forty Hadith of Imam Nawawi #39'},
  {ar:'عَنْ ابْن عُمَرَ رَضِيَ اللَّهُ عَنْهُمَا قَالَ: أَخَذَ رَسُولُ اللَّهِ صلى الله عليه و سلم بِمَنْكِبِي، وَقَالَ: "كُنْ فِي الدُّنْيَا كَأَنَّك غَرِيبٌ أَوْ عَابِرُ سَبِيلٍ". وَكَانَ ابْنُ عُمَرَ رَضِيَ اللَّهُ عَنْهُمَا يَقُولُ: إذَا أَمْسَيْتَ فَلَا تَنْتَظِرْ الصَّبَاحَ، وَإِذَا أَصْبَحْتَ فَلَا تَنْتَظِرْ الْمَسَاءَ، وَخُذْ مِنْ صِحَّتِك لِمَرَضِك، وَمِنْ حَيَاتِك لِمَوْتِك.   .',en:'The Messenger of Allah (peace and blessings of Allah be upon him) took me by the shoulder and said, “Be in this world as though you were a stranger or a wayfarer.”  And Ibn Umar (may Allah be pleased with him) used to say, “In the evening do not expect  your life before your death.”',enNarrator:'On the authority of Abdullah ibn Umar (may Allah be pleased with him), who said:',ref:'The Forty Hadith of Imam Nawawi #40'},
  {ar:'عَنْ أَبِي مُحَمَّدٍ عَبْدِ اللَّهِ بْنِ عَمْرِو بْنِ الْعَاصِ رَضِيَ اللَّهُ عَنْهُمَا، قَالَ: قَالَ رَسُولُ اللَّهِ صلى الله عليه و سلم "لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يَكُونَ هَوَاهُ تَبَعًا لِمَا جِئْتُ بِهِ".  حَدِيثٌ حَسَنٌ صَحِيحٌ، رَوَيْنَاهُ فِي كِتَابِ "الْحُجَّةِ" بِإِسْنَادٍ صَحِيحٍ.',en:'The Messenger of Allah (peace and blessings of Allah be upon him) said, “None of you  believes until his desires are subservient to that which I have brought.”   We have related it in Kitab al-Hujjah with a saheeh chain of narrators.',enNarrator:'On the authority of Abu Muhammad Abdullah bin ’Amr bin al-’Aas (may Allah be pleased with him) who said:',ref:'The Forty Hadith of Imam Nawawi #41'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ قَالَ: قَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ:   " لَمَّا قَضَى اللَّهُ الْخَلْقَ، كَتَبَ فِي كِتَابِهِ عَلَى نَفْسِهِ، فَهُوَ مَوْضُوعٌ عِنْدَهُ: إِنَّ رَحْمَتِي تَغْلِبُ غَضَبِي"  رواه مسلم (وكذلك البخاري والنسائي وابن ماجه)',en:'When Allah decreed the Creation He pledged Himself by writing in His book which is laid down with Him: My mercy prevails over my wrath.  It was related by Muslim (also by al-Bukhari, an-Nasa\'i and Ibn Majah).',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said:',ref:'The Forty Hadith Qudsi #1'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللَّهُ عَنْهُ، قَالَ: قَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ:   " قَالَ اللَّهُ: يَسُبُّ بَنُو آدَمَ الدَّهْرَ، وَأَنَا الدَّهْرُ، بِيَدِي اللَّيْلُ وَالنَّهَارُ"  رواه البخاري (وكذلك مسلم)',en:'Allah said: Sons of Adam inveigh against  Time, and I am Time, in My hand is the night and the day (1). (1) As the Almighty is the Ordainer of all things, to inveigh against misfortunes that are part of Time is tantamount to inveighing against Him.  It was related by al-Bukhari (also by Muslim).',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said:',ref:'The Forty Hadith Qudsi #4'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللَّهُ عَنْهُ، قَالَ: قَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ:   " قَالَ اللَّهُ تَبَارَكَ وَتَعَالَى: أَنَا أَغْنَى الشُّرَكَاءِ عَنْ الشِّرْكِ؛ مَنْ عَمِلَ عَمَلًا أَشْرَكَ مَعِي غَيْرِي(1)، تَرَكْتُهُ وَشِرْكَهُ".  رواه مسلم (وكذلك ابن ماجه)',en:'Allah (glorified and exalted be He) said: I am so self-sufficient that I am in no need of having an associate. Thus he who does an action for someone else\'s sake as well as Mine will have that action renounced by Me to him whom he associated with Me.  It was related by Muslim (also by Ibn Majah).',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said:',ref:'The Forty Hadith Qudsi #5'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللَّهُ عَنْهُ، أَنَّ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ قَالَ:   " قَالَ اللَّهُ: أَنْفِقْ يَا ابْنَ آدَمَ، أُنْفِقْ عَلَيْكَ ".',en:'Allah (mighty and sublime be He) said: Spend (on charity), O son of Adam, and I shall spend on you.  It was related by al-Bukhari (also by Muslim).',enNarrator:'On the authority of Abu Harayrah (may Allah be pleased with him) from the Prophet (ﷺ), who said:',ref:'The Forty Hadith Qudsi #11'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللَّهُ عَنْهُ قَالَ: قَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ:   " قَالَ اللَّهُ عَزَّ وَجَلَّ: الْكِبْرِيَاءُ رِدَائِي، وَالْعَظَمَةُ إِزَارِي، فَمَنْ نَازَعَنِي وَاحِدًا مِنْهُمَا، قَذَفْتُهُ فِي النَّارِ".  رواه أبو داود(وكذلك ابن ماجه وأحمد) بأسانيد صحيحة.(1)',en:'Allah (mighty and sublime be He) said: Pride is my cloak and greatness My robe, and he who competes with Me in respect of either of them I shall cast into Hell-fire.  It was related by Abu Dawud (also by Ibn Majah and Ahmad) with sound chains of authority. This Hadith also appears in Muslim in another version.',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said:',ref:'The Forty Hadith Qudsi #19'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللَّهُ عَنْهُ، عَنْ النَّبِيِّ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ قَالَ:   " قَالَ اللَّهُ تَعَالَى: ثَلَاثَةٌ أَنَا خَصْمُهُمْ يَوْمَ الْقِيَامَةِ: رَجُلٌ أَعْطَى بِي ثُمَّ غَدَرَ (1)، وَرَجُلٌ بَاعَ حُرًّا فَأَكَلَ ثَمَنَهُ، وَرَجُلٌ اسْتَأْجَرَ أَجِيرًا فَاسْتَوْفَى مِنْهُ وَلَمْ يُعْطِهِ أَجْرَهُ"  رواه البخاري (وكذلك ابن ماجه وأحمد)',en:'There are three (1) whose adversary I shall be on the Day of Resurrection: a man who has given his word by Me and has broken it; a man who has sold a free man (2) and has consumed the price; and a man who has hired a workman, has exacted his due in full from him and has not given him his wage. (1) i.e. types of men. (2) i.e. a man who has made a slave of another and has sold him.  It was related by al-Bukhari (also by Ibn Majah and Ahmad ibn Hanbal).',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said that Allah the Almighty said:',ref:'The Forty Hadith Qudsi #21'},
  {ar:'عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللَّهُ عَنْهُ قَالَ: قَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ :   "إِنَّ اللَّهَ تَبَارَكَ وَتَعَالَى يَقُولُ يَوْمَ الْقِيَامَةِ: أَيْنَ الْمُتَحَابُّونَ بجَلَالِي؟ الْيَوْمَ أُظِلُّهُمْ فِي ظِلِّي يَوْمَ لَا ظِلَّ إِلَّا ظِلِّي"  رواه البخاري (وكذلك مالك)',en:'Allah will say on the Day of Resurrection: Where are those who love one another through My glory? Today I shall give them shade in My shade, it being a day when there is no shade but My shade.  It was related by al-Bukhari (also by Malik).',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said:',ref:'The Forty Hadith Qudsi #23'},
  {ar:':عَنْ جُنْدُبٍ بِن عَبْدِاللهِ رَضِيَ اللهُ عَنْهُ قَالَ : رَسُولُ اللهِ  صَلَّى الله عَلَيْهِ وَ سَلَّمَ     كَانَ فِيمَنْ كَانَ قَبْلَكُمْ رَجُلٌ  بِهِ جُرْحٌ  فَجَزِعَ فَأَخَذَ سِكِّينًا فَحَزَّ بِهَا يَدَهُ فَمَا رقَأَ الدَّمُ  حَتَّى ماتَ قَالَ اللهُ تَعَالَى : بَادَرَنِي عَبْدِي بِنَفْسِهِ حَرَّمْتُ عَلَيْهِ الجَنَّةَ  رواه البخاري',en:'There was amongst those before you a man who had a wound. He was in  anguish that he took a knife and made with it a cut in his hand, and the blood did not cease to flow till he died. Allah the Almighty said: My servant has himself forestalled Me; I have forbidden him Paradise.  It was related by al-Bukhari.',enNarrator:'On the authority of Jundub ibn Abdullah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said:',ref:'The Forty Hadith Qudsi #28'},
  {ar:': عَنْ أبي هرَيرَةَ رَضِيَ اللهُ عَنْهُ أَنَّ رَسُولَ اللهِ  صَلَّى الله عَلَيْهِ وَ سَلَّمَ قَالَ     يَقُولُ اللهُ تَعَالَى : مَا لِعَبْدِي المُؤْمِنِ عِنْدِي جَزَاءٌ، إِذا قَبَضْتُ صَفِيَّهُ، مِنْ أَهلِ الدُّنْيَا، ثُمَّ احْتَسبَهُ، إِلَّا الجَنَّةَ رواه البخاري',en:'Allah (mighty and sublime be He) says: My faithful servant\'s reward from Me, if I have taken to Me his best friend from amongst the inhabitants of the world and he has then borne it patiently for My sake, shall be nothing less than Paradise.  It was related by al-Bukhari.',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said:',ref:'The Forty Hadith Qudsi #29'},
  {ar:'عَنْ جُنْدُبٍ رَضِيَ اللهُ عَنْهُ : أَنَّ رَسُولَ اللهِ  صَلَّى الله عَلَيْهِ وَ سَلَّمَ حَدَّثَ      (أَنْ رجُلاً قال : واللهِ لا يَغْفِرُ اللهُ لِفُلانٍ وإِنَّ اللهَ تَعَالَى قَالَ : مَنْ ذَا الَّذِي يَتَأَلَّى عَلَيَّ أَنْ لا أَغْفِرَ لِفُلان،فَإِنِّي قَدْ غَفَرْتُ لِفُلانٍ، وأَحْبَطْتُ عَمَلَكَ (أَوْ كَمَا قَال  رواه مسلم',en:'A man said: By Allah, Allah will not forgive So-and-so. At this Allah the Almighty said: Who is he who swears by Me that I will not forgive So-and-so? Verily I have forgiven So-and-so and have nullified your ). (1) A similar Hadith, which is given by Abu Dawud, indicates that the person referred to was a goldly man whose previous good deeds were brought to nought through presuming to declare that Allah would not forgive someone\'s bad deeds.  It was related by Muslim.',enNarrator:'On the authority of Jundub (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) related:',ref:'The Forty Hadith Qudsi #31'},
  {ar:'عَنْ أَبي هُرَيْرَةَ رَضِيَ اللهُ عَنْهُ قَالَ : قَالَ رَسُولَ اللهِ  صَلَّى الله عَلَيْهِ وَ سَلَّمَ       قَالَ اللهُ أَعْدَدْتُ لِعِبَادي الصَّالِحِينَ مَا لَا عَيْنٌ رَأَت وَ لَا أُذُنٌ سَمِعَتْ وَلَا خَطَرَ عَلَى قَلْبِ بَشَرٍ  فاقْرأُوا إنْ شِئْتُمْ : فَلَا تَعْلَمُ نَفْسٌ مَّا أُخْفِيَ لَهُمْ مِنْ قُرَّةِ أَعْيُنٍ          رواه البخاري و مسلم والترمذي وابن ماجه',en:'Allah said: I have prepared for My righteous servants what no eye has seen and no ear has heard, not has it occurred to human heart. Thus recite if you wish (1): And no soul knows what joy for them (the inhabitants of Paradise) has been kept hidden (Quran Chapter 32 Verse 17). (1) The words "Thus recite if you wish" are those of Abu Harayrah.  It was related by al-Bukhari, Muslim, at-Tirmidhi and Ibn Majah.',enNarrator:'On the authority of Abu Hurayrah (may Allah be pleased with him), who said that the Messenger of Allah (ﷺ) said:',ref:'The Forty Hadith Qudsi #37'},
  {ar:'لَیْسَ الْخَبَرُ کَالْمُعَایَنَةِ',en:'The report is not like witnessing.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #1'},
  {ar:'الْحَرْبُ خُدَعَةٌ',en:'War is deception.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #2'},
  {ar:'الْمُسْلِمُ مِرْآةُ الْمُسْلِمِ',en:'A Muslim is a mirror of the Muslim.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #3'},
  {ar:'الْمُسْتَشَارُ مُؤتَمَنٌ',en:'Someone whose advice is sought is in a position of trust.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #4'},
  {ar:'الدَّالُّ عَلَی الْخَیْرِ کَفَاعِلِهِ',en:'The person guiding (someone) to do a good deed, is like the one performing the good deed.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #5'},
  {ar:'إِسْتَعِیْنُوْا عَلَی الْحَوَائِجِ بِالْکِتْمَانِ',en:'Seek help for any needs discreetly.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #6'},
  {ar:'إِتَّقُوْا النَّارَ وَلَوْ بِشِقِّ تَمْرَةٍ',en:'Protect yourself from the fire even with a part of a date.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #7'},
  {ar:'الدُّنْیَا سِجْنُ الْمُؤمِنِ وَ جَنَّةُ الْکَافِرِ',en:'The world is the believer’s prison and the disbeliever’s paradise.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #8'},
  {ar:'الْحَیَاءُ خَیْرٌ کُلُّهُ',en:'Modesty is entirely good.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #9'},
  {ar:'عِدَةُ الْمُؤمِنِ کَاَخْذِ الْکَفِّ',en:'The word of the believer is like seizing of the hand.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #10'},
  {ar:'لَا یَحِلُّ لِمُؤمِنٍ اَنْ یَّجُهْرَ أخَاهُ فَوقَ ثَلَاثَةِ أیَّامٍ',en:'It is unlawful for a believer to sever relations with his brother for more than three days.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #11'},
  {ar:'لَیْسَ مِنَّا مَنْ غَشَّنَا',en:'He is not one of us who cheats us.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #12'},
  {ar:'مَا قَلَّ وَكَفَى خَيْرٌ مِمَّا كَثُرَ وَأَلْهَى',en:'A little that suffices is better than an abundance that distracts.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #13'},
  {ar:'الرَّاجِعُ فِيْ هِبَتِهِ کَالرَّاجِعِ فِيْ قَیْئِهِ',en:'Someone who takes back his gift is like someone who eats his vomit.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #14'},
  {ar:'الْبَلَاءُ مُوَکِّلٌ بِالْمَنْطِقِ',en:'Affliction comes from (loose) talk.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #15'},
  {ar:'النَّاسُ کَأسْنَانِ الْمُشْطِ',en:'People are like the teeth of a comb.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #16'},
  {ar:'الْغِنَى غِنَى النَّفْسِ',en:'Richness lies in the richness of the soul.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #17'},
  {ar:'الْسَّعِیْدُ مَنْ وُّعِظَ بِغَیْرِهِ',en:'The felicitous person takes lessons from (the actions of) others.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #18'},
  {ar:'وَ إِنَّ مِنَ الشِّعْرِ لَحِکْمَةً وَاِنَّ مِنَ الْبَیَانِ لَسِحْرًا',en:'Indeed, in poetry there is wisdom and in eloquence there is magic.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #19'},
  {ar:'عَفْوُ الْمُلُوْكِ إِبْقَاءٌ لِلْمُلْكِ',en:'The king’s pardon preserves the kingdom.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #20'},
  {ar:'اَلْمَرْءُ مَعَ مَنْ أَحَبَّ',en:'A man will be with whom he loves.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #21'},
  {ar:'مَا هَلَكَ إمْرُؤٌ عَرَفَ قَدْرَهُ',en:'A man who knows his worth will not be ruined.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #22'},
  {ar:'اَلْوَلَدُ لِلْفِرَاشِ وَ لِلْعَاهِرِ الْحَجَرُ',en:'The child belongs to the bed and stoning is for the adulterer.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #23'},
  {ar:'الْیَدُ الْعُلْیَا خَیْرٌ مِّنَ الْیَدِ السُّفْلَی',en:'The upper hand is superior to the lower hand.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #24'},
  {ar:'لَا شَکَرَ اللهَ مَنْ لَّا یَشْکُرُ النَّاسَ',en:'He does not thank Allah who does not thank people.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #25'},
  {ar:'حُبُّكَ الشَّيْءَ یُعْمِيْ وَ یُصِمُّ',en:'Your love of something can blind and deafen (you).',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #26'},
  {ar:'جُبِلَتِ الْقُلُوبُ عَلی حُبَّ مَنْ اَحْسَنَ اِلَیْهَا وَ بُغْضِ مَنْ اَسَاءَ اِلَیْهَا',en:'Hearts are predisposed to love someone who does them good and detest someone who does them harm.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #27'},
  {ar:'الْتَّائِبُ مِنَ الذَّنْبِ کَمَنْ لَا ذَنْبَ لَهُ',en:'One who repents from sin is like someone without sin.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #28'},
  {ar:'الشَّاهِدُ یَرَی مَا لَا یَرَاهُ الْغَائِبُ',en:'The person who actually witnesses an (event) sees that which one who is absent does not.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #29'},
  {ar:'اِذا جَاءَکُمْ کَرِیْمُ قَوْمٍ فَاَکْرِمُوهُ',en:'If the nobleman of a people comes to you, honour him.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #30'},
  {ar:'الْیَمِینُ الْفَاجِرَةُ تَدَعُ الدِّیَارَ الْبَلَاقِعَ',en:'False oaths lay waste to home (lands).',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #31'},
  {ar:'مَنْ قُتِلَ دُونَ مَالِهِ فَهُوَ شَهِیْدٌ',en:'Whoever is killed attempting to save his property is a martyr.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #32'},
  {ar:'الْاَعْمَالُ بِالنِّیَّةِ',en:'Actions are through intentions.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #33'},
  {ar:'سَیِّدُ الْقَوْمِ خَادِمُهُمْ',en:'The leader of a people is their servant.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #34'},
  {ar:'خَیْرُ الْأُمُوْرِ أَوْسَطُهَا',en:'The best of affairs is that which is balanced.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #35'},
  {ar:'اَللَّهُمَّ بَارِكْ فِیْ أُمَّتِیْ فِی بُکُوْرِهَا یَوْمَ الْخَمِیْسِ',en:'O Allah, bless my nation in its early rising on Thursdays!',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #36'},
  {ar:'کَادَ الْفَقْرُ أَنْ یَکُوْنَ کُفْرًا',en:'Poverty can almost turn into disbelief.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #37'},
  {ar:'الْسَّفَرُ قِطْعَةٌ مِّنَ الْعَذَابِ',en:'Travelling is a portion of punishment.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #38'},
  {ar:'خَیْرُ زَّادِ الْتَّقْوَی',en:'The best of provision is God-Consciousness (taqwa).',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #39'},
  {ar:'الْمَجَالِسُ بِالْاَمَانَةِ',en:'Meetings are under trust.',enNarrator:'',ref:'The Forty Hadith of Shah Waliullah #40'},
  {ar:'وعن ابن عمر رضي الله عنهما أن رسول الله صلى الله عليه وسلم مر على رجل من الأنصار وهو يعظ أخاه في الحياء، فقال رسول الله صلى الله عليه وسلم‏:‏ "دعه فإن الحياء من الإيمان" ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) passed by a man of the Ansar who was admonishing his brother regarding shyness. Messenger of Allah (ﷺ) said, "Leave him alone, for modesty is a part of Iman."  .',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #1'},
  {ar:'وعن عمران بن حصين، رضي الله عنهما، قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ “ الحياء لا يأتى إلا بخير” ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏  وفي رواية لمسلم” ‏ "‏الحياءه خير كله”أوقال‏:‏ “الحياء كله خير‏"‏‏.‏',en:'Messenger of Allah (ﷺ) said, "Shyness does not bring anything except good.".In a narration of Muslim: Messenger of Allah (ﷺ) said, "All of shyness is good."',enNarrator:'\'Imran bin Husain (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #2'},
  {ar:'-وعن أبى هريرة رضي الله عنه، أن رسول الله صلى الله عليه وسلم قال‏:‏ “الإيمان بضع وسبعون، أو بضع وستون شعبة، فأفضلها قول لا إله إلا الله، وأدناها إماطة الأذى عن الطريق، والحياء شعبة من الإيمان” ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) said, "Iman has sixty odd or seventy odd branches. The uppermost of all these is the Testimony of Faith: \'La ilaha illallah\' (there is no true god except Allah) while the least of them is the removal of harmful object from the road. And shyness is a branch of Iman.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #3'},
  {ar:'وعن أبي سعيد الخدري رضي الله عنه، قال‏:‏ كان رسول الله صلى الله عليه وسلم أشد حياء من العذراء في خدرها، فإذا رأى شيئياً يكرهه عرفناه في وجهه‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) was even shier than a virgin behind her veil. When he saw something which he disliked, we could perceive it on his face..',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #4'},
  {ar:'عن أبى سعيد الخدرى رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إن من شر الناس عند الله منزلة يوم القيامة الرجل يفضي إلى المرأة وتفضي إليه ثم ينشر سرها‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'Messenger of Allah (ﷺ) said, "The most evil of the people to Allah on the Day of Resurrection will be the man who consorts with his wife and then publicizes her secret.".',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #5'},
  {ar:'وعن أبي هريرة رضي الله عنه ، أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏"‏آية المنافق ثلاث‏:‏ إذا حدث كذب، وإذا وعد أخلف، وإذا اؤتمن خان‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏  زاد في ‏(‏‏(‏رواية لمسلم‏)‏‏)‏‏:‏ ‏"‏وإن صام وصلى وزعم أنه مسلم‏"‏‏.‏',en:'Messenger of Allah (ﷺ) said, "Three are the signs of a hypocrite: When he speaks, he lies; when he makes a promise, he breaks it; and when he is trusted, he betrays his trust.".Another narration adds the words: "Even if he observes Saum (fasts), performs Salat (prayer) and claims to be a Muslim."',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #9'},
  {ar:'وعن عبد الله بن عمرو بن العاص رضي الله عنهما، أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏أربع من كن فيه كان منافقا خالصاً‏.‏ ومن كانت فيه خصلة منهن كانت فيه خصلة من النفاق حتى يدعها ‏:‏ إذا اؤتمن خان ، وإذا حدث كذب، وإذا عاهد غدر، وإذا خاصم فجر‏"‏‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Four are the qualities which, when found in a person, make him a sheer hypocrite, and one who possesses one of them, possesses one characteristic of hypocrisy until he abandons it. These are: When he is entrusted with something, he betrays trust; when he speaks, he lies; when he promises, he acts treacherously; and when he argues, he behaves in a very imprudent, insulting manner.".',enNarrator:'\'Abdullah bin \'Amr bin Al-\'as (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #10'},
  {ar:'وعن عبد الله بن عمرو بن العاص رضي الله عنهما قال‏:‏ قال لي رسول الله صلى الله عليه وسلم‏:‏ يا عبد الله ، لا تكن مثل فلان، كان يقوم الليل فترك قيام الليل ‏!‏‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) said to me, "O \'Abdullah! Do not be like so-and-so; he used to get up at night for optional prayer but abandoned it later.".',enNarrator:'\'Abdullah bin \'Amr bin Al-\'as (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #12'},
  {ar:'عن عدي بن حاتم رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏ "‏اتقوا النار ولو بشق تمرة فمن لم يجد فبكلمة طيبة‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) said, "Guard yourselves against the Fire (of Hell) even if it be only with half a date-fruit (given in charity); and if you cannot afford even that, you should at least say a good word.".',enNarrator:'\'Adi bin Hatim (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #13'},
  {ar:'وعن أبي هريرة أن النبي صلى الله عليه وسلم قال‏:‏ ‏ "‏والكلمة الطيبة صدقة‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ وهو بعض حديث تقدم بطوله‏.‏',en:'The Prophet (ﷺ) said, "It is also charity to utter a good word.". It is part of a narration that has preceded in its entirety.',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #14'},
  {ar:'وعن أبي ذر رضي الله عنه قال‏:‏ قال لي رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏لا تحقرن من المعروف شيئاً، ولو أن تلقى أخاك بوجه طلق‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'Messenger of Allah (ﷺ) said, "Do not disdain a good deed, (no matter how small it may seem) even if it is your meeting with your (Muslim) brother with a cheerful face.".',enNarrator:'Abu Dharr (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #15'},
  {ar:'عن أنس رضي الله عنه أن النبى صلى الله عليه وسلم كان إذا تكلم بكلمة أعادها ثلاثاً حتى تفهم عنه، وإذا أتى على قومٍ فسلم عليهم سلم عليهم ثلاثاً‏.‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'Whenever the Prophet (ﷺ) said something, he would repeat his words thrice so that the meanings would be understood fully; and whenever he came upon a group of people, he would greet them, and he would repeat salutation thrice.  .',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #16'},
  {ar:'وعن عائشة رضي الله عنها قالت‏:‏ كان كلام رسول الله صلى الله عليه وسلم كلاماً فصلاً يفهمه كل من يسمعه‏.‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'the speech of Messenger of Allah (ﷺ) was so clear that all those who listened to it would understand it..',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #17'},
  {ar:'عن جرير بن عبد الله رضي الله عنه قال‏:‏ قال لي رسول الله صلى الله عليه وسلم في حجة الوداع‏:‏ ‏"‏استنصت الناس‏"‏  ثم قال‏:‏ لا ترجعوا بعدي كفاراً يضرب بعضكم رقاب بعض‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) asked me on the occasion of the Farewell Pilgrimage to tell the people to keep silent, then he (ﷺ) said, "Do not revert to disbelief after me, chopping the heads of one another."  .',enNarrator:'Jarir bin \'Abdullah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #18'},
  {ar:'عن أبى وائل شقيق بن سلمة قال‏:‏ كان ابن مسعود رضي الله عنه يذكرنا في كل خميس، فقال له رجل‏:‏ يا أبا عبد الرحمن، لوددت أنك ذكرتنا كل يوم، فقال‏:‏ أما إنه يمنعني من ذلك أني أكره أن أملكم وإني أتخولكم بالموعظة، كما كان رسول الله صلى الله عليه وسلم يتخولنا بها مخافة السآمة علينا‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Ibn Mas\'ud (May Allah be pleased with him) used to preach to us once every Thursday. A man said to him: "O Abu \'Abdur-Rahman, we love your talk and we wish that you preach us every day." He said: "There is nothing to prevent me from doing so, but I don\'t lest I bore you. I follow the same method in preaching to you that Messenger of Allah (ﷺ) adopted in preaching to us for fear of boredom.".',enNarrator:'Shaqiq bin Salamah reported:',ref:'Riyad as-Salihin #19'},
  {ar:'وعن أبى اليقظان عمار بن ياسر رضي الله عنهما قال‏:‏  سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏إن طول صلاة الرجل، وقصر خطبته، مئنة من فقهه، فأطيلوا الصلاة، وأقصروا الخطبة‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard Messenger of Allah (ﷺ) saying, "Prolonging Salat (prayer) and shortening the Khutbah (religious talk) indicate the religious knowledge of the person. Make your Salat long and your sermon short.".',enNarrator:'\'Ammar bin Yasir (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #20'},
  {ar:'عن عائشة رضي الله عنها قالت‏:‏ ما رأيت رسول الله صلى الله عليه وسلم  مستجمعا قط ضاحكاً حتى ترى منه لهواته، إنما كان يتبسم ‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'I have never seen Messenger of Allah (ﷺ) laughing so heartily that his uvula could be seen. He used to smile only..',enNarrator:'\'Aishah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #23'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم  يقول‏:‏ “إذا أقيمت الصلاة، فلا تأتوها وأنتم تسعون، وأتوها وأنتم تمشون، وعليكم السكينة، فما أدركتم فصلوا، وما فاتكم فأتموا” ‏(‏‏(‏متفق عليه‏)‏‏)‏ زاد مسلم في رواية له‏:‏ ‏ "‏فإن أحدكم إذا كان يعمد إلى الصلاة فهو في صلاة‏"‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "When the Iqamah are pronounced, do not come to it running, you should walk calmly with tranquillity to join the congregation. Then join in what you catch for and complete what you miss.".In Muslim it is added: Messenger of Allah (ﷺ) said, "For when one of you is walking for Salat, he is, in fact, engaged in Salat."',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #24'},
  {ar:'وعن ابن عباس رضي الله عنهما أنه دفع مع النبي صلى الله عليه وسلم  يوم عرفة فسمع النبي صلى الله عليه وسلم وراءه زجراً شديداً وضرباً وصوتاً للإبل، فأشار بسوطه إليهم وقال‏:‏ “أيها الناس عليكم بالسكينة فإن البر ليس بالإيضاع‏"‏ ‏(‏‏(‏رواه البخاري، وروى مسلم بعضه‏)‏‏)‏‏.‏',en:'I accompanied the Prophet (ﷺ) while we were returning from \'Arafat. Messenger of Allah (ﷺ) heard behind him a loud noise of beating and of driving the camels forcibly. He pointed towards it with his whip and said, "O people! Proceed calmly. No virtue lies in rushing.".',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #25'},
  {ar:'عن أبي هريرة رضي الله عنه أن النبي صلى الله عليه وسلم قال‏:‏ ‏"‏ من كان يؤمن بالله واليوم الآخر فليكرم ضيفه، ومن كان يؤمن بالله واليوم الآخر فليصل رحمه، ومن كان يؤمن بالله واليوم الآخر فليقل خيراً أو ليصمت” ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'The Prophet (ﷺ) said, "He who believes in Allah and the Last Day, let him show hospitality to his guest; and he who believes in Allah and the Last Day, let him maintain good relation with kins; and he who believes in Allah and the Last Day, let him speak good or remain silent.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #26'},
  {ar:'عن أبي إبراهيم- ويقال أبو محمد، ويقال أبو معاوية- عبد الله بن أبي أوفى رضي الله عنه أن رسول الله صلى الله عليه وسلم  بشر خديجة، رضي الله عنها، ببيت في الجنة من قصب ، لا صخب فيه ولا نصب‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) gave glad tidings to Khadijah (May Allah be pleased with her) about a palace of hollowed pearls in Jannah, free from noise and toil..',enNarrator:'\'Abdullah bin Abu Aufa (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #28'},
  {ar:'وعن عمر بن الخطاب رضي الله عنه قال‏:‏ استأذنت النبي صلى الله عليه وسلم الله عليه وسلم في العمرة، فأذن ، وقال‏:‏‏ "‏لا تنسانا يا أخي من دعائك‏"‏ فقال كلمة ما يسرني أن لي بها الدنيا‏.‏  وفي رواية قال‏:‏ “أشركنا يا أخي في دعائك” ‏(‏‏(‏رواه أبوداود، والترمذي وقال‏:‏ حديث حسن صحيح‏)‏‏)‏‏.‏',en:'I sought permission of the Prophet (ﷺ) to perform \'Umrah, and he granted me leave and said, "Brother, do not forget us in your supplications." I would not exchange these words of his for the whole world.Another narration is: He (ﷺ) said, "Include us, my brother, in your supplications.".',enNarrator:'\'Umar bin Al-Khattab (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #34'},
  {ar:'وعن سالم بن عبد الله بن عمر أن عبد الله بن عمر رضي الله عنهما كان يقول للرجل إذا أراد سفراً‏:‏ ادن مني حتى أودعك كما كان رسول الله صلى الله عليه وسلم  يودعنا، فيقول‏:‏ أستودع الله دينك، وأمانتك، وخواتيم عملك‏.‏ ‏(‏‏(‏رواه الترمذي، وقال‏:‏ حديث حسن صحيح‏)‏‏)‏‏.‏',en:'When a man was to set out on a journey, \'Abdullah bin \'Umar (May Allah be pleased with them) would say to him: "Draw near so that I may bid farewell to you as Messenger of Allah (ﷺ) used to bid farewell to us. (The Messenger of Allah (ﷺ) used to say: "\'Astaudi\'ullaha dinaka, wa amanataka, wa khawatima \'amalika\' (I entrust Allah with your Deen, your trust and your last deeds).".',enNarrator:'Salim bin \'Abdullah bin \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #35'},
  {ar:'وعن عبد الله بن يزيد الخطمي الصحبي رضي الله عنه قال‏:‏ كان رسول الله صلى الله عليه وسلم  إذا أراد أن يودع الجيش قال‏:‏ ‏ "‏أستودع الله دينكم، وأماناتكم،وخواتيم أعمالكم‏"‏‏.‏  حديث صحيح، ‏(‏‏(‏رواه أبو داود وغيره بإسناد صحيح‏)‏‏)‏‏.‏',en:'When Messenger of Allah (ﷺ) intended to bid farewell to his army he would say: "Astau-di\'ullaha dinakaum, wa amanatakum, wa khawatima \'amalikum (I entrust Allah with your Deen, your trust and your last deeds).".',enNarrator:'\'Abdullah bin Yazid Al-Khatmi (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #36'},
  {ar:'وعن أنس رضي الله عنه قال‏:‏ جاء رجل إلى النبي صلى الله عليه وسلمى الله عليه وسلم فقال يا رسول الله ، إني أريدُ سفراً، فزودني، فقال‏:‏ زودك الله التقوى‏"‏ قال‏:‏ زدني، فقال‏:‏ ‏"‏وغفر ذنبك‏"‏ ، قال‏:‏ زدني، قال‏:‏ “ويسر لك الخير حيثما كنت” ‏(‏‏(‏رواه الترمذي وقال ‏:‏ حديث حسن‏)‏‏)‏',en:'A man came to the Prophet (ﷺ) and said: "O Messenger of Allah! I intend to go on a journey, so supplicate for me." He (ﷺ) said, "May Allah grant you the provision of piety." The man said: "Please supplicate more for me." He (ﷺ) said, "May He forgive your sins!" The man repeated: "Please supplicate more for me." Messenger of Allah (ﷺ) said, "May He facilitate for you the doing of good wherever you are.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #37'},
  {ar:'عن جابر رضي الله عنه ‏:‏ كان النبي صلى الله عليه وسلم الله عليه وسلم إذا كان يوم عيد خالف الطريق‏.‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'On the occasion of the \'Eid, the Prophet (ﷺ) would proceed to the prayer place taking one route and returning from another.  .',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #39'},
  {ar:'وعن ابن عمر رضي الله عنهما أن رسول الله صلى الله عليه وسلم  كان يخرج من طريق الشجرة، ويدخل من طريق المعرس، وإذا دخل مكة دخل من الثنية العليا ويخرج من الثنية السفلى‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) used to go by way of Ash-Shajarah and return by way of Al-Mu\'arras. He would also enter Makkah through the Higher Pass and would leave it through the Lower Pass..',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #40'},
  {ar:'وعن عائشة رضي الله عنها قالت‏:‏ كان رسول الله صلى الله عليه وسلم  يعجبه التيمن في شأنه كله‏:‏ في طهوره، وترجله، وتنعله‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) liked to use his right hand in all matters: in combing his hair and wearing his shoes..',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #41'},
  {ar:'وعنها قالت‏:‏ كانت يد رسول الله صلى الله عليه وسلم ، اليمنى لطهوره وطعامه، وكان اليسرى لخلائه وما كان من أذى‏.‏ حديث صحيح، ‏(‏‏(‏رواه أبو داود وغيره بإسناد صحيح‏)‏‏)‏‏.‏',en:'Messenger of Allah was used to using his right hand for performing Wudu\' and for eating his food whereas he was used to using his left hand in his toilet and for other similar purposes.',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #42'},
  {ar:'وعن أم عطية رضي الله عنها أن النبي صلى الله عليه وسلمى الله عليه وسلم ، قال لهن في غسل ابنته زينب رضي الله عنها ‏:‏ ‏ "‏ابدأن بميامنها ومواضع الوضوء منها‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'The Prophet (ﷺ) instructed us at the time of washing the dead body of his daughter Zainab (May Allah be pleased with her) to begin with her right side, and from the parts that are washed in Wudu\'..',enNarrator:'Umm \'Atiyyah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #43'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم  قال‏:‏ “ إذا انتعل أحدكم فليبدأ باليمنى، وإذا نزع فليبدأ بالشمال‏.‏لتكن اليمنى أولهما تنعل، وآخرهما تنزع‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Messenger of Allah (ﷺ) said, "When any of you puts on his shoes, he should put on the right one first; and when he takes them off, he should begin with the left. Let the right shoe be the first to be put on and the last to be taken off.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #44'},
  {ar:'وعن حفصة رضي الله عنها أن رسول الله صلى الله عليه وسلم ، كان يجعل يمينه لطعامه وشرابه وثيابه، ويجعل يساره لما سوى ذلك‏.‏ ‏(‏‏(‏رواه أبو داود والترمذي وغيره‏)‏‏)‏‏.‏',en:'Messenger of Allah (ﷺ) used to use his right hand for eating, drinking and wearing his clothes and used to use his left hand for other purposes..',enNarrator:'Hafsah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #45'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم  قال‏:‏ “ إذا لبستم،وإذا توضأتم، فابدؤا بأيمانكم” حديث صحيح، ‏(‏‏(‏رواه أبو داود والترمذي بإسناد صحيح‏)‏‏)‏‏.‏',en:'Messenger of Allah (ﷺ) said, "When you wear your clothes or perform your Wudu\', begin with your right side.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #46'},
  {ar:'عن عمر بن أبى سلمة رضى الله عنهما قال‏:‏ قال لي رسول الله صلى الله عليه وسلم‏:‏‏ "‏سم الله وكل بيمينك، وكل مما يليك‏"‏.‏ ((متفق عليه))',en:'Messenger of Allah (ﷺ), said to me, "Mention Allah\'s Name (i.e., say Bismillah before starting eating), eat with your right hand, and eat from what is near you."  .',enNarrator:'\'Umar bin Abu Salamah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #48'},
  {ar:'وعن عائشة رضى الله عنها قالت ‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إذا أكل أحدكم فليذكر اسم الله تعالى، فإذا نسى أن يذكر اسم الله تعالى في أوله، فليقل، بسم الله أوله وآخره‏"‏‏.‏ ((رواه أبو داود والترمذي))',en:'Messenger of Allah (ﷺ) said, "When any of you wants to eat, he should mention the Name of Allah in the begining, (i.e., say Bismillah). If he forgets to do it in the beginning, he should say Bismillah awwalahu wa akhirahu (I begin with the Name of Allah at the beginning and at the end).".',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #49'},
  {ar:'وعن جابر، رضى الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏إذا دخل الرجل بيته، فذكر الله تعالى عند دخوله وعند طعامه، قال الشيطان لأصحابه‏:‏ لا مبيت لكم ولا عشاء، وإذا دخل ، فلم يذكر الله تعالى عند دخوله، قال الشيطان‏:‏ أدركتم المبيت؛ وإذا لم يذكر الله تعالى عند طعامه قال‏:‏ أدركتم المبيت والعشاء‏"‏ ‏. ((رواه مسلم))',en:'I heard Messenger of Allah (ﷺ) saying, "If a person mentions the Name of Allah upon entering his house or eating, Satan says, addressing his followers: \'You will find no where to spend the night and no dinner.\' But if he enters without mentioning the Name of Allah, Satan says (to his followers); \'You have found (a place) to spend the night in, and if he does not mention the Name of Allah at the time of eating, Satan says: \'You have found (a place) to spend the night in as well as food."\'.',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #50'},
  {ar:'وعن أمية بن مخشى الصحابي رضى الله عنه قال‏:‏ كان رسول الله صلى الله عليه وسلم جالساً ، ورجل يأكل، فلم يسم الله حتى لم يبق من طعامه إلا لقمة، فلما رفعها إلى فيه، قال‏:‏ بسم الله أوله وآخره، فضحك النبي صلى الله عليه وسلم، ثم قال‏:‏‏ "‏ما زال الشيطان يأكل معه، فلما ذكر اسم الله استقاء ما فيه بطنه‏"‏ ‏.‏ ‏‏((رواه أبو داود والنسائي))',en:'Messenger of Allah (ﷺ) was sitting while a man was eating food. That man did not mention the Name of Allah (before commencing to eat) till only a morsel of food was left. When he raised it to his mouth, he said: "Bismillah awwalahu wa akhirahu (With the Name of Allah, in the beginning and in the end)." Messenger of Allah (ﷺ) smiled at this and said, "Satan had been eating with him but when he mentioned the Name of Allah, Satan vomited all that was in his stomach.".',enNarrator:'Umaiyyah bin Makhshi (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #52'},
  {ar:'وعن عائشة رضى الله عنها قالت‏:‏ كان رسول الله صلى الله عليه وسلم يأكل طعاماً في ستة من أصحابه، فجاء أعرابى، فأكله بلقمتين‏.‏ فقال رسول الله صلى الله عليه وسلم ‏ "‏أما إنه لو سمى لكفاكم‏"‏‏.‏((رواه الترمذي))',en:'The Messenger of Allah (ﷺ) was eating with his six Companions when a desert Arab came and ate up the food in two mouthfuls. Messenger of Allah (ﷺ) said, "Had he mentioned the Name of Allah, it would have sufficed for all of you.".',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #53'},
  {ar:'وعن أبى أمامة رضى الله عنه أن النبي صلى الله عليه وسلم كان إذا رفع مائدته قال‏:‏ ‏ "‏الحمد لله حمداً كثيراً طَيِّباً مباركاً فيه، غير مكفى ولامودع، ولا مستغنى عنه ربنا‏"‏ ‏‏.‏(‏‏(‏رواه البخارى‏)‏‏)‏‏',en:'Whenever the Prophet (ﷺ) finished a meal, he would say: "Al-hamdu lillahi hamdan kathiran taiyyiban mubarakan fihi, ghaira makfiyyin wa la muwadda`in, wa la mustaghnan `anhu, Rabbuna. (All praise is due to Allah, praise which is abundant, pure, and full of blessings, which is indispensable and to which one cannot be indifferent).\'\'      .',enNarrator:'Abu Umamah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #54'},
  {ar:'وعن معاذ بن أنس رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏من أكل طعاماً فقال‏:‏ الحمد الله الذي أطعمني هذا، ورزقنيه من غير حول منى ولا قوةٍ، غفر له ما تقدم من ذنبه‏"‏ ‏‏.‏((رواه أبو داود والترمذي))',en:'Messenger of Allah (ﷺ) said, "He who has taken food and says at the end: \'Al- hamdu lillahi-lladhi at\'amani hadha, wa razaqanihi min ghairi haulin minni wa la quwwatin (All praise is due to Allah Who has given me food to eat and provided it without any endeavour on my part or any power),\' all his past sins will be forgiven." .',enNarrator:'Mu\'adh bin Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #55'},
  {ar:'وعن أبى هريرة رضى الله عنه قال‏:‏ ‏ "‏ما عاب رسول الله صلى الله عليه وسلم طعاماً قط، إن اشتهاه أكله، وإن كرهه تركه‏"‏ ‏.‏ ((متفق عليه))',en:'Messenger of Allah (ﷺ) never found fault with food. If he had inclination to eating it, he would eat; and if he disliked it, he would leave it.  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #56'},
  {ar:'وعن جابر رضى الله عنه أن النبي صلى الله عليه وسلم سأل أهله الأدم فقالوا‏:‏ ما عندنا إلا خل، فدعا به، فجعل يأكل ويقول‏:‏ ‏ "‏نعم الأدم الخل، نعم الأدم الخل‏"‏ ‏.‏‏‏((رواه مسلم))‏',en:'The Prophet (ﷺ) asked for sauce and was told that there was nothing except vinegar. He asked for it and began to eat from it saying, "How excellent is vinegar when eaten as sauce! How excellent is vinegar when eaten as Udm!".',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #57'},
  {ar:'عن أبى هريرة رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏إذا دعي أحدكم ، فليجب، فإن كان صائما فليصل، وإن كان مفطراً فليطعم‏"‏ .‏‏‏((رواه مسلم))‏',en:'The Messenger of Allah (ﷺ) said, "When any of you is invited to a meal, he should accept the invitation. If he is observing Saum (fasting), he should supplicate for the betterment of the host and if he is not fasting, he should eat."  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #58'},
  {ar:'عن أبى مسعود البدرى رضى الله عنه قال‏:‏ دعا رجل النبي صلى الله عليه وسلم لطعام صنعه له خامس خمسة، فتبعهم رجل، فلما بلغ الباب، قال النبي صلى الله عليه وسلم‏:‏ ‏ "‏إن هذا تبعنا؛ فإن شئت أن تأذن له، وإن شئت رجع‏"‏ قال‏:‏ بل آذن له يا رسول الله ‏.‏((متفق عليه))',en:'A man prepared some food especially for the Prophet (ﷺ) and invited him along with four others. But a man accompanied him. Having arrived at the door, Messenger of Allah (ﷺ) said to the host, "This person has followed us. You may allow him, if you like, and if you like he will return." He said: "O Messenger of Allah, I allow him, too."  .',enNarrator:'Abu Mas\'ud Al-Badri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #59'},
  {ar:'عن عمر بن أبى سلمة رضى الله عنهما قال‏:‏ كنت غلاماً في حجر رسول الله صلى الله عليه وسلم، وكانت يدي تطيش في الصحفة، فقال لي رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏ يا غلام سم الله تعالى، وكل بيمينك،وكل مما يليك‏"‏ .((متفق عليه))',en:'I was a boy under the care of Messenger of Allah (ﷺ), and as my hand used to wander around in the dish, he (ﷺ) said to me once, "Mention Allah\'s Name (i.e., say Bismillah), eat with your right hand, and eat from what is in front of you."  .',enNarrator:'\'Umar bin Abu Salamah (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #60'},
  {ar:'وعن سلمةَ بن الأَكْوَع أنَّ رَجُلاً أَكَلَ عِنْدَ رَسُولِ الله بِشِمَالِهِ ، فَقَالَ : « كُلْ بِيَمِينِكَ » قَالَ : لا أسْتَطِيعُ . قَالَ : « لا اسْتَطَعْتَ » ! مَا مَنَعَهُ إِلا الكِبْرُ ! فَمَا رَفَعَهَا إِلَى فِيهِ . ((رواه مسلم))',en:'A man ate with his left hand in the presence of Messenger of Allah (ﷺ), whereupon he said, "Eat with your right hand." The man said: "I cannot do that." Thereupon he (the Prophet (ﷺ)) said, "May you not be able to do that." It was vanity that prevented him from doing it and he could not raise it (the right hand) up to his mouth afterwards..',enNarrator:'Salamah bin Al-Akwa\' (May Allah be pleased with him) reported on the authority of his father:',ref:'Riyad as-Salihin #61'},
  {ar:'عن جبلة بن سحيم قال: أصابنا عام سنةٍ مع ابن الزبير، فرزقنا تمراً، وكان عبد الله بن عمر رضى الله عنهما يمر بنا ونحن نأكل، فيقول: لا تقارونوا، فإن النبى  نهى عن الإقران، ثم يقول: "إلا أن يستأذن الرجل أخاه" ((متفق عليه))',en:'We were with \'Abdullah bin Az-Zubair (May Allah be pleased with them) in a time of famine, then we were provided with dates. (Once) when we were eating, \'Abdullah bin \'Umar (May Allah be pleased with them) passed by us and said: "Do not eat two dates together, for Messenger of Allah (ﷺ) prohibited it, unless one seeks permission from his brother (partner)."  .',enNarrator:'Jabalah bin Suhaim reported:',ref:'Riyad as-Salihin #62'},
  {ar:'عن وحشى بن حرب رضى الله عنه أن أصحاب رسول الله صلى الله عليه وسلم قالوا‏:‏ يا رسول الله ، إنا نأكل ولا نشبع قال‏:‏ ‏"‏فلعلكم تفترقون‏"‏ قالوا‏:‏ نعم‏.‏ قال‏:‏ فاجتمعوا على طعامكم، واذكروا اسم الله ، يبارك لكم فيه‏"‏ ((رواه أبو داود)) ‏‏‏',en:'Some of the Companions of Messenger of Allah (ﷺ) said: "We eat but are not satisfied." He (ﷺ) said, "Perhaps you eat separately." The Companions replied in affirmative. He then said: "Eat together and mention the Name of Allah over your food. It will be blessed for you."  .',enNarrator:'Wahshi bin Harb (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #63'},
  {ar:'وعن ابن عباس رضى الله عنهما عن النبي صلى الله عليه وسلم قال‏:‏ ‏ "‏البركة تنزل وسط الطعام، فكلوا من حافتيه ولا تأكلوا من وسطه‏"‏‏‏.((رواه أبو داود والترمذي))',en:'The Prophet (ﷺ) said, "Blessing descends upon food in its middle, so eat from the sides of the vessel and do not eat from its middle."  .',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #64'},
  {ar:'عن أبى جحيفة وهب بن عبد الله رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏ لا آكل متكئاً‏"‏.‏‏‏((‏رواه البخارى‏)‏‏)‏‏',en:'Messenger of Allah (ﷺ) said, "I do not eat reclining (against a pillow)."  .',enNarrator:'Abu Juhaifah Wahb bin \'Abdullah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #66'},
  {ar:'وعن أنس رضى الله عنه قال‏:‏ رأيت رسول الله صلى الله عليه وسلم جالساً مقعياً يأكل تمراً.‏ ‏‏((رواه مسلم))‏',en:'I saw Messenger of Allah (ﷺ) eating some dates while sitting on his buttocks, with his legs raised..',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #67'},
  {ar:'عن ابن عباس رضى الله عنهما قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إذا أكل أحدكم طعاماً، فلا يمسح أصابعه حتى يلعقها أو يلعقها‏"‏‏.‏ ‏((متفق عليه))',en:'Messenger of Allah (ﷺ) said, "When one of you finishes eating, he should not wipe his fingers until he has licked them himself or has given them to someone else to lick for him."  .',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #68'},
  {ar:'وعن كعب بن مالك رضى الله عنه قال‏:‏ رأيت رسول الله صلى الله عليه وسلم يأكل بثلاث أصابع ، فإذا فرغ لعقها‏.‏‏‏((رواه مسلم))‏  ‏',en:'I saw Messenger of Allah (ﷺ) eating with three fingers (i.e., the thumb, the index finger and the middle finger) and licking them after having finished the food..',enNarrator:'Ka\'b bin Malik (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #69'},
  {ar:'وعن جابر رضى الله عنه أن رسول الله صلى الله عليه وسلم أمر بلعق الأصابع والصحفة، وقال‏:‏ ‏ "‏إنكم لا تدرون في أي طعامكم البركة‏"‏.‏‏‏((رواه مسلم))‏',en:'The Messenger of Allah (ﷺ) commanded the licking of fingers and the gleaning of the dish, saying, "You do not know in which portion the blessing lies.".',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #70'},
  {ar:'وعنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏إذا وقعت لقمة أحدكم، فليأخذها فليمط ما كان بها من أذى وليأكلها، ولا يدعها للشيطان، ولا يمسح يده بالمنديل حتى يلعق أصابعه؛ فإنه لا يدرى في أي طعامه البركة‏"‏ .‏‏((رواه مسلم))‏ ‏',en:'The Messenger of Allah (ﷺ) said, "When a morsel of any of you falls, he should pick it up and remove any of the dirt on it and then eat it, and should not leave it for Satan nor should wipe his hand with towel until he has licked his fingers, for he does not know in what portion of the food the blessing lies.".',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #71'},
  {ar:'وعنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏إن الشيطان يحضر أحدكم عند كل شئ من شأنه، حتى يحضره عند طعامه؛ فإذا سقطت لقمة أحدكم فليأخذها فليمط ما كان بها من أذى، ثم ليأكلها ولا يدعها للشيطان، فإذا فرغ فليلعق أصابعه؛ فإنه لا يدرى في أي طعامه البركة‏"‏‏‏.‏‏‏((رواه مسلم))‏',en:'The Messenger of Allah (ﷺ) said, "Satan appears at every thing done by you; he appears even at one\'s dinner. When a morsel of any of you falls, he should pick it up and remove any dirt on it, and then eat it. He should not leave it for Satan, nor should he wipe his hand with the towel until he has licked his fingers, for he does not know in what portion of the food the blessing lies.".',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #72'},
  {ar:'وعن أنس رضى الله عنه قال‏:‏ كان رسول الله صلى الله عليه وسلم إذا أكل طعاماً، لعق أصابعه الثلاث، وقال‏:‏‏"‏إذا سقطت لقمة أحدكم فليأخذها، وليمط عنها الأذى، وليأكلها،ولا يدعها للشيطان‏"‏ وأمرنا أن نسلت القصعة وقال‏:‏ ‏"‏إنكم لا تدرون في أي طعامكم البركة‏"‏ ‏.‏‏‏((رواه مسلم))‏',en:'Whenever the Messenger of Allah (ﷺ) ate food, he would lick his three fingers and say, "If anyone of you drops a morsel of food, he should remove any dirt that may have stuck on it and then eat it, and should not leave it for Satan." He (ﷺ) also commanded us that we should glean the pot, saying, "You do not know in which part of your food the blessings lies.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #73'},
  {ar:'وعن سعيد بن الحارث أنه سأل جابراً رضى الله عنه عن الوضوء مما مست النار، فقال‏:‏ لا ، قد كنا زمن النبي صلى الله عليه وسلم لا نجد مثل ذلك الطعام إلا قليلاً، فإذا نحن وجدناه، لم يكن لنا مناديل إلا أكفنا وسواعدنا وأقدامنا، ثم نصلى ولا نتوضأ‏.‏ ‏‏((‏رواه البخارى‏)‏‏)‏‏',en:'I asked Jabir (May Allah be pleased with him) whether it was obligatory to make Wudu\' for Salat (prayer) after eating cooked food. He said: "No, because in the lifetime of Messenger of Allah (ﷺ), such food was rarely available. We had no handkerchiefs, so when we ate such food we would wipe our fingers against our palms, forearms or (the sole of our) feet, and would offer Salat without fresh Wudu\' (for prayer).".',enNarrator:'Sa\'id bin Al-Harith reported:',ref:'Riyad as-Salihin #74'},
  {ar:'عن أبى هريرة رضى الله عنه قال ‏:‏ قال رسول الله  صلى الله عليه وسلم ‏:‏طعام الاثنين كافي الثلاثة، وطعام الثلاثة كافي الأربعة‏"‏.‏ ((متفق عليه))',en:'The Messenger of Allah (ﷺ) said, "The food of two persons suffices for three persons, and the food of three persons suffices for four persons."  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #75'},
  {ar:'وعن جابر رضى الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏طعام الواحد يكفى الاثنين، وطعام الاثنين يكفى الأربعة، وطعام الأربعة يكفى الثمانية‏"‏.‏‏‏((رواه مسلم))‏',en:'The Messenger of Allah (ﷺ) said, "The food of one person suffices for two, the food of two persons suffices for four persons, and the food of four persons suffices for eight persons.".',enNarrator:'Jabir bin \'Abdullah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #76'},
  {ar:'عن أنس رضى الله عنه أن رسول الله صلى الله عليه وسلم كان يتنفس في الشراب ثلاثاً‏.‏((متفق عليه))',en:'The Messenger of Allah (ﷺ) used to breathe three times in the course of a drink (he used to drink in three gulps).  .',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #77'},
  {ar:'وعن ابن عباس رضى الله عنهما قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏لا تشربوا واحداً كشرب البعير، ولكن اشربوا مثنى وثلاث، وسموا إذا أنتم شربتم،واحمدوا إذا أنتم رفعتم‏"‏‏.‏((رواه الترمذي))',en:'The Messenger of Allah (ﷺ) said, "Do not drink in one gulp like a camel, but in two or three (gulps). Mention the Name of Allah (i.e., say Bismillah) when you start drinking and praise Him (i.e., say Al-hamdu lillah) after you have finished (drinking).".',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #78'},
  {ar:'وعن أبى قتادة رضى الله عنه أن النبي صلى الله عليه وسلم نهى أن يتنفس في الإناء‏.‏‏((متفق عليه))',en:'The Prophet (ﷺ) forbade breathing into the vessel while drinking..',enNarrator:'Abu Qatadah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #79'},
  {ar:'وعن أنس رضى الله عنه أن رسول الله صلى الله عليه وسلم أتى بلبن قد شيب بماء، وعن يمينه أعرابي، وعن يساره أبو بكر رضى الله عنه ، فشرب، ثم أعطى الأعرابي وقال‏:‏ ‏ "‏الأيمن فالأيمن‏"‏.((متفق عليه))',en:'Milk mixed with water was brought to the Messenger of Allah (ﷺ). On his right side was sitting a bedouin and on his left was sitting Abu Bakr (May Allah be pleased with him). He (ﷺ) drank from it and handed the rest to the bedouin saying, "One who is on the right has preference, then again the one who is on the right.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #80'},
  {ar:'وعن سهل بن سعد رضى الله عنه أن رسول الله صلى الله عليه وسلم أتى بشراب، فشرب منه وعن يمينه غلام، وعن يساره أشياخ، فقال للغلام‏:‏ ‏ "‏أتأذن لي أن أعطى هؤلاء‏.‏‏؟‏‏"‏ فقال الغلام‏:‏ لا والله ، لا أوثر بنصيبي منك أحدا، فتله رسول الله صلى الله عليه وسلم في يده‏.‏((متفق عليه))   ‏',en:'A drink was brought to the Messenger of Allah (ﷺ) and he drank (some) from it. On his right was a boy and on his left were some elderly people. He (ﷺ) said to the boy, "Would you permit me to give rest of this drink to these on my left?" The boy said: "O Messenger of Allah, I would certainly not give preference to anyone in anything that might come to me from you." So he (ﷺ) handed over the rest of the drink to him..',enNarrator:'Sahl bin Sa\'d (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #81'},
  {ar:'عن أبى سعيد الخدرى رضى الله عنه قال ‏:‏ نهى رسول الله عن اختناث الأسقية ‏:‏ يعنى‏:‏ أن تكسر أفواهها، ويشرب منها‏.‏((متفق عليه))',en:'The Messenger of Allah (ﷺ) forbade turning the water-skin upside down and drinking directly from its mouth.  .',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #82'},
  {ar:'وعن أبى هريرة رضى الله عنه قال‏:‏ نهى رسول الله صلى الله عليه وسلم أن يشرب من في السقاء أو القربة.‏((متفق عليه))',en:'The Messenger of Allah (ﷺ) prohibited drinking directly out of the mouth of a water- skin..',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #83'},
  {ar:'وعن أم ثابت كبشة بنت ثابت أخت حسان بن ثابت رضى الله عنه وعنها قالت‏:‏ دخل عليَّ رسول الله صلى الله عليه وسلم، فشرب من فيّ قربة معلقة قائماً، فقمت إلى فيها فقطعته‏ ‏((رواه الترمذي وقال: حديث حسن صحيح)). وإنما قطعتها لتحفظ موضع فم رَسُول اللَّهِ ﷺ وتتبرك به وتصونه عن الابتذال. وهذا الحديث محمول على بيان الجواز، والحديثان السابقان لبيان الأفضل والأكمل، والله أعلم.',en:'The Messenger of Allah (ﷺ) visited me and drank some water from a hanging water-skin while he was in a standing posture. So, I stood up and cut off the mouth (of that water-skin).. An-Nawawi said that the reason why she did this was to preserve the part of the water-skin which the lips of Messenger of Allah (ﷺ) touched, gain blessings from it, and preserve it from dishonor. This narration is understood to show permissibility whereas the previous two narrations are to show what is better and closer to perfection. Allah knows best.',enNarrator:'Umm Thabit Kabshah (May Allah be pleased with her), daughter of Thabit (May Allah be pleased with him) and the sister of Hassan bin Thabit, the Prophet\'s poet) reported:',ref:'Riyad as-Salihin #84'},
  {ar:'عن أبى سعيد الخدرى رضى الله عنه أن النبي صلى الله عليه وسلم نهى عن النفخ في الشراب، فقال رجل ‏:‏ القذاة أراها في الإناء‏؟‏ فقالب‏:‏ ‏"‏أهرقها‏"‏ قال‏:‏ إني لا أروى من نفس واحد‏؟‏ قال‏:‏ ‏"‏فأبن القدح إذاً عن فيك‏"‏.‏((رواه الترمذي))',en:'The Messenger of Allah (ﷺ) prohibited us blowing in the drinking water. A man said: "O Messenger of Allah! Sometimes I see some litter floating about on the surface. What should I do then?" He (ﷺ) replied, "Pour them out." Then the man said: "My thirst is not quenched with one draught." Messenger of Allah (ﷺ) said, "Then put away the cup from your mouth (in between three gulps), and take breath."  .',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #85'},
  {ar:'وعن ابن عباس رضى الله عنهما أن النبي صلى الله عليه وسلم نهى أن يتنفس في الإناء، أو ينفخ فيه‏.‏((رواه الترمذي))',en:'The Prophet (ﷺ) prohibited us from breathing into the drinking vessel or blowing in it..',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #86'},
  {ar:'وعن ابن عباس رضى الله عنهما قال‏:‏ سقيت النبي صلى الله عليه وسلم من زمزم، فشرب وهو قائم ‏.‏((متفق عليه))',en:'I served the Messenger of Allah (ﷺ) Zamzam water to drink and he drank it while he was standing.  .',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #87'},
  {ar:'وعن النزال بن سبرة رضى الله عنه قال‏:‏ أتى علي رضى الله عنه باب الرحبة فشرب قائماً، وقال‏:‏ إني رأيت رسول الله صلى الله عليه وسلم فعل كما رأيتموني فعلت‏.‏‏‏((‏رواه البخارى‏)‏‏)‏‏',en:'\'Ali bin Abu Talib (May Allah be pleased with him) arrived at Bab Ar-Rahbah (in Kufah) and drank water in a standing posture. Then he said: "I saw the Messenger of Allah (ﷺ) doing what you have seen me doing.".',enNarrator:'An-Nazzal bin Sabrah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #88'},
  {ar:'وعن ابن عمر رضى الله عنهما قال‏:‏كنا نأكل على عهد رسول الله صلى الله عليه وسلم ونحن نمشى ، ونشرب ونحن قيام‏.‏((رواه الترمذي))',en:'During the lifetime of the Messenger of Allah (ﷺ) we would eat while walking and would drink while standing..',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #89'},
  {ar:'وعن عمرو بن شعيب عن أبيه عن جده رضى الله عنه قال‏:‏ رأيت رسول الله صلى الله عليه وسلم يشرب قائماً أو قاعداً‏.‏ ((رواه الترمذي))',en:'I saw Messenger of Allah (ﷺ) drink standing, or sitting..',enNarrator:'\'Amr bin Shu\'aib on the authority of his father and grandfather reported:',ref:'Riyad as-Salihin #90'},
  {ar:'وعن أنس رضى الله عنه عن النبي  صلى الله عليه وسلم أنه نهى أن يشرب الرجل قائماً‏.‏ قال قتادة‏:‏ فقلنا لأنس‏:‏ فالأكل‏؟‏ قال‏:‏ ذلك أشر -أو أخبث- ‏.‏ وفى رواية له أن النبي صلى الله عليه وسلم زجر عن الشرب قائما.‏‏((رواه مسلم))‏   وفى رواية له أن النبي صلى الله عليه وسلم زجر عن الشرب قائماً‏.‏',en:'The Prophet (ﷺ) forbade us from drinking while standing. Qatadah reported: "We asked him: \'What about eating?"\' He said: "That is even worse, (or may be he said) more detestable."Another narration is: The Messenger of Allah (ﷺ) reprimanded .',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #91'},
  {ar:'وعن أبى هريرة رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ لا يشربن أحد منكم قائماً، فمن نسى فليستقئ‏"‏‏‏‏. ((رواه مسلم))‏',en:'The Messenger of Allah (ﷺ) said, "None of you should drink standing; and if any one forgets, he must vomit.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #92'},
  {ar:'عن أبى قتادة رضى الله عنه عن النبي صلى الله عليه وسلم قال‏:‏ ‏ "‏ ساقي القوم آخرهم شرباً‏"‏. ((رواه الترمذي))',en:'The Messenger of Allah (ﷺ) said, "He who serves others with drinking water should be the last to drink himself."  .',enNarrator:'Abu Qatadah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #93'},
  {ar:'وعن عبد الله بن زيد رضى الله عنه قال‏:‏ أتانا النبي صلى الله عليه وسلم، فأخرجنا له ماء في نور من صفر فتوضأ‏.‏‏‏((‏رواه البخارى‏)‏‏)‏‏',en:'The Prophet (ﷺ) visited us and we brought water for him in a brass vessel for his ablution and he performed ablution..',enNarrator:'\'Abdullah bin Zaid (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #95'},
  {ar:'وعن جابر رضى الله عنه أن رسول الله صلى الله عليه وسلم دخل على رجل من الأنصار، ومعه صاحب له، فقال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إن كان عندك ماء بات هذه الليلة في سنة وإلا كرعنا‏"‏‏‏.‏‏‏((‏رواه البخارى‏)‏‏)‏‏',en:'The Messenger of Allah (ﷺ) visited the house of a man of the Ansar with one of his Companions and said to him, "If you have some water in the water-skin left over from last night, give it to us for drinking; otherwise, we shall drink from some stream directly.".',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #96'},
  {ar:'وعن حذيفة رضى الله عنه قال‏:‏ إن النبي صلى الله عليه وسلم نهانا عن الحرير والديباج والشرب في آنية الذهب والفضة، وقال‏:‏ ‏ "‏هي لهم في الدنيا، وهى لكم في الآخرة‏"‏‏.((متفق عليه))   ‏',en:'The Prophet (ﷺ) prohibited us from wearing brocade or silk and drinking out of gold or silver vessels and said, "These are meant for them (disbelievers) in this world and for you in the Hereafter.".',enNarrator:'Hudhaifah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #97'},
  {ar:'وعن أم سلمة رضى الله عنها أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏"‏الذي يشرب في آنية الفضة إنما يجرجر في بطنه نار جهنم‏"‏‏.((متفق عليه))   ‏ وفى ‏:‏ ‏"‏إن الذي يأكل أو يشرب في آنية الفضة والذهب‏"‏   وفى رواية له‏:‏ ‏"‏ من شرب في إناءٍ من ذهب أو فضة فإنما يجرجر في بطنه ناراً من جهنم‏.‏',en:'The Messenger of Allah (ﷺ) said, "He who drinks from the vessel of silver kindles the Fire (of Hell) in his belly.".A narration in Muslim is: The Messenger of Allah (ﷺ) said, "Surely, he who eats or drinks in gold and silver vessels fills his belly with Hell-fire."',enNarrator:'Umm Salamah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #98'},
  {ar:'وعن ابن عباس رضى الله عنهما أن رسول الله صلى الله عليه وسلم قال‏:‏ إلبسوا من ثيابكم البياض؛ فإنها من خير ثيابكم، وكفنوا فيها موتاكم‏"‏.‏((رواه أبو داود والترمذي))',en:'I heard the Messenger of Allah (ﷺ) saying, "Put on white clothes because they are the best; and use them for shrouding your dead.".',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #99'},
  {ar:'وعن سمرة رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏‏ "‏إلبسوا البياض؛ فإنها أطهر وأطيب، وكفنوا فيها موتاكم‏"‏.‏ ((رواه النسائي والحاكم))',en:'The Messenger of Allah (ﷺ) said, \'Wear white clothes because they are the purest and they are closest to modesty; and shroud the dead in it.".',enNarrator:'Samurah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #100'},
  {ar:'وعن البراء رضى الله عنه قال‏:‏ كان رسول الله صلى الله عليه وسلم مربوعاً، ولقد رأيته في حلةٍ حمراء ما رأيت شيئاً قط أحسن منه.((متفق عليه))   ‏‏',en:'Messenger of Allah (ﷺ) was of medium stature. I saw him wearing a red mantle. I have never seen anything more graceful than that..',enNarrator:'Bara\' (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #101'},
  {ar:'وعن أبى رمثة رفاعة التيمى رضى الله عنه قال‏:‏ رأيت رسول الله صلى الله عليه وسلم وعليه ثوبان أخضران‏.‏((رواه أبو داود والترمذي))',en:'I saw the Messenger of Allah (ﷺ) wearing two green garments..',enNarrator:'Abu Rimthah Rifa\'ah At-Taimi (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #103'},
  {ar:'وعن جابر رضى الله عنه ، أن رسول الله صلى الله عليه وسلم دخل يوم فتح مكة وعليه عمامة سوداء‏.‏‏‏((رواه مسلم))‏',en:'The Messenger of Allah (ﷺ) entered Makkah on the day of its conquest and he was wearing a black turban..',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #104'},
  {ar:'وعن أبى سعيد عمرو بن حريث رضى الله عنه قال‏:‏ كأني انظر إلى رسول الله صلى الله عليه وسلم وعليه عمامة سوداء، قد أرخى طرفيها بين كتفيه‏.‏‏‏((رواه مسلم))‏ ‏ وفى رواية له ‏:‏ أن رسول الله صلى الله عليه وسلم خطب الناس، وعليه عمامة سوداء‏.',en:'It was as if I am seeing the Messenger of Allah (ﷺ) wearing a black turban and both ends of it are falling over his shoulders..Another narration is: The Messenger of Allah (ﷺ) was delivering a Khutbah wearing a black turban.',enNarrator:'Abu Sa\'id \'Amr bin Huraith (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #105'},
  {ar:'وعن عائشة رضى الله عنها قالت‏:‏ كفن رسول الله صلى الله عليه وسلم في ثلاثة أثواب بيض سحولية من كرسف، ليس فيها قميص ولا عمامة‏.((متفق عليه))   ‏ ‏',en:'The body of Messenger of Allah (ﷺ) was shrouded in three white Yemeni cotton garments, among which was neither a gown nor a turban..',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #106'},
  {ar:'وعنها قالت‏:‏ خرج رسول الله صلى الله عليه وسلم ذات غداة، وعليه مرط مرحل من شعر أسود‏.‏‏‏((رواه مسلم))‏',en:'One morning the Messenger of Allah (ﷺ) went out wearing a black blanket made of a camel or sheep\'s black hair with patterns of camel\'s bags upon it..',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #107'},
  {ar:'عن أم سلمة رضى الله عنها قالت‏:‏ كان أحب الثياب إلى رسول الله صلى الله عليه وسلم القميص‏.‏((رواه أبو داود والترمذي))',en:'Out of all garments, the Messenger of Allah (ﷺ) liked the Qamees the best.  .  Editor\'s note: The Qamees is a modest, traditional outfit thought to resemble what is now referred to as a thawb.',enNarrator:'Umm Salamah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #109'},
  {ar:'عن أسماء بنت يزيد الأنصارية رضى الله عنها قالت‏:‏ كان كم قميص رسول الله صلى الله عليه وسلم إلى الرسغ.‏((رواه أبو داود والترمذي))',en:'The sleeves of the Messenger of Allah (ﷺ)\'s Qamees reached down to his wrists.  .',enNarrator:'Asma\' bint Yazid (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #110'},
  {ar:'وعن ابن عمر رضى الله عنهما أن النبي صلى الله عليه وسلم قال‏:‏ ‏"‏من جر ثوبه خيلاء لم ينظر الله إليه يوم القيامة‏"‏ فقال أبو بكر‏:‏ يا رسول الله إن إزاري يسترخي إلى أن أتعاهده، فقال له رسول الله صلى الله عليه وسلم‏:‏ ‏"‏إنك لست ممن يفعله خيلاء‏"‏‏.‏‏‏((‏رواه البخارى‏)‏‏)‏‏',en:'The Prophet (ﷺ) said, "Whoever allows his lower garment to drag out of vanity will find that Allah will not look at him on the Day of Resurrection." On this Abu Bakr (May Allah be pleased with him) replied: "O Messenger of Allah! My lower garment keeps sliding down though I take care to pull it and wrap it." The Messenger of Allah (ﷺ) said, "You are not of those who do it out of vanity.".',enNarrator:'Ibn \'Umar (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #111'},
  {ar:'وعن أبى هريرة رضى الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏لا ينظر الله يوم القيامة إلى من جر إزاره بطراً‏"‏.‏((متفق عليه))',en:'The Messenger of Allah (ﷺ) said, "On the Day of Resurrection, Allah will not look at him who trails his lower garment out of pride.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #112'},
  {ar:'وعنه عن النبي صلى الله عليه وسلم قال‏:‏ ‏ "‏ما أسفل من الكعبين من الإزار ففي النار‏"‏.‏‏‏((‏رواه البخارى‏)‏‏)‏‏',en:'The Prophet (ﷺ) said, "What is below the ankles of a lower garment is condemned to the Fire (Hell).".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #113'},
  {ar:'وعن أبى ذر رضى الله عنه عن النبي  صلى الله عليه وسلم قال‏:‏ ‏"‏ثلاثة لا يكلمهم الله يوم القيامة، ولا ينظر إليهم ، ولا يزكيهم، ولهم عذاب أليم‏"‏ قال‏:‏ فقرأها رسول الله صلى الله عليه وسلم ثلاث مرار‏.‏ قال أبو ذر ‏:‏ خابوا وخسروا ‍ من هم يا رسول  الله ‏؟‏ قال‏:‏ ‏"‏المسبل، والمنان، والمنفق سلعته بالحلف الكاذب‏"‏‏‏‏.‏ وفى رواية له‏:‏ ‏"‏المسبل إزاره‏"‏‏‏.((رواه مسلم))‏',en:'I heard the Prophet (ﷺ) saying, "There are three to whom Allah will neither speak on the Day of Resurrection nor will look at them nor purify them (i.e., of their sins), and they will be severely tormented." When he repeated this (statement) thrice, Abu Dharr (May Allah be pleased with him) said: "They are doomed and destroyed! (But) who are they, O Messenger of Allah (ﷺ)?" He said, "One whose lower garment trails, one who boasts of kindness shown to another; and one who promotes sale of his business by taking false oaths.".',enNarrator:'Abu Dharr (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #114'},
  {ar:'وعن ابن عمر رضى الله عنهما ، عن النبي صلى الله عليه وسلم قال‏:‏ ‏ "‏الإسبال من الإزار، والقميص، والعمامة؛ من جر شيئاً خيلاء لم ينظر الله إليه يوم القيامة‏"‏‏‏‏.‏((رواه أبو داود والنسائي))',en:'The Prophet (ﷺ) said, "On the Day of Resurrection, Allah will not look at one who trails his lower garment, Qamees or turban arrogantly.".',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #115'},
  {ar:'وعن أبى هريرة رضى الله عنه قال‏:‏ بينما رجل يصلى مسبل إزاره، قال له رسول الله صلى الله عليه وسلم‏:‏ ‏"‏اذهب فتوضأ‏"‏ فذهب فتوضأ، ثم جاء فقال ‏:‏‏"‏ اذهب فتوضأ‏"‏ فقال رجل يا رسول الله ما لك أمرته أن يتوضأ ثم سكت عنه‏؟‏ قال‏:‏ ‏"‏إنه كان يصلى وهو مسبل إزاره، وإن الله لا يقبل صلاة رجل مسبل‏"‏‏.‏((رواه أبو داود))',en:'The Messenger of Allah (ﷺ) said to a man who was performing Salah while his lower garment was trailing, "Go and perform your Wudu\' again." The man went and came back having performed it. The Messenger of Allah (ﷺ) said (again), "Go and perform your Wudu\'." Someone present said to the Messenger of Allah (ﷺ): "O Messenger of Allah! You ask him to perform his Wudu\' and then you kept silent (without saying the reason for it)." He (ﷺ) said, "He performed Salah while his lower garment was below his ankles. Allah does not accept the Salah of a man who trails his lower garment.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #117'},
  {ar:'وعن أبى سعيد الخدرى رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إزارة المسلم إلى نصف الساق، ولا حرج -أو لا جناح- فيما بينه وبين الكعبين، فما كان أسفل من الكعبين فهو في النار، ومن جر إزاره بطرا لم ينظر الله إليه‏"‏‏.((رواه أبو داود))',en:'Messenger of Allah (ﷺ) said, "The lower garment of a believer should be half way below the knees. He is guilty of no sin if they are up to the ankles. That which is below the ankles is in the Fire (of Hell). Allah will not look at one who allows his lower garment to trail out of vanity..',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #119'},
  {ar:'وعن ابن عمر رضى الله عنهما قال‏:‏ مررت على رسول الله صلى الله عليه وسلم وفى إزاري استرخاء، فقال‏:‏ ‏"‏يا عبد الله، ارفع إزارك‏"‏ فرفعت ثم قال‏:‏ ‏"‏زد‏"‏، فزدت، فما زلت أتحراها بعد‏.‏ فقال بعض القوم‏:‏ إلى أين ‏؟‏ فقال‏:‏ إلى أنصاف الساقين‏"‏‏.‏‏((رواه مسلم))‏',en:'My lower garment was trailing as I passed by the Messenger of Allah (ﷺ) so he said, "Raise your lower garment, Abdullah." I lifted it up and he told me to raise it higher. I complied with his orders and as I was still trying to find the best place (for it), one of the people asked where it should reach and he (ﷺ) replied, "Half way down the knees.".',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #120'},
  {ar:'وعن معاذ بن أنس رضى الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏ من ترك اللباس تواضعاً لله، وهو يقدر عليه، دعاه الله يوم القيامة على رؤوس الخلائق حتى يخيره من أي حلل الإيمان شاء يلبسها‏"‏.((رواه الترمذي))   ‏',en:'The Messenger of Allah (ﷺ) said, "Whoever gives up wearing elegant and expensive garments out of humbleness, when he can do so, Allah will call him on the Day of Resurrection, before all of creation, He will give him the choice to wear whichever garment of Iman he would like to wear."  .',enNarrator:'Mu`adh bin Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #122'},
  {ar:'عن عمرو بن شعيب عن أبيه عن جده رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إن الله يحب أن يرى أثر نعمته على عبده‏"‏.‏((رواه الترمذي))',en:'The Messenger of Allah (ﷺ) said, "Allah loves to see the sign of His Bounties on his slave."  .',enNarrator:'`Amr bin Shu`aib on the authority of his father and grandfather reported:',ref:'Riyad as-Salihin #123'},
  {ar:'عن عمر بن الخطاب رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏ لا تلبسوا الحرير؛ فإن من لبسه في الدنيا لم يلبسه في الآخرة‏"‏ ‏.‏((متفق عليه))',en:'The Messenger of Allah (ﷺ) said, "Do not wear silk (clothes). For whoever wears (them) in this life will be deprived of them in the Hereafter."  .',enNarrator:'`Umar bin Al-Khattab (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #124'},
  {ar:'وعنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏"‏إنما يلبس الحرير من لا خلاق له‏"‏.((متفق عليه))    ‏   وفى رواية للبخاري‏:‏ ‏"‏من لا خلاق له في الآخرة‏"‏‏',en:'I heard the Messenger of Allah (ﷺ) saying, "Silk (clothes) are worn only by he who has no share in the Hereafter.".  Another narration is: "Who has no share in the Hereafter."',enNarrator:'\'Umar bin Al-Khattab (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #125'},
  {ar:'وعن أنس رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏من لبس الحرير في الدنيا لم يلبسه في الآخرة‏"‏.((متفق عليه))   ‏',en:'The Messenger of Allah (ﷺ) said, "He who wears silk clothes in this life shall not wear them in the Hereafter.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #126'},
  {ar:'وعن على رضى الله عنه قال‏:‏ رأيت رسول الله صلى الله عليه وسلم أخذ حريراً، فجعله في يمينه، وذهباً فجعله في شماله، ثم قال‏:‏ ‏ "‏إن هذين حرام على ذكور أمتي‏"‏‏.‏((رواه أبو داود))',en:'I saw the Messenger of Allah (ﷺ) holding a piece of gold in his left hand and a silk (cloth) in his right hand. Then he said, "These two are forbidden for the males of my Ummah.".',enNarrator:'\'Ali (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #127'},
  {ar:'وعن أبى موسى الأشعرى رضى الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏حرم لباس الحرير والذهب على ذكور أمتي ،وأحل لإناثهم‏"‏.‏((رواه الترمذي))',en:'The Messenger of Allah (ﷺ) said, "The wearing of silk and gold has been made unlawful for males of my Ummah and lawful for the females.".',enNarrator:'Abu Musa Al-Ash\'ari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #128'},
  {ar:'وعن حذيفة رضى الله عنه قال‏:‏ نهانا النبي صلى الله عليه وسلم أن نشرب في آنية الذهب والفضة، وأن نأكل فيها، وعن لبس الحرير والديباج،وأن نجلس عليه‏.‏‏‏((‏رواه البخارى‏)‏‏)‏‏',en:'The Prophet (ﷺ) prohibited us from eating or drinking from gold or silver utensils and from wearing silk and brocade, or sitting on (anything made from) them..',enNarrator:'Hudhaifah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #129'},
  {ar:'عن أنس رضى الله عنه قال‏:‏ رخص رسول الله ، صلى الله عليه وسلم، للزبير وعبد الرحمن بن عوف رضى الله عنهما في لبس الحرير لحكة بهما‏.‏((متفق عليه))',en:'The Messenger of Allah (ﷺ) permitted Zubair and `Abdur-Rahman bin `Auf (May Allah be pleased with them) to wear silk because they were suffering from an itch.  .',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #130'},
  {ar:'عن معاوية رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏لا تركبوا الخز ولا النمار‏"‏‏.‏ ((رواه أبو داود))',en:'The Messenger of Allah (ﷺ) said, "Do not ride on saddles made from silk or leopard\'s skin."  .',enNarrator:'Mu`awiyah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #131'},
  {ar:'وعن أبى المليح عن أبيه ، رضى الله عنه ، أن رسول الله صلى الله عليه وسلم نهى عن جلود السباع‏.((رواه أبو داود والترمذي والنسائي)) و في رواية للترمذي: نهى عن جلود السباع أن تفترش.    ‏',en:'The Messenger of Allah (ﷺ) prohibited the use of the skins of wild animals..Another narration in At-Tirmidhi is: The Messenger of Allah (ﷺ) forbade the use of the skins of wild animals in making firash (i.e., something to sit on or lie down on, such as cushions, pillows, covers, spreads, saddles, etc.).',enNarrator:'Abul-Malih on the authority of his father reported:',ref:'Riyad as-Salihin #132'},
  {ar:'عن أبى سعيد الخدرى رضى الله عنه قال‏:‏ كان رسول الله صلى الله عليه وسلم  إذا استجد ثوباً سماه باسمه -عمامة،  أو قميصاً، أو رداء -يقول‏:‏ ‏ "‏ اللهم لك الحمد أنت كسوتنيه، أسألك خيره وخير ما صنع له، وأعوذ بك من شره وشر ما صنع له‏"‏ ‏(‏‏(‏رواه أبو داود، والترمذى وقال‏:‏حديث حسن‏)‏‏)‏‏.‏',en:'When the Messenger of Allah (ﷺ) wore a new garment, he would name it. For instance, a turban, shirt, or cloak and would supplicate: "Allahumma lakal-hamdu, Anta kasautanihi, as`aluka khairahu wa khaira ma suni`a lahu, wa a`udhu bika min sharrihi wa sharri ma suni`a lahu (O Allah, all the praise is for You that You have given it to me to put on. I ask You its goodness and the goodness of the purpose for which it was made, and I seek Your Protection from its evil and the evil of the purpose for which it was made).\'\'  .',enNarrator:'Abu Sa`id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #133'},
  {ar:'عن البراء بن عازب رضى الله عنهما قال‏:‏ كان رسول الله صلى الله عليه وسلم ِإذا أوى إلى فراشه نام على شقه الأيمن، ثم قال‏:‏ ‏ "‏ اللهم أسلمت نفسي إليك، ووجهت وجهي إليك، وفوضت أمري إليك، وألجأت ظهري إليك، رغبة ورهبة إليك، لا ملجأ ولا منجى منك إلا إليك‏.‏ آمنت بكتابك الذي أنزلت ‏.‏ ونبيك الذي أرسلت‏"‏‏.‏  ‏((رواه البخاري بهذا اللفظ في كتاب الأدب من صحيحه‏)‏‏)‏',en:'Whenever Messenger of Allah (ﷺ) went to bed, he would lie down on his right side and recite: "Allahumma aslamtu nafsi ilaika, wa wajjahtu wajhi ilaika, wa fawwadtu amri ilaika, wa \'alja\'tu zahri ilaika, raghbatan wa rahbatan ilaika, la malja\'a wa la manja illa ilaika. Amantu bikitabikal-ladhi anzalta, wa nabiyyikal-ladhi arsalta "  .',enNarrator:'Al-Bara\' bin \'Azib (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #134'},
  {ar:'وعن عائشة رضى الله عنها قالت‏:‏ كان النبي صلى الله عليه وسلم يصلى من الليل إحدى عشرا ركعة، فإذا طلع الفجر صلى ركعتين خفيفتين ، ثم اضطجع على شقه الأيمن حتى يجئ المؤذن فيؤذنه (‏‏(‏متفق عليه‏)‏‏)‏‏.‏  ‏‏',en:'The Prophet (ﷺ) used to offer eleven Rak\'ah of optional Salat (prayers) in the latter part of night. When it was about dawn, he would offer two short Rak\'ah and then would lie down on his right side till the Mu\'adhdhin (one who calls for prayer) would come to inform him that the congregation had gathered (for prayer)..',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #136'},
  {ar:'وعن حذيفة رضى الله عنه قال‏:‏كان النبي صلى الله عليه وسلم إذا أخذ مضجعه من الليل وضع يده تحت خده، ثم يقول‏:‏ ‏"‏اللهم باسمك أموت وأحيا‏"‏ وإذا استيقظ قال‏:‏ ‏"‏الحمد لله الذي أحيانا بعد ما أماتنا وإليه النشور‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏.‏',en:'Whenever the Prophet (ﷺ) lay down for sleep at night, he would place his (right) hand under his (right) cheek and supplicate: "Allahumma bismika amutu wa ahya .',enNarrator:'Hudhaifah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #137'},
  {ar:'وعن يعيش بن طخفة الغفارى رضى الله عنه قال‏:‏ قال أبى‏:‏ بينما أنا مضطجع في المسجد على بطني إذا رجل يحركني برجله فقال‏:‏ ‏ "‏إن هذه ضجعة يبغضها الله‏"‏ قال‏:‏ فنظرت ، فإذا رسول الله صلى الله عليه وسلم‏. ((رواه أبو داود بإسناد صحيح))‏.‏',en:'My father said: I was lying down on my belly in the mosque when someone shook me with his foot and said, "Lying down this way is disapproved by Allah." I looked up and saw that it was Messenger of Allah (ﷺ)..',enNarrator:'Ya\'ish bin Tikhfah Al-Ghifari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #138'},
  {ar:'وعن أبى هريرة رضى الله عنه ، عن رسول الله صلى الله عليه وسلم قال‏:‏ ‏"‏ من قعد مقعداً لم يذكر الله تعالى فيه،كانت عليه من الله تعالى ترة، ومن اضطجع مضجعاً لا يذكر الله تعالى فيه، كانت عليه من الله ترة‏"‏ ((رواه أبو داود بإسناد حسن)).‏  "الترة" بكسر التاء المثناة من فوق، وهي: النقص، وقيل: التبعة.',en:'Messenger of Allah (ﷺ) said, "Whoever sits in a place where he does not remember Allah (SWT), he will suffer loss and incur displeasure of Allah; and whoever lies down (to sleep) in a place where he does not remember Allah, he will suffer sorrow and incur displeasure of Allah.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #139'},
  {ar:'عن عبد الله بن زيد رضى الله عنه أنه رأى رسول الله صلى الله عليه وسلم مستلقياً في المسجد، واضعاً إحدى رجليه على الأخرى‏. (‏‏(‏متفق عليه‏)‏‏)‏‏‏.',en:'I saw Messenger of Allah (ﷺ) lying down on his back in the mosque, placing one leg on the other.  .',enNarrator:'\'Abdullah bin Zaid (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #140'},
  {ar:'وعن جابر بن سمرة رضى الله عنه قال‏:‏ كان النبي صلى الله عليه وسلم إذا صلى الفجر تربع في مجلسه حتى تطلع الشمس حسناء‏.‏ حديث صحيح، رواه أبو داود وغيره بأسانيد صحيحة‏.‏',en:'After the Fajr (dawn) prayer the Prophet (ﷺ) used to sit crossed legged in the same place in which he had prayed till the sun shone brightly..',enNarrator:'Jabir bin Samurah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #141'},
  {ar:'وعن ابن عمر رضى الله عنهما قال‏:‏ رأيت رسول الله صلى الله عليه وسلم بفناء الكعبة محتبياً بيديه هكذا‏.‏ ووصف بيديه الاحتباء، وهو القرفصاء‏.‏ ‏‏(‏‏(‏رواه البخاري‏)‏‏)‏.‏',en:'I saw Messenger of Allah (ﷺ) sitting in the compound of the Holy Ka\'bah, with the thighs against the stomach and arms around his legs..',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #142'},
  {ar:'وعن قيلة بنت مخرمة رضى الله عنها قالت‏:‏ رأيت النبي صلى الله عليه وسلم وهو قاعد القرفصاء، فلما رأيت رسول الله صلى الله عليه وسلم المتخشع في الجلسة أرعدت من الفرق‏.‏ ((رواه أبو داود والترمذي))‏.‏',en:'I saw the Prophet (ﷺ) seated with his arms enfolding his legs; and when I saw him in such a state of humble guise I trembled with fear due to the awe (he showed in that posture)..',enNarrator:'Qailah bint Makhramah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #143'},
  {ar:'وعن الشريد بن سويد رضى الله عنه قال‏:‏ مر بي رسول الله صلى الله عليه وسلم وأنا جالس هكذا، وقد وضعت يدي اليسرى خلف ظهري، واتكأت على إلية يدي فقال‏:‏ ‏ "‏أتقعد قعدة المغضوب عليهم‏؟‏‏!‏‏"‏ ((رواه أبو داود بإسناد صحيح)).‏',en:'Messenger of Allah (ﷺ) passed by me when I was sitting with my left hand behind my back and leaning on my palm. On seeing me in this posture he said, "Do you sit like those upon whom the Wrath of Allah has descended?".',enNarrator:'Ash-Sharid bin Suwaid (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #144'},
  {ar:'عن ابن عمر رضى الله عنهما قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏لا يقمن أحدكم من مجلسه ثم يجلس فيه، ولكن توسعوا وتفسحوا‏"‏ وكان ابن عمر إذا قام له رجل من مجلسه لم يجلس فيه‏.‏ (‏‏(‏متفق عليه‏)‏‏)‏.',en:'Messenger of Allah (ﷺ) said, "Do not ask someone to give up his seat in order to take it, but make accommodation wide and sit at ease." It was Ibn \'Umar\'s habit that if a person left his seat for him, he would not take it.  .',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #145'},
  {ar:'وعن أبى هريرة رضى الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏إذا قام أحدكم من مجلس، ثم رجع إليه، فهو أحق به‏"‏. ((رواه مسلم)).',en:'Messenger of Allah (ﷺ) said, "If someone leaves his seat (for one reason or another) and returns to it, he is better entitled to it.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #146'},
  {ar:'وعن جابر بن سمرة رضى الله عنهما قال‏:‏ كنا إذا أتينا النبي صلى الله عليه وسلم جلس أحدنا حيث ينتهي‏.‏ ((رواه أبو داود والترمذي، وقال:  "حديث حسن")). ‏',en:'Whenever we came to the gathering of the Prophet, we would sit down at the end (of the assembly)..',enNarrator:'Jabir bin Samurah (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #147'},
  {ar:'وعن أبى عبد الله سلمان الفارسي رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏لا يغتسل رجل يوم الجمعة، ويتطهر ما استطاع من طهر، ويدهن من دهنه، أو يمس من طيب بيته، ثم يخرج فلا يفرق بين اثنين، ثم يصلى ما كتب له، ثم ينصت إذا تكلم الإمام، إلا غفر له ما بينه وبين الجمعة الأخرى‏"‏ ((رواه البخاري)).‏',en:'Messenger of Allah (ﷺ) said, "If a man takes a bath on Friday, purifies himself thoroughly, uses oil and perfume which is available in the house, sets forth for the mosque, does not (forcibly) sit between two persons, offers the prayer that is prescribed for him and listens to the Imam silently, his sins between this Friday and the previous Friday will be forgiven.".',enNarrator:'Salman Al-Farisi (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #148'},
  {ar:'وعن عمرو بن شعيب عن أبيه عن جده رضى الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏"‏لا يحل لرجل أن يفرق بين اثنين إلا بإذنهما‏"‏ رواه أبو داود والترمذي وقال "حديث حسن"‏‏.‏  ‏‏وفى رواية لأبى داود‏:‏ ‏"‏لا يجلس بين رجلين إلا بإذنهما‏"‏‏‏‏.‏',en:'Messenger of Allah (ﷺ) said, "It is not permissible for a man to separate between two . And in a version narrated by Abu Dawud "He should not sit between two men without their permission."',enNarrator:'\'Amr bin Shu\'aib on the authority of his father and grandfather reported:',ref:'Riyad as-Salihin #149'},
  {ar:'وعن حذيفة بن اليمان رضى الله عنه أن رسول الله صلى الله عليه وسلم لعن من جلس وسط الحلقة‏‏.‏ ‏‏رواه أبو داود بإسناد صحيح. وروى الترمذى عن أبى مجلز‏:‏ أن رجلا قعد وسط الحلقة، فقال حذيفة‏:‏ ملعون على لسان محمد صلى الله عليه وسلم -من جلس وسط الحلقة‏. قال الترمذى:  "حديث حسن صحيح".‏',en:'The Messenger of Allah curses the one who sits in the middle of people\'s circle.. A man sat in the middle of a circle so Hudhaifah (May Allah be pleased with him) said: Cursed upon the tongue of Muhammad (ﷺ) or . .',enNarrator:'Hudhaifah bin Al-Yaman (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #150'},
  {ar:'وعن أبى سعيد الخدرى رضى الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏خير المجالس أوسعها‏"‏‏.‏ ((رواه أبو داود بإسناد صحيح على شرط البخاري.‏))',en:'I heard Messenger of Allah (ﷺ) saying "The best assemblies are those in which people make room for one another.".',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #151'},
  {ar:'وعن أبى هريرة رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏ "‏من جلس في مجلس، فكثر فيه لغطه فقال قبل أن يقوم من مجلسه ذلك‏:‏ سبحانك اللهم وبحمدك، أشهد أن لا إله إلا أنت، أستغفرك وأتوب إليك، إلا غفر له ما كان في مجلسه ذلك‏"‏ ((‏‏رَوَاهُ التِّرمِذِيُّ وَقَالَ حَدِيثٌ حَسَنٌ صحيح)).‏',en:'Messenger of Allah (ﷺ) said, "Whoever sits in a gathering and indulges in useless talk and before getting up supplicates: \'Subhanaka Allahumma wa bihamdika, ash-hadu an la ilaha illa Anta, astaghfiruka wa atubu ilaika (O Allah, You are free from every imperfection; praise be to You. I testify that there is no true god except You; I ask Your Pardon and turn to You in repentance),\' he will be forgiven for (the sins he may have intentionally or unintentionally committed) in that assembly.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #152'},
  {ar:'وعن أبي هريرة رَضِيَ اللَّهُ عَنهُ قال، قال رَسُول اللَّهِ ﷺ:  "ما من قوم يقومون من مجلس ولا يذكرون اللَّه تعالى فيه إلا قاموا عن مثل جيفة حمار وكان لهم حسرة" ((رَوَاهُ أبُو دَاوُدَ بإسناد صحيح)).',en:'Messenger of Allah (ﷺ) said, "Those people who leave a gathering in which they have not remembered Allah, will conclude it as if it has foul odour similar to that of a rotten carcass of a donkey. And it will be a cause of grief to them.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #155'},
  {ar:'وعنه عن النبي صلى الله عليه وسلم قال‏:‏ ‏"‏ما جلس قوم مجلساً لم يذكروا الله تعالى فيه، ولم يصلوا على نبيهم فيه، إلا كان عليهم ترة؛ فإن شاء عذبهم، وإن شاء غفر لهم‏"‏ ((رَوَاهُ التِّرمِذِيُّ وَقَالَ: "حَدِيثٌ حَسَنٌ"))‏.‏',en:'The Prophet (ﷺ) said, "Whenever a group of people sit in a gathering in which they do not remember Allah the Exalted, nor supplicate to elevate the rank of their Prophet, such a gathering will be a cause of grief to them. If Allah wills, He will punish them, and if He wills He will forgive them.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #156'},
  {ar:'وعنه عن رسول الله صلى الله عليه وسلم قال‏:‏ ‏"‏من قعد مقعداً لم يذكر الله تعالى فيه كانت عليه من الله ترة، ومن اضطجع مضجعاً لم يذكر الله فيه كانت عليه من الله ترة‏"‏ ((رَوَاهُ أبُو دَاوُدَ))‏‏‏.‏  ‏وقد سبق قريباً، وشرحنا "‏الترة‏"‏ فيه‏.',en:'Messenger of Allah (ﷺ) said, "If anyone sits in a gathering where he does not remember Allah, he will bring grief upon himself (on the Day of Resurrection), and he who lies down in a place where he does not remember Allah, will bring grief upon himself (on the Day of Resurrection).".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #157'},
  {ar:'وعن أبى هريرة رضى الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏"‏لم يبق من النبوة إلا المبشرات‏"‏ قالوا‏:‏ وما المبشرات‏؟‏ قال‏:‏ ‏"‏الرؤيا الصالحة‏"‏ (( رَوَاهُ البُخَارِيُّ))‏.‏',en:'Messenger of Allah (ﷺ) said, "All that is left from Prophethood is the glad tidings." He was asked what the glad tidings were, and he said, "The good dream.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #158'},
  {ar:'وعنه أن النبي صلى الله عليه وسلم قال‏:‏ ‏"‏إذا اقترب الزمان لم تكد رؤيا المؤمن تكذب، ورؤيا المؤمن جزء من ستة وأربعين جزءاً من النبوة‏"‏ ((مُتَّفَقٌ عَلَيهِ))‏.‏ ‏ ‏وفى رواية‏:‏ ‏"‏أصدقكم رؤيا أصدقكم حديثاً‏"‏‏.‏',en:'The Prophet (ﷺ) said, "When the time draws near (i.e., near the end of the world), the dream of a believer can hardly be false; and the dream of a believer represents one part from forty-six parts of Prophethood.".One narration says: Messenger of Allah (ﷺ) said, "The most truthful of you in their speech are those who see the truest visions."',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #159'},
  {ar:'وعنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏من رآني في المنام فسيراني في اليقظة -أو كأنما رآني في اليقظة- لا يتمثل الشيطان بي‏"‏ ((مُتَّفَقٌ عَلَيهِ)).‏',en:'Messenger of Allah (ﷺ) said, "He who sees me in his dream will see me in his wakefulness (or he (ﷺ) may have said it is as though he has seen me in a state of wakefulness), for Satan does not appear in my form.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #160'},
  {ar:'وعن أبى سعيد الخدرى رضى الله عنه انه سمع النبي صلى الله عليه وسلم، يقول‏:‏ ‏ "‏إذا رأى أحدكم رؤيا يحبها، فإنما هي من الله تعالى، فليحمد الله عليها، وليحدث بها -وفى رواية، فلا يحدث بها إلا من يحب- وإذا رأى غير ذلك مما يكره، فإنما هي من الشيطان، فليستعذ من شرها، ولا يذكرها لأحد، فإنها لا تضره‏"‏ (( مُتَّفَقٌ عَلَيهِ)).',en:'I heard the Prophet (ﷺ) saying, "When one of you sees a dream that he likes, then it is from Allah. He should praise Allah for it and relate it to (others)."Another narration adds: Messenger of Allah(ﷺ) said, "He should not report it except to those whom he loves. And if he sees one which he dislikes, then it is from the Satan. He should seek refuge in Allah against its evil and should not mention it to anyone. Then it will not harm him.".',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #161'},
  {ar:'وعن أبى قتادة رضى الله عنه قال‏:‏ قال النبي صلى الله عليه وسلم‏:‏ ‏ "‏الرؤيا الصالحة -وفى رواية‏:‏ الرؤيا الحسنة- من الله، والحلم من الشيطان، فمن رأى شيئاً يكره فلينفث عن شماله ثلاثاً، وليتعوذ من الشيطان فإنها لا تضره‏"‏ (( مُتَّفَقٌ عَلَيهِ)). ‏النفث‏ ‏ نفخ لطيف لا ريق معه‏.‏',en:'The Prophet (ﷺ) said, "A good vision (dream) is from Allah and a bad dream is from the Satan. He who sees something in a dream that he dislikes, should blow thrice on his left, must seek Allah\'s Refuge from the evil of the Satan (i.e., by saying: A\'udhu billahi minash-Shaitanir-Rajim). Then it will not harm him.".',enNarrator:'Abu Qatadah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #162'},
  {ar:'وعن جابر رضى الله عنه عن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏إذا رأى أحدكم الرؤيا يكرهها، فليبصق عن يساره ثلاثاً، وليستعذ بالله من الشيطان ثلاثاً، وليتحول عن جنبه الذي كان عليه‏"‏ ((رَوَاهُ مُسلِمٌ)).',en:'Messenger of Allah (ﷺ) said, "When one of you sees a bad dream let him blow three times on his left, seek refuge in Allah from the Satan three times (i.e., by saying: A\'udhu billahi minash-Shaitanir-Rajim) and change the side on which he was lying.".',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #163'},
  {ar:'وعن أبى الأسقع واثلة بن الأسقع رضى الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إن من أعظم الفرى أن يدعى الرجل إلى غير أبيه، أو يرى عينيه ما لم تر، أو يقول على رسول الله صلى الله عليه وسلم ما لم يقل‏"‏ ‏((رَوَاهُ البُخَارِيُّ)).',en:'Messenger of Allah (ﷺ) said, "Of the worst lies are: to claim a false father, or to pretend to have seen what one has not seen (tell a false dream), or to attribute to the Messenger of Allah (ﷺ) what he has not said.".',enNarrator:'Wathilah bin Al-Asqa\' (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #164'},
  {ar:'وعن عبد الله بن عمرو بن العاص رضي الله عنهما أن رجلا سأل رسول الله صلى الله عليه وسلم‏:‏ أي الإسلام خير‏؟‏ قال‏:‏ ‏ "‏تطعم الطعام، وتقرأ السلام على من عرفت ومن لم تعرف‏"‏‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'A man asked the Messenger of Allah (ﷺ): "Which act in Islam is the best?" He (ﷺ) replied, "To give food, and to greet everyone, whether you know or you do not.".',enNarrator:'Abdullah bin \'Amr bin Al-\'as (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #165'},
  {ar:'وعن أبي هريرة رضي الله عنه عن النبي صلى الله عليه وسلم قال‏:‏ لما خلق الله تعالى آدم عليه السلام قال‏:‏ اذهب فسلم على أولئك -نفر من الملائكة جلوس- فاستمع ما يحيونك، فإنه تحيتك وتحية ذريتك‏.‏ فقال‏:‏ السلام عليكم فقالوا‏:‏ السلام عليك ورحمة الله، فزادوه‏:‏ ورحمة الله‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "When Allah created Adam (ﷺ), He said to him: \'Go and greet that company of angels who are sitting there - and then listen to what they are going to say in reply to your greetings because that will be your greeting and your off-spring\'s.\' Adam (ﷺ) said to the angels: \'As-Salamu \'Alaikum (May peace be upon you).\' They replied: \'As-Salamu \'Alaikum wa Rahmatullah (May peace be upon you and the Mercy of Allah).\' Thus adding in reply to him: \'wa Rahmatullah (and the Mercy of Allah)\' to his greeting.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #166'},
  {ar:'وعن أبي عمارة البراء بن عازب رضي الله عنهما قال‏:‏ أمرنا رسول الله صلى الله عليه وسلم بسبع‏:‏ بعيادة المريض، واتباع الجنائز، وتشميت العاطس، ونصر الضعيف، وعون المظلوم، وإفشاء السلام وإبرار المقسم‏.‏ ‏(‏‏(‏متفق عليه هذا لفظ إحدى روايات البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) commanded us to do seven things: to visit the sick, to follow the funeral (of a dead believer), to invoke the Mercy of Allah upon one who sneezes (i.e., by saying to him: Yarhamuk- Allah), to support the weak, to help the oppressed, to promote the greeting of \'As-Salamu \'Alaikum\', and to help those who swear to do something to keep their oaths..',enNarrator:'Al-Bara\' bin \'Azib (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #167'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏لا تدخلوا الجنة حتى تؤمنوا ولا تؤمنوا حتى تحابوا أولا أدلكم على شيء إذا فعلتموه تحاببتم‏؟‏ أفشوا السلام بينكم‏"‏ ‏(‏‏(‏رواه مسلم ‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "By Him in Whose Hand is my life! You will not enter Jannah until you believe, and you will not believe until you love one another. Shall I inform you of something which, if you do, you will love one another? Promote greetings amongst yourselves.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #168'},
  {ar:'وعن أبي يوسف عبد الله بن سلام رضي الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏يا أيها الناس أفشوا السلام، وأطعموا الطعام، وصلوا الأرحام وصلوا والناس نيام، تدخلوا الجنة بسلام‏"‏ ‏(‏‏(‏رواه الترمذي وقال حديث حسن صحيح‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "O people, exchange greetings of peace (i.e., say: As-Salamu \'Alaikum to one another), feed people, strengthen the ties of kinship, and be in prayer when others are asleep, you will enter Jannah in peace.".',enNarrator:'\'Abdullah bin Salam (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #169'},
  {ar:'وعن عائشة رضي الله عنه قالت‏:‏ قال لي رسول الله صلى الله عليه وسلم‏:‏ “هذا جبريل يقرأ عليك السلام‏"‏ قالت‏:‏ قلت‏:‏ ‏"‏وعليه السلام ورحمة الله وبركاته‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ وهكذا وقع في بعض روايات الصحيحين‏:‏ "وبركاته" وفي بعضها بحذفها وزيادة الثقة مقبولة',en:'The Messenger of Allah (ﷺ) said to me, "This is Jibril (Gabriel) who is conveying you greetings of peace." I responded: "Wa \'Alaihis-Salamu wa Rahmatullahi wa Barakatuhu (May peace be upon him and the Mercy of Allah and His Blessings).".',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #172'},
  {ar:'وعن أنس رضي الله عنه أن النبي صلى الله عليه وسلم، كان إذا تكلم بكلمة أعادها ثلاثًا حتى تفهم عنه، وإذا أتى على قوم فسلم عليهم سلم عليهم ثلاثًا‏.‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏ وهذا محمول على ما إذا كان الجمع كثيرًا‏.‏',en:'Anas (May Allah be pleased with him) reported the Prophet (ﷺ) used to repeat his words thrice so that the meaning thereof would be fully understood, and whenever he came upon a gathering of people, he would greet them. He would repeat Salam thrice..',enNarrator:'',ref:'Riyad as-Salihin #173'},
  {ar:'وعن المقداد رضي الله عنه في حديثه الطويل قال‏:‏ كنا نرفع للنبي صلى الله عليه وسلم نصيبه من اللبن، فيجيء من الليل، فيسلم تسليمًا لا يوقظ نائمًا، ويسمع اليقظان، فجاء النبي صلى الله عليه وسلم فسلم كما كان يُسلم‏.‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'We used to reserve for the Prophet (ﷺ) his share of the milk, and he would come at night and offer greetings in such a manner as did not disturb those asleep and was heard only by those who were awake. In fact, the Prophet (ﷺ) came and offered greetings as usual..',enNarrator:'Al-Miqdad (May Allah be pleased with him) reported in a long Hadith:',ref:'Riyad as-Salihin #174'},
  {ar:'وعن أسماء بنت يزيد رضي الله عنه عنها أن رسول الله صلى الله عليه وسلم، مر في المسجد يومًا، وعصبة من النساء قعود، فألوى بيده بالتسليم‏.‏ ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏',en:'The Messenger of Allah (ﷺ) passed through the mosque one day and there was a group of women (about ten of them) sitting in the mosque. He raised his hand to offer greetings..',enNarrator:'Asma\' bint Yazid (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #175'},
  {ar:'وعن أبي أمامة رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إن أولى الناس بالله من بدأهم بالسلام‏"‏ ‏(‏‏(‏رواه أبو داود بإسناد جيد، ورواه الترمذي بنحوه وقال‏:‏ حديث حسن، وقد ذكر بعده‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said: Those who are nearest to Allah are they who are first to give a salutation.   And At- Tirmidhi narrated its meaning and classified it as Hasan.',enNarrator:'Narrated Abu Umamah:',ref:'Riyad as-Salihin #176'},
  {ar:'وعن أبي جري الهجيمي رضي الله عنه قال‏:‏ أتيت رسول الله صلى الله عليه وسلم فقلت‏:‏ عليك السلام يا رسول الله قال‏:‏ ‏ "‏لا تقل عليك السلام؛ فإن عليك السلام تحية الموتى‏"‏‏.‏  ‏(‏‏(‏رواه أبو داود، والترمذي وقال‏:‏ حديث حسن صحيح‏.‏ وقد سبق بطوله‏)‏‏)‏‏.‏',en:'I saw the Messenger of Allah (ﷺ) and said: "Alaikas-Salamu ya Rasulallah! (Upon you be peace, O Messenger of Allah)!" He said, "Do not say: \'Alaikas-Salamu (Upon you be peace).\' This is the Salam to the dead.".',enNarrator:'Abu Juraiy Al-Hujaimi (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #177'},
  {ar:'عن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏"‏يسلم الراكب على الماشي، والماشي على القاعد، والقليل على الكثير” ‏(‏‏(‏متفق عليه‏)‏‏)‏   وفي رواية للبخاري‏:‏ ‏"‏والصغير على الكبير‏"‏',en:'The Messenger of Allah (ﷺ) said, \'A rider should greet a pedestrian; a pedestrian should greet one who is sitting; and a small group should greet a large group (of people).\'\'  .  The narration in Al-Bukhari adds: The Messenger of Allah (ﷺ) said, "The young should greet the elderly.\'\'',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #178'},
  {ar:'وعن أبي أمامة صُدي بن عجلان الباهلي رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ “إن أولى الناس بالله من بدأهم بالسلام‏"‏ ‏(‏‏(‏رواه أبو داود بإسناد جيد‏)‏‏)‏‏.‏  ورواه الترمذي عن أبي أمامة رضي الله عنه‏:‏ قيل‏:‏ يا رسول الله، الرجلان يلتقيان، أيهما يبدأ بالسلام‏؟‏ قال‏:‏ ‏"‏أولاهما بالله تعالى‏"‏ قال الترمذي ‏:‏ حديث حسن‏.‏',en:'The Messenger of Allah (ﷺ) said, "The person nearest to Allah is one who is the first to offer greeting."  .  The narration in At-Tirmidhi is: The Messenger of Allah (ﷺ) was asked: "O Messenger of Allah! When two persons meet, who should greet the other first?\'\' The Messenger of Allah (ﷺ) said, "The person nearest to Allah (i.e., one who is more obedient and therefore closer to Allah will say: As-Salam first)."',enNarrator:'Abu Umamah Sudaiy bin `Ajlan Al-Bahili (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #179'},
  {ar:'عن أبي هريرة رضي الله عنه في حديث المسيء صلاته أنه جاء فصلى، ثم جاء النبي صلى الله عليه وسلم، فسلم عليه، فرد عليه السلام، فقال‏:‏ ‏ "‏ارجع فصلِ، فإنك لم تصلِ‏"‏ فرجع فصلى، ثم جاء فسلم على النبي صلى الله عليه وسلم، حتى فعل ذلك ثلاث مرات” ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'He came to the Prophet (ﷺ) and greeted him. The Prophet (ﷺ) responded to the greeting and said, "Go back and repeat your Salat because you have not performed the Salat (properly).\'\' He again performed Salat as he had prayed before and came to the Prophet (ﷺ) and greeted him. The Prophet (ﷺ) responded to the greetings (and repeated his words to him). This act of repeating (the Salat and the Salam) was done thrice.  .',enNarrator:'Abu Hurairah (May Allah be pleased with him)reported in the Hadith concerning the person who was at fault in performing his Salat (prayer):',ref:'Riyad as-Salihin #180'},
  {ar:'وعنه عن رسول الله صلى الله عليه وسلم، قال‏:‏ ‏ "‏إذا لقي أحدكم أخاه، فليسلم عليه، فإن حالت بينهما شجرة، أو جدار، أو حجر، ثم لقيه، فليسلم عليه‏"‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When one of you meets a brother (in Faith) he should greet him. Then if a tree or a wall or a stone intervenes between them and then he meets him again, he should greet him.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #181'},
  {ar:'وعن أنس رضي الله عنه قال‏:‏ قال لي رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏يا بُني، إذا دخلت على أهلك، فسلم، يكن بركة عليك، وعلى أهل بيتك‏"‏ ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن صحيح‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said to me, "Dear son, when you enter your house, say As- Salamu \'Alaikum to your family, for it will be a blessing both to you and to your family.".',enNarrator:'Anas bin Malik (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #182'},
  {ar:'عن أنس رضي الله عنه أنه مر على صبيان، فسلم عليهم، وقال‏:‏ كان رسول الله صلى الله عليه وسلم يفعله” ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'"Messenger of Allah (ﷺ) used to do the same."  .',enNarrator:'Anas (May Allah be pleased with him) reported that he passed by some children and greeted them. Then he said:',ref:'Riyad as-Salihin #183'},
  {ar:'عن سهل بن سعد رضي الله عنه قال‏:‏ كانت فينا امرأة -وفي رواية‏:‏ كانت لنا عجوز- تأخذ من أصول السلق فتطرحه في القدر، وتكركر حبات من شعير، فإذا صلينا الجمعة، وانصرفنا، نُسلم عليها، فتقدمه إلينا‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'There was a woman (in another narration; an old woman) among us who would put beet root in a pot and add to it some ground barley. She used to cook them together. On returning from the Friday prayer, we would greet her and she would offer it to us.  .',enNarrator:'Sahl bin Sa`d (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #184'},
  {ar:'وعن أم هانئ فاختة بنت أبي طالب رضي الله عنه قالت‏:‏ أتيت النبي صلى الله عليه وسلم يوم الفتح وهو يغتسل، وفاطمة تستره بثوب، فسلمت، وذكرت الحديث” ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I went to the Prophet (ﷺ) on the day of the conquest of Makkah. He was taking a bath and Fatimah was screening him with a cloth. I greeted him. And she mentioned the rest of the Hadith.  .',enNarrator:'Umm Hani (May Allah be pleased with her), the daughter of Abu Talib reported:',ref:'Riyad as-Salihin #185'},
  {ar:'وعن أسماء بنت يزيد رضي الله عنه قالت‏:‏ مر علينا النبي صلى الله عليه وسلم في نسوة فسلم علينا‏.‏  ‏(‏‏(‏رواه أبو داود، والترمذي وقال‏:‏ حديث حسن، وهذا لفظ أبي داود)) ولفظ الترمذي‏:‏ أن رسول الله صلى الله عليه وسلم مر في المسجد يومًا، وعصبة من النساء قعود، فألوى بيده بالتسليم‏‏‏.‏',en:'The Prophet (ﷺ) passed by us when we were with a party of women, and he greeted us with salam.. This is the wording of Abu Dawud.  In  At-Tirmidhi: that the Messenger of Allah (ﷺ) passed through the Masjid one day, and a group of women were sitting, so he motioned his hand with the salam.',enNarrator:'Asma bint Yazid (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #186'},
  {ar:'عن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏ لا تبدءوا اليهود ولا النصارى بالسلام، فإذا لقيتم أحدهم في طريق فاضطروه إلى أضيقه‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Do not greet the Jews and the Christians before they greet you; and when you meet any one of them on the road, force him to go to the narrowest part of it."  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #187'},
  {ar:'وعن أنس رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏"‏إذا سلم عليكم أهل الكتاب فقولوا‏:‏ وعليكم” ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'Messenger of Allah (ﷺ) said, "When the people of the Book greet you, respond with: \'Wa \'alaikum\' (And upon you)"..',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #188'},
  {ar:'وعن أسامة رضي الله عنه أن النبي صلى الله عليه وسلم مر على مجلس فيه أخلاط من المسلمين والمشركين -عبدة الأوثان واليهود- فسلم عليهم النبي صلى الله عليه وسلم‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) passed by a mixed company of people which included Muslims, polytheists and Jews, and he gave them the greeting (i.e., saying As- Salamu \'Alaikum)..',enNarrator:'Usamah bin Zaid (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #189'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏"‏إذا انتهى أحدكم إلى المجلس فليسلم، فإذا أراد أن يقوم فليسلم، فليست الأولى بأحق من الآخرة‏"‏ ‏(‏‏(‏رواه أبو داود، والترمذي وقال‏:‏ حديث حسن‏"‏‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When one of you arrives in a gathering, he should offer Salam to those who are already there, and he should also do so when he intends to depart. The first act of greeting is not more meritorious than the last.\'\'  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #190'},
  {ar:'وعن أبي موسي الأشعري رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ “ الاستئذان ثلاث، فإن أذن لك وإلا فارجع‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'The Messenger of Allah (ﷺ) said, "Permission is to be sought thrice. If permission is granted, you may enter; otherwise, go back.".',enNarrator:'Abu Musa Al-Ash\'ari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #191'},
  {ar:'وعن سهل بن سعد قال‏:‏ قال رسول الله صلى  الله عليه وسلم  ‏:‏ ‏ "‏إنما جعل الاستئذان من أجل البصر‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Seeking permission to enter (somebody\'s house) has been prescribed in order to restrain the eyes (from looking at something we are not supposed to look at).".',enNarrator:'Sahl bin Sa\'d (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #192'},
  {ar:'وعن ربعي بن حراش قال‏:‏ حدثنا رجل من بني عامر استأذن علي النبي صلى الله عليه وسلم  وهو في بيت، فقال‏:‏ أألج‏؟‏ فقال رسول الله صلى  الله عليه وسلم  لخادمه‏:‏ ‏"‏أخرج إلي هذا وعلمه الاستئذان، فقل له‏:‏ قل‏:‏ السلام عليكم، أأدخل‏؟‏” فسمعه الرجل فقال‏:‏ السلام عليكم، أأدخل‏؟‏ فأذن له النبي صلى الله عليه وسلم ، فدخل‏.‏ ‏(‏‏(‏رواه أبو داود بإسناد صحيح‏)‏‏)‏‏.‏',en:'A man of Banu \'Amir tribe has told us that he had asked the Prophet (ﷺ) for permission to enter when he was at home. He said: "May I enter?" the Messenger of Allah (ﷺ) said to the servant, "Go out and instruct him about the manner of seeking permission. Tell him to say: As-Salamu \'Alaikum (may peace be upon you). May I come in?" The man heard this and said: "As-Salamu \'Alaikum (may peace be upon you). May I come in?" The Prophet (ﷺ) then granted him permission and he entered..',enNarrator:'Rib\'i bin Hirash (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #193'},
  {ar:'عن كلدة بن الحنبل رضي الله عنه قال‏:‏ أتيت النبي صلى الله عليه وسلم ، فدخلت عليه ولم أسلم، فقال النبي صلى الله عليه وسلم ‏:‏ ‏ "‏ارجع فقل السلام عليكم أأدخل‏؟‏‏"‏  ‏(‏‏(‏رواه أبو داود، والترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏.‏',en:'I visited the Prophet (ﷺ) and I entered his house without seeking permission. So he said, "Go back and say: \'As-Salamu \'alaikum (may peace be upon you). May I come in?"\'.',enNarrator:'Kildah bin Al-Hanbal (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #194'},
  {ar:'عن أنس رضي الله عنه في حديثه المشهور في الإسراء قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ ‏ "‏ثم صعد بي جبريل إلي السماء الدنيا فاستفتح، فقيل‏:‏ من هذا‏؟‏ قال‏:‏ جبريل، قيل‏:‏ومن معك‏؟‏ قال‏:‏ محمد‏.‏ ثم صعد إلي السماء الثانية والثالثة والرابعة وسائرهن، ويقال في باب كل سماء‏:‏ من هذا‏؟‏ فيقول‏:‏ جبريل‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'`Who is there?\' He replied: `Jibril.\' He was asked: `Who is with you?\' He said: `Muhammad.\' Then he ascended to the second heaven and requested for the opening of the gate. He was asked: `Who is there?\' He said: `Jibril.\' He was asked: `Who is with you?\' He replied: `Muhammad.\' In the same way he ascended to the third, fourth and all the heavens (i.e., until the seventh). At all of the gates he was asked: `Who is there?\' He replied: Jibril.\'\'\'  .',enNarrator:'Anas (May Allah be pleased with him) reported in the course of his famous Hadith pertaining to Al-Isra\' (the Ascension) that Messenger of Allah (ﷺ) said, "Then Jibril (Gabriel) ascended along with me to the nearest heaven and requested for the gate to be opened. He was asked:',ref:'Riyad as-Salihin #195'},
  {ar:'وعن أبي ذر رضي الله عنه قال‏:‏ خرجت ليلة من الليالي، فإذا رسول الله صلى  الله عليه وسلم  يمشي وحده، فجعلت أمشي في ظل القمر، فالتفت فرآني فقال‏:‏ ‏ "‏من هذا‏؟‏‏"‏ فقلت‏:‏ أبو ذر، ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'I stepped out one night and saw the Messenger of Allah (ﷺ) walking by himself. I began to walk in the moonlit night. He turned round and saw me and asked, "Who is there?" I replied: "Abu Dharr.".',enNarrator:'Abu Dharr (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #196'},
  {ar:'وعن أم هانيء رضي الله عنها قالت‏:‏ أتيت النبي صلى الله عليه وسلم  وهو يغتسل وفاطمة تستره فقال ‏ "‏ من هذه‏؟‏‏"‏ فقلت‏:‏ أنا أم هانيء‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'I went to the Prophet (ﷺ) who was taking a bath while Fatimah was screening him. He asked, "Who is there?" I replied: "I am Umm Hani.".',enNarrator:'Umm Hani (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #197'},
  {ar:'وعن جابر رضي الله عنه قال‏:‏ أتيت النبي صلى الله عليه وسلم  فدققت الباب، فقال ‏"‏من ذا‏؟‏‏"‏ فقلت‏:‏ أنا، فقال‏:‏ ‏"‏أنا أنا‏؟‏‏!‏‏"‏ كـأنه كرهها ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'I went to the Prophet (ﷺ) and knocked at the door (to seek permission). He asked, "Who is there?" I said: "I". He repeated, " I, I?!" as if he disliked it..',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #198'},
  {ar:'عن أبي هريرة رضي الله عنه أن النبي صلى الله عليه وسلم  قال‏:‏ ‏ "‏إن الله يحب العطاس، ويكره التثاؤب، فإذا عطس أحدكم وحمد الله تعالي كان حقاً علي كل مسلم سمعه أن يقول له‏:‏يرحمك الله، وأما التثاؤب فإنما هو من الشيطان، فإذا تثاءب أحدكم فليرده ما استطاع، فإن أحدكم إذا تثاءب ضحك منه الشيطان‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "Allah likes sneezing and dislikes yawning. When any one of you sneezes and says `Al-hamdu lillah (praise be to Allah)\', it becomes obligatory upon every Muslim who hears him to respond with `Yarhamuk-Allah (may Allah have mercy on you)\'. Yawning is from the devil. When one of you feels like yawning, he should restrain it as much as possible, for the devil laughs when one of you yawns."  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #199'},
  {ar:'وعنه عن النبي صلى الله عليه وسلم الله قال‏:‏ ‏ "‏إذا عطس أحدكم فليقل‏:‏ الحمد لله؛ وليقل له أخوه أو أصحابه‏:‏ يرحمك الله، فإذا قال له‏:‏ يرحمك الله، فليقل‏:‏ يهديكم الله ويصلح بالكم‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "When one of you sneezes he should say: \'Al-hamdu lillah (praise be to Allah),\' and his brother or his companion should say to him: \'Yarhamuk-Allah (may Allah have mercy on you).\' When he says this he should reply: \'Yahdikum-ullah wa yuslihu balakum (may Allah guide you and render sound your state of affairs)."\'.',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #200'},
  {ar:'وعن أبي موسي رضي الله عنه قال‏:‏ سمعت رسول الله صلى  الله عليه وسلم  يقول‏:‏ ‏ "‏إذا عطس أحدكم فحمد الله فشمتوه، فإن لم يحمد الله فلا تشمتوه‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When one of you sneezes and praises Allah (i.e., says Al-hamdu lillah), you should invoke Allah\'s Mercy upon him (i.e., say Yarhamuk-Allah); but if he does not praise Allah, you should not respond." .',enNarrator:'Abu Musa (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #201'},
  {ar:'وعن أنس رضي الله عنه قال‏:‏ عطس رجلان عند النبي صلى الله عليه وسلم ، فشمت أحدهما ولم يشمت الآخر، فقال الذي لم يشمته‏:‏ عطس فلان فشمته، وعطست فلم تشمتني‏؟‏ فقال‏:‏ ‏ "‏هذا حمد الله، وإنك لم تحمد الله‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'When two men sneezed in the presence of the Prophet (ﷺ), he responded to one with "Yarhamuk-Allah (may Allah have mercy on you)" and did not respond to the other. The latter said to him: "You invoked a blessing on this man but did not do so in my case." The Prophet (ﷺ) replied, "He praised Allah (i.e., he said \'Al-hamdu lillah\') but you did not.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #202'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ كان رسول الله صلى  الله عليه وسلم  إذا عطس وضع يده أو ثوبه علي فيه، وخفض -أو غض- بها صوته‏.‏ شك الراوي‏.‏ ‏(‏‏(‏رواه أبو داود، والترمذي وقال‏:‏ حديث حسن صحيح‏)‏‏)‏‏.‏',en:'Whenever the Messenger of Allah (ﷺ) sneezed, he would cover his mouth with his hand or a piece of cloth - thereby suppressing the sound..',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #203'},
  {ar:'وعن أبي موسي رضي الله عنه قال‏:‏ كان اليهود يتعاطسون عند رسول الله صلى  الله عليه وسلم  يرجون أن يقول لهم‏:‏ يرحمكم الله، فيقول‏:‏ ‏"‏‏"‏يهديكم الله ويصلح بالكم‏"‏ ‏(‏‏(‏رواه أبو داود، والترمذي وقال‏:‏ حديث حسن صحيح‏)‏‏)‏‏.‏',en:'The Jews used to intentionally sneeze in the presence of the Messenger of Allah (ﷺ) hoping that he would say to them: \'Yarhamukum-ullah (may Allah have mercy on you),\' but he would respond with: "Yahdikum-ullahu wa yuslihu balakum (may Allah guide you and render sound your state of affairs).".',enNarrator:'Abu Musa (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #204'},
  {ar:'وعن أبي سعيد الخدري رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ ‏ "‏إذا تثاءب أحدكم فليمسك بيده علي فيه، فإن الشيطان يدخل‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When one yawns, he should put his hand over his mouth, otherwise the devil will enter.".',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #205'},
  {ar:'عن أبي الخطاب قتادة قال‏:‏ قلت لأنس‏:‏ أكانت المصافحة في أصحاب رسول الله صلى  الله عليه وسلم ‏؟‏ قال‏:‏ نعم‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'I asked Anas: "Did the Companions of the Messenger of Allah (ﷺ) use to shake hands?\'\' He said: "Yes.\'\'  .',enNarrator:'Abu Khattab Qatadah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #206'},
  {ar:'وعن أنس رضي الله عنه قال‏:‏ لما جاء أهل اليمن قال رسول الله صلى  الله عليه وسلم ‏:‏ “قد جاءكم أهل اليمن، وهم أول من جاء بالمصافحة‏"‏ ‏(‏‏(‏رواه أبو داود بإسناد صحيح‏)‏‏)‏‏.‏',en:'When the people of Yemen came, the Messenger of Allah (ﷺ) said, "The people of Yemen have visited you. They are the first to introduce the tradition of handshaking.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #207'},
  {ar:'وعن البراء رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ ‏ "‏ما من مسلمين يلتقيان فيتصافحان إلا غفر لهما قبل أن يفترقا‏"‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Two Muslims will not meet and shake hands without having their sins forgiven (by Allah ) before they depart.".',enNarrator:'Al-Bara\' (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #208'},
  {ar:'وعن أنس رضي الله عنه قال‏:‏ قال رجل‏:‏ يا رسول الله، الرجل منا يلقي أخاه أو صديقه، أينحني له قال‏:‏ ‏"‏لا‏"‏ قال‏:‏ أفيلتزمه ويقبله‏؟‏فال‏:‏ ‏"‏لا‏"‏ قال‏:‏ فيأخذ بيده ويصافحه‏؟‏ قال‏:‏‏"‏نعم‏"‏ ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏.‏',en:'A man asked: "O Messenger of Allah! When a man meets a brother or a friend, should he bow to him?" He said, "No." The man asked whether he should embrace and kiss him? The Messenger of Allah (ﷺ) replied, "No." He asked whether he should hold his hand and shake it? The Messenger of Allah (ﷺ) replied, "Yes.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #209'},
  {ar:'وعن صفوان بن عسال رضي الله عنه قال‏:‏ قال يهودي لصاحبه‏:‏ اذهب بنا إلي هذا النبي صلى الله عليه وسلم فأتيا رسول الله صلى  الله عليه وسلم ، فسألاه عن تسع آيات بينات؛ فذكر الحديث إلي قوله‏:‏ فقبلا يده ورجله، وقالا‏:‏ نشهد أنك نبي‏.‏ ‏(‏‏(‏رواه الترمذي وغيره بأسانيد صحيحة‏)‏‏)‏‏.‏',en:'A Jew asked his companion to take him to the Prophet (ﷺ); and when they came to the Messenger of Allah (ﷺ), they asked him about the nine clear signs (given to Prophet Musa). Safwan narrated the long Hadith which concludes: They kissed the hands and feet of the Messenger of Allah (ﷺ) and said: "We testify that you are a Prophet."',enNarrator:'Safwan bin \'Assal (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #210'},
  {ar:'وعن ابن عمر، رضي الله عنهما، قصة قال فيها‏:‏ فدنونا من النبي صلى الله عليه وسلم  فقبلنا يده‏"‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'"We came near the Prophet (ﷺ) and kissed his hand."',enNarrator:'In a narration of Ibn Umar (May Allah be pleased with them) at the end of the narration of the Hadith ) he said:',ref:'Riyad as-Salihin #211'},
  {ar:'وعن عائشة رضي الله عنها قالت‏:‏ قدم زيد بن حارثة المدينة ورسول الله صلى  الله عليه وسلم  في بيتي، فأتاه فقرع الباب، فقام إليه النبي صلى الله عليه وسلم  يجر ثوبه، فاعتنقه وقبله‏"‏ ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏.‏',en:'Zaid bin Harithah came to the Messenger of Allah (ﷺ) when he was in my house. Zaid knocked at the door. The Prophet (ﷺ) rose to receive him, trailing his garment. He embraced and kissed him..',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #212'},
  {ar:'وعن أبي ذر، رضي الله عنه، قال‏:‏ قال لي رسول الله صلى  الله عليه وسلم ‏:‏ ‏ "‏لا تحقرن من المعروف شيئاً، ولو أن تلقي أخاك بوجه طلق‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said to me, "Do not belittle any good deed, even your meeting with your brother (Muslim) with a cheerful face.".',enNarrator:'Abu Dharr (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #213'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ قبل النبي،صلى الله عليه وسلم الحسن بن على، رضي الله عنهما، فقال الأقرع بن حابس‏:‏ إن لي عشرة من الولد ما قبلت منهم أحداً‏.‏ فقال رسول الله صلى  الله عليه وسلم ‏:‏ ‏ "‏من لا يرحم لا يرحم‏!‏‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'The Prophet (ﷺ) kissed his grandson Hasan bin \'Ali in the presence of Aqra\' bin Habis. Thereupon Aqra\' remarked: "I have ten children and I have never kissed any one of them." The Messenger of Allah (ﷺ) cast a glance upon him and said, "He who does not show mercy to others, will not be shown mercy.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #214'},
  {ar:'عن البراء بن عازب رضي الله عنهما قال‏:‏ أمرنا رسول الله صلى  الله عليه وسلم  بعيادة المريض، واتباع الجنازة، وتشميت العاطس، وإبرار المقسم، ونصر المظلوم، وإجابة الداعى، وإفشاء السلام” ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'Messenger of Allah (ﷺ) has ordered us to visit the sick, to follow the funeral (of a dead believer), respond to the sneezer (i.e., by saying to him: Yarhamuk-Allah after he says: Al-hamdu lillah), to help those who vow to fulfill it, to help the oppressed, to accept the invitation extended by the inviter; and to promote greetings (i.e., saying As-Salamu `Alaikum).  .',enNarrator:'Al-Bara\' bin `Azib (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #215'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رسول الله صلى  الله عليه وسلم  قال‏:‏ ‏"‏حق المسلم علي المسلم خمس‏:‏ رد السلام، وعيادة المريض، واتباع الجنائز، وإجابة الدعوة، وتشميت العاطس” ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'The Messenger of Allah (ﷺ) said, "Every Muslim has five rights over another Muslim (i.e., he has to perform five duties for another Muslim): to return the greetings, to visit the sick, to accompany funeral processions, to accept an invitation, to respond to the sneezer .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #216'},
  {ar:'وعن أبي موسي الأشعري رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم ، “ عودوا المريض، وأطعموا الجائع، وفكوا العاني‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Visit the sick, feed the hungry, and (arrange for the) release of the captive.\'\'  .',enNarrator:'Abu Musa (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #218'},
  {ar:'وعن ثوبان، رضي الله عنه، عن النبي صلى الله عليه وسلم الله عليه وسلم  الله عليه وسلم ، قال‏:‏ ‏"‏إن المسلم إذا عاد أخاه المسلم لم يزل في خرفة الجنة حتي يرجع‏"‏ قيل‏:‏ يا رسول الله وما خرفة الجنة‏؟‏ قال‏:‏ ‏"‏جناها” ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "He who visits his brother in Faith, will remain engaged in picking the fresh fruits from the garden of Jannah till he returns.".',enNarrator:'Thauban (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #219'},
  {ar:'وعن علي رضي الله عنه قال‏:‏ سمعت رسول الله صلى  الله عليه وسلم  يقول‏:‏ ‏"‏ما من مسلم يعود مسلماً غدوة إلا صلى  عليه سبعون ألف ملك حتي يمسي، وإن عاده عشية إلا صلى  عليه سبعون ألف ملك حتي يصبح، وكان له خريف في الجنة” ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "When a Muslim visits a sick Muslim at dawn, seventy thousand angels keep on praying for him till dusk. If he visits him in the evening, seventy thousand angels keep on praying for him till the morning; and he will have (his share of) reaped fruits in Jannah.".',enNarrator:'\'Ali bin Abu Talib (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #220'},
  {ar:'عن عائشة رضي الله عنها، أن النبي صلى الله عليه وسلم الله عليه وسلم  الله عليه وسلم  كان إذا اشتكي الأنسان الشيء منه، أو كانت به قرحة أو جرح، قال النبي صلى الله عليه وسلمى الله عليه وسلم الله عليه وسلم  بأصبعه هكذا، ووضع سفيان بن عيينه الراوي سبابته بالأرض ثم رفعها وقال‏:‏ ‏ "‏بسم الله، تربة أرضنا، بريقة بعضنا، يشفي سقيمنا، بإذن ربنا‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'When a person complained to the Prophet (ﷺ) about an ailment or suffered from a sore or a wound, the Prophet (ﷺ) would touch the ground with his forefinger and then raise it (Sufyan bin `Uyainah, the narrator, demonstrated this with his forefinger) and would recite: `Bismil-lahi, turbatu ardina, biriqati ba`dina, yushfa bihi saqimuni, bi \'idhni Rabbina\' (With the Name of Allah, the dust of our ground mixed with the saliva of some of us would cure our patient with the permission of our Rubb.\'\'  .',enNarrator:'`Aishah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #222'},
  {ar:'وعنها أن النبي صلى الله عليه وسلم الله عليه وسلم  الله عليه وسلم  كان يعود بعض أهله يمسح بيده اليمني ويقول‏:‏ ‏"‏اللهم رب الناس، أذهب البأس، واشف، أنت الشافي لا شفاء إلا شفاؤك، شفاءً لا يغادر سقماً” ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'When the Prophet (ﷺ) visited any ailing member of his family, he would touch the sick person with his right hand and would supplicate: "Allahumma Rabban-nasi, adhhibil-ba\'sa, washfi, Antash-Shafi, la shifa\'a illa shifa\'uka, shifaan la yughadiru saqaman .',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #223'},
  {ar:'وعن أنس، رضي الله عنه أنه قال لثابت رحمه الله‏:‏ ألا أرقيك برقية رسول الله صلى  الله عليه وسلم ‏؟‏ قال‏:‏ بلى، قال‏:‏ اللهم رب الناس، مذهب البأس، اشف أنت الشافي، لا شافي إلا أنت، شفاءً لا يغادر سقماً” ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'I said to Thabit (May Allah had Mercy upon him) Should I not perform Ruqyah (i.e., recite supplication or Quranic Ayat and blow) over you, such supplication as was practised by the Messenger of Allah (ﷺ)?" He said: "Please do so." Anas (May Allah be pleased with him) supplicated: "Allahumma Rabban-nasi, mudh-hibal-ba\'si, ishfi Antash-Shafi, la shafiya illa Anta, shifa\'an la yughadiru saqaman .',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #224'},
  {ar:'وعن سعد بن أبي وقاص، رضي الله عنه قال‏:‏ عادني رسول الله صلى  الله عليه وسلم  فقال‏:‏ ‏ "‏اللهم اشف سعداً، اللهم اشف سعداً، اللهم اشف سعداً‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) visited me during my illness and supplicated, "O Allah! Cure Sa\'d. O Allah! Cure Sa\'d. O\' Allah! Cure Sa\'d.".',enNarrator:'Sa\'d bin Abu Waqqas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #225'},
  {ar:'وعن أبي عبد الله عثمان بن أبي العاص رضي الله عنه أنه شكي إلي رسول الله صلى  الله عليه وسلم  وجعاً يجده في جسده فقال رسول الله صلى  الله عليه وسلم  ‏"‏ضع يدك علي الذي تألم من جسدك وقل‏:‏ بسم الله -ثلاثاً- وقل سبع مرات‏:‏ أعوذ بعزة الله وقدرته من شر ما أجد وأحاذر” ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I complained to the Messenger of Allah (ﷺ) about a pain I had in my body. The Messenger of Allah (ﷺ) said, "Place your hand where you feel pain and say: \'Bismillah (With the Name of Allah)\' three times; and then repeat seven times: \'A\'udhu bi\'izzatillahi wa qudratihi min sharri ma ajidu wa \'uhadhiru (I seek refuge with Allah and with His Power from the evil that afflicts me and that which I apprehend)."\'.',enNarrator:'Abu \'Abdullah bin Abul-\'as (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #226'},
  {ar:'وعن ابن عباس، رضي الله عنهما، عن النبي،صلى الله عليه وسلمى الله عليه وسلم صلى  الله عليه وسلم ، قال‏:‏ ‏ "‏من عاد مريضاً لم يحضره أجله، فقال عنده سبع مرات‏:‏ أسأل الله العظيم رب العرش العظيم أن يشفيك‏:‏ إلا عافاه الله من ذلك المرض‏"‏ ‏(‏‏(‏رواه أبو داود والترمذي وقال‏:‏ حديث حسن، وقال الحاكم‏:‏ حديث صحيح علي شرط البخاري‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "He who visits a sick person who is not on the point of death and supplicates seven times: As\'alullahal-\'Azima Rabbal-\'Arshil-\'Azimi, an yashfiyaka (I beseech Allah the Great, the Rubb of the Great Throne, to heal you), Allah will certainly heal him from that sickness.".',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #227'},
  {ar:'وعنه أن النبي صلى الله عليه وسلم الله عليه وسلم صلى  الله عليه وسلم ، دخل علي أعرأبي يعوده وكان إذا دخل علي من يعوده قال‏:‏ ‏ "‏لا بأس، طهور إن شاء الله‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) visited a bedouin who was sick. Whenever he visited an ailing person, he would say, "La ba\'sa, tahurun in sha\' Allah .',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #228'},
  {ar:'وعن أبيسعيد الخدري رضي الله عنه أن جبريل أتي النبي،صلى الله عليه وسلمى الله عليه وسلم صلى  الله عليه وسلم ، فقال‏:‏ يا محمد اشتكيت‏؟‏ قال‏:‏ ‏ "‏نعم‏"‏ قال‏:‏ بسم الله أرقيك ، من كل شيء يؤذيك، ومن شر كل نفس أو عين حاسد، الله يشفيك، بسم الله أرقيك” ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'Jibril (Gabriel) came to the Prophet (ﷺ) and said: "O Muhammad (ﷺ)! Do you feel sick?" He (ﷺ) said, "Yes." Jibril supplicated thus (i.e., he performed Ruqyah): "Bismillahi arqika, min kulli shay\'in yu\'dhika, min sharri kulli nafsin aw \'ayni hasidi, Allahu yashfika, bismillahi arqika. .',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #229'},
  {ar:'عن ابن عباس، رضي الله عنهما، أن علي بن أبي طالب، رضي الله عنه خرج من عند رسول الله صلى  الله عليه وسلم ، في وجعه الذي توفي فيه فقال الناس‏:‏ يا أبا الحسن كيف أصبح رسول الله صلى  الله عليه وسلم ‏؟‏ قال‏:‏ أصبح بحمد الله بارئاً‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'When `Ali (May Allah be pleased with him) came out after visiting the Messenger of Allah (ﷺ) during his last illness, the people asked: "How is Messenger of Allah (ﷺ), O Abul-Hasan?\'\' He replied: "Praise be to Allah, he (ﷺ) is feeling better.\'\'  .',enNarrator:'Ibn `Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #231'},
  {ar:'عن عائشة رضي الله عنها قالت‏:‏ سمعت النبي صلى الله عليه وسلم الله عليه وسلم  الله عليه وسلم  وهو مستند إلي يقول‏:‏ اللهم اغفر لي وارحمني وألحقني بالرفيق الأعلى‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'While the Prophet (ﷺ) was reclining against me (during his last illness) I heard him saying: "Allahumma-ghfir li, warhamni, wa alhiqni bir Rafiqil-A`la (O Allah, forgive me, bestow Your Mercy on me and let me join with the exalted companions.\'\'  .',enNarrator:'`Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #232'},
  {ar:'وعنها قالت‏:‏ رأيت رسول الله صلى  الله عليه وسلم  وهو بالموت عنده قدح فيه ماء وهو يدخل يده في القدح، ثم يمسح وجهه بالماء، ثم يقول‏:‏ ‏ "‏اللهم أعني علي غمرات الموت وسكرات الموت‏"‏ ‏(‏‏(‏رواه الترمذي‏)‏‏)‏‏.‏',en:'I saw the Messenger of Allah (ﷺ) when he was at the point of death. He had a drinking bowl with water in it. He would dip his hand into the bowl, and wipe his face. Then he would supplicate, "O Allah! Help me over pangs and agony of death.".',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #233'},
  {ar:'عن بن مسعود رضي الله عنه قال‏:‏ دخلت علي النبي صلى الله عليه وسلمى الله عليه وسلم الله عليه وسلم الله عليه وسلم  وهو يوعك، فمسسته، فقلت‏:‏ إنك لتوعك وعكاً شديداً فقال‏:‏ ‏ "‏إني أوعك كما يوعك رجلان منكم‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'I visited the Prophet ({ﷺ) while he was suffering. I said: "(O Messenger of Allah!) You suffer too much.\'\' He said, "Yes, I suffer as much as two men of you.\'\'  .',enNarrator:'Ibn Mas`ud (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #235'},
  {ar:'وعن سعد بن أبي وقاص رضي الله عنه قال‏:‏ جاءني رسول الله صلى  الله عليه وسلم  يعودني من وجع اشتد بي، فقلت‏:‏ بلغ بي ما ترى، وأنا ذو مال، ولايرثني إلا ابنتي، وذكر الحديث‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) came to visit me when I had a severe pain. I said: "I am suffering from such trouble as you are observing. I am a wealthy man and the only heir of mine is my daughter." (Then Sa\'d narrated the whole incident)..',enNarrator:'Sa\'d bin Abu Waqqas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #236'},
  {ar:'وعن القاسم بن محمد قال‏:‏ قالت عائشة رضي الله عنها‏:‏ وا رأساه فقال النبي صلى الله عليه وسلم الله عليه وسلمى الله عليه وسلم  الله عليه وسلم ‏:‏ ‏"‏بل أنا وا رأساه‏"‏ وذكر الحديث‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'"Oh, my head." (It was hurting due to pain.) Thereupon the Prophet (ﷺ) said, "Rather it is I who says: \'Oh, my headache."\' (Then Al-Qasim narrated the complete narration)..',enNarrator:'Al-Qasim bin Muhammad reported \'Aishah (May Allah be pleased with her) said:',ref:'Riyad as-Salihin #237'},
  {ar:'عن معاذ رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم  ‏:‏ ‏ "‏من كان آخر كلامه لا إله إلا الله دخل الجنة‏"‏ ‏(‏‏(‏رواه أبو داود والحاكم وقال‏:‏ صحيح الإسناد‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "He whose last words are: `La ilaha illallah\' (There is no true god except Allah) will enter Jannah.\'\'  .',enNarrator:'Mu`adh bin Jabal (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #238'},
  {ar:'وعن أبي سعيد الخدري رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم  ‏:‏ “لقنوا موتاكم لا إله إلا الله‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Exhort your dying men to recite: \'La ilaha illallah\' (There is no true god except Allah).".',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #239'},
  {ar:'وعن أبي موسي رضي الله عنه أن رسول الله صلى  الله عليه وسلم  قال‏:‏ إذا مات ولد العبد، قال الله تعالي لملائكته‏:‏ قبضتم ولد عبدي، فيقولون‏:‏ نعم، فيقول‏:‏ قبضتم ثمرة فؤاده، فيقولون‏:‏ نعم‏.‏ فيقول‏:‏ ماذا قال عبدي، فيقولون‏:‏ حمدك واسترجع، فيقول الله تعالى‏:‏ ابنوا لعبدي بيتاً في الجنة، وسموه بيت الحمد‏"‏ ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When a man\'s child dies, Allah, the Exalted, asks His angels, \'Have you taken out the life of the child of My slave?\' and they reply in the affirmative. He (SWT) then asks, \'Have you taken the fruit of his heart?\' and they reply in the affirmative. Thereupon He asks, \'What did my slave say?\' They say: \'He praised You and said: Inna lillahi wa inna ilaihi raji\'un (We belong to Allah and to Him we shall return).\' Allah says: \'Build a house for my slave in Jannah and name it Baitul-Hamd (the House of Praise)."\'.',enNarrator:'Abu Musa Al-Ash\'ari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #243'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رسول الله صلى  الله عليه وسلم  قال‏:‏ يقول الله تعالى‏:‏ ما لعبدي المؤمن عندي جزاء إذا قبضت صفيه من أهل الدنيا، ثم احتسبه إلا الجنه‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said: "Allah, the Exalted, says: \'I have no reward except Jannah for a believing slave of Mine who shows patience and anticipates My reward when I take away his favourite one from the inhabitants of the world."\'.',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #244'},
  {ar:'وعن أسامة بن زيد رضي الله عنهما قال‏:‏ أرسلت إحدي بنات النبي صلى الله عليه وسلم الله عليه وسلمى الله عليه وسلم  الله عليه وسلم  إليه تدعوه وتخبره أن صبياً لها -أو ابناً- في الموت فقال للرسول‏:‏ ارجع إليها فأخبرها أن لله تعالي ما أخذ وله ما أعطى، وكل شئ عنده بأجل مسمى، فمرها، فلتصبر ولتحتسب” وذكر تمام الحديث‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'A daughter of the Prophet (ﷺ) sent a message to him that her son was at his last breath, and requested him to come to her. The Messenger of Allah (ﷺ) sent back the informer saying: "To Allah belongs what He takes and what He gives, and everything has a limited period (in this world). So ask her to endure patiently, and expect the reward of Allah.".',enNarrator:'Usamah bin Zaid (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #245'},
  {ar:'عن ابن عمر رضي الله عنهما أن رسول الله صلى  الله عليه وسلم  عاد سعد بن عباده ومعه عبد الرحمن بن عوف، وسعد بن أبي وقاص، وعبد الله بن مسعود رضي الله عنهم، فبكي رسول الله صلى  الله عليه وسلم ، فلما رأي القوم بكاء رسول الله صلى  الله عليه وسلم  ، بكوا ؛ فقال‏:‏ “ألا تسمعون‏؟‏ إن الله لا يعذب بدمع العين، ولا بحزن القلب، ولكن بهذا أو يرحم‏ "‏ وأشار إلا لسانه‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) visited Sa\'d bin \'Ubadah during his illness. He was accompanied by \'Abdur-Rahman bin \'Auf, Sa\'d bin Abu Waqqas and \'Abdullah bin Mas\'ud (May Allah be pleased with them). The Messenger of Allah (ﷺ) began to weep. When his Companions saw this, their tears also started flowing. He (ﷺ) said, "Do you not hear, Allah does not punish for the shedding of tears or the grief of the heart, but punishes or bestows mercy for the utterances of this (and he pointed to his tongue).".',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #246'},
  {ar:'وعن أسامة بن زيد رضي الله عنهما أن رسول الله صلى  الله عليه وسلم  رفع إليه ابن ابنته وهو في الموت، ففاض عينا رسول الله صلى  الله عليه وسلم  فقال له سعد‏:‏ ما هذا يا رسول الله‏؟‏‏!‏ قال‏:‏ ‏ "‏هذه رحمة جعلها الله تعالي في قلوب عباده الرحماء‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'A grandson (child of the daughter) of the Messenger of Allah (ﷺ) was presented to him while the child was at his last breath. Tears began to flow from the eyes of the Messenger of Allah (ﷺ). Sa\'d said to him: "What is this, O Messenger of Allah?" He (ﷺ) said, "It is mercy which Allah has placed in the hearts of his salves. Allah bestows His Mercy on the merciful among His slaves.".',enNarrator:'Usamah bin Zaid (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #247'},
  {ar:'عن أبي رافع أسلم مولي رسول الله صلى  الله عليه وسلم  أن رسول الله صلى  الله عليه وسلم  قال‏:‏ ‏ "‏ من غسل ميتاً فكتم عليه ، غفر الله له أربعين مرة‏"‏ ‏(‏‏(‏رواه الحاكم وقال صحيح علي شرط مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "He who washes a dead body and conceals what he notices of physical defects, he will be forgiven forty times.\'\'  .',enNarrator:'Abu Rafi` Aslam (May Allah be pleased with him), the freed slave of the Messenger of Allah (ﷺ) reported:',ref:'Riyad as-Salihin #249'},
  {ar:'عن أبي هريرة رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ “من شهد الجنازة حتي يصلى  عليها، فله قيراط ، ومن شهدها حتي تدفن، فله قيراطان‏"‏ قيل‏:‏ وما القيراطان‏؟‏ قال‏:‏ “مثل الجبلين العظيمين” ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'The Messenger of Allah (ﷺ) said, "Whoever follows the funeral procession and offers the funeral prayer for it, will get a reward equal to one Qirat, and whoever attends it till burial, will get a reward equal to two Qirat.\'\' It was asked, "What are two Qirat?\'\' He (ﷺ) replied, "Equal to two huge mountains."  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #250'},
  {ar:'وعنه أن رسول الله صلى  الله عليه وسلم  قال‏:‏ ‏"‏من اتبع جنازة مسلم إيماناً واحتساباً، وكان معه حتي يصلى  عليها ويفرغ من دفنها، فإنه يرجع من الأجر بقيراطين كل قيراط مثل أحدٍ، ومن صلى  عليها، ثم رجع قبل أن تدفن ، فإنه يرجع بقيراط” ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Whosoever attends the funeral of a Muslim believing and hoping for the reward from Allah and remains with it until the prayer is offered over it and the burial is completed, he will return with a reward of two Qirat; each Qirat is equivalent to Mount Uhud; and whosoever offers his prayer over it and returns before its burial, he will come back with one Qirat.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #251'},
  {ar:'وعن أم عطية رضي الله عنها قالت‏:‏ نهينا عن اتباع الجنائز، ولم يعزم علينا‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏  ‏"‏ومعناه ‏"‏ ولم يشدد في النهي كما يشدد في المحرمات‏.‏',en:'We (womenfolk) were prohibited from accompanying a funeral procession, but we were not compelled (not to do so)..',enNarrator:'Umm Atiyyah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #252'},
  {ar:'عن عائشة رضي الله عنها، قالت: قال رسول الله صلى الله عليه وسلم: “ما من ميت يصلي عليه أمة من المسلمين يبلغون مائة كلهم يشفعون له إلا شفعوا فيه“ ((رواه مسلم).',en:'The Messenger of Allah (ﷺ) said, "If a group of Muslims numbering a hundred perform funeral prayer over a dead person, and all of them ask Allah\'s forgiveness for him, their prayer for him will be accepted."  .',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #253'},
  {ar:'وعن ابن عباس رَضِيَ اللَّهُ عَنهُما قال سمعت رَسُول اللَّهِ صَلَّى اللَّهُ عَلَيهِ وَسَلَّم يقول :  "ما من رجل مسلم يموت فيقوم على جنازته أربعون رجلاً لا يشركون بالله شيئاً إلا شفعهم اللَّه فيه." ((رَوَاهُ مُسلِمٌ)).',en:'The Messenger of Allah (ﷺ) said, "If a Muslim dies and forty people, who do not associate anything with Allah in worship, participate in the funeral prayer over him, Allah will accept their intercession for him.".',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #254'},
  {ar:'وعن مرثد بن عبد الله اليزني قال‏:‏ كان مالك بن هبيرة رضي الله عنه إذا صلى  علي الجنازة ، فتقال الناس عليها، جزأهم عليها ثلاثة أجزاء، ثم قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ “من صلى  عليه ثلاثة صفوف، فقد أوجب “ ‏(‏‏(‏رواه أبو دواد، والترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏.‏',en:'When Malik bin Hubairah (May Allah be pleased with him) offered a funeral prayer and found a small number of participants, he would divide them into three rows and would say that the Messenger of Allah (ﷺ) said, "If three rows of men offer funeral prayer over anyone, his entry into Jannah will become certain.".',enNarrator:'Marthad bin \'Abdullah Al-Yazni reported:',ref:'Riyad as-Salihin #255'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ سمعت رسول الله صلى  الله عليه وسلم  يقول‏:‏ “إذا صليتم علي الميت، فأخلصوا له الدعاء‏"‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying: "When you pray over the dead, make a sincere supplication for him.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #258'},
  {ar:'وعنه عن النبي صلى الله عليه وسلم الله عليه وسلمى الله عليه وسلم  الله عليه وسلم  في الصلاة علي الجنازة‏:‏ “اللهم أنت ربها، وأنت خلقتها، وأنت هديتها للإسلام، وأنت قبضت روحها، وأنت أعلم بسرها وعلانيتها، جئناك شفعاء له، فاغفر له” ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) supplicated in course of funeral prayer: "Allahumma Anta Rabbuha, wa Anta khalaqtaha, wa Anta hadaytaha lil-Islam, wa Anta qabadta ruhaha, wa Anta a\'lamu bisirriha wa \'alaniyyatiha, ji\'naka shufa\'a\'a lahu .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #259'},
  {ar:'وعن واثلة بن الأسقع رضي الله عنه قال‏:‏ صلى  بنا رسول الله صلى  الله عليه وسلم  علي رجل من المسلمين، فسمعته يقول‏:‏ ‏ "‏اللهم إن فلان ابن فلان في ذمتك وحبل جوارك، فقه فتنة القبر، وعذاب النار، وأنت أهل الوفاء والحمد؛ اللهم اغفر له وارحمه، إنك أنت الغفور الرحيم‏"‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) led the funeral prayer of a Muslim man in our presence, and I heard him saying "Allahumma inna .',enNarrator:'Wathilah bin Al-Asqa\' (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #260'},
  {ar:'عن أبي هريرة رضي الله عنه عن النبي صلى الله عليه وسلمى الله عليه وسلم الله عليه وسلم الله عليه وسلم  قال‏:‏ ‏"‏أسرعوا بالجنازة، فإن تك صالحة، فخير تقدمونها إليه، وإن تك سوي ذلك، فشر تضعونه عن رقابكم‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏   ‏(‏‏(‏وفي رواية لمسلم‏:‏ ‏"‏فخير تقدمونها عليه‏)‏‏)‏‏.‏',en:'I heard the Prophet (ﷺ) saying, "Hurry up with the dead body (for its burial), for if it is pious, you are speeding it to goodness and if it is otherwise, you are laying an evil off your necks."  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #262'},
  {ar:'وعن أبي سعيد الخدري رضي الله عنه قال‏:‏ كان النبي صلى الله عليه وسلم الله عليه وسلمى الله عليه وسلم  الله عليه وسلم  يقول‏:‏ ‏"‏إذا وضعت الجنازة، فاحتملها الرجال علي أعناقهم، فإن كانت صالحة، قال‏:‏ قدموني، وإن كانت غير صالحة، قالت لأهلها‏:‏ يا ويلها أين تذهبون بها‏؟‏ يسمع صوتها كل شيء إلا الأنسان، ولو سمع الأنسان لصعق” ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "When a dead body is placed on a bier and men carry it on their shoulders, if he was a pious man, it (corpse) says: \'Take me in haste.\' But if he was not righteous, it says to its bearers: \'Woe to it. Where are you taking it?\' Everything except man hears its voice. Had a human being heard its voice, he would have surely fallen into swoon.".',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #263'},
  {ar:'عن أبي هريرة رضي الله عنه، عن النبي صلى الله عليه وسلمى الله عليه وسلم الله عليه وسلم الله عليه وسلم  قال‏:‏ ‏ "‏نفس المؤمن معلقة بدينه حتي يقضي عنه‏"‏ ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "The soul of the deceased believer remains pending on account of the debt till it (the debt) is repayed."  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #264'},
  {ar:'وعن حصين بن وحوح رضي الله عنه أن طلحة بن البراء رضي الله عنه مرض، فأتاه النبي صلى الله عليه وسلم الله عليه وسلمى الله عليه وسلم  الله عليه وسلم  يعوده فقال‏:‏ إني لا أري طلحة إلا قد حدث فيه الموت فآذوني به وعجلوا به، فإنه لا ينبغي لجيفة مسلم أن تحبس بين ظهراني أهله‏"‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'When Talhah bin Al-Bara\' (May Allah be pleased with him) fell ill, the Prophet (ﷺ) came to visit him and said, "Verily, I think that Talhah is about to die. So inform me when he is dead and make haste (in burying him). Indeed, it is improper for the corpse of a Muslim to be kept lying unburied among his family members.".',enNarrator:'Hussain bin Wahwah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #265'},
  {ar:'عن أبي عمرو -وقيل‏:‏ أبو عبد الله، وقيل‏:‏ أبو ليلى- عثمان بن عفان رضي الله عنه قال‏:‏ كان النبي صلى الله عليه وسلمى الله عليه وسلم الله عليه وسلم الله عليه وسلم  إذا فرغ من دفن الميت وقف عليه، وقال‏:‏ ‏ "‏استغفروا لأخيكم وسلوا له التثبيت، فإنه الآن يسأل‏"‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏‏.‏',en:'After the burial of a dead man, the Prophet (ﷺ) would stand by the grave and say, "Ask Allah to forgive your brother and supplicate for him for steadfastness because he is being questioned (about his deeds) now."  .',enNarrator:'Abu `Amr (also called Abu `Abdullah and also Abu Laila) from `Uthman bin `Affan (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #267'},
  {ar:'وعن عمرو بن العاص رضي الله عنه قال‏:‏ إذا دفنتمونى، فأقيموا حول قبري قدر ما تنحر  جذور، ويقسم لحمها حت أستأنس بكم، وأعلم ماذا أراجع به رسل ربي‏"‏ ‏(‏‏(‏رواه مسلم‏.‏ وقد سبق بطوله‏)‏‏)‏‏.‏ وقال الشافعي رحمه الله‏:‏ ويستحب أن يقرأ عنده شيء من القرآن، وإن ختموا القرآن عنده كان حسناً‏.‏',en:'"When you have buried me, keep standing near my grave till (for the time it takes to) a camel is slaughtered and its meat is distributed, so that I may feel your nearness and know what to reply to the angels sent by my Rubb.".',enNarrator:'\'Amr bin Al-\'as (May Allah be pleased with him) used to say:',ref:'Riyad as-Salihin #268'},
  {ar:'وعن عائشة رضي الله عنها أن رجلاً قال للنبي صلى  الله عليه وسلم ‏:‏ إن أمي افتلتت نفسها وأراها لو تكلمت، تصدقت، فهل لها أجر إن تصدقت عنها‏؟‏ قال‏:‏ ‏ "‏نعم‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'A man said to the Prophet (ﷺ): "My mother has died suddenly. I think that if she were able to talk (alive) she would have given in Sadaqah (charity). So, if I give Sadaqah now on her behalf, will she get the reward?" The Messenger of Allah (ﷺ) said, "Yes (she will be rewarded for that).".',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #269'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رسول الله صلى  الله عليه وسلم  قال‏:‏ “إذا مات الأنسان انقطع عمله إلا من ثلاث‏:‏ صدقة جارية، أو علم ينتفع به، أو ولد صالح يدعو له‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When a man dies, his deeds come to an end, except for three: A continuous charity, knowledge by which people derive benefit, pious son who prays for him.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #270'},
  {ar:'عن أنس رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ ‏ "‏ما من مسلم يموت له ثلاثة لم يبلغوا الحنث إلا ادخله الله الجنة بفضل رحمته إياهم‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Any Muslim who loses three children before they reach the age of maturity, will be granted Jannah by Allah, the Exalted, out of His Mercy for them."  .',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #273'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ “لا يموت لأحد من المسلمين ثلاثة من الولد لا تمسه النار إلا تحلة القسم‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'The Messenger of Allah (ﷺ) said, "A Muslim whose three children die (in infancy) will not be touched by the Fire (of Hell) except for the fulfillment of Allah\'s Oath."',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #274'},
  {ar:'عن كعب بن مالك، رضي الله عنه أن النبي صلى الله عليه وسلمى الله عليه وسلم  الله عليه وسلم  خرج في غزوة تبوك يوم الخميس، وكان يحب أن يخرج يوم الخميس‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏ وفي رواية في “الصحيحين” لقلما كان رسول الله صلى  الله عليه وسلم  يخرج إلا في يوم الخميس‏.‏',en:'The Prophet (ﷺ) set out on Thursday for the expedition of Tabuk. He liked to set out on a journey on Thursdays.',enNarrator:'Ka\'b bin Malik (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #277'},
  {ar:'وعن صخر بن وداعة الغامدي الصحابي رضي الله عنه أن رسول الله صلى  الله عليه وسلم  قال‏:‏ “اللهم بارك لأمتي في بكورها‏"‏ وكان إذا بعث سرية أو جيشاً بعثهم من أول النهار‏.‏ وكان صخر تاجراً فكان يبعث تجارته أول النهار، فأثري وكثر ماله” ‏(‏‏(‏رواه أبو داود والترمذي وقال‏:‏ حديث حسن‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "O Allah! Bless my people in the early part of the day (morning). Whenever he dispatched a detachment or an army-unit, he would dispatch it at the beginning of the day (soon after dawn). The narrator, Sakhr (May Allah be pleased with him) was a merchant, and he used to send off his merchandise at the beginning of the day. So his trade flourished and he made a good fortune..',enNarrator:'Sakhr bin Wada\'ah Al-Ghamidi (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #278'},
  {ar:'عن ابن عمر رضي الله عنهما قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ ‏"‏لو أن الناس يعلمون من الوحدة ما أعلم ما سار راكب بليل وحده” ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Were people to know of what I know about the dangers of travelling alone, no rider would travel alone at night.".',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #279'},
  {ar:'وعن عمر بن شعيب عن أبيه عن جده رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ “الراكب شيطان والراكبان شيطانان والثلاثة ركب‏"‏ ‏(‏‏(‏رواه أبو داود والترمذي والنسائي بأسانيد صحيحة، وقال الترمذي‏:‏ حديث حسن‏)‏‏)‏',en:'The Messenger of Allah (ﷺ) said, "A single rider is (accompanied with) Satan and two riders are (accompanied with) two Satans. Three riders form a group.".',enNarrator:'\'Amr bin Shu\'aib (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #280'},
  {ar:'وعن أبي سعيد وأبي هريرة رضي الله عنهما قالا‏:‏ قال رسول الله صلى  الله عليه وسلم  ‏:‏ “إذا خرج ثلاثة في سفر فليأمروا أحدهم‏"‏ حديث حسن، ‏(‏‏(‏رواه أبو داود بإسناد حسن‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When three persons set out on a journey, they should appoint one of them as their leader.".',enNarrator:'Abu Sa\'id Al-Khudri and Abu Hurairah (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #281'},
  {ar:'وعن ابن عباس رضي الله عنهما عن النبي صلى الله عليه وسلم   قال‏:‏ “خير الصحابة أربعة وخير السرايا أربعمائة وخير الجيوش أربعة آلاف ولن يغلب اثنا عشر ألفاً عن قلة‏"‏ ‏(‏‏(‏رواه أبو داود والترمذي وقال‏:‏ حديث حسن‏)‏‏)‏',en:'The Prophet (ﷺ) said, "The best number of companions is four; the best detachment is four hundred and the best army is four thousand; and twelve thousand men will not be defeated as a result of smallness of number.".',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #282'},
  {ar:'وعن أبي قتادة، رضي الله عنه، قال‏:‏ كان رسول الله صلى  الله عليه وسلم ، إذا كان في سفر، فعرس بليل اضطجع علي يمينه وإذا عرس قبيل الصبح نصب ذراعه، ووضع رأسه علي كفه‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏ قال العلماء‏:‏ إنما نصب ذراعه لئلا يستغرق في النوم، فتفوته صلاة الصبح عن وقتها أو عن أول وقتها‏.‏',en:'When the Messenger of Allah (ﷺ) encamped at night during a journey, he would lie down on his right side, and when he stayed a little before dawn he would raise his forearm and place his head on the palm of his hand..',enNarrator:'Abu Qatadah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #284'},
  {ar:'عن أنس، رضي الله عنه، قال‏:‏ قال رسول الله صلى  الله عليه وسلم ‏:‏ ‏ "‏عليكم بالدلجة، فإن الأرض تطوي بالليل‏"‏ ‏(‏‏(‏رواه أبو داود بإسناد حسن‏)‏‏)‏‏ الدلجة‏ ‏ ‏:‏ السير في الليل‏',en:'The Messenger of Allah (ﷺ) said, "Keep to travelling by night because the earth is folded (traversed more easily) during the night.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #285'},
  {ar:'وعن أبي ثعلبة الخشني، رضي الله عنه، قال‏:‏ كان الناس إذا نزلوا منزلاً تفرقوا في الشعاب والأودية‏.‏ فقال رسول الله، صلى  الله عليه وسلم ‏:‏ ‏ "‏إن تفرقكم في هذه الشعاب والأودية إنما ذلكم من الشيطان‏!‏‏"‏ فلم ينزلوا بعد ذلك منزلا إلا انضم بعضهم إلي بعض‏.‏ ‏(‏‏(‏رواه أبو داود بإسناد حسن‏)‏‏)‏‏.‏',en:'Whenever the people encamped during the journey, they would disperse in the mountain passes and valleys. (When) the Messenger of Allah (ﷺ) noticed this he said, "Your act of scattering in the mountain passes and valleys is from Satan." Afterwards the Companions kept close together whenever they encamped..',enNarrator:'Abu Tha\'labah Al-Khushani (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #286'},
  {ar:'وعن سهل بن عمرو -وقيل سهل بن الربيع بن عمرو الأنصاري المعروف بابن الحنظلية، وهو من أهل بيعة الرضوان، رضي الله عنه، قال‏:‏ مر رسول الله صلى  الله عليه وسلم  ببعير قد لحق ظهره بطنه، فقال‏:‏ ‏ "‏اتقوا الله في هذه البهائهم المعجمة، فاركبوها صالحة وكلوها صالحة‏"‏ ‏(‏‏(‏رواه أبو داود بإسناد صحيح‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) happened to pass by a camel whose belly was sticking to its back (because of hunger), whereupon he said, "Fear Allah in respect of these dumb (animals). Ride them while they are fit, and slaughter them and eat their meat when they are fit.".',enNarrator:'Sahl bin \'Amr known as Ibn Al-Hanzaliyyah reported:',ref:'Riyad as-Salihin #287'},
  {ar:'وعن أنس، رضي الله عنه، قال‏:‏ كنا إذا نزلنا منزلا لا نسبح حتي نحل الرحال‏.‏ ‏(‏‏(‏رواه أبو داود بإسناد علي شرط مسلم‏)‏‏)‏‏.‏ وقوله‏:‏ ‏ ‏لا نسبح‏ ‏‏:‏ أي لا نصلي  النافلة، ومعناه‏:‏ أنا -مع حرصنا علي الصلاة- لا نقدمها على حط الرحال وإراحة الدواب',en:'When we encamped, we would not offer (voluntary) prayers until we had unsaddled our beasts..',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #289'},
  {ar:'وعن أبي سعيد الخدري، رضي الله عنه، قال‏:‏ بينما نحن في سفر إذ جاء رجل علي راحلة له، فجعل يصرف بصره يميناً وشمالاً، فقال رسول الله صلى  الله عليه وسلم ‏:‏ ‏"‏من كان معه فضل ظهر؛ فليعد به علي من لا ظهر له، ومن كان له فضل زاد فليعد به علي من لا زاد له‏"‏ فذكر من أصناف المال ما ذكره، حتي رأينا‏:‏ أنه لا حق لأحد منا في فضل‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'While we were travelling with the Messenger of Allah (ﷺ), a rider came and began to stare on the right and on the left. The Messenger of Allah (ﷺ) said, "He who has an extra mount should hand it over to one who has none, and he who possesses surplus provision, should give it to him who is without provision." He named various kinds of possessions until we began to think (realize) that none of us had any right to anything surplus..',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #290'},
  {ar:'وعن جابر رضي الله عنه، عن رسول الله صلى  الله عليه وسلم ، أنه أراد أن يغزو، فقال‏:‏ يا معشر المهاجرين والأنصار‏!‏ إن من إخوانكم قوماً، ليس لهم مال، ولا عشيرة، فليضم أحدكم إليه الرجلين، أو الثلاثة، فما لأحدنا من ظهر يحمله إلا كعقبة، يعني أحدهم‏.‏ قال‏:‏ فضممت إلي اثنين أو ثلاثة مالي إلا عقبة كعقبة أحدهم من جملي‏.‏ ‏(‏‏(‏رواه أبو داود‏)‏‏)‏',en:'When the Messenger of Allah (ﷺ) made up his mind to go in an expedition, he would say to us, "O Muhajirin and the Ansar! There are among you such people who have no property and no kinsfolk. Let everyone of you take along with him two or three men. None of us had a spare animal we took rides by turn." So I took two or three men with me and I rode my camel by turn equally with them..',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #291'},
  {ar:'وعنه قال‏:‏ كان رسول الله صلى  الله عليه وسلم  يتخلف في المسير، فيزجي الضعيف ويردف ويدعو له، ‏(‏‏(‏رواه أبو داود بإسناد حسن‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) used to lag behind while travelling and urge the weak to walk quickly. He used to take up someone behind him and make supplication for him..',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #292'},
  {ar:'عن جابر رضي الله عنه قال‏:‏ كنا إذا صعدنا كبرنا، وإذا نزلنا سبحنا‏.‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'When we ascended (a height) we would proclaim: "Allahu Akbar (Allah is Greatest)," and when we descended (from the height) we would proclaim: "Subhan Allah (Allah is free from imperfection)."\'.',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #296'},
  {ar:'وعن ابن عمر رضي الله عنهما قال‏:‏ كان النبي صلى الله عليه وسلم وجيوشه إذا علو الثنايا كبروا، وإذا هبطوا سبحوا‏.‏ ‏(‏‏(‏رواه أبو داود بإسناد صحيح‏.‏',en:'Whenever the Prophet (ﷺ) and his army ascended a height, they would proclaim: "Allahu Akbar (Allah is Greatest)," and when they climbed down, they would proclaim: "Subhan Allah (Allah is free from imperfection).".',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #297'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رجلاً قال‏:‏ يا رسول الله ، إني أريد أن أسافر فأوصني، قال‏:‏ ‏"‏عليك بتقوى الله، والتكبيرعلي كل شرف‏"‏ فلما ولى الرجل قال‏:‏ ‏"‏ اللهم اطو له البعد، وهون عليه السفر” ‏(‏‏(‏رواه الترمذي وقال حديث حسن‏)‏‏)‏‏.‏',en:'A man said: "O Messenger of Allah (ﷺ), I intend to set out on a journey, so counsel me." He (ﷺ) said, "Fear Allah, and ascending towards the raised ground, you should recite: "Allahu Akbar (Allah is Greatest)." When the man turned away, he (ﷺ) said, "O Allah! Shorten the distance for him and make the journey easy for him."  .',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #299'},
  {ar:'وعن أبي موسي الأشعري رضي الله عنه قال‏:‏ كنا مع النبي صلى الله عليه وسلم في سفر، فكنا إذا أشرفنا على واد هللنا وكبرنا وارتفعت أصواتنا، فقال النبي صلى الله عليه وسلم   ‏:‏”يا أيها الناس أربعوا عل أنفسكم فإنكم لا تدعون أصم ولا غائباً‏.‏ إنه معكم ، إنه سميع قريب‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ أربعوا” بفتح الباء الموحدة أي ‏:‏ أرفقوا بأنفسكم‏.',en:'We accompanied the Prophet (ﷺ) in a journey, and when we climbed up a height, we proclaimed aloud: "La ilaha illallah (There is no true god except Allah)" and "Allahu Akbar (Allah is Greatest)." The Prophet (ﷺ) admonished us saying, "O people, take it easy. He Whom you are calling is not deaf or absent. He is with you (i.e., by His Knowledge), He is Hearing and He is Near.".',enNarrator:'Abu Musa Al-Ash\'ari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #300'},
  {ar:'عن أبي هريرة رضي الله عنه قال‏:‏ قال ‏:‏ رسول الله صلى  الله عليه وسلم ‏:‏ ‏ "‏ ثلاث دعوات مستجابات لا شك فيهن‏:‏ دعوة المظلوم، ودعوة المسافر، ودعوة الوالد على ولده‏"‏ ‏(‏‏(‏رواه أبو داود، والترمذي وقال‏:‏ حديث حسن‏)‏‏)‏ وليس في رواية أبي داود‏:‏ “على ولده”',en:'The Messenger of Allah (ﷺ) said, "Three supplications are answered without doubt. The supplication of the oppressed, the supplication of the traveller, and the supplication of the parent for his son.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #301'},
  {ar:'عن أبي موسي الأشعري رضي الله عنه أن رسول الله كان إذا خاف قوماً قال‏:‏ ‏ "‏ اللهم إنا نجعلك في نحورهم ، ونعوذ بك من شرورهم‏"‏ ‏(‏‏(‏رواه أبو داود، والنسائي بإسناد صحيح‏)‏‏)‏‏.‏',en:'When the Messenger of Allah (ﷺ), feared mischief from a people, he would supplicate: "Allahumma inna naj\'aluka fi nuhurihim, wa na\'udhu bika min shururihim (O Allah! We ask You to face them, and seek Your Protection against their evil.".',enNarrator:'Abu Musa Al-Ashari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #302'},
  {ar:'-عن خولة بنت حكيم رضي الله عنها قالت‏:‏ سمعت رسول الله صلى الله عليه وسلم  يقول‏:‏ ‏ "‏من نزل منزلاً ثم قال‏:‏ أعوذ بكلمات الله التامات من شر ما خلق‏:‏ لم يضره شيء حتي يرتحل من منزله ذلك‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "Whosoever alights somewhere and says: \'A\'udhu bikalimat-illahit-tammati min sharri ma khalaqa (I seek refuge with the Perfect Words of Allah from the evil of what He has created),\' nothing will harm him until he leaves that place.".',enNarrator:'Khaulah bint Hakim (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #303'},
  {ar:'عن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم  قال‏:‏ ‏ "‏السفر قطعة من العذاب، يمنع أحدكم طعامه، وشرابه ونومه، فإذا قضى أحدكم نهمته من سفره، فليعجل إلى أهله‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏  ‏نهمته‏ ‏ ‏:‏ مقصوده',en:'The Messenger of Allah (ﷺ) said, "Travelling is a torment because it deprives a traveller of his food, drink and sleep. So when one of you has accomplished his purpose of journey, let him return home quickly.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #305'},
  {ar:'عن جابر رضي الله عنه أن رسول الله صلى  الله عليه وسلم  قال‏:‏ ‏ "‏إذا أطال أحدكم الغيبة فلا يطرقن أهله ليلاً‏"‏‏ وفي رواية أن رسول الله صلى الله عليه وسلم  نهى أن يطرق الرجل أهله ليلاً‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'The Messenger of Allah (ﷺ) said, "When one of you stays away (from his family) for a long period of time, let him not surprise his family by night."In another narration, Jabir (May Allah be pleased with him) said: The Messenger of Allah (ﷺ) prohibited us from coming back to our family at night..',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #306'},
  {ar:'وعن أنس رضي الله عنه قال‏:‏ كان رسول الله صلى الله عليه وسلم  لا يطرق أهله ليلاً، وكان يأتيهم غدوة أو عشية‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏  ‏الطروق‏ ‏ ‏:‏المجيء في الليل‏.‏',en:'The Messenger of Allah (ﷺ) would not come (back) to his family by night. He used to come in the morning or in the evening (before dark)..',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #307'},
  {ar:'وعن أنس رضي الله عنه قال‏:‏ أقبلنا مع النبي صلى الله عليه وسلم ، حتي إذ كنا بظهر المدينة، قال‏:‏ ‏ "‏آيبون، تائبون ، عابدون ، لربنا حامدون‏"‏ فلم يزل يقول ذلك حتي قدمنا المدينة، ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'We returned with the Prophet (ﷺ) from a journey; and when we entered the suburbs of Al- Madinah, he (ﷺ) said: "Ayibuna, ta\'ibuna, \'abiduna, li-Rabbina hamidun (We are returning in safety, turning to our Rubb, worshipping Him and praising Him)." He (ﷺ) continued repeating these words till we entered Al-Madinah..',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #308'},
  {ar:'عن كعب بن مالك رضي الله عنه أن رسول الله صلى  الله عليه وسلم  كان إذا قدم من سفر بدأ بالمسجد فركع فيه ركعتين ‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'Whenever the Messenger of Allah (ﷺ) returned from a journey, he would proceed straight to the mosque and perform two Rak\'ah of (optional) prayer..',enNarrator:'Ka\'b bin Malik (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #309'},
  {ar:'عن أبي هريرة رضي الله عنه قال‏:‏ قال رسول الله صلى  الله عليه وسلم  ‏:‏ ‏ "‏لا يحل لامرأة تؤمن بالله واليوم الآخر تسافر مسيرة يوم وليلة إلا مع ذي محرم عليها‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'The Messenger of Allah (ﷺ) said, "It is not permissible for a woman who believes in Allah and the Last Day to make a journey of one day and night unless she is accompanied by a Mahram (husband or any other relative to whom she is prohibited to marry).".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #310'},
  {ar:'وعن ابن عباس رضي الله عنهما أنه سمع النبي صلى الله عليه وسلم يقول‏:‏ ‏"‏لا يخلون رجل بامرأة إلا ومعها ذو محرم، ولا تسافر المرأة إلا مع ذي محرم‏"‏ فقال له رجل‏:‏ يا رسول الله إن امرأتي خرجت حاجّة، وإني اكتتبت في غزوة كذا وكذا‏؟‏ قال‏:‏ ‏"‏انطلق فحج مع امرأتك‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "No man must not be alone with a woman except in the presence of her (Mahram). No woman should travel except in company of a (Mahram)." A man said: "O Messenger of Allah! I have been enrolled for such and such expedition, and my wife left for Hajj." He (ﷺ) said to him, "Go and perform Hajj with your wife.".',enNarrator:'Ibn \'Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #311'},
  {ar:'عن أبي أمامة رضي الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏ اقرءوا القرآن فإنه يأتي يوم القيامة شفيعًا لأصحابه‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "Read the Qur\'an, for it will come as an intercessor for its reciters on the Day of Resurrection.".',enNarrator:'Abu Umamah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #312'},
  {ar:'وعن النواس بن سمعان رضي الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏يؤتى يوم القيامة بالقرآن وأهله الذين كانو يعملون به في الدنيا تقدمه سورة البقرة وآل عمران تحاجان عن صاحبهما ‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "The Qur\'an and its people who applied it, will be brought on the Day of Resurrection preceded with Surat Al-Baqarah and Surat Al-\'Imran arguing on behalf of those who applied them.".',enNarrator:'An-Nawwas bin Sam\'an (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #313'},
  {ar:'- وعن عثمان بن عفان رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏خيركم من تعلم القرآن وعلمه‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "The best amongst you is the one who learns the Qur\'an and teaches it.".',enNarrator:'\'Uthman bin \'Affan (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #314'},
  {ar:'وعن عائشة رضي الله عنها قالت‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏الذي يقرأ القرآن وهو ماهر به مع السفرة الكرام البررة، والذي يقرأ القرآن ويتتعتع فيه وهو عليه شاق له أجران‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "The one who is proficient in the recitation of the Qur\'an will be with the honourable and obedient scribes (angels) and he who recites the Qur\'an and finds it difficult to recite, doing his best to recite it in the best way possible, will have two rewards.".',enNarrator:'\'Aishah (May Allah be pleased with her) reported:',ref:'Riyad as-Salihin #315'},
  {ar:'وعن أبي موسى الأشعري رضي الله عنه‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏مثل المؤمن الذي يقرأ القرآن مثل الأترجة‏:‏ ريحها طيب، وطعمها طيب، ومثل المؤمن الذي لا يقرأ القرآن كمثل التمرة‏:‏ لا ريح لها وطعمها حلو، ومثل المنافق الذي يقرأ القرآن كمثل الريحانة‏:‏ ريحها طيب وطعمها مر، ومثل المنافق الذي لايقرأ القرآن كمثل الحنظلة‏:‏ ليس له ريح وطعمها مر‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "The believer who recites the Qur\'an is like a citron whose fragrance is sweet and whose taste is delicious. A believer who does not recite the Qur\'an is like a date-fruit which has no fragrance but has a sweet taste. The hypocrite who recites the Qur\'an is like basil whose fragrance is so sweet, but its taste is bitter. The hypocrite who does not recite the Qur\'an is like a colocynth which has no fragrance and its taste is bitter.".',enNarrator:'Abu Musa Al-Ash\'ari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #316'},
  {ar:'وعن عمر بن الخطاب رضي الله عنه‏:‏ أن النبي صلى الله عليه وسلم قال ‏:‏ ‏ "‏ إن الله يرفع بهذا الكتاب أقوامًا ويضع به آخرين‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "Verily, Allah elevates some people with this Qur\'an and abases others.".',enNarrator:'\'Umar bin Al-Khattab (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #317'},
  {ar:'وعن ابن عمر رضي الله عنهما‏:‏ عن النبي صلى الله عليه وسلم قال ‏:‏‏"‏ لا حسد إلا في اثنتين‏:‏ رجل آتاه الله القرآن، فهو يقوم به آناء الليل وآناء النهار، ورجل آتاه الله مالا، فهو ينفقه آناء الليل وآناء النهارِ‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏ (1) ‏.‏',en:'The Prophet (ﷺ) said: "Envy is justified in regard to two types of persons only: a man whom Allah has given knowledge of the Qur\'an, and so he recites it during the night and during the day; and a man whom Allah has given wealth and so he spends from it during the night and during the day.".',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #318'},
  {ar:'وعن البراء بن عازب  رضي الله عنهما قال‏:‏ كان رجل يقرأ سورة الكهف، وعنده فرس مربوط بشطنين فتغشته سحابة فجعلت تدنو، وجعل فرسه ينفر منها‏.‏ فلما أصبح أتى النبي صلى الله عليه وسلم ، فذكر له ذلك فقال ‏:‏‏ "‏ تلك السكينة تنزلت للقرآن‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'A man was reciting Surat Al-Kahf, and a horse was tied with two ropes beside him. As he was reciting, a cloud overshadowed him, and as it began to come nearer and nearer, the horse began to trample voilently. The man came to the Messenger of Allah (ﷺ) in the morning and mentioned the incident to him. He (ﷺ) said, "That was tranquillity which descended as a result of the recitation of the Qur\'an." .',enNarrator:'Al-Bara\' bin \'Azib (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #319'},
  {ar:'وعن ابن مسعود رضي الله عنه قال ‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏من قرأ حرفًا من كتاب الله فله حسنة، والحسنة بعشر أمثالها لا أقول‏:‏ ألم حرف، ولكن ألف حرف، ولام حرف، وميم حرف‏"‏‏(‏‏(‏راوه الترمذي وقال‏:‏ حديث حسن صحيح‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Whoever recites a letter from the Book of Allah, he will be credited with a good deed, and a good deed gets a ten-fold reward. I do not say that Alif-Lam-Mim is one letter, but Alif is a letter, Lam is a letter and Mim is a letter.".',enNarrator:'Ibn Mas\'ud (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #320'},
  {ar:'وعن ابن عباس رضي الله عنهما قال ‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏إن الذي  ليس في جوفه شيء من القرآن كالبيت الخرب‏"‏‏.‏ ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن صحيح‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "He who does not memorize any part from the Qur\'an he is like the ruined house.\'\'  .',enNarrator:'Ibn `Abbas (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #321'},
  {ar:'وعن عبد الله بن عمرو بن العاص رضي الله عنهماعن النبي صلى الله عليه وسلم قال‏:‏ ‏ "‏يقال لصاحب القرآن‏:‏ اقرأ وارتقِ ورتل كما كنت ترتل في الدنيا، فإن منزلتك عند آخر آية تقرؤها‏"‏‏.‏ ‏(‏‏(‏رواه أبو داود والترمذي وقال‏:‏ حديث حسن صحيح‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "The one who was devoted to the Qur\'an will be told on the Day of Resurrection: \'Recite and ascend (in ranks) as you used to recite when you were in the world. Your rank will be at the last Ayah you recite."\'.',enNarrator:'\'Abdullah bin \'Amr bin Al-\'As (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #322'},
  {ar:'عن أبي موسى رضي الله عنه عن النبي صلى الله عليه وسلم قال ‏ "‏تعاهدوا هذا القرآن فوالذي نفس محمد بيده لهو أشد تفلتًا من الإبل في عقلها‏"‏‏.‏ ‏(‏‏(‏متفق عله‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "Read the Qur\'an regularly. By the One in Whose Hand Muhammad\'s soul is, it escapes from memory faster than a camel does from its tying ropes.".',enNarrator:'Abu Musa Al-Ash\'ari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #323'},
  {ar:'وعن ابن عمر رضي الله عنهما أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏إنما مثل صاحب القرآن كمثل الإبل المعقلة، إن عاهد عليها أمسكها، وإن أطلقها، ذهبت‏"‏ متفق عليه‏.‏',en:'The Messenger of Allah (ﷺ) said: "The parable of one who knows the Qur\'an by heart is as the parable of an owner of hobbled camel. If he remains vigilant, he will retain it; and if he neglects it, it will go away.".',enNarrator:'Ibn \'Umar (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #324'},
  {ar:'وعن أبي هريرة رضي الله عنه قال ‏:‏سمعت رسول الله صلى الله عليه وسلم يقول‏:‏  ‏ "‏ما أذن الله لشيء ما أذن لنبي حسن الصوت يتغنى بالقرآن يجهر به ‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏',en:'I heard the Messenger of Allah (ﷺ) saying, "Allah does not listen so attentively to anything as He listens to the recitation of the Qur\'an by a Prophet who recites well with a melodious and audible voice.".',enNarrator:'Abu Hurairah (may Allah be pleased with him) reported:',ref:'Riyad as-Salihin #325'},
  {ar:'وعن أبي موسى الأشعري رضي الله عنه أن رسول الله صلى الله عليه وسلم قال له ‏:‏‏"‏ لقد أتيت مزمارا من مزامير آل داود ‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏  وفي روايه لمسلم ‏:‏ أن رسول الله صلى الله عليه وسلم قال له ‏:‏ ‏"‏ لو رأيتني وأنا أستمع لقراءتك البارحة‏"‏‏.‏',en:'The Messenger of Allah (ﷺ) said to him, "You have been given a Mizmar (sweet melodious voice) out of the Mazamir of Prophet Dawud (David).". And in a version narrated by Muslim "If you would have seen me, as I was listening to your recitation last night."',enNarrator:'Abu Musa Al-Ash\'ari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #326'},
  {ar:'وعن البراء بن عازب رضي الله عنهما قال ‏:‏سمعت النبي صلى الله عليه وسلم قرأ في العشاء بالتين والزيتون، فما سمعت أحدًا أحسن صوتا منه ‏.‏‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'I heard the Prophet (ﷺ) reciting Surat Wat-Teen Waz-Zaitun (Chapter 95) during the \'Isha\' prayer. I have never heard anyone reciting it in a more beautiful voice than his..',enNarrator:'Al-Bara\' bin \'Azib (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #327'},
  {ar:'وعن أبي لبابة بشير بن عبد المنذر رضي الله عنه قال، أ‏ن النبي صلى الله عليه وسلم قال‏:‏ من لم يتغنَ بالقرآن فليس منا ‏"‏‏.‏‏(‏‏(‏رواه أبو داود بإسناد جيد‏)‏‏)‏ ‏.‏',en:'The Prophet (ﷺ) said, "He who does not recite the Qur\'an in a pleasant tone is not of us.".',enNarrator:'Abu Lubabah Bashir bin \'Abdul-Mundhir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #328'},
  {ar:'وعن ابن مسعود رضي الله عنه قال‏:‏ قال لي النبي صلى الله عليه وسلم  ‏:‏‏"‏اقرأ علي القرآن ‏"‏، فقلت ‏:‏ يا رسول الله، أقرأ عليك وعليك أنزل ‏؟‏‏!‏ قال ‏:‏ ‏"‏إني أحب أن أسمعه من غيري‏"‏ فقرأت عليه سورة النساء حتى جئت إلى هذه الآية ‏:‏ ‏{‏فكيف إذا جئنا من كل أمة بشهيد وجئنا بك على هؤلاء شهيدا‏}‏ قال‏:‏ ‏"‏حسبك الآن‏"‏ فالتفت إليه، فإذا عيناه تذرفان ‏.‏‏(‏‏(‏متفق عليه‏)‏‏)‏ ‏.‏',en:'The Prophet (ﷺ) said to me, "Recite the Qur\'an to me." I said: "O Messenger of Allah! Shall I recite it to you when it was revealed to you?" He (ﷺ) said, "I like to hear it from others." Then I began to recite Surat An-Nisa\'. When I reached the Ayah: \'How will it be when We shall bring a witness from every people and bring you as a witness against them?\' (Having heard it) he said, "Enough! Enough!" When I looked at him, I found his eyes were overflowing with tears..',enNarrator:'Ibn Mas\'ud (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #329'},
  {ar:'عن أبي سعيد رافع بن المعلى رضي الله عنه قال ‏:‏ قال لي رسول الله صلى الله عليه وسلم ‏:‏‏"‏ألا أعلمك أعظم سورة في القرآن قبل أن تخرج من المسجد‏؟‏ فأخذ بيدي ، فلما أردنا أن نخرج قلت ‏:‏ يا رسول الله إنك قلت لأعلمنك أعظم سورة في القرآن ‏؟‏ قال‏:‏ ‏"‏الحمد لله رب العالمين هي السبع المثاني، والقرآن العظيم الذي أوتيته ‏"‏‏.‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Shall I teach you the greatest Surah in the Qur\'an before you leave the mosque?" Then he (ﷺ), took me by the hand, and when we were about to step out, I reminded him of his promise to teach me the greatest Surah in the Qur\'an. He (ﷺ) said, "It is \'Alhamdu lillahi Rabbil \'Alamin (i.e., Surat Al-Fatihah) which is As-Sab\' Al-Mathani (i.e., the seven oft- repeated Ayat) and the Great Qur\'an which is given to me.".',enNarrator:'Abu Sa\'id Ar-Rafi\' bin Al-Mu\'alla (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #330'},
  {ar:'وعن أبي سعيد الخدري رضي الله عنه أن رسول الله صلى الله عليه وسلم قال في‏:‏‏{‏ قل هو الله أحد‏}‏‏:‏‏"‏ والذي نفسي بيده، إنها لتعدل ثلث القرآن‏"‏‏.‏  وفي رواية‏:‏ أن رسول الله صلى الله عليه وسلم قال لأصحابه‏:‏‏"‏ أيعجز أحدكم أن يقرأ بثلث القرآن في ليلة‏"‏ فشق ذلك عليهم، وقالوا‏:‏ أينا يطيق ذلك يارسول الله‏:‏ فقال ‏:‏‏"‏ ‏{‏قل هو الله أحد‏}‏ ثلث القرآن‏.‏‏"‏‏.‏ ‏(‏‏(‏ رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "By Him in Whose Hand my soul is, it is equivalent to one-third of the Qur\'an."According to another version, he (ﷺ) said to his Companions, "Is anyone of you incapable of reciting one-third of the Qur\'an in one night?" They considered it burdensome and said: "O Messenger of Allah, which of us can afford to do that?" He (ﷺ) said, "Surat Al-Ikhlas .',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported about Surat Al-Ikhlas (Chapter 112):',ref:'Riyad as-Salihin #331'},
  {ar:'وعنه أن رجل سمع رجلاً يقرأ‏:‏‏{‏قل هو الله احد‏}‏ يرددها فلما أصبح جاء إلى رسول الله صلى الله عليه وسلم، فذكر ذلك له وكان الرجل يتقالها فقال رسول الله صلى الله عليه وسلم ‏:‏‏ "‏ والذي نفسي بيده، إنها لتعدل ثلث القرآن‏"‏‏.‏ ‏(‏‏(‏رواه البخاري ‏)‏‏)‏‏.‏',en:'A man heard another reciting Surat Al-Ikhlas repeatedly. The next morning he came to the Messenger of Allah (ﷺ) and informed him about it as if he considered it to be of little reward. On that the Messenger of Allah (ﷺ) said, "By Him in Whose Hand my soul is, this Surah is equal to one-third of the Qur\'an.".',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #332'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم قال في‏:‏‏{‏ قل هو الله أحد‏}‏  ‏ "‏إنها تعدل ثلث القرآن‏"‏‏.‏‏(‏‏(‏ رواه مسلم ‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Surat Ikhlas is equivalent to one-third of the Qur\'an.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #333'},
  {ar:'وعن أنس رضي الله عنه أن رجلا قال‏:‏ يارسول الله إني أحب هذه السورة ‏"‏قل هو الله أحد‏"‏‏:‏‏"‏إن حبها أدخلك الجنة‏"‏ ‏(‏‏(‏رواه الترمذي وقال‏:‏ حديث حسن- رواه البخاري في صحيحه تعليقًا‏)‏‏)‏‏.‏',en:'A man said: "O Messenger of Allah! I love Surat-Al-Ikhlas .',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #334'},
  {ar:'وعن عقبة بن عامر رضي الله عنه أن رسول الله صلى الله عليه وسلم قال ‏:‏‏ "‏ ألم ترَ آيات أنزلت هذه الليلة لم يرَ مثلهن قط ‏؟‏ قل أعوذ برب الفلق، وقل أعوذ برب الناس ‏"‏‏.‏‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said: "Do you not know that last night certain Ayat were revealed the like of which there is no precedence. They are: \'Say: I seek refuge with (Allah) the Rubb of the daybreak\' (Surah 113), and \'Say: I seek refuge with (Allah) the Rubb of mankind\' (Surah 114).".',enNarrator:'\'Uqbah bin \'Amir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #335'},
  {ar:'وعن أبي سعيد الخدري رضي الله عنه قال ‏:‏ كان رسول الله صلى الله عليه وسلم يتعوذ من الجان، وعين الإنسان، حتى نزلت المعوذتان، فلما نزلتا، أخذ بهما وترك ما سواهما ‏.‏  (‏‏(‏رواه الترمذي وقال ‏:‏حديث حسن ‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) used to seek protection against the evil of jinn and the evil eyes till Surat Al-Falaq and Surat An-Nas were revealed. After they were revealed, he took to them for seeking Allah\'s protection and left everything besides them..',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #336'},
  {ar:'وعن أبي هريرة رضي الله عنه عن النبي صلى الله عليه وسلم قال ‏:‏‏"‏ من القرآن سورة ثلاثون آية شفعت لرجل حتى غفرت له ،وهي‏:‏ تبارك الذي بيده الملك ‏"‏‏.‏ ‏(‏‏(‏رواه أبو داود والترمذي وقال ‏:‏‏"‏ حديث حسن ، وفي رواية أبي داود‏:‏ ‏"‏تشفع ‏"‏‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "There is a Surah in the Qur\'an which contains thirty Ayat which kept interceding for a man until his sins are forgiven. This Surah is \'Blessed is He in Whose Hand is the dominion.\' (Surat Al-Mulk 67).".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #337'},
  {ar:'وعن أبي مسعود البدري رضي الله عنه عن النبي صلى الله عليه وسلم قال ‏:‏‏ "‏ من قرأ بالآيتين من آخر سورة البقرة في ليلة كفتاه ‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'I heard the Prophet (ﷺ) saying, "He who recites the two Ayat at the end of Surat Al-Baqarah at night, they will suffice him.".',enNarrator:'Abu Mas\'ud Al-Badri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #338'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم قال ‏:‏‏ "‏ لا تجعلوا بيوتكم مقابر، إن الشيطان ينفر من البيت الذي تقرأ فيه سورة البقرة‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying: "Do not turn your houses into graveyards. Satan runs away from the house in which Surat Al-Baqarah is recited.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #339'},
  {ar:'وعن أبي بن كعب رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏‏"‏ يا أبا المنذر أتدري أي آية من كتاب الله معك أعظم ‏؟‏ قلت‏:‏ الله لا إله إلا هو الحي القيوم، فضرب في صدري وقال ‏:‏‏"‏ ليهنك العلم أبا المنذر‏"‏‏.‏ ‏(‏‏(‏رواه مسلم ‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said: "Abu Mundhir! Do you know which Ayah in Allah\'s Book is the greatest?" I replied: "It is \'Allah la ilaha illa Huwal-Haiyul-Qayum (Allah! none has the right to be worshipped but He, the Ever Living...)\'." (2:256) Thereupon he (ﷺ) patted me in the chest and said, "Rejoice by this knowledge, O Abu Mundhir!".',enNarrator:'Ubayy bin Ka\'b (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #340'},
  {ar:'وعن أبي الدرداء رضي الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏"‏من حفظ عشر آيات من أول سورة الكهف، عصم من الدجال‏"‏ وفي رواية‏:‏ ‏"‏من آخر سورة الكهف‏"‏ ‏(‏‏(‏رواهما مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said: "Whoever commits to memory the first ten Ayat of the Surat Al-Kahf, will be protected from (the trial of) Ad-Dajjal (Antichrist).".In another narration, the Messenger of Allah (ﷺ) said: "(Whoever commits to memory) the last ten Ayat of Surat Al-Kahf, he will be protected from (the trial of) Ad-Dajjal (Antichrist)."',enNarrator:'Abud-Darda\' (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #342'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏ما اجتمع قوم في بيت من بيوت الله يتلون كتاب الله، ويتدارسونه بينهم، إلا نزلت عليهم السكينة، وغشيتهم الرحمة، وحفتهم الملائكة، وذكرهم الله فيمن عنده‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Any group of people that assemble in one of the Houses of Allah to recite the Book of Allah, learning and teaching it, tranquility will descend upon them, mercy will engulf them, angels will surround them and Allah will make mention of them to those (the angels) in His proximity.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #344'},
  {ar:'-وعن أبي هريرة رضي الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏إن أمتي يدعون يوم القيامة غرًا محجلين من آثار الوضوء فمن استطاع منكم أن يطيل غرته، فليفعل‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying: "On the Day of Resurrection, my followers (or Ummah) will be summoned \'Al-Ghurr Al-Muhajjalun\' from the traces of Wudu\'. Whoever can increase the area of his radiance should do so.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #345'},
  {ar:'وعنه قال‏:‏ سمعت خليلي صلى الله عليه وسلم يقول‏:‏ ‏ "‏تبلغ الحلية من المؤمن حيث يبلغ الوضوء‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard my Khalil (the Messenger of Allah (ﷺ)) as saying, "The adornment of the believer (in Jannah) will reach the places where the water of Wudu\' reaches (his body).".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #346'},
  {ar:'وعن عثمان بن عفان رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏من توضأ فأحسن الوضوء، خرجت خطاياه من جسده حتى تخرج من تحت أظفاره‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "He who performs the Wudu\' perfectly (i.e., according to Sunnah), his sins will depart from his body, even from under his nails.".',enNarrator:'\'Uthman bin \'Affan (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #347'},
  {ar:'وعنه قال‏:‏ رأيت رسول الله  صلى الله عليه وسلم يتوضأ مثل وضوئي هذا ثم قال‏:‏ ‏ "‏من توضأ هكذا، غفر له ما تقدم من ذنبه، وكانت صلاته ومشيه إلى المسجد نافلة‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I saw the Messenger of Allah (ﷺ) performing Wudu\' the way I have just done it and said, "He who performs Wudu\' like this, his previous sins will be forgiven and his Salat and walking to the mosque will be considered as supererogatory act of worship.".',enNarrator:'\'Uthman bin \'Affan (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #348'},
  {ar:'-وعن أبي هريرة رضي الله عنه أن رسول الله  صلى الله عليه وسلم قال‏:‏ ‏ "‏إذا توضأ العبد المسلم - أو المؤمن- فغسل وجهه، خرج من وجهه كل خطيئة نظر إليها بعينيه مع الماء، أو مع آخر قطر الماء، فإذا غسل يديه، خرج من يديه كل خطيئة كان بطشتها يداه مع الماء، أو مع آخر قطر الماء، فإذا غسل رجليه، خرجت كل خطيئة مشتها رجلاه مع الماء، أو مع آخر قطر الماء، حتى يخرج نقيًا من الذنوب‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When a Muslim, or a believer, washes his face (in the course of Wudu\'), every sin which he committed with his eyes, will be washed away from his face with water, or with the last drop of water; when he washes his hands, every sin which is committed by his hands will be effaced from his hands with the water, or with the last drop of water; and when he washes his feet, every sin his feet committed will be washed away with the water, or with the last drop of water; until he finally emerges cleansed of all his sins.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #349'},
  {ar:'وعنه أن رسول الله صلى الله عليه وسلم قال ألا أدلكم على ما يمحو الله به الخطايا ويرفع به الدرجات قالوا بلى يارسول الله قال‏:‏ ‏ "‏إسباغ الوضوء على المكاره، وكثرة الخطا إلى المساجد، وانتظار الصلاة بعد الصلاة، فذلكم الرباط، فذلكم الرباط‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'Abu Hurairah (May Allah be pleased with him) reported that the Messenger of Allah (ﷺ) said, "Shall I not tell you something by which Allah effaces the sins and elevates ranks (in Jannah)?" The Companions said; "Certainly, O Messenger of Allah." He (ﷺ) said, "Performing the Wudu\' thoroughly in spite of difficult circumstances, walking with more paces to the mosque, and waiting for the next As- Salat (the prayer) after observing Salat; and that is Ar-Ribat, and that is Ar-Ribat.".',enNarrator:'',ref:'Riyad as-Salihin #351'},
  {ar:'وعن أبي مالك الأشعري رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏ "‏الطهور شطر الإيمان‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏ وقد سبق بطوله في باب الصبر‏.‏ وفي الباب حديث عمرو بن عبسة رضي الله عنه السابق في آخر باب الرجاء، وهو حديث عظيم، مشتمل على جمل من الخيرات‏.‏',en:'The Messenger of Allah (ﷺ) said: "Purification is half the Iman.".',enNarrator:'Abu Malik Al-Ash\'ari (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #352'},
  {ar:'وعن عمر بن الخطاب رضي الله عنه عن النبي صلى الله عليه وسلم  قال‏:‏‏"‏ما منكم من أحد يتوضا فيبلغ-أو فيسبغ الوضوء- ثم قال‏:‏ أشهد أن لا إله إلا الله وحده لا شريك له، وأشهد أن محمدًا عبده ورسوله، إلا فتحت له أبواب الجنة الثمانية يدخل من أيها شاء‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏  وزاد الترمذي‏:‏ ‏"‏اللهم اجعلني من التوابين واجعلني من المتطهرين‏"',en:'The Messenger of Allah (ﷺ) said, "Whoever of you performs Wudu\' carefully and then affirms: \'Ash-hadu an la ilaha illallahu Wahdahu la sharika Lahu, wa ash-hadu anna Muhammadan \'abduhu wa Rasuluhu .In the narration in At- Tirmidhi, it is added: "Allahummaj-\'alni minat-tawwabina, waj-\'alni minal-mutatahhirin (O Allah make me among those who repent and purify themselves)."',enNarrator:'\'Umar bin Al-Khattab (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #353'},
  {ar:'- عن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏لو يعلم الناس ما في النداء والصف الأول ثم لم يجدوا إلا أن يستهموا عليه لاستهموا عليه، ولو يعلمون ما في التهجير لاستبقوا إليه، ولو يعلمون ما في العتمة والصبح لأتوهما ولو حبوا‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏ ‏والاستهام‏:‏ الاقتراع‏.‏ والتهجير‏:‏ التبكير إلى الصلاة',en:'The Messenger of Allah (ﷺ) said: "Were people to know the blessing of pronouncing Adhan and the standing in the first row, they would even draw lots to secure these privileges. And were they to realize the reward of performing Salat early, they would race for it; and were they to know the merits of Salat after nightfall (\'Isha\') and the dawn (Fajr) Salat, they would come to them even if they had to crawl.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #354'},
  {ar:'وعن معاوية رضي الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏ "‏المؤذنون أطول الناس أعناقًا يوم القيامة‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying: "The Mu\'adhdhinun (callers to prayer) will have the longest necks on the Day of Resurrection.".',enNarrator:'Mu\'awiyah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #355'},
  {ar:'وعن عبد الله بن عبد الرحمن بن أبي صعصعة أن أبا سعيد الخدري رضي الله عنه قال له‏:‏ ‏ "‏إني أراك تحب الغنم والبادية فإذا كنت في غنمك- أو باديتك- فأذنت للصلاة، فارفع صوتك بالنداء، فإنه لا يسمع مدى صوت المؤذن جن، ولا إنس، ولا شيء، إلا شهد له يوم القيامة‏"‏ قال أبو سعيد‏:‏ سمعته من رسول الله صلى الله عليه وسلم ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) said to me: "I see that you like living among your sheep in wilderness. So whenever you are with your sheep or in wilderness and you want to call Adhan, you should raise your voice because whoever hears the Adhan, whether a human or jinn or any other creature, will testify for you on the Day of Resurrection." Abu Sa\'id added: "I heard this from the Messenger of Allah (ﷺ).".',enNarrator:'\'Abdullah bin \'Abdur-Rahman reported:',ref:'Riyad as-Salihin #356'},
  {ar:'- وعن أبي هريرة رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏ ‏ "‏إذا نودي بالصلاة، أدبر الشيطان، له ضراط حتى لا يسمع التأذين، فإذا قضي النداء أقبل، حتى ثوب بالصلاة أدبر حتى إذا قضي التثويب أقبل حتى يخطر بين المرء ونفسه يقول‏:‏ اذكر كذا، واذكر كذا- لما لم يذكر من قبل- حتى يظل الرجل ما يدري كم صلى‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When Adhan for Salat is pronounced, the devil takes to his heels and breaks wind with noise so as not to hear the call. When the Adhan is finished, he returns. When the Iqamah is announced, he turns his back, and after it is finished, he returns again to distract the attention of one and makes him remember things which he does not recall in his mind before the Salat, and says \'Remember this, and this,\' and thus causes one to forget how many Rak\'at he performed.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #357'},
  {ar:'وعن عبد الله بن عمرو بن العاص رضي الله عنهما أنه سمع رسول الله  صلى الله عليه وسلم يقول‏:‏ ‏ "‏إذا سمعتم النداء فقولوا مثل ما يقول، ثم صلوا علي، فإنه من صلى على صلاة صلى الله عليه بها عشرًا، ثم سلوا الله لي الوسيلة، فإنها منزلة في الجنة لا تنبغي إلا لعبد من عباد الله وأرجو أن أكون أنا هو، فمن سأل لي الوسيلة حلت له الشفاعة‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "When you hear the Adhan, repeat what the Mu\'adhdhin says. Then ask Allah to exalt my mention because everyone who does so will receive in return ten rewards from Allah. Then beseech Allah to grant me Al-Wasilah, which is a high rank in Jannah, fitting for only one of Allah\'s slaves; and I hope that I will be that man. If any one asks Al-Wasilah for me, it becomes incumbent upon me to intercede for him."',enNarrator:'\'Abdullah bin \'Amr bin Al-\'As (May Allah be pleased with them) reported:',ref:'Riyad as-Salihin #358'},
  {ar:'وعن أبي سعيد الخدري رضي الله عنه أن رسول الله  صلى الله عليه وسلم قال‏:‏ ‏ "‏إذا سمعتم النداء، فقولوا كما يقول المؤذن‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "When you hear the Mu\'adhdhin (pronouncing the call to Salat), repeat after him what he says.".',enNarrator:'Abu Sa\'id Al-Khudri (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #359'},
  {ar:'وعن جابر رضي الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏ "‏من قال حين يسمع النداء‏:‏ اللهم رب هذه الدعوة التامة، والصلاة القائمة، آت محمدًا الوسيلة والفضيلة، وابعثه مقامًا محمودًا الذي وعدته، حلت له شفاعتي يوم القيامة‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "He who says upon hearing the Adhan: \'Allahumma Rabba hadhihid-da\'wati-ttammati, was-salatil-qa\'imati, ati Muhammadanil-wasilata wal-fadhilata, wab\'athu maqaman mahmuda nilladhi wa \'adtahu .',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #360'},
  {ar:'وعن سعد بن أبي وقاص رضي الله عنه عن النبي صلى الله عليه وسلم أنه قال‏:‏‏ "‏من قال حين يسمع المؤذن‏:‏ أشهد أن لا إله إلا الله وحده لا شريك له، وأن محمدًا عبده ورسوله، رضيت بالله ربًا وبالإسلام دينًا، غفر له ذنبه‏"‏‏(‏‏(‏رواه الترمذي وقال حديث حسن‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "He who says after the Adhan: \'Ash-hadu an la ilaha illallah Wah-dahu la sharika Lahu; wa ash-hadu anna Muhammadan \'abduhu wa Rasuluhu, radhitu Billahi Rabban, wa bi Muhammadin Rasulan, wa bil Islami Dinan .',enNarrator:'Sa\'d bin Abu Waqqas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #361'},
  {ar:'وعن أنس قال : قَالَ رسول الله : « الدُّعَاءُ لا يُرَدُّ بَيْنَ الأَذَانِ وَالإقَامَةِ » . رواه أَبُو داود والترمذي ، وقال : ( حَدِيثٌ حَسَنٌ )',en:'The Messenger of Allah (ﷺ) said: "The supplication made between the Adhan and the Iqamah is never rejected.".',enNarrator:'Anas (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #362'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏"‏أرأيتم لو أن نهرًا بباب أحدكم يغتسل منه كل يوم خمس مرات، هل يبقى من درنه شيء‏؟‏‏"‏ قالوا‏:‏ لا يبقى من درنه شيء، قال‏:‏ ‏"‏فذلك مثل الصلوات الخمس، يمحو الله بهن الخطايا‏"‏‏.‏‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying, "Say, if there were a river at the door of one of you in which he takes a bath five times a day, would any soiling remain on him?" They replied, "No soiling would left on him." He (ﷺ) said, " That is the five (obligatory) Salat (prayers). Allah obliterates all sins as a result of performing them.".',enNarrator:'Abu Hurairahu (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #363'},
  {ar:'وعن جابر رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏‏ "‏مثل الصلوات الخمس كمثل نهر غمر جار على باب أحدكم يغتسل منه كل يوم خمس مرات‏"‏‏.‏‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "The similitude of the five (obligatory) Salat is like a river running at the door of one of you in which he takes a bath five times a day.".',enNarrator:'Jabiru (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #364'},
  {ar:'وعن ابن مسعود رضي الله عنه أن رجلا أصاب من امرأة قُبلةً، فأتى النبي صلى الله عليه وسلم فأخبره فأنزل الله تعالى‏:‏ ‏{‏أقم الصلاة طرفي النهار وزلفًا من الليل، إن الحسنات يذهبن السيئات‏}‏ فقال الرجل‏:‏ ألي هذا‏؟‏ قال‏:‏ ‏ "‏لجميع أمتي كلهم‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'A man kissed a woman. So he came to the Messenger of Allah (ﷺ) and informed him about it. Then Allah revealed this Ayah: "And perform the Salat, between the two ends of the day and in some hours of the night. Verily, the good deeds efface the evil deeds (i.e., minor sins)." (11:114) The man asked the Messenger of Allah (ﷺ) whether this applies to him only. The Messenger of Allah (ﷺ) said, "It applies to all of my Ummah.".',enNarrator:'Ibn Mas\'ud (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #365'},
  {ar:'عن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏‏ "‏الصلوات الخمس، والجمعة إلى الجمعة، كفارة لما بينهن، ما لم تغشَ الكبائر‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "The five (daily) Salat (prayers) and the Friday (prayer) to the Friday (prayer) expiate whatever (minor sins) may be committed in between, so long as major sins are avoided.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #366'},
  {ar:'وعن عثمان بن عفان رضي الله عنه قال‏:‏ سمعت النبي صلى الله عليه وسلم يقول‏:‏ ‏ "‏ما من امرئ مسلم تحضره صلاة مكتوبة فيحسن وضوءها وخشوعها وركوعها إلا كانت كفارة لما قبلها من الذنوب مالم تؤتَ كبيرة وذلك الدهر كله‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard Messenger of Allah (ﷺ) saying, "When the time for a prescribed Salat is due and a Muslim performs its Wudu\' and its acts of bowing and prostration properly, this Salat will be an expiation for his past sins, so long as he does not commit major sins, and this applies for ever.".',enNarrator:'\'Uthman bin \'Affan (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #367'},
  {ar:'عن أبي موسى رضي الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏‏ "‏من صلى البردين دخل الجنة‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'Messenger of Allah (ﷺ) said, "He who The observes Al-Bardan (i.e., Fajr and \'Asr prayers) will enter Jannah.".',enNarrator:'Abu Musa (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #368'},
  {ar:'وعن أبي زهير عمارة بن رؤيبة رضي الله عنه قال، سمعت رسول الله صلى الله عليه وسلم يقول‏:‏ ‏"‏لن يلج النار أحد صلى قبل طلوع الشمس وقبل غروبها‏"‏ (11) ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'I heard the Messenger of Allah (ﷺ) saying: "He who performs Salat (prayers) before the rising of the sun and before its setting, will not enter the Hell.".',enNarrator:'Abu Zuhair \'Umarah Ruwaibah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #369'},
  {ar:'وعن جندب بن سفيان رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏من صلى الصبح فهو في ذمة الله فانظر يابن آدم، لا يطلبنك الله من ذمته بشيء‏"‏‏.‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "He who offers the dawn (Fajr) prayers will come under the Protection of Allah. O son of Adam! Beware, lest Allah should call you to account in any respect from (for withdrawing) His Protection.".',enNarrator:'Jundub bin Sufyan (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #370'},
  {ar:'وعن أبي هريرة رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏يتعاقبون فيكم ملائكة بالليل، وملائكة بالنهار، ويجتمعون في صلاة الصبح وصلاة العصر، ثم يعرج الذين باتوا فيكم، فيسألهم الله -وهو أعلم بهم-‏:‏ كيف تركتم عبادي‏؟‏ فيقولون تركناهم وهم يصلون، وأتيناهم وهم يصلون‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "There are angels who take turns in visiting you by night and by day, and they all assemble at the dawn (Fajr) and the afternoon (\'Asr) prayers. Those who have spent the night with you, ascend to the heaven and their Rubb, Who knows better about them, asks: \'In what condition did you leave My slaves?\' They reply: \'We left them while they were performing Salat and we went to them while they were performing Salat."\'.',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #371'},
  {ar:'- وعن جرير بن عبد الله البجلي رضي الله عنه قال‏:‏ كنا عند النبي صلى الله عليه وسلم، فنظر إلى القمر ليلة البدر فقال‏:‏ ‏"‏إنكم سترون ربكم كما ترون هذا القمر، لاتضامون في رؤيته، فإن استطعتم أن لا تغلبو على صلاة قبل طلوع الشمس، وقبل غروبها فافعلوا‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏ ‏(‏‏(‏وفي رواية‏:‏ ‏"‏فنظر إلى القمر ليلة أربع عشرة‏"‏‏)‏‏)‏‏.‏',en:'We were sitting with the Messenger of Allah (ﷺ) when he looked at the full moon and observed, "You will see your Rubb in the Hereafter as you see this moon having no difficulty in seeing it. So try your best to perform the prayers before the rising of the sun and that before its setting.".',enNarrator:'Jarir bin \'Abdullah Al-Bajali (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #372'},
  {ar:'وعن بريدة رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم ‏:‏‏ "‏من ترك صلاة العصر فقد حبط عمله‏"‏ ‏(‏‏(‏رواه البخاري‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "He who misses the \'Asr Salat (deliberately), his deeds will be rendered nul and void.".',enNarrator:'Buraidah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #373'},
  {ar:'عن أبي هريرة رضي الله عنه أن النبي صلى الله عليه وسلم قال‏:‏ ‏ "‏ من غدا إلى المسجد أو راح، أعد الله له في الجنة نزلا كلما غدا أو راح‏"‏‏.‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "He who goes to the mosque in the morning or in the evening, Allah prepares for him a place in Jannah whenever he goes to the mosque in the morning and returns from it in the evening.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #374'},
  {ar:'وعنه أن النبي صلى الله عليه وسلم قال‏:‏‏ "‏من تطهر في بيته، ثم مضى إلى بيت من بيوت الله، ليقضي فريضة من فرائض الله كانت خطواته، إحداها تحط خطيئة، والأخرى ترفع درجة‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Prophet (ﷺ) said, "He who purifies (performs Wudu\') himself in his house and then walks to one of the houses of Allah (mosque) for performing an obligatory Salat, one step of his will wipe out his sins and another step will elevate his rank (in Jannah).".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #375'},
  {ar:'-وعن أبي بن كعب رضي الله عنه قال‏:‏ كان رجل من الأنصار لا أعلم أحدًا أبعد من المسجد منه، وكانت لا تخطئه صلاة‏!‏ فقيل له‏:‏ لو اشتريت حمارًا تركبه في الظلماء وفي الرمضاء قال‏:‏ ما يسرني أن منزلي إلى جنب المسجد إني أريد أن يكتب لي ممشاي إلى المسجد، ورجوعي إذا رجعت إلى أهلي، فقال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏قد جمع الله لك ذلك كله‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'There was a man of the Ansar whose house was the farthest from the mosque. As far as I know, he never missed Salat (in congregation). It was said to him: "If you buy a donkey, you may ride upon it in the dark nights and in the hot days." He said: "I do not like that my house should be situated close to the mosque. I desire that my walking towards the mosque and returning home be recorded to my credit." Upon this the Messenger of Allah (ﷺ) said, "Allah has gathered all (rewards) for you.".',enNarrator:'Ubayy bin Ka\'b (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #376'},
  {ar:'وعن جابر رضي الله عنه قال‏:‏ خلت البقاع حول المسجد فأراد بنو سلمة أن ينتقلوا قرب المسجد، فبلغ ذلك النبي صلى الله عليه وسلم فقال لهم‏:‏ ‏"‏بلغني أنكم تريدون أن تنتقلوا قرب المسجد‏؟‏ قالوا‏:‏ نعم يا رسول الله قد أردنا ذلك، فقال‏:‏ ‏"‏ بني سلمة دياركم تكتب آثاركم، دياركم تكتب آثاركم‏"‏ فقالوا‏:‏ ما يسرنا أنا كنا تحولنا‏"‏ ‏(‏‏(‏رواه مسلم، وروى البخاري معناه من رواية أنس‏)‏‏)‏‏.‏',en:'There were some plots of land lying vacant around the mosque. The people of Banu Salamah decided to move to this land and come nearer to the mosque. The Messenger of Allah (ﷺ) heard about it and said to them, "I have heard that you intend to move near the mosque." They said: "Yes, O Messenger of Allah! We have decided to do that." Thereupon the Messenger of Allah (ﷺ) said, "O Banu Salamah! Stay in your houses, because your footprints (when you come to the mosque) will be recorded." He said this twice. They said: "We would not have liked it, had we moved near the mosque.".',enNarrator:'Jabir (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #377'},
  {ar:'وعن أبي موسى الأشعري رضي الله عنه قال‏:‏ قال رسول الله صلى الله عليه وسلم‏:‏ ‏ "‏إن أعظم الناس أجرًا في الصلاة أبعدهم إليها ممشى، فأبعدهم، والذي ينتظر الصلاة حتى يصليها مع الإمام أعظم أجرًا من الذي يصليها ثم ينام‏"‏ ‏(‏‏(‏متفق عليه‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "The person who will receive the highest reward for Salat (prayer) is the one who comes to perform it in the mosque from the farthest distance. And he who waits for Salat to perform it with the Imam (in congregation) will have a greater reward than the one who observes it alone and then goes to sleep.".',enNarrator:'Abu Musa (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #378'},
  {ar:'وعن بريدة رضي الله عنه عن النبي صلى الله عليه وسلم ‏:‏ ‏ "‏بشروا المشائين في الظلم إلى المساجد بالنور التام يوم القيامة‏"‏ ‏(‏‏(‏رواه  أبو داود والترمذي‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Convey glad tidings to those who walk to the mosque in the darkness. For they will be given full light on the Day of Resurrection.".',enNarrator:'Buraidah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #379'},
  {ar:'وعن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم قال‏:‏ ‏"‏ألا أدلكم على ما يمحو الله به الخطايا، ويرفع به الدرجات‏؟‏ ‏"‏ قالوا بلى يا رسول الله‏.‏ قال‏:‏ ‏"‏إسباغ الوضوء على المكاره، وكثرة الخطا إلى المساجد، وانتظار الصلاة بعد الصلاة، فذلكم الرباط، فذلكم الرباط‏"‏ ‏(‏‏(‏رواه مسلم‏)‏‏)‏‏.‏',en:'The Messenger of Allah (ﷺ) said, "Shall I not tell you something by which Allah effaces the sins and elevates the ranks (in Jannah)." The Companions said: "Yes (please tell us), O Messenger of Allah." He said, "Performing the Wudu\' properly in spite of difficult circumstances, walking with more paces to the mosque, and waiting for the next Salat (prayer) after a observing Salat; and that is Ar-Ribat, and that is Ar-Ribat.".',enNarrator:'Abu Hurairah (May Allah be pleased with him) reported:',ref:'Riyad as-Salihin #380'}
];

/**
 * Get a daily Qur'anic quote based on the day of the year.
 */
function getDailyQuranicQuote(lang) {
  var now = new Date();
  var start = new Date(now.getFullYear(), 0, 0);
  var diff = now - start;
  var oneDay = 1000 * 60 * 60 * 24;
  var dayOfYear = Math.floor(diff / oneDay);
  var idx = dayOfYear % QURANIC_QUOTES.length;
  var q = QURANIC_QUOTES[idx];
  return { text: q[lang] || q.en, ref: q.ref };
}

/**
 * Get a daily Hadith based on the day of the year.
 */
function getDailyHadith(lang) {
  var now = new Date();
  var start = new Date(now.getFullYear(), 0, 0);
  var diff = now - start;
  var oneDay = 1000 * 60 * 60 * 24;
  var dayOfYear = Math.floor(diff / oneDay);
  var idx = dayOfYear % DAILY_HADITHS.length;
  var h = DAILY_HADITHS[idx];
  if (lang === 'ar') {
    return { text: h.ar, narrator: '', ref: h.ref };
  }
  return { text: h.en, narrator: h.enNarrator || '', ref: h.ref };
}


var TRANSLATIONS = {
  en: {
    'nav.home': 'Home', 'nav.calendar': 'Calendar', 'nav.holidays': 'Holidays',
    'nav.history': 'History', 'nav.figures': 'Figures', 'nav.converter': 'Date Converter',
    'nav.search': 'Search', 'nav.language': 'Language', 'nav.widget': 'Widget',
    'home.download_pdf': 'Download Hijri PDF', 'home.share': 'Share',
    'home.daily_hadith': 'Daily Hadith',
    'calendar.today': 'Today', 'calendar.hijri_date': 'Hijri Date',
    'calendar.gregorian_date': 'Gregorian Date', 'calendar.month': 'Month',
    'calendar.year': 'Year', 'calendar.next_month': 'Next Month',
    'calendar.prev_month': 'Previous Month', 'calendar.go_to_today': 'Go to Today',
    'holidays.title': 'Islamic Holidays', 'holidays.upcoming': 'Upcoming Holidays',
    'holidays.days_until': '{days} days until {holiday}',
    'holidays.major': 'Major Holiday', 'holidays.minor': 'Minor Holiday',
    'holidays.all_holidays': 'All Holidays for {year} AH',
    'history.title': 'This Day in Islamic History', 'history.on_this_day': 'On this day...',
    'history.events': 'Historical Events', 'history.figures': 'Historical Figures',
    'converter.title': 'Date Converter', 'converter.from': 'From', 'converter.to': 'To',
    'converter.gregorian': 'Gregorian', 'converter.hijri': 'Hijri',
    'converter.convert': 'Convert', 'converter.result': 'Result', 'converter.swap': 'Swap',
    'search.placeholder': 'Search holidays, events, figures...',
    'search.results': 'Search Results',
    'search.no_results': 'No results found for "{query}"', 'search.clear': 'Clear search',
    'common.loading': 'Loading...', 'common.error': 'An error occurred',
    'common.retry': 'Retry', 'common.back': 'Back', 'common.next': 'Next',
    'common.previous': 'Previous', 'common.close': 'Close', 'common.save': 'Save',
    'common.cancel': 'Cancel', 'common.ah': 'AH', 'common.ce': 'CE',
    'common.share': 'Share', 'common.print': 'Print',
    'meta.title': 'HijriToday \u2014 Islamic Hijri Calendar',
    'meta.description': 'Your comprehensive Islamic calendar with Hijri-Gregorian conversion, holiday tracking, and daily Islamic history.',
    'meta.og_title': 'HijriToday',
    'meta.og_description': 'Track Islamic holidays, convert dates, and explore Islamic history \u2014 all in one place.',
    'cat.all': 'All',
    'cat.prophet': 'Prophet',
    'cat.leader': 'Leader',
    'cat.warrior': 'Warrior',
    'cat.scientist': 'Scientist',
    'cat.scholar': 'Scholar',
    'cat.poet': 'Poet',
    'cat.philosopher': 'Philosopher',
    'cat.architect': 'Architect',
    'cat.explorer': 'Explorer',
    'cat.activist': 'Activist',
    'cat.mystic': 'Mystic',
    'cat.inventor': 'Inventor',
    'cat.writer': 'Writer',
    'cat.athlete': 'Athlete',
    'cat.philanthropist': 'Philanthropist',
    'cat.visionary': 'Visionary',
    'cat.statesman': 'Statesman',
    'cat.economist': 'Economist',
    'cat.admiral': 'Admiral',
    'cat.merchant': 'Merchant',
    'cat.builder': 'Builder',
    'cat.reformer': 'Reformer',
    'cat.engineer': 'Engineer',
    'figures.subtitle': '100 notable Muslim personalities who shaped history — scholars, scientists, leaders, poets, and more.',
    'figures.birthday': 'Birthday',
    'figures.achievements': 'Key Achievements',
    'figures.no_results': 'No figures found matching your criteria.',
    'figures.born_today': '{count} notable Muslim{plural} born on {month} {day}',
    'figures.no_birthday': 'No recorded birthdays today. Showing featured figures.',
    'calendar.legend_holiday': 'Holiday',
    'calendar.legend_other': 'Other month',
    'calendar.swipe_hint': 'Swipe left or right to navigate months',
    'calendar.date_details': 'Date Details',
    'calendar.born_on': 'Born on this day',
    'events.all': 'All Holidays',
    'events.observance': 'Observance',
    'events.public': 'Public Holiday',
    'events.not_public': 'Not Public',
    'history.browse_date': 'Browse another date:',
    'history.go': 'Go',
    'history.showing': 'Showing events for {date}',
    'history.quick_links': 'Quick Links',
    'converter.subtitle': 'Convert between Hijri and Gregorian dates instantly',
    'converter.day': 'Day',
    'converter.month': 'Month',
    'converter.year': 'Year',
    'converter.copy_result': 'Copy Result',
    'converter.copied': 'Copied!',
    'converter.common': 'Common Conversions',
    'converter.note': 'Important Note',
    'converter.note_text': 'This converter supports two calendar algorithms: Umm al-Qura (KACST, the official Saudi calendar) and Kuwaiti tabular. Use the Algorithm toggle in the top-right navbar to switch between them. Both are arithmetical calendars and may differ from actual lunar sighting by ±1 day. For religious observances, always confirm with your local moon-sighting authority.',
    'converter.invalid_gregorian': 'Please enter a valid Gregorian calendar date (e.g. 2026-04-27).',
    'converter.invalid_hijri': 'Please enter a valid Hijri date — some months only have 29 days.',
    'converter.algorithm_note': 'Umm al-Qura (KACST) by default. Switch to Kuwaiti via the Algorithm toggle in the navbar.',
    'search.title': 'Search HijriToday',
    'search.description': 'Find Islamic holidays, historical events, notable figures, and convert dates.',
    'search.try': 'Try:',
    'search.holidays': 'Holidays',
    'search.events': 'Events',
    'search.figures': 'Figures',
    'search.dates': 'Date Conversions',
    'search.hijri_year': 'Hijri Year',
    'home.notable_muslims': 'Notable Muslims born on this day',
    'home.all_holidays': 'All Holidays',
    'home.converter_cta': 'Instantly convert between Hijri and Gregorian dates. Perfect for planning events, tracking holidays, and more.',
    'home.date_adjust': 'Date Adjustment',
    'home.history_today': 'On This Day in Islamic History', 'home.history_placeholder': 'Historical events for today will appear here...',
    'footer.disclaimer': 'Hijri calculations may differ from lunar sighting by +/-1 day.',
    'footer.set_homepage': 'Set as Homepage', 'footer.bookmark': 'Bookmark', 'footer.share': 'Share',
    'footer.feedback': 'Feedback & Suggestions',
    'footer.share_title': 'Share', 'footer.copy_link': 'Copy Link', 'footer.link_copied': 'Link copied!',
    'footer.homepage_hint': 'Use your browser\'s settings to set this page as your homepage.',
    'footer.bookmark_hint': 'Press Ctrl+D (Cmd+D on Mac) to bookmark this page.',
    'common.day': 'day', 'common.days': 'days', 'common.ago': 'ago',
  },
  ar: {
    'nav.home': '\u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629', 'nav.calendar': '\u0627\u0644\u062A\u0642\u0648\u064A\u0645',
    'nav.holidays': '\u0627\u0644\u0639\u0637\u0644\u0627\u062A', 'nav.history': '\u0627\u0644\u062A\u0627\u0631\u064A\u062E',
    'nav.figures': '\u0627\u0644\u0634\u062E\u0635\u064A\u0627\u062A', 'nav.converter': '\u0645\u062D\u0648\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E',
    'nav.search': '\u0627\u0644\u0628\u062D\u062B', 'nav.language': '\u0627\u0644\u0644\u063A\u0629', 'nav.widget': '\u0627\u0644\u0648\u064A\u062F\u062C\u062A',
    'home.download_pdf': '\u062A\u0646\u0632\u064A\u0644 \u062A\u0642\u0648\u064A\u0645 PDF',
    'home.daily_hadith': '\u0627\u0644\u062D\u062F\u064A\u062B \u0627\u0644\u064A\u0648\u0645\u064A',
    'calendar.today': '\u0627\u0644\u064A\u0648\u0645', 'calendar.hijri_date': '\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0647\u062C\u0631\u064A',
    'calendar.gregorian_date': '\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F\u064A',
    'calendar.month': '\u0627\u0644\u0634\u0647\u0631', 'calendar.year': '\u0627\u0644\u0633\u0646\u0629',
    'calendar.next_month': '\u0627\u0644\u0634\u0647\u0631 \u0627\u0644\u062A\u0627\u0644\u064A',
    'calendar.prev_month': '\u0627\u0644\u0634\u0647\u0631 \u0627\u0644\u0633\u0627\u0628\u0642',
    'calendar.go_to_today': '\u0627\u0644\u0630\u0647\u0627\u0628 \u0625\u0644\u0649 \u0627\u0644\u064A\u0648\u0645',
    'holidays.title': '\u0627\u0644\u0639\u0637\u0644\u0627\u062A \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629',
    'holidays.upcoming': '\u0627\u0644\u0639\u0637\u0644\u0627\u062A \u0627\u0644\u0642\u0627\u062F\u0645\u0629',
    'holidays.days_until': '\u0628\u0627\u0642\u064A {days} \u064A\u0648\u0645 \u0639\u0644\u0649 {holiday}',
    'holidays.major': '\u0639\u0637\u0644\u0629 \u0631\u0626\u064A\u0633\u064A\u0629',
    'holidays.minor': '\u0639\u0637\u0644\u0629 \u062B\u0627\u0646\u0648\u064A\u0629',
    'holidays.all_holidays': '\u062C\u0645\u064A\u0639 \u0627\u0644\u0639\u0637\u0644\u0627\u062A \u0644\u0639\u0627\u0645 {year} \u0647\u0640',
    'history.title': '\u0647\u0630\u0627 \u0627\u0644\u064A\u0648\u0645 \u0641\u064A \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A',
    'history.on_this_day': '\u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u064A\u0648\u0645...',
    'history.events': '\u0627\u0644\u0623\u062D\u062F\u0627\u062B \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629',
    'history.figures': '\u0627\u0644\u0634\u062E\u0635\u064A\u0627\u062A \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629',
    'converter.title': '\u0645\u062D\u0648\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E',
    'converter.from': '\u0645\u0646', 'converter.to': '\u0625\u0644\u0649',
    'converter.gregorian': '\u0645\u064A\u0644\u0627\u062F\u064A', 'converter.hijri': '\u0647\u062C\u0631\u064A',
    'converter.convert': '\u062A\u062D\u0648\u064A\u0644', 'converter.result': '\u0627\u0644\u0646\u062A\u064A\u062C\u0629',
    'converter.swap': '\u062A\u0628\u062F\u064A\u0644',
    'search.placeholder': '\u0627\u0628\u062D\u062B \u0639\u0646 \u0627\u0644\u0639\u0637\u0644\u0627\u062A \u0648\u0627\u0644\u0623\u062D\u062F\u0627\u062B \u0648\u0627\u0644\u0634\u062E\u0635\u064A\u0627\u062A...',
    'search.results': '\u0646\u062A\u0627\u0626\u062C \u0627\u0644\u0628\u062D\u062B',
    'search.no_results': '\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0646\u062A\u0627\u0626\u062C \u0644\u0640 "{query}"',
    'search.clear': '\u0645\u0633\u062D \u0627\u0644\u0628\u062D\u062B',
    'common.loading': '\u062C\u0627\u0631\u064A \u0627\u0644\u062A\u062D\u0645\u064A\u0644...',
    'common.error': '\u062D\u062F\u062B \u062E\u0637\u0623', 'common.retry': '\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629',
    'common.back': '\u0631\u062C\u0648\u0639', 'common.next': '\u0627\u0644\u062A\u0627\u0644\u064A',
    'common.previous': '\u0627\u0644\u0633\u0627\u0628\u0642', 'common.close': '\u0625\u063A\u0644\u0627\u0642',
    'common.save': '\u062D\u0641\u0638', 'common.cancel': '\u0625\u0644\u063A\u0627\u0621',
    'common.ah': '\u0647\u0640', 'common.ce': '\u0645',
    'common.share': '\u0645\u0634\u0627\u0631\u0643\u0629', 'common.print': '\u0637\u0628\u0627\u0639\u0629',
    'meta.title': 'HijriToday \u2014 \u0627\u0644\u062A\u0642\u0648\u064A\u0645 \u0627\u0644\u0647\u062C\u0631\u064A \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A',
    'meta.description': '\u062A\u0642\u0648\u064A\u0645\u0643 \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A \u0627\u0644\u0634\u0627\u0645\u0644 \u0645\u0639 \u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0647\u062C\u0631\u064A-\u0627\u0644\u0645\u064A\u0644\u0627\u062F\u064A \u0648\u062A\u062A\u0628\u0639 \u0627\u0644\u0639\u0637\u0644\u0627\u062A \u0648\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A \u0627\u0644\u064A\u0648\u0645\u064A.',
    'meta.og_title': 'HijriToday',
    'meta.og_description': '\u062A\u062A\u0628\u0639 \u0627\u0644\u0639\u0637\u0644\u0627\u062A \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629 \u0648\u062D\u0648\u0644 \u0627\u0644\u062A\u0648\u0627\u0631\u064A\u062E \u0648\u0627\u0633\u062A\u0643\u0634\u0641 \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A \u2014 \u0643\u0644 \u0630\u0644\u0643 \u0641\u064A \u0645\u0643\u0627\u0646 \u0648\u0627\u062D\u062F.',
    'cat.all': 'الكل',
    'cat.prophet': 'نبي',
    'cat.leader': 'قائد',
    'cat.warrior': 'محارب',
    'cat.scientist': 'عالم',
    'cat.scholar': 'عالم دين',
    'cat.poet': 'شاعر',
    'cat.philosopher': 'فيلسوف',
    'cat.architect': 'معماري',
    'cat.explorer': 'مستكشف',
    'cat.activist': 'ناشط',
    'cat.mystic': 'صوفي',
    'cat.inventor': 'مخترع',
    'cat.writer': 'كاتب',
    'cat.athlete': 'رياضي',
    'cat.philanthropist': 'فاعل خير',
    'cat.visionary': 'صاحب رؤية',
    'cat.statesman': 'سياسي',
    'cat.economist': 'اقتصادي',
    'cat.admiral': 'أمير بحر',
    'cat.merchant': 'تاجر',
    'cat.builder': 'باني',
    'cat.reformer': 'مصلح',
    'cat.engineer': 'مهندس',
    'figures.subtitle': '١٠٠ شخصية مسلمة بارزة شكّلت التاريخ — علماء، قادة، شعراء، والمزيد.',
    'figures.birthday': 'تاريخ الميلاد',
    'figures.achievements': 'أبرز الإنجازات',
    'figures.no_results': 'لم يتم العثور على شخصيات تطابق معاييرك.',
    'figures.born_today': '{count} شخصية مسلمة{plural} وُلدت في {month} {day}',
    'figures.no_birthday': 'لا توجد أعياد ميلاد مسجلة اليوم. عرض شخصيات مميزة.',
    'calendar.legend_holiday': 'عطلة',
    'calendar.legend_other': 'شهر آخر',
    'calendar.swipe_hint': 'اسحب يسارًا أو يمينًا للتنقل بين الأشهر',
    'calendar.date_details': 'تفاصيل التاريخ',
    'calendar.born_on': 'وُلد في هذا اليوم',
    'events.all': 'جميع العطلات',
    'events.observance': 'مناسبة',
    'events.public': 'عطلة رسمية',
    'events.not_public': 'ليست عطلة رسمية',
    'history.browse_date': 'تصفح تاريخ آخر:',
    'history.go': 'اذهب',
    'history.showing': 'عرض الأحداث لـ {date}',
    'history.quick_links': 'روابط سريعة',
    'converter.subtitle': 'حوّل بين التواريخ الهجرية والميلادية فورًا',
    'converter.day': 'اليوم',
    'converter.month': 'الشهر',
    'converter.year': 'السنة',
    'converter.copy_result': 'نسخ النتيجة',
    'converter.copied': 'تم النسخ!',
    'converter.common': 'تحويلات شائعة',
    'converter.note': 'ملاحظة مهمة',
    'converter.note_text': 'يدعم هذا المحول خوارزميتين للتقويم: أم القرى (KACST، التقويم السعودي الرسمي) والكويت الجدولي. استخدم زر الخوارزمية في شريط التنقل للتبديل بينهما. كلا الخوارزميتين جدوليتان وقد تختلفان عن رؤية الهلال الفعلية بمقدار ±1 يوم.',
    'converter.invalid_gregorian': 'يرجى إدخال تاريخ ميلادي صحيح.',
    'converter.invalid_hijri': 'يرجى إدخال تاريخ هجري صحيح — بعض الأشهر 29 يومًا فقط.',
    'converter.algorithm_note': 'أم القرى (KACST) افتراضياً. بدّل إلى الكويتي عبر زر الخوارزمية في شريط التنقل.',
    'search.title': 'بحث في HijriToday',
    'search.description': 'ابحث عن العطلات الإسلامية والأحداث التاريخية والشخصيات البارزة وحوّل التواريخ.',
    'search.try': 'جرّب:',
    'search.holidays': 'العطلات',
    'search.events': 'الأحداث',
    'search.figures': 'الشخصيات',
    'search.dates': 'تحويلات التاريخ',
    'search.hijri_year': 'السنة الهجرية',
    'home.notable_muslims': 'مسلمون بارزون وُلدوا في هذا اليوم',
    'home.all_holidays': 'جميع العطلات',
    'home.converter_cta': 'حوّل فورًا بين التواريخ الهجرية والميلادية. مثالي لتخطيط الفعاليات وتتبع العطلات والمزيد.',
    'home.date_adjust': 'تعديل التاريخ',
    'home.history_today': 'هذا اليوم في التاريخ الإسلامي', 'home.history_placeholder': 'ستظهر الأحداث التاريخية لهذا اليوم هنا...',
    'footer.disclaimer': 'قد تختلف الحسابات الهجرية عن الرؤية البصرية بـ ±١ يوم.',
    'footer.set_homepage': 'تعيين كصفحة رئيسية', 'footer.bookmark': 'إضافة إلى المفضلة', 'footer.share': 'مشاركة',
    'footer.feedback': 'الاقتراحات والملاحظات',
    'footer.share_title': 'مشاركة', 'footer.copy_link': 'نسخ الرابط', 'footer.link_copied': 'تم نسخ الرابط!',
    'footer.homepage_hint': 'استخدم إعدادات المتصفح لتعيين هذه الصفحة كصفحة رئيسية.',
    'footer.bookmark_hint': 'اضغط Ctrl+D (Cmd+D على Mac) لإضافة الصفحة إلى المفضلة.',
    'common.day': 'يوم', 'common.days': 'أيام', 'common.ago': 'منذ',
  },
  ur: {
    'nav.home': '\u06C1\u0648\u0645', 'nav.calendar': '\u062A\u0642\u0648\u06CC\u0645',
    'nav.holidays': '\u0686\u06BE\u0679\u06CC\u0627\u06BA', 'nav.history': '\u062A\u0627\u0631\u06CC\u062E',
    'nav.figures': '\u0634\u062E\u0635\u06CC\u0627\u062A',
    'nav.converter': '\u062A\u0627\u0631\u06CC\u062E \u062A\u0628\u062F\u06CC\u0644 \u06A9\u0631\u0646\u06D2 \u0648\u0627\u0644\u0627',
    'nav.search': '\u062A\u0644\u0627\u0634', 'nav.language': '\u0632\u0628\u0627\u0646', 'nav.widget': '\u0648\u0650\u062C\u0679',
    'home.download_pdf': '\u06C1\u062C\u0631\u06CC PDF \u0688\u0627\u0624\u0646 \u0644\u0648\u0688 \u06A9\u0631\u06CC\u06BA', 'home.share': '\u0634\u06CC\u0626\u0631 \u06A9\u0631\u06CC\u06BA',
    'home.daily_hadith': '\u0622\u062C \u06A9\u06CC \u062D\u062F\u06CC\u062B',
    'calendar.today': '\u0622\u062C', 'calendar.hijri_date': '\u06C1\u062C\u0631\u06CC \u062A\u0627\u0631\u06CC\u062E',
    'calendar.gregorian_date': '\u0639\u06CC\u0633\u0648\u06CC \u062A\u0627\u0631\u06CC\u062E',
    'calendar.month': '\u0645\u06C1\u06CC\u0646\u06C1', 'calendar.year': '\u0633\u0627\u0644',
    'calendar.next_month': '\u0627\u06AF\u0644\u0627 \u0645\u06C1\u06CC\u0646\u06C1',
    'calendar.prev_month': '\u067E\u0686\u06BE\u0644\u0627 \u0645\u06C1\u06CC\u0646\u06C1',
    'calendar.go_to_today': '\u0622\u062C \u067E\u0631 \u062C\u0627\u0626\u06CC\u06BA',
    'holidays.title': '\u0627\u0633\u0644\u0627\u0645\u06CC \u0686\u06BE\u0679\u06CC\u0627\u06BA',
    'holidays.upcoming': '\u0622\u0646\u06D2 \u0648\u0627\u0644\u06CC \u0686\u06BE\u0679\u06CC\u0627\u06BA',
    'holidays.days_until': '{holiday} \u062A\u06A9 {days} \u062F\u0646 \u0628\u0627\u0642\u06CC',
    'holidays.major': '\u0628\u0691\u06CC \u0686\u06BE\u0679\u06CC', 'holidays.minor': '\u0686\u06BE\u0648\u0679\u06CC \u0686\u06BE\u0679\u06CC',
    'holidays.all_holidays': '{year} \u06C1\u062C\u0631\u06CC \u06A9\u06CC \u062A\u0645\u0627\u0645 \u0686\u06BE\u0679\u06CC\u0627\u06BA',
    'history.title': '\u0627\u0633\u0644\u0627\u0645\u06CC \u062A\u0627\u0631\u06CC\u062E \u0645\u06CC\u06BA \u0622\u062C \u06A9\u0627 \u062F\u0646',
    'history.on_this_day': '\u0622\u062C \u06A9\u06D2 \u062F\u0646...',
    'history.events': '\u062A\u0627\u0631\u06CC\u062E\u06CC \u0648\u0627\u0642\u0639\u0627\u062A',
    'history.figures': '\u062A\u0627\u0631\u06CC\u062E\u06CC \u0634\u062E\u0635\u06CC\u0627\u062A',
    'converter.title': '\u062A\u0627\u0631\u06CC\u062E \u062A\u0628\u062F\u06CC\u0644\u06CC',
    'converter.from': '\u0633\u06D2', 'converter.to': '\u062A\u06A9',
    'converter.gregorian': '\u0639\u06CC\u0633\u0648\u06CC', 'converter.hijri': '\u06C1\u062C\u0631\u06CC',
    'converter.convert': '\u062A\u0628\u062F\u06CC\u0644 \u06A9\u0631\u06CC\u06BA',
    'converter.result': '\u0646\u062A\u06CC\u062C\u06C1', 'converter.swap': '\u0627\u0644\u0679 \u062F\u06CC\u06BA',
    'search.placeholder': '\u0686\u06BE\u0679\u06CC\u0627\u06BA\u060C \u0648\u0627\u0642\u0639\u0627\u062A\u060C \u0634\u062E\u0635\u06CC\u0627\u062A \u062A\u0644\u0627\u0634 \u06A9\u0631\u06CC\u06BA...',
    'search.results': '\u062A\u0644\u0627\u0634 \u06A9\u06D2 \u0646\u062A\u06CC\u062C\u062C',
    'search.no_results': '"{query}" \u06A9\u06D2 \u0644\u06CC\u06D2 \u06A9\u0648\u0626\u06CC \u0646\u062A\u06CC\u062C\u06C1 \u0646\u06C1\u06CC\u06BA \u0645\u0644\u0627',
    'search.clear': '\u062A\u0644\u0627\u0634 \u0635\u0627\u0641 \u06A9\u0631\u06CC\u06BA',
    'common.loading': '\u0644\u0648\u0688 \u06C1\u0648 \u0631\u06C1\u0627 \u06C1\u06D2...',
    'common.error': '\u0627\u06CC\u06A9 \u062E\u0627\u0645\u0634\u06CC \u067E\u06CC\u0634 \u0622\u0626\u06CC',
    'common.retry': '\u062F\u0648\u0628\u0627\u0631\u06C1 \u06A9\u0648\u0634',
    'common.back': '\u0648\u0627\u067E\u0633', 'common.next': '\u0627\u06AF\u0644\u0627',
    'common.previous': '\u067E\u0686\u06BE\u0644\u0627', 'common.close': '\u0628\u0646\u062F \u06A9\u0631\u06CC\u06BA',
    'common.save': '\u0645\u062D\u0641\u0648\u0638 \u06A9\u0631\u06CC\u06BA', 'common.cancel': '\u0645\u0646\u0633\u0648\u062E',
    'common.ah': '\u06C1\u062C\u0631\u06CC', 'common.ce': '\u0639\u06CC\u0633\u0648\u06CC',
    'common.share': '\u0634\u06CC\u0626\u0631', 'common.print': '\u067E\u0631\u0646\u0679',
    'meta.title': 'HijriToday \u2014 \u0627\u0633\u0644\u0627\u0645\u06CC \u06C1\u062C\u0631\u06CC \u062A\u0642\u0648\u06CC\u0645',
    'meta.description': '\u06C1\u062C\u0631\u06CC-\u0639\u06CC\u0633\u0648\u06CC \u062A\u0627\u0631\u06CC\u062E \u062A\u0628\u062F\u06CC\u0644\u06CC\u060C \u0686\u06BE\u0679\u06CC\u0648\u06BA \u06A9\u06CC \u0679\u0631\u0627\u06A9\u0646\u06AF\u060C \u0627\u0648\u0631 \u0631\u0648\u0632\u0627\u0646\u06C1 \u0627\u0633\u0644\u0627\u0645\u06CC \u062A\u0627\u0631\u06CC\u062E \u06A9\u06D2 \u0633\u0627\u062A\u06BE \u0622\u067E \u06A9\u06CC \u062C\u0627\u0645\u0639 \u0627\u0633\u0644\u0627\u0645\u06CC \u062A\u0642\u0648\u06CC\u0645\u06D4',
    'meta.og_title': 'HijriToday',
    'meta.og_description': '\u0627\u0633\u0644\u0627\u0645\u06CC \u0686\u06BE\u0679\u06CC\u0627\u06BA \u0679\u0631\u0627\u06A9 \u06A9\u0631\u06CC\u06BA\u060C \u062A\u0627\u0631\u06CC\u062E\u06CC\u06BA \u062A\u0628\u062F\u06CC\u0644 \u06A9\u0631\u06CC\u06BA\u060C \u0627\u0648\u0631 \u0627\u0633\u0644\u0627\u0645\u06CC \u062A\u0627\u0631\u06CC\u062E \u062F\u0631\u0622\u0645\u062F \u06A9\u0631\u06CC\u06BA \u2014 \u0633\u0628 \u0627\u06CC\u06A9 \u062C\u06AF\u06C1 \u067E\u0631\u06D4',
    'common.day': 'دن', 'common.days': 'دن', 'common.ago': 'پہلے',
    'cat.all': 'سب', 'cat.prophet': 'نبی', 'cat.leader': 'قائد',
    'cat.warrior': 'جنگجو', 'cat.scientist': 'سائنسدان', 'cat.scholar': 'عالم دین',
    'cat.poet': 'شاعر', 'cat.philosopher': 'فلسفی', 'cat.architect': 'معمار',
    'cat.explorer': 'مستکشف', 'cat.activist': 'ناشط', 'cat.mystic': 'صوفی',
    'cat.inventor': 'مخترع', 'cat.writer': 'مصنف', 'cat.athlete': 'کھلاڑی',
    'cat.philanthropist': 'فیلسف', 'cat.visionary': 'صاحب بصیرت',
    'cat.statesman': 'سیاستدان', 'cat.economist': 'معاشیات دان', 'cat.admiral': 'ایڈمرل',
    'cat.merchant': 'تاجر', 'cat.builder': 'بانی', 'cat.reformer': 'مصلح',
    'cat.engineer': 'انجینئر',
    'figures.subtitle': 'تاریخ کی شکل دینے والی 100 ممتاز مسلم شخصیات — علماء، سائنسدان، قائد، شاعر، اور مزید۔',
    'figures.birthday': 'تاریخ پیدائش', 'figures.achievements': 'اہم کارنامے',
    'figures.no_results': 'آپ کے معیارات کے مطابق کوئی شخصیات نہیں ملیں۔',
    'figures.born_today': '{count} ممتاز مسلم{plural} {month} {day} کو پیدا ہوئے',
    'figures.no_birthday': 'آج کوئی ریکارڈ شدہ سالگرہ نہیں۔ نمایاں شخصیات دکھائی جا رہی ہیں۔',
    'calendar.legend_holiday': 'چھٹی', 'calendar.legend_other': 'دوسرا مہینہ',
    'calendar.swipe_hint': 'مہینوں میں نیویگیٹ کرنے کے لیے بائیں یا دائیں سوائپ کریں',
    'calendar.date_details': 'تاریخ کی تفصیلات',
    'calendar.born_on': 'آج پیدا ہوئے',
    'events.all': 'تمام چھٹیاں', 'events.observance': 'مناسبت',
    'events.public': 'عوامی چھٹی', 'events.not_public': 'عوامی چھٹی نہیں',
    'history.browse_date': 'دوسری تاریخ دیکھیں:', 'history.go': 'جائیں',
    'history.showing': '{date} کے لیے واقعات دکھا رہے ہیں',
    'history.quick_links': 'فوری لنکس',
    'converter.subtitle': 'ہجری اور عیسوی تاریخوں کے درمیان فوری تبادلہ کریں',
    'converter.day': 'دن', 'converter.month': 'مہینہ', 'converter.year': 'سال',
    'converter.copy_result': 'نتیجہ کاپی کریں', 'converter.copied': 'کاپی ہو گیا!',
    'converter.common': 'عام تبدیلیاں', 'converter.note': 'اہم نوٹ',
    'converter.note_text': 'یہ کنورٹر دو تقویمی الگورتھم کو سپورٹ کرتا ہے: أم القرى (KACST، سرکاری سعودی کیلنڈر) اور کویتی جدولی۔ نیویگیشن بار میں الگورتھم بٹن استعمال کریں۔ دونوں حسابی کیلنڈر ہیں اور اصل چاند دیکھنے سے ±1 دن مختلف ہو سکتے ہیں۔',
    'converter.invalid_gregorian': 'براہ کرم ایک درست عیسوی تاریخ درج کریں۔',
    'converter.invalid_hijri': 'براہ کرم ایک درست ہجری تاریخ درج کریں — کچھ مہینے صرف 29 دن کے ہوتے ہیں۔',
    'converter.algorithm_note': 'أم القرى (KACST) بطور ڈیفالٹ۔ نیویگیشن بار میں الگورتھم بٹن سے کویتی پر سوئچ کریں۔',
    'search.title': 'HijriToday تلاش کریں',
    'search.description': 'اسلامی چھٹیاں، تاریخی واقعات، نمایاں شخصیات تلاش کریں اور تاریخوں کا تبادلہ کریں۔',
    'search.try': 'آزمائیں:', 'search.holidays': 'چھٹیاں', 'search.events': 'واقعات',
    'search.figures': 'شخصیات', 'search.dates': 'تاریخ کی تبدیلیاں',
    'search.hijri_year': 'ہجری سال',
    'home.notable_muslims': 'آج پیدا ہونے والے ممتاز مسلمان',
    'home.all_holidays': 'تمام چھٹیاں',
    'home.converter_cta': 'ہجری اور عیسوی تاریخوں کے درمیان فوری تبدیلی۔ تقریبات کی منصوبہ بندی، چھٹیوں کی نگرانی اور مزید کے لیے بہترین۔',
    'home.date_adjust': 'تاریخ کی تبدیلی',
    'home.history_today': 'اسلامی تاریخ میں آج کا دن', 'home.history_placeholder': 'آج کے تاریخی واقعات یہاں ظاہر ہوں گے...',
    'footer.disclaimer': 'ہجری حسابات چاند دیکھنے سے ±1 دن مختلف ہو سکتے ہیں。',
    'footer.set_homepage': 'ہوم پیج بنائیں', 'footer.bookmark': 'بکمارک کریں', 'footer.share': 'شیئر کریں',
    'footer.feedback': 'تجاویز اور مشورے',
    'footer.share_title': 'شیئر کریں', 'footer.copy_link': 'لنک کاپی کریں', 'footer.link_copied': 'لنک کاپی ہو گئی!',
    'footer.homepage_hint': 'براؤزر کی سیٹنگز سے اس صفحے کو ہوم پیج بنائیں۔',
    'footer.bookmark_hint': 'بکمارک کے لیے Ctrl+D (Mac پر Cmd+D) دبائیں۔',

  },
  ms: {
    'nav.home': 'Utama',
    'nav.calendar': 'Kalendar',
    'nav.holidays': 'Cuti',
    'nav.history': 'Sejarah',
    'nav.figures': 'Tokoh',
    'nav.converter': 'Penukar Tarikh',
    'nav.search': 'Carian',
    'nav.language': 'Bahasa',
    'nav.widget': 'Widget',
    'home.download_pdf': 'Muat Turun PDF Hijri', 'home.share': 'Kongsi',
    'calendar.today': 'Hari Ini',
    'calendar.hijri_date': 'Tarikh Hijri',
    'calendar.gregorian_date': 'Tarikh Gregorian',
    'calendar.month': 'Bulan',
    'calendar.year': 'Tahun',
    'calendar.next_month': 'Bulan Seterusnya',
    'calendar.prev_month': 'Bulan Sebelumnya',
    'calendar.go_to_today': 'Pergi ke Hari Ini',
    'holidays.title': 'Cuti Islam',
    'holidays.upcoming': 'Cuti Akan Datang',
    'holidays.days_until': '{days} hari lagi ke {holiday}',
    'holidays.major': 'Cuti Utama',
    'holidays.minor': 'Cuti Kecil',
    'holidays.all_holidays': 'Semua Cuti untuk {year} AH',
    'history.title': 'Pada Hari Ini dalam Sejarah Islam',
    'history.on_this_day': 'Pada hari ini...',
    'history.events': 'Peristiwa Sejarah',
    'history.figures': 'Tokoh Sejarah',
    'converter.title': 'Penukar Tarikh',
    'converter.from': 'Dari',
    'converter.to': 'Ke',
    'converter.gregorian': 'Gregorian',
    'converter.hijri': 'Hijri',
    'converter.convert': 'Tukar',
    'converter.result': 'Keputusan',
    'converter.swap': 'Tukar',
    'search.placeholder': 'Cari cuti, peristiwa, tokoh...',
    'search.results': 'Hasil Carian',
    'search.no_results': 'Tiada hasil untuk "{query}"',
    'search.clear': 'Padam Carian',
    'common.loading': 'Memuatkan...',
    'common.error': 'Ralat berlaku',
    'common.retry': 'Cuba Semula',
    'common.back': 'Kembali',
    'common.next': 'Seterusnya',
    'common.previous': 'Sebelumnya',
    'common.close': 'Tutup',
    'common.save': 'Simpan',
    'common.cancel': 'Batal',
    'common.ah': 'AH',
    'common.ce': 'M',
    'common.share': 'Kongsi',
    'common.print': 'Cetak',
    'meta.title': 'HijriToday — Kalendar Hijri Islam',
    'meta.description': 'Kalendar Islam komprehensif anda dengan penukaran tarikh Hijri-Gregorian, penjejakan cuti, dan sejarah Islam harian.',
    'meta.og_title': 'HijriToday',
    'meta.og_description': 'Jejak cuti Islam, tukar tarikh, dan terokai sejarah Islam — semua dalam satu tempat.',
    'cat.all': 'Semua',
    'cat.prophet': 'Nabi',
    'cat.leader': 'Pemimpin',
    'cat.warrior': 'Pahlawan',
    'cat.scientist': 'Saintis',
    'cat.scholar': 'Ulama',
    'cat.poet': 'Penyair',
    'cat.philosopher': 'Falsafah',
    'cat.architect': 'Arkitek',
    'cat.explorer': 'Penjelajah',
    'cat.activist': 'Aktivis',
    'cat.mystic': 'Ahli Sufi',
    'cat.inventor': 'Pencipta',
    'cat.writer': 'Penulis',
    'cat.athlete': 'Atlet',
    'cat.philanthropist': 'Ahli Filantropi',
    'cat.visionary': 'Wawasan',
    'cat.statesman': 'Negarawan',
    'cat.economist': 'Ahli Ekonomi',
    'cat.admiral': 'Laksamana',
    'cat.merchant': 'Pedagang',
    'cat.builder': 'Pembina',
    'cat.reformer': 'Pembaharu',
    'cat.engineer': 'Jurutera',
    'figures.subtitle': '100 tokoh Islam terkemuka yang membentuk sejarah — ulama, saintis, pemimpin, penyair, dan banyak lagi.',
    'figures.birthday': 'Tarikh Lahir',
    'figures.achievements': 'Pencapaian Utama',
    'figures.no_results': 'Tiada tokoh yang sepadan dengan kriteria anda.',
    'figures.born_today': '{count} tokoh Islam{plural} lahir pada {month} {day}',
    'figures.no_birthday': 'Tiada ulang tahun yang direkod hari ini. Menunjukkan tokoh pilihan.',
    'calendar.legend_holiday': 'Cuti',
    'calendar.legend_other': 'Bulan lain',
    'calendar.swipe_hint': 'Leret ke kiri atau kanan untuk menavigasi bulan',
    'calendar.date_details': 'Butiran Tarikh',
    'calendar.born_on': 'Lahir pada hari ini',
    'events.all': 'Semua Cuti',
    'events.observance': 'Peringatan',
    'events.public': 'Cuti Awam',
    'events.not_public': 'Bukan Cuti Awam',
    'history.browse_date': 'Layari tarikh lain:',
    'history.go': 'Pergi',
    'history.showing': 'Menunjukkan peristiwa untuk {date}',
    'history.quick_links': 'Pautan Pantas',
    'converter.subtitle': 'Tukar antara tarikh Hijri dan Gregorian serta-merta',
    'converter.day': 'Hari',
    'converter.month': 'Bulan',
    'converter.year': 'Tahun',
    'converter.copy_result': 'Salin Keputusan',
    'converter.copied': 'Disalin!',
    'converter.common': 'Penukaran Biasa',
    'converter.note': 'Nota Penting',
    'converter.note_text': 'Penukar ini menyokong dua algoritma kalendar: Umm al-Qura (KACST, kalendar rasmi Saudi) dan Kuwait jadual. Gunakan togol Algoritma di bar navigasi untuk bertukar antara mereka. Kedua-duanya adalah kalendar aritmetik dan mungkin berbeza ±1 hari dari pemerhatian bulan rasmi.',
    'converter.invalid_gregorian': 'Sila masukkan tarikh Gregorian yang sah.',
    'converter.invalid_hijri': 'Sila masukkan tarikh Hijri yang sah — sesetengah bulan hanya 29 hari.',
    'converter.algorithm_note': 'Umm al-Qura (KACST) secara lalai. Tukar ke Kuwait melalui togol Algoritma di bar navigasi.',
    'search.title': 'Cari HijriToday',
    'search.description': 'Cari cuti Islam, peristiwa sejarah, tokoh terkemuka, dan tukar tarikh.',
    'search.try': 'Cuba:',
    'search.holidays': 'Cuti',
    'search.events': 'Peristiwa',
    'search.figures': 'Tokoh',
    'search.dates': 'Penukaran Tarikh',
    'search.hijri_year': 'Tahun Hijri',
    'home.notable_muslims': 'Tokoh Islam terkemuka lahir pada hari ini',
    'home.all_holidays': 'Semua Cuti',
    'home.converter_cta': 'Tukar serta-merta antara tarikh Hijri dan Gregorian. Sesuai untuk merancang acara, menjejaki cuti, dan banyak lagi.',
    'home.date_adjust': 'Pelarasan Tarikh',
    'home.history_today': 'Pada Hari Ini dalam Sejarah Islam',
    'home.history_placeholder': 'Peristiwa sejarah untuk hari ini akan dipaparkan di sini...',
    'footer.disclaimer': 'Pengiraan Hijri mungkin berbeza ±1 hari dari pemerhatian bulan.',
    'footer.set_homepage': 'Tetapkan sebagai Laman Utama',
    'footer.bookmark': 'Tandabuku',
    'footer.share': 'Kongsi',
    'footer.feedback': 'Maklum Balas & Cadangan',
    'footer.share_title': 'Kongsi',
    'footer.copy_link': 'Salin Pautan',
    'footer.link_copied': 'Pautan disalin!',
    'footer.homepage_hint': 'Gunakan tetapan pelayar anda untuk menetapkan laman ini sebagai laman utama.',
    'footer.bookmark_hint': 'Tekan Ctrl+D (Cmd+D pada Mac) untuk menandabuku laman ini.',
    'common.day': 'hari',
    'common.days': 'hari',
    'common.ago': 'lalu',
  },
  fr: {
    'nav.home': 'Accueil',
    'nav.calendar': 'Calendrier',
    'nav.holidays': 'Jours fériés',
    'nav.history': 'Histoire',
    'nav.figures': 'Personnalités',
    'nav.converter': 'Convertisseur',
    'nav.search': 'Recherche',
    'nav.language': 'Langue',
    'nav.widget': 'Widget',
    'home.download_pdf': 'Télécharger le PDF Hijri', 'home.share': 'Partager',
    'calendar.today': "Aujourd'hui",
    'calendar.hijri_date': 'Date Hijri',
    'calendar.gregorian_date': 'Date Grégorienne',
    'calendar.month': 'Mois',
    'calendar.year': 'Année',
    'calendar.next_month': 'Mois suivant',
    'calendar.prev_month': 'Mois précédent',
    'calendar.go_to_today': "Aller à aujourd'hui",
    'holidays.title': 'Jours fériés Islamiques',
    'holidays.upcoming': 'Prochains jours fériés',
    'holidays.days_until': '{days} jours avant {holiday}',
    'holidays.major': 'Jour férié majeur',
    'holidays.minor': 'Jour férié mineur',
    'holidays.all_holidays': 'Tous les jours fériés pour {year} AH',
    'history.title': 'Ce jour dans l\'histoire islamique',
    'history.on_this_day': 'Ce jour-là...',
    'history.events': 'Événements historiques',
    'history.figures': 'Personnalités historiques',
    'converter.title': 'Convertisseur de dates',
    'converter.from': 'De',
    'converter.to': 'Vers',
    'converter.gregorian': 'Grégorien',
    'converter.hijri': 'Hijri',
    'converter.convert': 'Convertir',
    'converter.result': 'Résultat',
    'converter.swap': 'Échanger',
    'search.placeholder': 'Rechercher jours fériés, événements, personnalités...',
    'search.results': 'Résultats de recherche',
    'search.no_results': 'Aucun résultat pour "{query}"',
    'search.clear': 'Effacer',
    'common.loading': 'Chargement...',
    'common.error': 'Une erreur est survenue',
    'common.retry': 'Réessayer',
    'common.back': 'Retour',
    'common.next': 'Suivant',
    'common.previous': 'Précédent',
    'common.close': 'Fermer',
    'common.save': 'Enregistrer',
    'common.cancel': 'Annuler',
    'common.ah': 'AH',
    'common.ce': 'EC',
    'common.share': 'Partager',
    'common.print': 'Imprimer',
    'meta.title': 'HijriToday — Calendrier Hijri Islamique',
    'meta.description': 'Votre calendrier islamique complet avec conversion de dates Hijri-Grégoriennes, suivi des jours fériés et histoire islamique quotidienne.',
    'meta.og_title': 'HijriToday',
    'meta.og_description': 'Suivez les jours fériés islamiques, convertissez les dates et explorez l\'histoire islamique — tout en un seul endroit.',
    'cat.all': 'Tous',
    'cat.prophet': 'Prophète',
    'cat.leader': 'Dirigeant',
    'cat.warrior': 'Guerrier',
    'cat.scientist': 'Scientifique',
    'cat.scholar': 'Érudit',
    'cat.poet': 'Poète',
    'cat.philosopher': 'Philosophe',
    'cat.architect': 'Architecte',
    'cat.explorer': 'Explorateur',
    'cat.activist': 'Activiste',
    'cat.mystic': 'Mystique',
    'cat.inventor': 'Inventeur',
    'cat.writer': 'Écrivain',
    'cat.athlete': 'Athlète',
    'cat.philanthropist': 'Philanthrope',
    'cat.visionary': 'Visionnaire',
    'cat.statesman': 'Homme d\'État',
    'cat.economist': 'Économiste',
    'cat.admiral': 'Amiral',
    'cat.merchant': 'Marchand',
    'cat.builder': 'Bâtisseur',
    'cat.reformer': 'Réformateur',
    'cat.engineer': 'Ingénieur',
    'figures.subtitle': '100 personnalités musulmanes remarquables qui ont façonné l\'histoire — érudits, scientifiques, dirigeants, poètes et bien plus.',
    'figures.birthday': 'Date de naissance',
    'figures.achievements': 'Réalisations clés',
    'figures.no_results': 'Aucune personnalité ne correspond à vos critères.',
    'figures.born_today': '{count} personnalité(s) musulmane{plural} née(s) le {month} {day}',
    'figures.no_birthday': 'Aucun anniversaire enregistré aujourd\'hui. Affichage des personnalités en vedette.',
    'calendar.legend_holiday': 'Jour férié',
    'calendar.legend_other': 'Autre mois',
    'calendar.swipe_hint': 'Balayez vers la gauche ou la droite pour naviguer entre les mois',
    'calendar.date_details': 'Détails de la date',
    'calendar.born_on': 'Né ce jour',
    'events.all': 'Tous les jours fériés',
    'events.observance': 'Observance',
    'events.public': 'Jour férié public',
    'events.not_public': 'Non férié',
    'history.browse_date': 'Parcourir une autre date :',
    'history.go': 'Aller',
    'history.showing': 'Affichage des événements pour le {date}',
    'history.quick_links': 'Liens rapides',
    'converter.subtitle': 'Convertissez instantanément entre les dates Hijri et Grégoriennes',
    'converter.day': 'Jour',
    'converter.month': 'Mois',
    'converter.year': 'Année',
    'converter.copy_result': 'Copier le résultat',
    'converter.copied': 'Copié !',
    'converter.common': 'Conversions courantes',
    'converter.note': 'Note importante',
    'converter.note_text': 'Ce convertisseur prend en charge deux algorithmes de calendrier : Umm al-Qura (KACST, le calendrier officiel saoudien) et le tabulaire koweïtien. Utilisez le bouton Algorithme dans la barre de navigation pour basculer entre eux. Les deux sont des calendriers arithmétiques et peuvent différer de ±1 jour de l\'observation lunaire officielle.',
    'converter.invalid_gregorian': 'Veuillez entrer une date grégorienne valide.',
    'converter.invalid_hijri': 'Veuillez entrer une date Hijri valide — certains mois n\'ont que 29 jours.',
    'converter.algorithm_note': 'Umm al-Qura (KACST) par défaut. Passez au koweïtien via le bouton Algorithme dans la barre de navigation.',
    'search.title': 'Rechercher sur HijriToday',
    'search.description': 'Recherchez des jours fériés islamiques, des événements historiques, des personnalités et convertissez des dates.',
    'search.try': 'Essayez :',
    'search.holidays': 'Jours fériés',
    'search.events': 'Événements',
    'search.figures': 'Personnalités',
    'search.dates': 'Conversions de dates',
    'search.hijri_year': 'Année Hijri',
    'home.notable_muslims': 'Musulmans remarquables nés ce jour',
    'home.all_holidays': 'Tous les jours fériés',
    'home.converter_cta': 'Convertissez instantanément entre les dates Hijri et Grégoriennes. Parfait pour planifier des événements et suivre les jours fériés.',
    'home.date_adjust': 'Ajustement de date',
    'home.history_today': 'Ce jour dans l\'histoire islamique',
    'home.history_placeholder': 'Les événements historiques du jour apparaîtront ici...',
    'footer.disclaimer': 'Les calculs Hijri peuvent différer de ±1 jour de l\'observation lunaire.',
    'footer.set_homepage': 'Définir comme page d\'accueil',
    'footer.bookmark': 'Favoris',
    'footer.share': 'Partager',
    'footer.feedback': 'Commentaires & Suggestions',
    'footer.share_title': 'Partager',
    'footer.copy_link': 'Copier le lien',
    'footer.link_copied': 'Lien copié !',
    'footer.homepage_hint': 'Utilisez les paramètres de votre navigateur pour définir cette page comme page d\'accueil.',
    'footer.bookmark_hint': 'Appuyez sur Ctrl+D (Cmd+D sur Mac) pour ajouter aux favoris.',
    'common.day': 'jour',
    'common.days': 'jours',
    'common.ago': 'depuis',
  },
  tr: {
    'nav.home': 'Ana Sayfa',
    'nav.calendar': 'Takvim',
    'nav.holidays': 'Tatiller',
    'nav.history': 'Tarih',
    'nav.figures': 'Kişiler',
    'nav.converter': 'Tarih Dönüştürücü',
    'nav.search': 'Arama',
    'nav.language': 'Dil',
    'nav.widget': 'Widget',
    'home.download_pdf': 'Hicri PDF İndir', 'home.share': 'Paylaş',
    'calendar.today': 'Bugün',
    'calendar.hijri_date': 'Hicri Tarih',
    'calendar.gregorian_date': 'Miladi Tarih',
    'calendar.month': 'Ay',
    'calendar.year': 'Yıl',
    'calendar.next_month': 'Sonraki Ay',
    'calendar.prev_month': 'Önceki Ay',
    'calendar.go_to_today': "Bugün'e Git",
    'holidays.title': 'İslami Tatiller',
    'holidays.upcoming': 'Yaklaşan Tatiller',
    'holidays.days_until': '{holiday} için {days} gün kaldı',
    'holidays.major': 'Ana Tatil',
    'holidays.minor': 'Küçük Tatil',
    'holidays.all_holidays': '{year} Hicri Tüm Tatiller',
    'history.title': 'İslam Tarihinde Bugün',
    'history.on_this_day': 'Bugün...',
    'history.events': 'Tarihi Olaylar',
    'history.figures': 'Tarihi Kişiler',
    'converter.title': 'Tarih Dönüştürücü',
    'converter.from': 'Şundan',
    'converter.to': 'Şuna',
    'converter.gregorian': 'Miladi',
    'converter.hijri': 'Hicri',
    'converter.convert': 'Dönüştür',
    'converter.result': 'Sonuç',
    'converter.swap': 'Değiştir',
    'search.placeholder': 'Tatil, olay, kişi ara...',
    'search.results': 'Arama Sonuçları',
    'search.no_results': '"{query}" için sonuç bulunamadı',
    'search.clear': 'Temizle',
    'common.loading': 'Yükleniyor...',
    'common.error': 'Bir hata oluştu',
    'common.retry': 'Tekrar Dene',
    'common.back': 'Geri',
    'common.next': 'Sonraki',
    'common.previous': 'Önceki',
    'common.close': 'Kapat',
    'common.save': 'Kaydet',
    'common.cancel': 'İptal',
    'common.ah': 'H',
    'common.ce': 'M',
    'common.share': 'Paylaş',
    'common.print': 'Yazdır',
    'meta.title': 'HijriToday — İslami Hicri Takvim',
    'meta.description': 'Hicri-Miladi tarih dönüştürme, takip izleme ve günlük İslam tarihi ile kapsamlı İslami takvim.',
    'meta.og_title': 'HijriToday',
    'meta.og_description': 'İslami tatilleri takip edin, tarihleri dönüştürün ve İslam tarihini keşfedin — hepsi bir arada.',
    'cat.all': 'Tümü',
    'cat.prophet': 'Peygamber',
    'cat.leader': 'Lider',
    'cat.warrior': 'Savaşçı',
    'cat.scientist': 'Bilim İnsanı',
    'cat.scholar': 'Alim',
    'cat.poet': 'Şair',
    'cat.philosopher': 'Filozof',
    'cat.architect': 'Mimar',
    'cat.explorer': 'Kaşif',
    'cat.activist': 'Aktivist',
    'cat.mystic': 'Mutasavvıf',
    'cat.inventor': 'Mucit',
    'cat.writer': 'Yazar',
    'cat.athlete': 'Sporcu',
    'cat.philanthropist': 'Hayırsever',
    'cat.visionary': 'Vizyoner',
    'cat.statesman': 'Devlet Adamı',
    'cat.economist': 'Ekonomist',
    'cat.admiral': 'Amiral',
    'cat.merchant': 'Tüccar',
    'cat.builder': 'İnşaatçı',
    'cat.reformer': 'Reformcu',
    'cat.engineer': 'Mühendis',
    'figures.subtitle': 'Tarihi şekillendiren 100 önemli Müslüman şahsiyet — alimler, bilim insanları, liderler, şairler ve daha fazlası.',
    'figures.birthday': 'Doğum Tarihi',
    'figures.achievements': 'Temel Başarılar',
    'figures.no_results': 'Kriterlerinize uygun kişi bulunamadı.',
    'figures.born_today': '{month} {day} tarihinde {count} önemli Müslüman doğdu',
    'figures.no_birthday': 'Bugün kayıtlı doğum günü yok. Öne çıkan kişiler gösteriliyor.',
    'calendar.legend_holiday': 'Tatil',
    'calendar.legend_other': 'Diğer ay',
    'calendar.swipe_hint': 'Aylar arasında gezinmek için sola veya sağa kaydırın',
    'calendar.date_details': 'Tarih Detayları',
    'calendar.born_on': 'Bugün doğdu',
    'events.all': 'Tüm Tatiller',
    'events.observance': 'Anma',
    'events.public': 'Resmi Tatil',
    'events.not_public': 'Resmi Tatil Değil',
    'history.browse_date': 'Başka bir tarihe göz at:',
    'history.go': 'Git',
    'history.showing': '{date} için olaylar gösteriliyor',
    'history.quick_links': 'Hızlı Bağlantılar',
    'converter.subtitle': 'Hicri ve Miladi tarihler arasında anında dönüştürme yapın',
    'converter.day': 'Gün',
    'converter.month': 'Ay',
    'converter.year': 'Yıl',
    'converter.copy_result': 'Sonucu Kopyala',
    'converter.copied': 'Kopyalandı!',
    'converter.common': 'Yaygın Dönüştürmeler',
    'converter.note': 'Önemli Not',
    'converter.note_text': 'Bu dönüştürücü iki takvim algoritmasını destekler: Umm al-Qura (KACST, resmi Suudi takvimi) ve Kuveyt tablosu. Aralarında geçiş yapmak için gezinme çubuğundaki Algoritma düğmesini kullanın. Her ikisi de aritmetik takvimlerdir ve resmi ay gözleminden ±1 gün farklılık gösterebilir.',
    'converter.invalid_gregorian': 'Lütfen geçerli bir Miladi tarih girin.',
    'converter.invalid_hijri': 'Lütfen geçerli bir Hicri tarih girin — bazı aylar sadece 29 gün.',
    'converter.algorithm_note': 'Varsayılan olarak Umm al-Qura (KACST). Gezinme çubuğundaki Algoritma düğmesiyle Kuveyt\'e geçin.',
    'search.title': 'HijriToday\'da Ara',
    'search.description': 'İslami tatiller, tarihi olaylar, önemli kişileri arayın ve tarihleri dönüştürün.',
    'search.try': 'Deneyin:',
    'search.holidays': 'Tatiller',
    'search.events': 'Olaylar',
    'search.figures': 'Kişiler',
    'search.dates': 'Tarih Dönüştürmeleri',
    'search.hijri_year': 'Hicri Yıl',
    'home.notable_muslims': 'Bugün doğan önemli Müslümanlar',
    'home.all_holidays': 'Tüm Tatiller',
    'home.converter_cta': 'Hicri ve Miladi tarihler arasında anında dönüştürme. Etkinlik planlamak, tatilleri takip etmek ve daha fazlası için ideal.',
    'home.date_adjust': 'Tarih Ayarlaması',
    'home.history_today': 'İslam Tarihinde Bugün',
    'home.history_placeholder': 'Bugünün tarihi olayları burada görünecek...',
    'footer.disclaimer': 'Hicri hesaplamaları ay gözleminden ±1 gün farklılık gösterebilir.',
    'footer.set_homepage': 'Ana Sayfa Yap',
    'footer.bookmark': 'Yer İmi',
    'footer.share': 'Paylaş',
    'footer.feedback': 'Geri Bildirim & Öneriler',
    'footer.share_title': 'Paylaş',
    'footer.copy_link': 'Bağlantıyı Kopyala',
    'footer.link_copied': 'Bağlantı kopyalandı!',
    'footer.homepage_hint': 'Bu sayfayı ana sayfa olarak ayarlamak için tarayıcı ayarlarınızı kullanın.',
    'footer.bookmark_hint': 'Yer imlerine eklemek için Ctrl+D (Mac\'te Cmd+D) tuşlarına basın.',
    'common.day': 'gün',
    'common.days': 'gün',
    'common.ago': 'önce',
  },
};

/**
 * Detect the current language from the URL path.
 */
function detectLanguage(url) {
  var pathname;
  if (url) {
    try { pathname = new URL(url).pathname; } catch (e) { pathname = url; }
  } else if (typeof window !== 'undefined' && window.location) {
    pathname = window.location.pathname;
  } else {
    return DEFAULT_LANG;
  }
  var segments = pathname.split('/').filter(Boolean);
  var first = segments[0];
  if (first && LANGUAGES[first]) return first;
  return DEFAULT_LANG;
}

/**
 * Check if a language is right-to-left.
 */
function isRTL(lang) {
  return RTL_LANGUAGES.has(lang);
}

/**
 * Set the document direction and lang attribute.
 */
function setDocumentDirection(lang) {
  if (typeof document === 'undefined') return;
  var dir = isRTL(lang) ? 'rtl' : 'ltr';
  document.documentElement.setAttribute('dir', dir);
  document.documentElement.setAttribute('lang', lang);
  if (dir === 'rtl') {
    document.documentElement.classList.add('rtl');
  } else {
    document.documentElement.classList.remove('rtl');
  }
}

/**
 * Set the active language.
 */
function setLanguage(lang) {
  if (LANGUAGES[lang]) {
    currentLang = lang;
    setDocumentDirection(lang);
  }
}

/**
 * Get the current active language.
 */
function getCurrentLanguage() {
  if (currentLang) return currentLang;
  currentLang = detectLanguage();
  return currentLang;
}

/**
 * Translate a key with optional parameter interpolation.
 */
function t(key, params) {
  var lang = getCurrentLanguage();
  var text = TRANSLATIONS[lang] && TRANSLATIONS[lang][key];
  if (text === undefined) text = TRANSLATIONS[DEFAULT_LANG] && TRANSLATIONS[DEFAULT_LANG][key];
  if (text === undefined) return key;
  if (params && typeof text === 'string') {
    return text.replace(/\{(\w+)\}/g, function (match, paramKey) {
      return params[paramKey] !== undefined ? String(params[paramKey]) : match;
    });
  }
  return text;
}

/**
 * Initialize PDF download modal.
 * Creates the modal DOM dynamically so it never affects page layout.
 */
function initPdfGenerator(defaultYear) {
  var triggerBtn = document.getElementById('pdf-download-btn');
  if (!triggerBtn) return;

  var currentAdj = 0;

  // ── Build modal DOM ──────────────────────────────────────────
  var backdrop = document.createElement('div');
  backdrop.id = 'pdf-modal-backdrop';
  backdrop.style.cssText = 'position:fixed;inset:0;z-index:50;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,0.5);backdrop-filter:blur(4px);';

  var panel = document.createElement('div');
  panel.style.cssText = 'background:#fff;border-radius:1rem;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);padding:1.5rem;width:100%;max-width:24rem;margin:0 1rem;';

  // Title row
  var titleRow = document.createElement('div');
  titleRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:1.25rem;';
  var title = document.createElement('h3');
  title.textContent = 'Download Hijri PDF';
  title.style.cssText = 'font-size:1.125rem;font-weight:700;color:#0f172a;';
  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '\u2715';
  closeBtn.style.cssText = 'font-size:1.25rem;color:#94a3b8;cursor:pointer;padding:0.25rem;border:none;background:none;';
  closeBtn.addEventListener('mouseenter', function () { closeBtn.style.color = '#475569'; });
  closeBtn.addEventListener('mouseleave', function () { closeBtn.style.color = '#94a3b8'; });
  titleRow.appendChild(title);
  titleRow.appendChild(closeBtn);

  // Year select
  var yearGroup = document.createElement('div');
  yearGroup.style.cssText = 'margin-bottom:1rem;';
  var yearLabel = document.createElement('label');
  yearLabel.textContent = 'Year';
  yearLabel.style.cssText = 'display:block;font-size:0.875rem;font-weight:500;color:#334155;margin-bottom:0.375rem;';
  var yearSelect = document.createElement('select');
  yearSelect.style.cssText = 'width:100%;background:#f8fafc;border:1px solid #e2e8f0;color:#0f172a;border-radius:0.5rem;padding:0.625rem 0.75rem;font-size:0.875rem;outline:none;';
  for (var y = defaultYear - 5; y <= defaultYear + 5; y++) {
    var opt = document.createElement('option');
    opt.value = y;
    opt.textContent = y;
    if (y === defaultYear) opt.selected = true;
    yearSelect.appendChild(opt);
  }
  yearGroup.appendChild(yearLabel);
  yearGroup.appendChild(yearSelect);

  // Adjustment buttons
  var adjGroup = document.createElement('div');
  adjGroup.style.cssText = 'margin-bottom:1.25rem;';
  var adjLabel = document.createElement('label');
  adjLabel.textContent = 'Date Adjustment';
  adjLabel.style.cssText = 'display:block;font-size:0.875rem;font-weight:500;color:#334155;margin-bottom:0.375rem;';
  var adjWrap = document.createElement('div');
  adjWrap.style.cssText = 'display:inline-flex;border:1px solid #e2e8f0;border-radius:0.5rem;overflow:hidden;';
  adjGroup.appendChild(adjLabel);
  adjGroup.appendChild(adjWrap);

  // Download button
  var downloadLink = document.createElement('a');
  downloadLink.href = '#';
  downloadLink.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:0.5rem;width:100%;padding:0.75rem 1rem;font-size:1rem;font-weight:600;color:#fff;background:#0f766e;border-radius:0.5rem;text-decoration:none;cursor:pointer;';
  downloadLink.textContent = '\u2B07  Download';

  // Assemble panel
  panel.appendChild(titleRow);
  panel.appendChild(yearGroup);
  panel.appendChild(adjGroup);
  panel.appendChild(downloadLink);
  backdrop.appendChild(panel);
  document.body.appendChild(backdrop);

  // ── Adjustment button rendering ──────────────────────────────
  var adjOpts = [
    { val: -2, label: '-2' },
    { val: -1, label: '-1' },
    { val: 0, label: '0' },
    { val: 1, label: '+1' },
    { val: 2, label: '+2' },
  ];

  function renderAdjButtons() {
    adjWrap.innerHTML = '';
    for (var i = 0; i < adjOpts.length; i++) {
      (function (a) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = a.label;
        if (a.val === currentAdj) {
          btn.style.cssText = 'padding:0.375rem 0.75rem;font-size:0.875rem;font-weight:500;border:none;cursor:pointer;background:#0f766e;color:#fff;';
        } else {
          btn.style.cssText = 'padding:0.375rem 0.75rem;font-size:0.875rem;font-weight:500;border:none;cursor:pointer;background:#f1f5f9;color:#475569;';
          btn.addEventListener('mouseenter', function () { btn.style.background = '#e2e8f0'; });
          btn.addEventListener('mouseleave', function () { btn.style.background = '#f1f5f9'; });
        }
        btn.addEventListener('click', function () {
          currentAdj = a.val;
          renderAdjButtons();
          updateDownloadLink();
        });
        adjWrap.appendChild(btn);
      })(adjOpts[i]);
    }
  }

  function updateDownloadLink() {
    var year = parseInt(yearSelect.value, 10);
    downloadLink.href = '/api/generate-pdf?year=' + year + '&adjustment=' + currentAdj;
  }

  // ── Open / Close ─────────────────────────────────────────────
  function openModal() {
    backdrop.style.display = 'flex';
    renderAdjButtons();
    updateDownloadLink();
  }

  function closeModal() {
    backdrop.style.display = 'none';
  }

  triggerBtn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  backdrop.addEventListener('click', function (e) {
    if (e.target === backdrop) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && backdrop.style.display === 'flex') closeModal();
  });
  yearSelect.addEventListener('change', updateDownloadLink);
}

/**
 * Apply translations to all [data-i18n] elements.
 */
function applyTranslations() {
  var now = new Date();
  var hijri = gregorianToHijri(now.getFullYear(), now.getMonth() + 1, now.getDate());
  var yearParams = { year: hijri.year, gyear: now.getFullYear() };
  // PDF generator: year select + adjustment buttons + download link
  initPdfGenerator(now.getFullYear());
  var elements = document.querySelectorAll('[data-i18n]');
  for (var i = 0; i < elements.length; i++) {
    var el = elements[i];
    var key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key, yearParams);
  }
  // Also translate placeholders
  var placeholders = document.querySelectorAll('[data-i18n-placeholder]');
  for (var j = 0; j < placeholders.length; j++) {
    var pEl = placeholders[j];
    var pKey = pEl.getAttribute('data-i18n-placeholder');
    if (pKey) pEl.setAttribute('placeholder', t(pKey, yearParams));
  }
}

/**
 * Initialize action bar buttons (Set Homepage, Bookmark, Share).
 */
function initActionBar() {
  var btnHomepage = document.getElementById('btn-set-homepage');
  var btnBookmark = document.getElementById('btn-bookmark');
  var btnShare = document.getElementById('btn-share');

  if (btnHomepage) {
    btnHomepage.addEventListener('click', function () {
      alert(t('footer.homepage_hint'));
    });
  }

  if (btnBookmark) {
    btnBookmark.addEventListener('click', function () {
      alert(t('footer.bookmark_hint'));
    });
  }

  if (btnShare) {
    btnShare.addEventListener('click', function () {
      var url = window.location.href;
      var title = 'HijriToday - Islamic Hijri Calendar';
      var text = 'Check out HijriToday - your comprehensive Islamic calendar with Hijri-Gregorian conversion!';

      if (navigator.share) {
        navigator.share({ title: title, text: text, url: url }).catch(function () {});
      } else {
        navigator.clipboard.writeText(url).then(function () {
          var orig = btnShare.querySelector('span').textContent;
          btnShare.querySelector('span').textContent = t('footer.link_copied');
          setTimeout(function () { btnShare.querySelector('span').textContent = orig; }, 2000);
        });
      }
    });
  }
}

// Init action bar on DOMContentLoaded
document.addEventListener('DOMContentLoaded', function () {
  initActionBar();
});

/**
 * Get localized Gregorian month name.
 */
function getGregorianMonthName(monthIndex) {
  var lang = getCurrentLanguage();
  var months = {
    en: ['January','February','March','April','May','June','July','August','September','October','November','December'],
    ar: ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'],
    ur: ['جنوری','فروری','مارچ','اپریل','مئی','جون','جولائی','اگست','ستمبر','اکتوبر','نومبر','دسمبر'],
    ms: ['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'],
    fr: ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'],
    tr: ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'],
  };
  return (months[lang] || months.en)[monthIndex] || '';
}

/**
 * Get localized figure category name.
 */
function getCategoryName(cat) {
  var key = 'cat.' + cat.toLowerCase();
  return t(key);
}

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 3: UTILITIES
   ═══════════════════════════════════════════════════════════════════════════════ */

/**
 * Debounce a function call.
 */
function debounce(fn, ms) {
  var timer;
  return function () {
    var args = arguments;
    var ctx = this;
    clearTimeout(timer);
    timer = setTimeout(function () { fn.apply(ctx, args); }, ms);
  };
}

/**
 * Throttle a function call.
 */
function throttle(fn, ms) {
  var last = 0;
  return function () {
    var now = Date.now();
    if (now - last >= ms) {
      last = now;
      fn.apply(this, arguments);
    }
  };
}

/**
 * Escape HTML special characters.
 */
function escapeHtml(str) {
  var div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

/**
 * Slugify a string for use in URLs/IDs.
 */
function slugify(str) {
  return str.toLowerCase().trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/--+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Check if user prefers dark mode.
 */
function prefersDarkMode() {
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Check if user prefers reduced motion.
 */
function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Safe querySelector shorthand — returns null if element not found.
 */
function $(selector) {
  return document.querySelector(selector);
}

/**
 * Safe querySelectorAll shorthand.
 */
function $$(selector) {
  return document.querySelectorAll(selector);
}

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 4: DARK MODE
   ═══════════════════════════════════════════════════════════════════════════════ */

var DarkMode = {
  STORAGE_KEY: 'ummah-dark-mode',

  init: function () {
    var toggle = $('#dark-mode-toggle');
    if (!toggle) return;

    // Restore saved preference or detect system preference
    var saved = localStorage.getItem(this.STORAGE_KEY);
    if (saved !== null) {
      if (saved === 'true') this._apply(true);
      else this._apply(false);
    } else if (prefersDarkMode()) {
      this._apply(true);
    }

    toggle.addEventListener('click', this.toggle.bind(this));
  },

  toggle: function () {
    var isDark = document.documentElement.classList.contains('dark');
    this._apply(!isDark);
    localStorage.setItem(this.STORAGE_KEY, String(!isDark));
  },

  isDark: function () {
    return document.documentElement.classList.contains('dark');
  },

  _apply: function (dark) {
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 5: NAVBAR
   ═══════════════════════════════════════════════════════════════════════════════ */

var Navbar = {
  init: function () {
    this._initMobileMenu();
    this._initScrollShadow();
    this._highlightActiveLink();
    this._initAlgorithmToggle();
  },

  _initMobileMenu: function () {
    var toggle = $('#mobile-menu-toggle');
    var menu = $('#mobile-menu');
    if (!toggle || !menu) return;

    toggle.addEventListener('click', function () {
      var isOpen = !menu.classList.contains('hidden');
      menu.classList.toggle('hidden');
      toggle.setAttribute('aria-expanded', String(!isOpen));
    });

    // Close mobile menu when clicking a link inside it
    var links = menu.querySelectorAll('a');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function () {
        menu.classList.add('hidden');
        toggle.setAttribute('aria-expanded', 'false');
      });
    }
  },

  _initScrollShadow: function () {
    var nav = document.querySelector('nav[role="navigation"]');
    if (!nav) return;

    var onScroll = throttle(function () {
      if (window.scrollY > 10) {
        nav.classList.add('shadow-md');
      } else {
        nav.classList.remove('shadow-md');
      }
    }, 50);

    window.addEventListener('scroll', onScroll, { passive: true });
  },

  _highlightActiveLink: function () {
    var path = window.location.pathname.replace(/^\/(en|ar|ur)\//, '/').replace(/\.html$/, '').replace(/\/$/, '') || '/';
    var navLinks = $$('nav a[href]');
    for (var i = 0; i < navLinks.length; i++) {
      var href = navLinks[i].getAttribute('href');
      if (!href || href === '/' || href === '#') continue;
      var clean = href.replace(/^\/(en|ar|ur)\//, '/').replace(/\/$/, '');
      if (path === clean || (clean !== '/' && path.indexOf(clean) === 0)) {
        navLinks[i].classList.add('text-islamic-600', 'dark:text-islamic-400', 'bg-islamic-50', 'dark:bg-islamic-950/50');
      }
    }
  },

  _initAlgorithmToggle: function () {
    var container = $('#dark-mode-toggle');
    if (!container || !container.parentNode) return;
    var parent = container.parentNode;

    // Avoid double injection
    if (document.getElementById('algo-toggle-btn')) return;

    var algo = AlgoSettings.get();
    var btn = document.createElement('button');
    btn.id = 'algo-toggle-btn';
    btn.type = 'button';
    btn.className = 'p-1.5 text-xs font-medium rounded-lg transition-colors ' +
      'text-slate-500 hover:text-islamic-600 dark:text-slate-400 dark:hover:text-islamic-400 ' +
      'hover:bg-islamic-50 dark:hover:bg-islamic-950/50';
    btn.title = algo === 'umm-al-qura' ? 'Umm al-Qura (default)' : 'Kuwaiti tabular';
    btn.textContent = algo === 'umm-al-qura' ? 'UQ' : 'KW';
    btn.addEventListener('click', function () {
      var next = AlgoSettings.toggle();
      btn.title = next === 'umm-al-qura' ? 'Umm al-Qura (default)' : 'Kuwaiti tabular';
      btn.textContent = next === 'umm-al-qura' ? 'UQ' : 'KW';

      // Re-render page content with new algorithm
      var pathname = window.location.pathname;
      var page = pathname.replace(/^\/(en|ar|ur)\//, '/').replace(/\.html$/, '').replace(/\/$/, '') || '/';
      switch (page) {
        case '/': case '': case '/index':
          if (typeof Homepage.init === 'function') Homepage.init();
          break;
        case '/calendar':
          if (typeof CalendarPage.init === 'function') CalendarPage.init();
          break;
        case '/converter':
          if (typeof DateConverter.init === 'function') DateConverter.init();
          break;
      }
    });

    // Insert before dark mode toggle
    parent.insertBefore(btn, container);
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 6: LANGUAGE SWITCHER
   ═══════════════════════════════════════════════════════════════════════════════ */

var LanguageSwitcher = {
  init: function () {
    var container = $('#language-switcher');
    if (!container) return;

    var btn = container.querySelector('button[data-dropdown-toggle]');
    var dropdown = $('#lang-dropdown');
    if (!btn || !dropdown) return;

    // Toggle dropdown
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      dropdown.classList.toggle('hidden');
      var isOpen = !dropdown.classList.contains('hidden');
      btn.setAttribute('aria-expanded', String(isOpen));
    });

    // Close on outside click
    document.addEventListener('click', function (e) {
      if (!container.contains(e.target)) {
        dropdown.classList.add('hidden');
        btn.setAttribute('aria-expanded', 'false');
      }
    });

    // Handle language selection — client-side switch (no page navigation)
    var langLinks = dropdown.querySelectorAll('a[data-lang]');
    for (var i = 0; i < langLinks.length; i++) {
      langLinks[i].addEventListener('click', function (e) {
        e.preventDefault();
        var targetLang = this.getAttribute('data-lang');
        if (!targetLang || !LANGUAGES[targetLang]) return;

        // Switch language client-side
        setLanguage(targetLang);
        applyTranslations();

        // Re-render dynamic content for current page
        var pathname = window.location.pathname;
        var page = pathname
          .replace(/^\/(en|ar|ur)\//, '/')
          .replace(/\.html$/, '')
          .replace(/\/$/, '') || '/';

        switch (page) {
          case '/': case '': case '/index':
            if (typeof Homepage.init === 'function') Homepage.init();
            break;
          case '/calendar':
            if (typeof CalendarPage.init === 'function') CalendarPage.init();
            break;
          case '/converter':
            if (typeof DateConverter.init === 'function') DateConverter.init();
            break;
          case '/events':
            if (typeof EventsPage.init === 'function') EventsPage.init();
            break;
          case '/history':
            if (typeof HistoryPage.init === 'function') HistoryPage.init();
            break;
          case '/figures':
            if (typeof FiguresPage.init === 'function') FiguresPage.init();
            break;
          case '/search':
            if (typeof SearchPage.init === 'function') SearchPage.init();
            break;
        }

        // Close dropdown
        dropdown.classList.add('hidden');
        btn.setAttribute('aria-expanded', 'false');
      });
    }
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 7: SEARCH MODAL (Global Cmd+K)
   ═══════════════════════════════════════════════════════════════════════════════ */

var SearchModal = {
  init: function () {
    // Open search page with Cmd/Ctrl+K
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        window.location.href = '/' + getCurrentLanguage() + '/search';
      }
    });
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 8: HOMEPAGE
   ═══════════════════════════════════════════════════════════════════════════════ */

var Homepage = {
  init: function () {
    if (!$('#main-content')) return;
    var gregorianEl = $('#gregorian-date-display') || $('#hero-gregorian-date');
    var hijriEl = $('#hijri-date-display') || $('#hero-hijri-date');
    if (!gregorianEl && !hijriEl) return;

    var lang = getCurrentLanguage();
    var algo = AlgoSettings.get();
    var now = HijriDateAdjust.getAdjustedDate();
    var gy = now.getFullYear();
    var gm = now.getMonth() + 1;
    var gd = now.getDate();

    if (algo === 'umm-al-qura') {
      this._fetchToday(gy, gm, gd, lang, gregorianEl, hijriEl);
      return;
    }

    var hijri = gregorianToHijri(gy, gm, gd);
    var dayName = getDayName(gy, gm, gd, lang);

    if (gregorianEl) {
      gregorianEl.textContent = dayName + ', ' +
        now.toLocaleDateString(LANGUAGES[lang] ? LANGUAGES[lang].locale : 'en-US', {
          year: 'numeric', month: 'long', day: 'numeric',
        });
    }
    if (hijriEl) {
      hijriEl.textContent = formatHijriDate(hijri.year, hijri.month, hijri.day, lang, 'long');
    }

    this._renderUpcomingHolidays(lang, gy, gm, gd);
    this._renderTodayHistory();
    if (typeof initHijriAdjustUI === 'function') initHijriAdjustUI();
    this._renderTodayFigures();
    this._renderDailyQuote();
      this._renderDailyHadith();
    },

  _fetchToday: function (gy, gm, gd, lang, gregorianEl, hijriEl) {
    var self = this;
    var offset = HijriDateAdjust.get();
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/api/widget/today?algorithm=umm-al-qura&lang=' + lang + '&offset=' + offset + '&format=json', true);
    xhr.onload = function () {
      if (xhr.status !== 200) return;
      try {
        var data = JSON.parse(xhr.responseText);
        if (data.error) return;
        if (gregorianEl) gregorianEl.textContent = data.gregorian.formatted;
        if (hijriEl) hijriEl.textContent = data.hijri.formatted;
      } catch (e) {}
      self._renderUpcomingHolidays(lang, gy, gm, gd);
      self._renderTodayHistory();
      if (typeof initHijriAdjustUI === 'function') initHijriAdjustUI();
      self._renderTodayFigures();
      self._renderDailyQuote();
      self._renderDailyHadith();
    };
    xhr.send();
  },

  _renderUpcomingHolidays: function (lang, gy, gm, gd) {
    var container = $('#upcoming-holidays-grid') || $('#today-events-grid');
    if (!container) return;

    // Collect next 4 upcoming holidays
    var holidays = [];
    var currentHijriYear = gregorianToHijri(gy, gm, gd).year;
    var currentJD = gregorianToJD(gy, gm, gd);
    var checkedYears = 0;

    while (holidays.length < 4 && checkedYears < 3) {
      var yearHolidays = getIslamicHolidays(currentHijriYear + checkedYears, lang);
      for (var i = 0; i < yearHolidays.length && holidays.length < 4; i++) {
        var h = yearHolidays[i];
        var hJD = hijriToJD(currentHijriYear + checkedYears, h.hijriMonth, h.hijriDay);
        var daysUntil = Math.floor(hJD - currentJD);
        if (daysUntil > 0) {
          holidays.push({ holiday: h, daysUntil: daysUntil, hijriYear: currentHijriYear + checkedYears });
        }
      }
      checkedYears++;
    }

    if (holidays.length === 0) return;

    var html = '';
    for (var j = 0; j < holidays.length; j++) {
      var item = holidays[j];
      var isMajor = item.holiday.significance === 'major';
      var badgeClass = isMajor ? 'badge-gold' : 'badge';
      var badgeText = isMajor ? t('holidays.major') : t('holidays.minor');
      var ahSuffix = lang === 'ar' ? ' \u0647\u0640' : lang === 'ur' ? ' \u06C1\u062C\u0631\u06CC' : ' AH';
      var hijriStr = item.holiday.hijriDay + ' ' + getHijriMonthName(item.holiday.hijriMonth, lang) + ' ' + item.hijriYear + ahSuffix;

      html += '<div class="card flex items-center gap-4">' +
        '<div class="flex-shrink-0 w-14 h-14 rounded-xl bg-gradient-to-br ' +
        (isMajor ? 'from-islamic-400 to-islamic-600' : 'from-slate-300 to-slate-400 dark:from-slate-600 dark:to-slate-700') +
        ' flex items-center justify-center shadow-sm">' +
        '<span class="text-white font-bold text-lg">' + item.daysUntil + '</span><span class="text-white/70 text-xs">' + t(item.daysUntil === 1 ? 'common.day' : 'common.days') + '</span></div>' +
        '<div class="flex-1 min-w-0">' +
        '<h3 class="text-base font-semibold text-slate-900 dark:text-white">' + escapeHtml(item.holiday.name) + '</h3>' +
        '<p class="text-sm text-slate-500 dark:text-slate-400">' + hijriStr + '</p></div>' +
        '<span class="' + badgeClass + ' flex-shrink-0">' + badgeText + '</span></div>';
    }
    container.innerHTML = html;
  },

  _renderDailyQuote: function () {
    var quoteText = $('#quote-text');
    var quoteRef = $('#quote-ref');
    if (!quoteText || !quoteRef) return;
    var lang = getCurrentLanguage();
    var quote = getDailyQuranicQuote(lang);
    quoteText.textContent = '\u201C' + quote.text + '\u201D';
    quoteRef.textContent = '\u2014 ' + quote.ref;
  },

  _renderDailyHadith: function () {
    var container = $('#daily-hadith');
    if (!container) return;
    var lang = getCurrentLanguage();
    var hadith = getDailyHadith(lang);
    var narratorHtml = hadith.narrator ? '<p class="text-sm text-islamic-500 dark:text-islamic-300/70 mt-1">' + escapeHtml(hadith.narrator) + '</p>' : '';
    container.innerHTML =
      '<p class="text-base sm:text-lg text-islamic-700 dark:text-islamic-100 italic leading-relaxed">\u201C' + escapeHtml(hadith.text) + '\u201D</p>' +
      narratorHtml +
      '<p class="text-sm text-islamic-500 dark:text-islamic-200/60 mt-2 font-medium">\u2014 ' + escapeHtml(hadith.ref) + '</p>';
  },

  _renderTodayHistory: function () {
    var container = $('#history-today-content');
    if (!container) return;
    var lang = getCurrentLanguage();
    var now = HijriDateAdjust.getAdjustedDate();
    var mm = String(now.getMonth() + 1).padStart(2, '0');
    var dd = String(now.getDate()).padStart(2, '0');
    var key = mm + '-' + dd;
    var events = ISLAMIC_HISTORY_DATA[key];
    if (!events || events.length === 0) {
      container.innerHTML = '<p class="text-sm text-islamic-200/50 italic">' + t('home.history_placeholder') + '</p>';
      return;
    }
    var html = '<p class="text-base sm:text-lg uppercase tracking-widest text-slate-400 dark:text-islamic-300/60 mb-1">' + t('home.history_today') + '</p><div class="text-center space-y-1">';
    for (var i = 0; i < events.length; i++) {
      var ev = events[i][lang] || events[i].en;
      if (!ev || !ev.ev) continue;
      html += '<p class="text-base sm:text-lg font-medium text-slate-900 dark:text-white leading-relaxed">' + escapeHtml(ev.year) + ' — ' + escapeHtml(ev.ev) + '</p>' +
        '<p class="text-sm text-slate-500 dark:text-islamic-200/70 italic">' + escapeHtml(ev.desc) + '</p>';
    }
    html += '</div>';
    container.innerHTML = html;
  },

  _renderTodayFigures: function () {
    var grid = $('#figures-grid');
    if (!grid) return;

    var now = new Date();
    var todayMonth = now.getMonth() + 1;
    var todayDay = now.getDate();

    // Find figures born today
    var todayFigures = [];
    for (var i = 0; i < NOTABLE_FIGURES.length; i++) {
      var fig = NOTABLE_FIGURES[i];
      if (fig.hasSpecificBirthday && fig.birthdayMonth === todayMonth && fig.birthdayDay === todayDay) {
        todayFigures.push(fig);
      }
    }

    // Update section subtitle
    var subtitle = grid.parentElement.querySelector('p');
    if (subtitle) {
      // monthNames handled by getGregorianMonthName() in t() call above
      if (todayFigures.length > 0) {
        subtitle.textContent = t('figures.born_today', {count: todayFigures.length, plural: todayFigures.length === 1 ? '' : 's', month: getGregorianMonthName(todayMonth - 1), day: todayDay});
      } else {
        subtitle.textContent = t('figures.no_birthday');
      }
    }

    // If no birthdays today, show up to 6 featured figures
    var displayFigures = todayFigures.length > 0 ? todayFigures : NOTABLE_FIGURES.slice(0, 6);

    var html = '';
    var colors = ['from-islamic-100 to-islamic-200 dark:from-islamic-900 dark:to-islamic-800', 'from-gold-100 to-gold-200 dark:from-gold-900 dark:to-gold-800'];
    var textColors = ['text-islamic-600 dark:text-islamic-300', 'text-gold-600 dark:text-gold-300'];
    var badgeClass = ['badge', 'badge-gold'];

    for (var f = 0; f < displayFigures.length; f++) {
      var fig = displayFigures[f];
      var ci = f % 2;
      html += '<a href="/figures.html#' + fig.slug + '" class="flex-shrink-0 w-36 snap-start lg:w-auto card group no-underline block">' +
        '<div class="flex items-center gap-3 mb-2">' +
          '<div class="w-10 h-10 rounded-full bg-gradient-to-br ' + colors[ci] + ' flex items-center justify-center flex-shrink-0">' +
            '<svg class="w-5 h-5 ' + textColors[ci] + '" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" /></svg>' +
          '</div>' +
          '<div class="min-w-0">' +
            '<h3 class="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-islamic-600 dark:group-hover:text-islamic-400 transition-colors">' + escapeHtml(getFigureName(fig)) + '</h3>' +
            '<p class="text-xs text-slate-400 dark:text-slate-500">' + escapeHtml(fig.lifespan) + '</p>' +
          '</div>' +
        '</div>' +
        '<span class="' + badgeClass[ci] + ' text-xs">' + escapeHtml(getCategoryName(fig.displayCategory)) + '</span>' +
        '<p class="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">' + escapeHtml(getFigureAchievements(fig)) + '</p>' +
      '</a>';
    }

    grid.innerHTML = html;
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 9: CALENDAR PAGE
   ═══════════════════════════════════════════════════════════════════════════════ */

var CalendarPage = {
  currentYear: null,
  currentMonth: null,
  displayMode: 'hijri', // 'hijri' or 'gregorian'
  touchStartX: 0,
  touchEndX: 0,

  init: function () {
    if (!$('#calendar-grid')) return;

    var now = HijriDateAdjust.getAdjustedDate();
    var todayHijri = gregorianToHijri(now.getFullYear(), now.getMonth() + 1, now.getDate());
    this.currentYear = todayHijri.year;
    this.currentMonth = todayHijri.month;

    // Check URL params for initial mode
    var params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'gregorian') this.displayMode = 'gregorian';

    // Bind navigation buttons
    var prevBtn = $('#prev-month');
    var nextBtn = $('#next-month');
    var todayBtn = $('#go-to-today');
    var modeHijri = $('#mode-hijri');
    var modeGregorian = $('#mode-gregorian');

    if (prevBtn) prevBtn.addEventListener('click', this.prevMonth.bind(this));
    if (nextBtn) nextBtn.addEventListener('click', this.nextMonth.bind(this));
    if (todayBtn) todayBtn.addEventListener('click', this.goToToday.bind(this));
    if (modeHijri) modeHijri.addEventListener('click', function () { this.setMode('hijri'); }.bind(this));
    if (modeGregorian) modeGregorian.addEventListener('click', function () { this.setMode('gregorian'); }.bind(this));

    // Touch swipe support
    var gridEl = $('#calendar-grid');
    if (gridEl) {
      gridEl.addEventListener('touchstart', function (e) {
        this.touchStartX = e.changedTouches[0].screenX;
      }.bind(this), { passive: true });

      gridEl.addEventListener('touchend', function (e) {
        this.touchEndX = e.changedTouches[0].screenX;
        var diff = this.touchStartX - this.touchEndX;
        if (Math.abs(diff) > 50) {
          if (diff > 0) this.nextMonth();
          else this.prevMonth();
        }
      }.bind(this), { passive: true });
    }

    // Drawer close
    var drawerClose = $('#drawer-close');
    var drawerBackdrop = $('#drawer-backdrop');
    if (drawerClose) drawerClose.addEventListener('click', this.closeDrawer.bind(this));
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', this.closeDrawer.bind(this));

    this.render();
    if (typeof initHijriAdjustUI === 'function') initHijriAdjustUI();
  },

  render: function () {
    this.generateMonthGrid(this.currentYear, this.currentMonth);
    this.updateModeButtons();
  },

  generateMonthGrid: function (year, month) {
    var grid = $('#calendar-grid');
    if (!grid) return;

    var lang = getCurrentLanguage();
    var monthName = getHijriMonthName(month, lang);
    var suffix = lang === 'ar' ? ' \u0647\u0640' : lang === 'ur' ? ' \u06C1\u062C\u0631\u06CC' : ' AH';

    // Update title
    var titleEl = $('#calendar-month-title');
    var subtitleEl = $('#calendar-gregorian-subtitle');
    if (titleEl) titleEl.textContent = monthName + ' ' + year + suffix;

    // Get the Gregorian date range for this Hijri month
    var firstDay = hijriToGregorian(year, month, 1);
    var daysInThisMonth = daysInMonth(month, year);
    var lastDay = hijriToGregorian(year, month, daysInThisMonth);

    if (subtitleEl) {
      var gregMonthNames = {
        en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
        ar: ['\u064A\u0646\u0627\u064A\u0631', '\u0641\u0628\u0631\u0627\u064A\u0631', '\u0645\u0627\u0631\u0633', '\u0623\u0628\u0631\u064A\u0644', '\u0645\u0627\u064A\u0648', '\u064A\u0648\u0646\u064A\u0648', '\u064A\u0648\u0644\u064A\u0648', '\u0623\u063A\u0633\u0637\u0633', '\u0633\u0628\u062A\u0645\u0628\u0631', '\u0623\u0643\u062A\u0648\u0628\u0631', '\u0646\u0648\u0641\u0645\u0628\u0631', '\u062F\u064A\u0633\u0645\u0628\u0631'],
        ur: ['\u062C\u0646\u0648\u0631\u06CC', '\u0641\u0631\u0648\u0631\u06CC', '\u0645\u0627\u0631\u0686', '\u0627\u067E\u0631\u06CC\u0644', '\u0645\u0626\u06CC', '\u062C\u0648\u0646', '\u062C\u0648\u0644\u0627\u0626\u06CC', '\u0627\u06AF\u0633\u062A', '\u0633\u062A\u0645\u0628\u0631', '\u0627\u06A9\u062A\u0648\u0628\u0631', '\u0646\u0648\u0645\u0628\u0631', '\u062F\u0633\u0645\u0628\u0631'],
      };
      var names = gregMonthNames[lang] || gregMonthNames.en;
      var startName = names[firstDay.month - 1];
      var endName = names[lastDay.month - 1];
      subtitleEl.textContent = (firstDay.month === lastDay.month)
        ? startName + ' ' + firstDay.year
        : startName + ' - ' + endName + ' ' + lastDay.year;
    }

    // Calculate the grid: find what day of the week the 1st falls on
    var firstJD = hijriToJD(year, month, 1);
    var dow = (Math.floor(firstJD) + 1) % 7; // 0=Sun

    // Today for highlighting
    var now = HijriDateAdjust.getAdjustedDate();
    var todayGy = now.getFullYear();
    var todayGm = now.getMonth() + 1;
    var todayGd = now.getDate();
    var todayHijri = gregorianToHijri(todayGy, todayGm, todayGd);

    var html = '';

    // Previous month padding
    var prevMonthDays = month === 1 ? 12 : month - 1;
    var prevYear = month === 1 ? year - 1 : year;
    var daysInPrevMonth = daysInMonth(prevMonthDays, prevYear);
    for (var p = dow - 1; p >= 0; p--) {
      var pDay = daysInPrevMonth - p;
      var pGreg = hijriToGregorian(prevYear, prevMonthDays, pDay);
      var dateStr = pGreg.year + '-' + String(pGreg.month).padStart(2, '0') + '-' + String(pGreg.day).padStart(2, '0');
      html += this._buildCell(pDay, pGreg.day, dateStr, true, false, null, lang);
    }

    // Current month days
    for (var d = 1; d <= daysInThisMonth; d++) {
      var greg = hijriToGregorian(year, month, d);
      var dateStr = greg.year + '-' + String(greg.month).padStart(2, '0') + '-' + String(greg.day).padStart(2, '0');
      var isToday = (year === todayHijri.year && month === todayHijri.month && d === todayHijri.day);
      var holiday = isIslamicHoliday(month, d);
      html += this._buildCell(d, greg.day, dateStr, false, isToday, holiday, lang);
    }

    // Next month padding to fill the grid (total cells should be multiple of 7)
    var totalCells = dow + daysInThisMonth;
    var remainder = totalCells % 7;
    if (remainder > 0) {
      var nextMonth = month === 12 ? 1 : month + 1;
      var nextYear = month === 12 ? year + 1 : year;
      for (var n = 1; n <= 7 - remainder; n++) {
        var nGreg = hijriToGregorian(nextYear, nextMonth, n);
        var dateStr2 = nGreg.year + '-' + String(nGreg.month).padStart(2, '0') + '-' + String(nGreg.day).padStart(2, '0');
        html += this._buildCell(n, nGreg.day, dateStr2, true, false, null, lang);
      }
    }

    grid.innerHTML = html;

    // Attach click handlers to cells
    var cells = grid.querySelectorAll('.day-cell');
    for (var c = 0; c < cells.length; c++) {
      cells[c].addEventListener('click', function () {
        var dateAttr = this.getAttribute('data-date');
        if (!dateAttr) return;
        var parts = dateAttr.split('-');
        var gy2 = parseInt(parts[0], 10);
        var gm2 = parseInt(parts[1], 10);
        var gd2 = parseInt(parts[2], 10);
        var h2 = gregorianToHijri(gy2, gm2, gd2);
        CalendarPage.openDateDrawer(gy2, gm2, gd2, h2.year, h2.month, h2.day);
      });
    }
  },

  _buildCell: function (hijriDay, gregDay, dateStr, isOtherMonth, isToday, holiday, lang) {
    var classes = 'day-cell';
    if (isOtherMonth) classes += ' other-month';
    if (isToday) classes += ' today';

    // Explicitly split the primary (main) and secondary (faded) number into
    // their own block-level wrappers. This eliminates the visual bug where
    // the Hijri day and Gregorian day collided on a single line and looked
    // like a decimal number (e.g. "12.5").
    var primaryNum = this.displayMode === 'hijri' ? hijriDay : gregDay;
    var secondaryNum = this.displayMode === 'hijri' ? gregDay : hijriDay;

    var primary = '<div class="day-cell-primary">' + primaryNum + '</div>';
    var secondary = '<div class="day-cell-secondary" aria-hidden="true">' + secondaryNum + '</div>';

    var holidayDot = holiday ? '<div class="holiday-dot"></div>' : '';
    var todayAttr = isToday ? ' aria-current="date"' : '';
    var ariaLabel = ' aria-label="' + (this.displayMode === 'hijri'
      ? hijriDay + ' Hijri, ' + gregDay + ' Gregorian'
      : gregDay + ' Gregorian, ' + hijriDay + ' Hijri') + '"';

    return '<div class="' + classes + '" role="gridcell" tabindex="0" data-date="' + dateStr + '"' + todayAttr + ariaLabel + '>' +
      secondary + primary + holidayDot + '</div>';
  },

  prevMonth: function () {
    if (this.currentMonth === 1) {
      this.currentMonth = 12;
      this.currentYear--;
    } else {
      this.currentMonth--;
    }
    this.render();
  },

  nextMonth: function () {
    if (this.currentMonth === 12) {
      this.currentMonth = 1;
      this.currentYear++;
    } else {
      this.currentMonth++;
    }
    this.render();
  },

  goToToday: function () {
    var now = HijriDateAdjust.getAdjustedDate();
    var todayHijri = gregorianToHijri(now.getFullYear(), now.getMonth() + 1, now.getDate());
    this.currentYear = todayHijri.year;
    this.currentMonth = todayHijri.month;
    this.render();
  },

  setMode: function (mode) {
    this.displayMode = mode;
    this.render();
  },

  updateModeButtons: function () {
    var hijriBtn = $('#mode-hijri');
    var gregBtn = $('#mode-gregorian');
    if (hijriBtn && gregBtn) {
      if (this.displayMode === 'hijri') {
        hijriBtn.className = 'px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-700 text-islamic-600 dark:text-islamic-400 shadow-sm transition-all';
        gregBtn.className = 'px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all';
      } else {
        gregBtn.className = 'px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-700 text-islamic-600 dark:text-islamic-400 shadow-sm transition-all';
        hijriBtn.className = 'px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all';
      }
    }
  },

  openDateDrawer: function (gy, gm, gd, hy, hm, hd) {
    var drawer = $('#date-drawer');
    var backdrop = $('#drawer-backdrop');
    var content = $('#drawer-content');
    var title = $('#drawer-title');
    if (!drawer || !content) return;

    var lang = getCurrentLanguage();
    var dayName = getDayName(gy, gm, gd, lang);
    var hijriStr = formatHijriDate(hy, hm, hd, lang, 'long');
    var gregStr = new Date(gy, gm - 1, gd).toLocaleDateString(
      LANGUAGES[lang] ? LANGUAGES[lang].locale : 'en-US',
      { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
    );
    var holiday = isIslamicHoliday(hm, hd);

    if (title) title.textContent = dayName;

    var holidayHtml = '';
    if (holiday) {
      holidayHtml = '<div class="mt-4 p-3 rounded-xl bg-gold-50 dark:bg-gold-900/20 border border-gold-200 dark:border-gold-800/50">' +
        '<p class="text-sm font-semibold text-gold-700 dark:text-gold-300">' +
        '<span class="badge-gold text-xs mr-2">' + (holiday.significance === 'major' ? t('holidays.major') : t('holidays.minor')) + '</span>' +
        escapeHtml(holiday.name[lang] || holiday.name.en) + '</p></div>';
    }

    // Find figures born on this date
    var figuresHtml = '';
    for (var fi = 0; fi < NOTABLE_FIGURES.length; fi++) {
      var fig = NOTABLE_FIGURES[fi];
      if (fig.hasSpecificBirthday && fig.birthdayMonth === gm && fig.birthdayDay === gd) {
        figuresHtml += '<a href="/figures.html#' + fig.slug + '" class="flex items-center gap-3 p-2 rounded-lg hover:bg-islamic-50 dark:hover:bg-islamic-950/50 transition-colors no-underline">' +
          '<div class="w-8 h-8 rounded-full bg-islamic-100 dark:bg-islamic-900 flex items-center justify-center flex-shrink-0">' +
            '<svg class="w-4 h-4 text-islamic-600 dark:text-islamic-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" /></svg>' +
          '</div>' +
          '<div class="min-w-0"><p class="text-sm font-medium text-slate-900 dark:text-white">' + escapeHtml(fig.name) + '</p>' +
          '<p class="text-xs text-slate-500 dark:text-slate-400">' + escapeHtml(getCategoryName(fig.displayCategory)) + '</p></div>' +
        '</a>';
      }
    }
    if (figuresHtml) {
      figuresHtml = '<div class="mt-4 p-3 rounded-xl bg-islamic-50 dark:bg-islamic-900/20 border border-islamic-200 dark:border-islamic-800/50">' +
        '<p class="text-xs font-semibold text-islamic-600 dark:text-islamic-400 mb-2">Born on this day</p>' +
        figuresHtml + '</div>';
    }

    content.innerHTML =
      '<div class="space-y-3">' +
        '<div class="text-center py-4">' +
          '<p class="text-2xl font-bold text-islamic-600 dark:text-islamic-400 mb-1">' + hijriStr + '</p>' +
          '<p class="text-sm text-slate-500 dark:text-slate-400">' + gregStr + '</p>' +
        '</div>' +
        holidayHtml +
        figuresHtml +
        '<a href="/converter.html" class="btn-secondary text-sm w-full text-center mt-4">' + t('converter.title') + '</a>' +
      '</div>';

    drawer.classList.remove('hidden');
    drawer.setAttribute('aria-hidden', 'false');
    if (backdrop) {
      backdrop.classList.remove('hidden');
      backdrop.setAttribute('aria-hidden', 'false');
    }
  },

  closeDrawer: function () {
    var drawer = $('#date-drawer');
    var backdrop = $('#drawer-backdrop');
    if (drawer) {
      drawer.classList.add('hidden');
      drawer.setAttribute('aria-hidden', 'true');
    }
    if (backdrop) {
      backdrop.classList.add('hidden');
      backdrop.setAttribute('aria-hidden', 'true');
    }
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 10: DATE CONVERTER
   ═══════════════════════════════════════════════════════════════════════════════ */

var DateConverter = {
  init: function () {
    if (!$('#date-converter')) return;

    var lang = getCurrentLanguage();

    // Gregorian inputs -> convert to Hijri
    var gregInputs = ['greg-day', 'greg-month', 'greg-year'];
    for (var i = 0; i < gregInputs.length; i++) {
      var el = $('#' + gregInputs[i]);
      if (el) el.addEventListener('input', debounce(this.convertGregorianToHijri.bind(this), 200));
      if (el) el.addEventListener('change', this.convertGregorianToHijri.bind(this));
    }

    // Hijri inputs -> convert to Gregorian
    var hijriInputs = ['hijri-day', 'hijri-month', 'hijri-year'];
    for (var j = 0; j < hijriInputs.length; j++) {
      var el2 = $('#' + hijriInputs[j]);
      if (el2) el2.addEventListener('input', debounce(this.convertHijriToGregorian.bind(this), 200));
      if (el2) el2.addEventListener('change', this.convertHijriToGregorian.bind(this));
    }

    // Swap button
    var swapBtn = $('#swap-btn');
    if (swapBtn) swapBtn.addEventListener('click', this.swapDirection.bind(this));

    // Copy result
    var copyBtn = $('#copy-result-btn');
    if (copyBtn) copyBtn.addEventListener('click', this.copyResult.bind(this));

    // Common conversion buttons
    var commonBtns = $$('#common-conversions button[data-greg-year]');
    for (var k = 0; k < commonBtns.length; k++) {
      commonBtns[k].addEventListener('click', function () {
        var gy = parseInt(this.getAttribute('data-greg-year'), 10);
        var gm = parseInt(this.getAttribute('data-greg-month'), 10);
        var gd = parseInt(this.getAttribute('data-greg-day'), 10);
        if (gy && gm && gd) {
          $('#greg-year').value = gy;
          $('#greg-month').value = gm;
          $('#greg-day').value = gd;
          DateConverter.convertGregorianToHijri();
        }
      });
    }

    var hijriCommonBtns = $$('#common-conversions button[data-hijri-year]');
    for (var m = 0; m < hijriCommonBtns.length; m++) {
      hijriCommonBtns[m].addEventListener('click', function () {
        var hy = parseInt(this.getAttribute('data-hijri-year'), 10);
        var hm = parseInt(this.getAttribute('data-hijri-month'), 10);
        var hd = parseInt(this.getAttribute('data-hijri-day'), 10);
        if (hy && hm && hd) {
          $('#hijri-year').value = hy;
          $('#hijri-month').value = hm;
          $('#hijri-day').value = hd;
          DateConverter.convertHijriToGregorian();
        }
      });
    }

    // Initial conversion
    this.convertGregorianToHijri();
  },

  convertGregorianToHijri: function () {
    var gd = parseInt($('#greg-day').value, 10);
    var gm = parseInt($('#greg-month').value, 10);
    var gy = parseInt($('#greg-year').value, 10);

    // Basic structural check
    if (!gd || !gm || !gy || gd < 1 || gd > 31 || gm < 1 || gm > 12 || gy < 622 || gy > 2999) {
      this._showError('converter.invalid_gregorian');
      return;
    }
    // Strict validity check (rejects impossible days like Feb 30)
    var probe = new Date(Date.UTC(gy, gm - 1, gd));
    if (probe.getUTCFullYear() !== gy || probe.getUTCMonth() + 1 !== gm || probe.getUTCDate() !== gd) {
      this._showError('converter.invalid_gregorian');
      return;
    }
    this._clearError();

    var algo = AlgoSettings.get();
    var lang = getCurrentLanguage();

    if (algo === 'umm-al-qura') {
      this._fetchViaApi('gregorian', gy, gm, gd, lang);
      return;
    }

    try {
      var hijri = gregorianToHijri(gy, gm, gd);

      // Update Hijri inputs
      $('#hijri-day').value = hijri.day;
      $('#hijri-month').value = hijri.month;
      $('#hijri-year').value = hijri.year;

      // Update result display
      var resultHijri = $('#result-hijri');
      var resultGregorian = $('#result-gregorian');
      if (resultHijri) {
        resultHijri.textContent = formatHijriDate(hijri.year, hijri.month, hijri.day, lang, 'long');
      }
      if (resultGregorian) {
        var dayName = getDayName(gy, gm, gd, lang);
        resultGregorian.textContent = dayName + ', ' +
          new Date(gy, gm - 1, gd).toLocaleDateString(
            LANGUAGES[lang] ? LANGUAGES[lang].locale : 'en-US',
            { year: 'numeric', month: 'long', day: 'numeric' }
          );
      }
    } catch (e) {
      // Invalid date, silently ignore
    }
  },

  convertHijriToGregorian: function () {
    var hd = parseInt($('#hijri-day').value, 10);
    var hm = parseInt($('#hijri-month').value, 10);
    var hy = parseInt($('#hijri-year').value, 10);

    if (!hd || !hm || !hy || hd < 1 || hd > 30 || hm < 1 || hm > 12 || hy < 1 || hy > 2500) {
      this._showError('converter.invalid_hijri');
      return;
    }
    // Reject days exceeding the Hijri month length (e.g. 30 in a 29-day month).
    if (typeof hijriDaysInMonth === 'function' && hd > hijriDaysInMonth(hm, hy)) {
      this._showError('converter.invalid_hijri');
      return;
    }
    this._clearError();

    var algo = AlgoSettings.get();
    var lang = getCurrentLanguage();

    if (algo === 'umm-al-qura') {
      this._fetchViaApi('hijri', hy, hm, hd, lang);
      return;
    }

    try {
      var greg = hijriToGregorian(hy, hm, hd);

      // Update Gregorian inputs
      $('#greg-day').value = greg.day;
      $('#greg-month').value = greg.month;
      $('#greg-year').value = greg.year;

      // Update result display
      var resultHijri = $('#result-hijri');
      var resultGregorian = $('#result-gregorian');
      if (resultHijri) {
        resultHijri.textContent = formatHijriDate(hy, hm, hd, lang, 'long');
      }
      if (resultGregorian) {
        var dayName = getDayName(greg.year, greg.month, greg.day, lang);
        resultGregorian.textContent = dayName + ', ' +
          new Date(greg.year, greg.month - 1, greg.day).toLocaleDateString(
            LANGUAGES[lang] ? LANGUAGES[lang].locale : 'en-US',
            { year: 'numeric', month: 'long', day: 'numeric' }
          );
      }
    } catch (e) {
      // Invalid date, silently ignore
    }
  },

  _fetchViaApi: function (from, y, m, d, lang) {
    var dateStr = y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    var to = from === 'gregorian' ? 'hijri' : 'gregorian';
    var url = '/api/converter?from=' + from + '&to=' + to + '&date=' + dateStr + '&algorithm=umm-al-qura&lang=' + lang;

    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onload = function () {
      if (xhr.status !== 200) return;
      try {
        var data = JSON.parse(xhr.responseText);
        if (data.error) return;
        var result = data.result;
        if (from === 'gregorian') {
          $('#hijri-day').value = result.hijri.day;
          $('#hijri-month').value = result.hijri.month;
          $('#hijri-year').value = result.hijri.year;
        } else {
          $('#greg-day').value = result.gregorian.day;
          $('#greg-month').value = result.gregorian.month;
          $('#greg-year').value = result.gregorian.year;
        }
        var resultHijri = $('#result-hijri');
        var resultGregorian = $('#result-gregorian');
        if (resultHijri) resultHijri.textContent = result.hijri.formatted;
        if (resultGregorian) resultGregorian.textContent = result.gregorian.formatted;
      } catch (e) {}
    };
    xhr.send();
  },

  _showError: function (key) {
    var box = $('#converter-error');
    if (!box) return;
    var msg = (typeof t === 'function' ? t(key) : '') || 'Please enter a valid calendar date.';
    box.textContent = msg;
    box.classList.remove('hidden');
  },
  _clearError: function () {
    var box = $('#converter-error');
    if (box) { box.textContent = ''; box.classList.add('hidden'); }
  },

  swapDirection: function () {
    var hd = parseInt($('#hijri-day').value, 10);
    var hm = parseInt($('#hijri-month').value, 10);
    var hy = parseInt($('#hijri-year').value, 10);

    if (hd && hm && hy) {
      var algo = AlgoSettings.get();
      if (algo === 'umm-al-qura') {
        // API-based swap: convertHijriToGregorian will fetch and update inputs
        this.convertHijriToGregorian();
        return;
      }
      try {
        var greg = hijriToGregorian(hy, hm, hd);
        $('#greg-day').value = greg.day;
        $('#greg-month').value = greg.month;
        $('#greg-year').value = greg.year;
        this.convertGregorianToHijri();
      } catch (e) { /* ignore */ }
    }
  },

  copyResult: function () {
    var resultHijri = $('#result-hijri');
    var resultGregorian = $('#result-gregorian');
    if (!resultHijri || !resultGregorian) return;

    var text = resultHijri.textContent + '\n' + resultGregorian.textContent;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () {
        var btn = $('#copy-result-btn');
        if (btn) {
          var original = btn.innerHTML;
          btn.innerHTML = '<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg> Copied!';
          setTimeout(function () { btn.innerHTML = original; }, 2000);
        }
      });
    }
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 11: EVENTS PAGE
   ═══════════════════════════════════════════════════════════════════════════════ */

var EventsPage = {
  init: function () {
    var filterBtns = $$('[data-filter]');
    if (filterBtns.length === 0) return;

    // Dynamically render holiday cards from ISLAMIC_HOLIDAYS data
    this._renderHolidayCards();

    for (var i = 0; i < filterBtns.length; i++) {
      filterBtns[i].addEventListener('click', function () {
        for (var j = 0; j < filterBtns.length; j++) {
          filterBtns[j].className = 'btn-secondary text-sm whitespace-nowrap';
        }
        this.className = 'btn-primary text-sm whitespace-nowrap';
        var filter = this.getAttribute('data-filter');
        EventsPage.filterEvents(filter);
      });
    }

    this._updateCountdowns();
    setInterval(this._updateCountdowns.bind(this), 60000);
  },

  _renderHolidayCards: function () {
    var grid = $('#holidays-grid');
    if (!grid) return;
    var lang = getCurrentLanguage();
    var now = new Date();
    var gy = now.getFullYear(), gm = now.getMonth() + 1, gd = now.getDate();
    var currentHijri = gregorianToHijri(gy, gm, gd);
    var currentJD = gregorianToJD(gy, gm, gd);
    var holidays = getIslamicHolidays(currentHijri.year, lang);
    var ahSuffix = lang === 'ar' ? ' \u0647\u0640' : lang === 'ur' ? ' \u06C1\u062C\u0631\u06CC' : ' AH';
    var html = '';

    for (var i = 0; i < holidays.length; i++) {
      var h = holidays[i];
      var hJD = hijriToJD(currentHijri.year, h.hijriMonth, h.hijriDay);
      var daysUntil = Math.floor(hJD - currentJD);
      var isMajor = h.significance === 'major';
      var isPast = daysUntil < 0;
      var holidayData = ISLAMIC_HOLIDAYS[h.hijriMonth + ':' + h.hijriDay];
      var desc = holidayData && holidayData.description ? (holidayData.description[lang] || holidayData.description.en) : '';
      var hijriStr = h.hijriDay + ' ' + getHijriMonthName(h.hijriMonth, lang) + ' ' + currentHijri.year + ahSuffix;
      var badgeClass = isMajor ? 'badge-gold' : 'badge';
      var badgeText = isMajor ? t('holidays.major') : t('holidays.minor');
      var opacity = isPast ? 'opacity-60' : '';

      html += '<article class="card ' + opacity + '" data-significance="' + h.significance + '">' +
        '<div class="flex items-start justify-between mb-3">' +
          '<div>' +
            '<h3 class="text-base font-semibold text-slate-900 dark:text-white">' + escapeHtml(h.name) + '</h3>' +
            '<p class="text-sm text-slate-500 dark:text-slate-400 mt-1">' + hijriStr + '</p>' +
          '</div>' +
          '<span class="' + badgeClass + ' flex-shrink-0 ml-2">' + badgeText + '</span>' +
        '</div>' +
        '<p class="text-sm text-slate-600 dark:text-slate-300">' + escapeHtml(desc) + '</p>' +
        '<div class="flex items-center gap-2 mt-3 text-xs text-slate-400">' +
          '<span class="font-medium ' + (isPast ? 'text-slate-400' : 'text-islamic-600 dark:text-islamic-400') + '">' +
            (isPast ? Math.abs(daysUntil) + ' ' + t('common.days') + ' ' + t('common.ago') : daysUntil + ' ' + t('common.days')) +
          '</span>' +
        '</div>' +
      '</article>';
    }
    grid.innerHTML = html;
  },

  filterEvents: function (filter) {
    var cards = $$('#holidays-grid article');
    if (cards.length === 0) return;

    var now = new Date();
    var gy = now.getFullYear();
    var gm = now.getMonth() + 1;
    var gd = now.getDate();
    var currentJD = gregorianToJD(gy, gm, gd);
    var currentHijri = gregorianToHijri(gy, gm, gd);

    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var significance = card.getAttribute('data-significance') ||
        (card.querySelector('.badge-gold') ? 'major' : 'minor');

      if (filter === 'all') {
        card.style.display = '';
      } else if (filter === 'upcoming') {
        // Show all (static HTML already shows upcoming)
        card.style.display = '';
      } else if (filter === 'major') {
        card.style.display = significance === 'major' ? '' : 'none';
      } else if (filter === 'minor') {
        card.style.display = significance === 'minor' ? '' : 'none';
      }
    }
  },

  _updateCountdowns: function () {
    // Countdown elements are in the static HTML; this updates them dynamically
    // if they have a data attribute. For now, the static HTML has hardcoded values.
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 12: HISTORY PAGE
   ═══════════════════════════════════════════════════════════════════════════════ */

var HistoryPage = {
  init: function () {
    var datePicker = $('#history-date-picker');
    var goBtn = $('#history-go-btn');
    if (!datePicker) return;

    // Set default date to today
    var now = new Date();
    datePicker.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');

    if (goBtn) {
      goBtn.addEventListener('click', function () {
        HistoryPage.navigateToDate(datePicker.value);
      });
    }

    datePicker.addEventListener('change', function () {
      HistoryPage.navigateToDate(datePicker.value);
    });

    // IntersectionObserver for scroll animations
    this._initScrollAnimations();

    // Update sidebar dates
    this._updateSidebarDates();
  },

  navigateToDate: function (dateStr) {
    if (!dateStr) return;
    var parts = dateStr.split('-');
    var gy = parseInt(parts[0], 10);
    var gm = parseInt(parts[1], 10);
    var gd = parseInt(parts[2], 10);
    if (!gy || !gm || !gd) return;

    var lang = getCurrentLanguage();
    var hijri = gregorianToHijri(gy, gm, gd);
    var display = $('#history-date-display');
    if (display) {
      var name = getGregorianMonthName(gm - 1);
      display.textContent = t('history.showing', {date: name + ' ' + gd + ', ' + gy + ' / ' +
        formatHijriDate(hijri.year, hijri.month, hijri.day, lang, 'long')});
    }
  },

  _initScrollAnimations: function () {
    if (prefersReducedMotion()) return;

    var items = $$('.timeline-item, .animate-in');
    if (items.length === 0) return;

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            entries[i].target.classList.add('visible');
            observer.unobserve(entries[i].target);
          }
        }
      }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

      for (var i = 0; i < items.length; i++) {
        observer.observe(items[i]);
      }
    } else {
      // Fallback: show all
      for (var j = 0; j < items.length; j++) {
        items[j].classList.add('visible');
      }
    }
  },

  _updateSidebarDates: function () {
    var lang = getCurrentLanguage();
    var todayHijri = getTodayHijri(lang);
    var sidebarHijri = $('#sidebar-hijri');
    var sidebarGreg = $('#sidebar-gregorian');
    if (sidebarHijri) {
      sidebarHijri.textContent = formatHijriDate(todayHijri.year, todayHijri.month, todayHijri.day, lang, 'long');
    }
    if (sidebarGreg) {
      var now = HijriDateAdjust.getAdjustedDate();
      sidebarGreg.textContent = now.toLocaleDateString(
        LANGUAGES[lang] ? LANGUAGES[lang].locale : 'en-US',
        { year: 'numeric', month: 'long', day: 'numeric' }
      );
    }
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 13: FIGURES PAGE
   ═══════════════════════════════════════════════════════════════════════════════ */

var FiguresPage = {
  currentCategory: 'all',
  currentSearch: '',

  init: function () {
    var grid = $('#figures-grid');
    if (!grid) return;

    // Render all figures dynamically
    this.renderFigures();

    // Category filter buttons - bind to dynamically created buttons
    var self = this;
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-category-btn]');
      if (btn) {
        var category = btn.getAttribute('data-category-btn');
        self.currentCategory = category;
        // Update active button
        var allBtns = $$('[data-category-btn]');
        for (var j = 0; j < allBtns.length; j++) {
          allBtns[j].className = 'btn-secondary text-sm whitespace-nowrap';
        }
        btn.className = 'btn-primary text-sm whitespace-nowrap';
        self.renderFigures();
      }
    });

    // Search within figures
    var searchInput = $('#figures-search');
    if (searchInput) {
      searchInput.addEventListener('input', debounce(function () {
        self.currentSearch = searchInput.value;
        self.renderFigures();
      }, 250));
    }

    // Expand/collapse figure details (event delegation)
    grid.addEventListener('click', function (e) {
      var card = e.target.closest('article[data-figure-id]');
      if (!card) return;
      var detail = card.querySelector('.figure-detail');
      if (!detail) return;
      var isExpanded = !detail.classList.contains('hidden');
      detail.classList.toggle('hidden');
      card.setAttribute('aria-expanded', String(!isExpanded));
    });

    grid.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        var card = e.target.closest('article[data-figure-id]');
        if (card) { e.preventDefault(); card.click(); }
      }
    });
  },

  renderFigures: function () {
    var grid = $('#figures-grid');
    if (!grid) return;

    var filtered = [];
    var q = this.currentSearch.toLowerCase().trim();
    for (var i = 0; i < NOTABLE_FIGURES.length; i++) {
      var fig = NOTABLE_FIGURES[i];
      // Category filter
      if (this.currentCategory !== 'all' && fig.displayCategory !== this.currentCategory) continue;
      // Search filter
      if (q) {
        var figTrans = FIGURE_TRANSLATIONS[fig.id] || {};
        var text = (fig.name + ' ' + fig.displayCategory + ' ' + fig.achievements + ' ' + fig.category +
          ' ' + (figTrans.ar_name || '') + ' ' + (figTrans.ar_achievements || '') +
          ' ' + (figTrans.ur_name || '') + ' ' + (figTrans.ur_achievements || '')).toLowerCase();
        if (text.indexOf(q) === -1) continue;
      }
      filtered.push(fig);
    }

    // Update count
    var countEl = $('#figures-count');
    if (countEl) countEl.textContent = filtered.length + ' / ' + NOTABLE_FIGURES.length;

    var html = '';
    var colors = ['from-islamic-100 to-islamic-200 dark:from-islamic-900 dark:to-islamic-800', 'from-gold-100 to-gold-200 dark:from-gold-900 dark:to-gold-800'];
    var textColors = ['text-islamic-600 dark:text-islamic-300', 'text-gold-600 dark:text-gold-300'];
    var badgeClass = ['badge', 'badge-gold'];

    for (var f = 0; f < filtered.length; f++) {
      var fig = filtered[f];
      var ci = f % 2;
      var birthdayStr = fig.birthday;
      if (fig.hasSpecificBirthday && fig.birthdayMonth && fig.birthdayDay) {
        // monthNames handled by getGregorianMonthName() in t() call above
        birthdayStr = getGregorianMonthName(fig.birthdayMonth - 1) + ' ' + fig.birthdayDay;
      }

      html += '<article class="card group cursor-pointer" data-category="' + fig.displayCategory.toLowerCase() + '" data-figure-id="' + fig.slug + '" tabindex="0" role="button" aria-expanded="false">' +
        '<div class="flex items-center gap-4 mb-4">' +
          '<div class="w-14 h-14 rounded-full bg-gradient-to-br ' + colors[ci] + ' flex items-center justify-center flex-shrink-0">' +
            '<svg class="w-7 h-7 ' + textColors[ci] + '" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" /></svg>' +
          '</div>' +
          '<div class="min-w-0">' +
            '<h3 class="text-base font-bold text-slate-900 dark:text-white group-hover:text-islamic-600 dark:group-hover:text-islamic-400 transition-colors truncate">' + escapeHtml(getFigureName(fig)) + '</h3>' +
            '<p class="text-xs text-slate-400 dark:text-slate-500">' + escapeHtml(fig.lifespan) + '</p>' +
          '</div>' +
        '</div>' +
        '<span class="' + badgeClass[ci] + ' text-xs mb-3">' + escapeHtml(getCategoryName(fig.displayCategory)) + '</span>' +
        '<p class="text-sm text-slate-600 dark:text-slate-300 line-clamp-3">' + escapeHtml(getFigureAchievements(fig)) + '</p>' +
        '<div class="figure-detail hidden mt-4 pt-4 border-t border-slate-100 dark:border-slate-700">' +
          '<h4 class="text-sm font-semibold text-slate-900 dark:text-white mb-2">' + t('figures.birthday') + '</h4>' +
          '<p class="text-sm text-slate-600 dark:text-slate-300 mb-3">' + escapeHtml(fig.birthday) + '</p>' +
          '<h4 class="text-sm font-semibold text-slate-900 dark:text-white mb-2">' + t('figures.achievements') + '</h4>' +
          '<p class="text-sm text-slate-600 dark:text-slate-300">' + escapeHtml(getFigureAchievements(fig)) + '</p>' +
        '</div>' +
      '</article>';
    }

    if (filtered.length === 0) {
      html = '<div class="col-span-full text-center py-12"><p class="text-slate-500 dark:text-slate-400">' + t('figures.no_results') + '</p></div>';
    }

    grid.innerHTML = html;
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 14: SEARCH PAGE
   ═══════════════════════════════════════════════════════════════════════════════ */

var SearchPage = {
  init: function () {
    var searchInput = $('#search-input');
    if (!searchInput) return;

    var lang = getCurrentLanguage();

    // Debounced search
    searchInput.addEventListener('input', debounce(function () {
      var query = searchInput.value.trim();
      SearchPage.performSearch(query, lang);
    }, 300));

    // Clear button
    var clearBtn = $('#search-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        searchInput.value = '';
        searchInput.focus();
        SearchPage.showEmptyState();
        clearBtn.classList.add('hidden');
      });
    }

    // Suggestion buttons
    var suggestions = $$('[data-suggestion]');
    for (var i = 0; i < suggestions.length; i++) {
      suggestions[i].addEventListener('click', function () {
        searchInput.value = this.getAttribute('data-suggestion');
        searchInput.dispatchEvent(new Event('input'));
        searchInput.focus();
      });
    }

    // Focus search input on load
    setTimeout(function () { searchInput.focus(); }, 100);
  },

  performSearch: function (query, lang) {
    var clearBtn = $('#search-clear');
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', !query);
    }

    if (!query) {
      this.showEmptyState();
      return;
    }

    this.showLoading();

    // Simulate a brief loading delay for UX
    var self = this;
    setTimeout(function () {
      self._executeSearch(query, lang);
    }, 150);
  },

  _executeSearch: function (query, lang) {
    var q = query.toLowerCase();
    var results = { holidays: [], events: [], figures: [], dates: [] };

    // Search holidays
    var holidays = Object.values(ISLAMIC_HOLIDAYS);
    for (var i = 0; i < holidays.length; i++) {
      var h = holidays[i];
      var nameEn = h.name.en.toLowerCase();
      var nameAr = h.name.ar;
      var nameUr = h.name.ur;
      if (nameEn.indexOf(q) !== -1 || nameAr.indexOf(q) !== -1 || nameUr.indexOf(q) !== -1) {
        results.holidays.push(h);
      }
    }

    // Search figures (from NOTABLE_FIGURES)
    for (var f = 0; f < NOTABLE_FIGURES.length; f++) {
      var fig = NOTABLE_FIGURES[f];
      var figTrans = FIGURE_TRANSLATIONS[fig.id] || {};
      var figText = (fig.name + ' ' + fig.displayCategory + ' ' + fig.achievements +
        ' ' + (figTrans.ar_name || '') + ' ' + (figTrans.ar_achievements || '') +
        ' ' + (figTrans.ur_name || '') + ' ' + (figTrans.ur_achievements || '')).toLowerCase();
      if (figText.indexOf(q) !== -1) {
        results.figures.push({ name: getFigureName(fig), years: fig.lifespan, category: getCategoryName(fig.displayCategory), id: fig.slug });
      }
    }

    // Search events (sample data)
    var eventData = [
      { name: 'Battle of Badr', year: '624 CE', location: 'Arabian Peninsula' },
      { name: 'Farewell Pilgrimage', year: '632 CE', location: 'Arabian Peninsula' },
      { name: 'Muslim Conquest of Spain', year: '711 CE', location: 'Iberian Peninsula' },
      { name: 'Fall of Baghdad', year: '1258 CE', location: 'Baghdad' },
      { name: 'Conquest of Constantinople', year: '1453 CE', location: 'Constantinople' },
      { name: 'Fall of Granada', year: '1492 CE', location: 'Granada' },
    ];
    for (var e = 0; e < eventData.length; e++) {
      if (eventData[e].name.toLowerCase().indexOf(q) !== -1) {
        results.events.push(eventData[e]);
      }
    }

    // Check for Hijri date pattern (e.g., "1447 AH" or "1 Ramadan")
    var hijriPattern = /(\d{1,4})\s*(ah|\u0647\u0640|\u06C1\u062C\u0631\u06CC)/i;
    var monthDayPattern = /(\d{1,2})\s+(ramadan|muharram|safar|rabi|shawwal|dhul)/i;
    if (hijriPattern.test(query)) {
      var match = query.match(hijriPattern);
      var hYear = parseInt(match[1], 10);
      if (hYear >= 1 && hYear <= 2000) {
        results.dates.push({ hijriYear: hYear });
      }
    }

    this.renderResults(results, query, lang);
  },

  renderResults: function (results, query, lang) {
    var resultsContainer = $('#search-results');
    var emptyState = $('#search-empty-state');
    var noResults = $('#search-no-results');
    var loading = $('#search-loading');

    if (loading) loading.classList.add('hidden');
    if (emptyState) emptyState.classList.add('hidden');

    var hasResults = results.holidays.length > 0 || results.events.length > 0 ||
      results.figures.length > 0 || results.dates.length > 0;

    if (!hasResults) {
      if (noResults) {
        noResults.classList.remove('hidden');
        var noResultsQuery = $('#no-results-query');
        if (noResultsQuery) noResultsQuery.textContent = t('search.no_results', { query: query });
      }
      if (resultsContainer) resultsContainer.classList.add('hidden');
      return;
    }

    if (resultsContainer) resultsContainer.classList.remove('hidden');
    if (noResults) noResults.classList.add('hidden');

    // Render holidays
    var holidaysSection = $('#results-holidays');
    var holidaysList = $('#holidays-results-list');
    if (holidaysSection && holidaysList) {
      if (results.holidays.length > 0) {
        holidaysSection.classList.remove('hidden');
        var hHtml = '';
        for (var i = 0; i < results.holidays.length; i++) {
          var h = results.holidays[i];
          var hName = h.name[lang] || h.name.en;
          hHtml += '<a href="/events.html" class="card flex items-center gap-4 no-underline hover:border-islamic-300 dark:hover:border-islamic-700 transition-colors">' +
            '<div class="w-10 h-10 rounded-lg bg-gold-100 dark:bg-gold-900/50 flex items-center justify-center flex-shrink-0">' +
            '<svg class="w-5 h-5 text-gold-600 dark:text-gold-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446A9 9 0 1 1 12 3Z" /></svg></div>' +
            '<div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white">' + escapeHtml(hName) + '</p>' +
            '<p class="text-xs text-slate-500 dark:text-slate-400">' + h.hijriDay + ' ' + getHijriMonthName(h.hijriMonth, lang) + '</p></div>' +
            '<svg class="w-4 h-4 text-slate-300 dark:text-slate-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg></div>';
        }
        holidaysList.innerHTML = hHtml;
      } else {
        holidaysSection.classList.add('hidden');
      }
    }

    // Render events
    var eventsSection = $('#results-events');
    var eventsList = $('#events-results-list');
    if (eventsSection && eventsList) {
      if (results.events.length > 0) {
        eventsSection.classList.remove('hidden');
        var eHtml = '';
        for (var j = 0; j < results.events.length; j++) {
          var ev = results.events[j];
          eHtml += '<div class="card flex items-center gap-4">' +
            '<div class="w-10 h-10 rounded-lg bg-islamic-100 dark:bg-islamic-900/50 flex items-center justify-center flex-shrink-0">' +
            '<svg class="w-5 h-5 text-islamic-600 dark:text-islamic-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg></div>' +
            '<div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white">' + escapeHtml(ev.name) + '</p>' +
            '<p class="text-xs text-slate-500 dark:text-slate-400">' + ev.year + ' - ' + ev.location + '</p></div>' +
            '<svg class="w-4 h-4 text-slate-300 dark:text-slate-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg></div>';
        }
        eventsList.innerHTML = eHtml;
      } else {
        eventsSection.classList.add('hidden');
      }
    }

    // Render figures
    var figuresSection = $('#results-figures');
    var figuresList = $('#figures-results-list');
    if (figuresSection && figuresList) {
      if (results.figures.length > 0) {
        figuresSection.classList.remove('hidden');
        var fHtml = '';
        for (var k = 0; k < results.figures.length; k++) {
          var fig = results.figures[k];
          fHtml += '<a href="/figures.html#' + fig.id + '" class="card flex items-center gap-4 no-underline hover:border-islamic-300 dark:hover:border-islamic-700 transition-colors">' +
            '<div class="w-10 h-10 rounded-full bg-islamic-100 dark:bg-islamic-900/50 flex items-center justify-center flex-shrink-0">' +
            '<svg class="w-5 h-5 text-islamic-600 dark:text-islamic-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" /></svg></div>' +
            '<div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white">' + escapeHtml(fig.name) + '</p>' +
            '<p class="text-xs text-slate-500 dark:text-slate-400">' + fig.years + ' - ' + fig.category + '</p></div>' +
            '<svg class="w-4 h-4 text-slate-300 dark:text-slate-600 flex-shrink-0 rtl:rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg></a>';
        }
        figuresList.innerHTML = fHtml;
      } else {
        figuresSection.classList.add('hidden');
      }
    }

    // Render dates
    var datesSection = $('#results-dates');
    var datesList = $('#dates-results-list');
    if (datesSection && datesList) {
      if (results.dates.length > 0) {
        datesSection.classList.remove('hidden');
        var dHtml = '';
        for (var d = 0; d < results.dates.length; d++) {
          var date = results.dates[d];
          dHtml += '<a href="/converter.html" class="card flex items-center gap-4 no-underline hover:border-islamic-300 dark:hover:border-islamic-700 transition-colors">' +
            '<div class="w-10 h-10 rounded-lg bg-gold-100 dark:bg-gold-900/50 flex items-center justify-center flex-shrink-0">' +
            '<svg class="w-5 h-5 text-gold-600 dark:text-gold-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" /></svg></div>' +
            '<div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white">' + date.hijriYear + ' AH</p>' +
            '<p class="text-xs text-slate-500 dark:text-slate-400">Hijri Year</p></div>' +
            '<svg class="w-4 h-4 text-slate-300 dark:text-slate-600 flex-shrink-0 rtl:rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg></a>';
        }
        datesList.innerHTML = dHtml;
      } else {
        datesSection.classList.add('hidden');
      }
    }
  },

  showEmptyState: function () {
    var emptyState = $('#search-empty-state');
    var noResults = $('#search-no-results');
    var resultsContainer = $('#search-results');
    var loading = $('#search-loading');

    if (loading) loading.classList.add('hidden');
    if (noResults) noResults.classList.add('hidden');
    if (resultsContainer) resultsContainer.classList.add('hidden');
    if (emptyState) emptyState.classList.remove('hidden');
  },

  showLoading: function () {
    var emptyState = $('#search-empty-state');
    var noResults = $('#search-no-results');
    var resultsContainer = $('#search-results');
    var loading = $('#search-loading');

    if (emptyState) emptyState.classList.add('hidden');
    if (noResults) noResults.classList.add('hidden');
    if (resultsContainer) resultsContainer.classList.add('hidden');
    if (loading) loading.classList.remove('hidden');
  },
};

/* ═══════════════════════════════════════════════════════════════════════════════
   SECTION 15: INITIALIZATION
   ═══════════════════════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', function () {
  // Detect language and set document direction
  var lang = detectLanguage();
  setLanguage(lang);

  // Initialize global components
  DarkMode.init();
  Navbar.init();
  LanguageSwitcher.init();
  SearchModal.init();

  // Detect current page and initialize page-specific components
  var pathname = window.location.pathname;
  var page = pathname
    .replace(/^\/(en|ar|ur)\//, '/')  // strip language prefix
    .replace(/\.html$/, '')           // strip .html extension
    .replace(/\/$/, '') || '/';        // normalize

  // Page-specific initialization
  switch (page) {
    case '/':
    case '':
    case '/index':
      Homepage.init();
      break;
    case '/calendar':
      CalendarPage.init();
      break;
    case '/converter':
      DateConverter.init();
      break;
    case '/events':
      EventsPage.init();
      break;
    case '/history':
      HistoryPage.init();
      break;
    case '/figures':
      FiguresPage.init();
      break;
    case '/search':
      SearchPage.init();
      break;
    default:
      // Unknown page, still apply translations
      break;
  }

  // Apply translations to all [data-i18n] elements
  applyTranslations();

  // Log initialization complete (development only)
  if (typeof console !== 'undefined') {
    console.log(
      '%cHijriToday %cv1.0.0 %c— Initialized',
      'color: #10b981; font-weight: bold;',
      'color: #64748b;',
      'color: #64748b;'
    );
  }
});
