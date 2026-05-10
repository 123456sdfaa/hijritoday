#!/usr/bin/env node
/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Ummah Calendar — Database Seed Script
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Generates SQL INSERT statements for the D1 database.
 * Output can be piped to: wrangler d1 execute ummah-calendar-db --file=- --remote
 * Or saved to a file: node scripts/seed.js > seed.sql
 *
 * Contents:
 *   1. Islamic events (12 holidays)
 *   2. Historical events (50 events)
 *   3. Muslim figures (100 personalities)
 *   4. Translations (Arabic + Urdu for events and top figures)
 *   5. Date mappings for the current Gregorian year
 *
 * @module seed
 */

import { ISLAMIC_EPOCH_JD, gregorianToJD, jdToHijri, gregorianToHijri, isLeapYear, daysInMonth } from '../src/lib/hijri.js';

// internal aliases for shorthand
const isHijriLeapYear = isLeapYear;
const hijriDaysInMonth = daysInMonth;

// ──────────────────────────────────────────────────────────────────────────────
// SQL Escaping
// ──────────────────────────────────────────────────────────────────────────────

function esc(val) {
  if (val === null || val === undefined) return 'NULL';
  return "'" + String(val).replace(/'/g, "''") + "'";
}

// ──────────────────────────────────────────────────────────────────────────────
// 1. Islamic Events (12 holidays)
// ──────────────────────────────────────────────────────────────────────────────

const events = [
  { title: 'Islamic New Year', slug: 'islamic-new-year', hijri_month: 1, hijri_day: 1, description: 'First day of the Islamic lunar year, usually observed quietly.', significance: 'major' },
  { title: 'Ashura', slug: 'ashura', hijri_month: 1, hijri_day: 10, description: 'Sunni traditions often fast while Shia commemorate the martyrdom of Husayn at Karbala.', significance: 'major' },
  { title: 'Arbaeen', slug: 'arbaeen', hijri_month: 2, hijri_day: 20, description: 'Forty days after Ashura marking remembrance of Husayn, especially in Iraq.', significance: 'minor' },
  { title: 'Mawlid al-Nabi', slug: 'mawlid-al-nabi', hijri_month: 3, hijri_day: 12, description: 'Celebrates the birth of the Prophet Muhammad, though observance varies by region and school.', significance: 'major' },
  { title: 'Isra and Mi\'raj', slug: 'isra-and-miraj', hijri_month: 7, hijri_day: 27, description: 'Commemorates the Prophet Muhammad\'s night journey and ascension.', significance: 'major' },
  { title: 'Mid-Sha\'ban', slug: 'mid-shaban', hijri_month: 8, hijri_day: 15, description: 'Night of prayer, repentance and remembrance in many Muslim cultures.', significance: 'minor' },
  { title: 'Ramadan Begins', slug: 'ramadan-begins', hijri_month: 9, hijri_day: 1, description: 'Beginning of the fasting month of Ramadan, focused on prayer, fasting, charity and reflection.', significance: 'major' },
  { title: 'Laylat al-Qadr', slug: 'laylat-al-qadr', hijri_month: 9, hijri_day: 27, description: 'Commemorates the first revelation of the Qur\'an, observed during the last ten nights of Ramadan.', significance: 'major' },
  { title: 'Eid al-Fitr', slug: 'eid-al-fitr', hijri_month: 10, hijri_day: 1, description: 'Marks the end of Ramadan with communal prayers, meals, charity and visits.', significance: 'major' },
  { title: 'Hajj Begins', slug: 'hajj-begins', hijri_month: 12, hijri_day: 8, description: 'Opening rites of the annual pilgrimage to Mecca.', significance: 'minor' },
  { title: 'Day of Arafah', slug: 'day-of-arafah', hijri_month: 12, hijri_day: 9, description: 'Most important day of Hajj, marked by standing at Arafat and fasting for non-pilgrims.', significance: 'major' },
  { title: 'Eid al-Adha', slug: 'eid-al-adha', hijri_month: 12, hijri_day: 10, description: 'Commemorates Ibrahim\'s willingness to sacrifice and coincides with Hajj completion.', significance: 'major' },
  { title: 'Days of Tashriq', slug: 'days-of-tashriq', hijri_month: 12, hijri_day: 11, description: 'Three days following Eid al-Adha for takbir, sacrifice meals and remembrance.', significance: 'minor' },
  { title: 'Eid al-Mubahalah', slug: 'eid-al-mubahalah', hijri_month: 12, hijri_day: 24, description: 'Commemorates the event of Mubahalah between the Prophet and the Christians of Najran.', significance: 'minor' },
  { title: 'Shia Mawlid', slug: 'shia-mawlid', hijri_month: 3, hijri_day: 17, description: 'Alternative date for the Prophet\'s birth observed in Shia tradition.', significance: 'major' },
  { title: 'Chaand Raat', slug: 'chaand-raat', hijri_month: 9, hijri_day: 29, description: 'Night of moon sighting marking the end of Ramadan, celebrated with festivities.', significance: 'minor' },
];

// ──────────────────────────────────────────────────────────────────────────────
// 2. Historical Events (50 events)
// ──────────────────────────────────────────────────────────────────────────────

const historicalEvents = [
  { title: 'Battle of Badr', event_date: '03-17', year: 624, hijri_date: '17 Ramadan 2 AH', description: 'The first major battle in Islam, where 313 Muslims defeated a much larger Meccan army of 1,000. A decisive victory that established the Muslim community in Medina.', category: 'battle', region: 'Arabian Peninsula' },
  { title: 'Conquest of Mecca', event_date: '01-11', year: 630, hijri_date: '20 Ramadan 8 AH', description: 'Prophet Muhammad peacefully entered Mecca with 10,000 followers, cleansing the Kaaba of idols and establishing Islam as the dominant faith of Arabia.', category: 'battle', region: 'Arabian Peninsula' },
  { title: 'Battle of Yarmouk', event_date: '08-20', year: 636, hijri_date: '15 Rajab 15 AH', description: 'A decisive battle between the Rashidun Caliphate and the Byzantine Empire, resulting in Muslim control of the Levant and Syria.', category: 'battle', region: 'Levant' },
  { title: 'Battle of Qadisiyyah', event_date: '11-16', year: 636, hijri_date: '6 Safar 15 AH', description: 'A pivotal battle that opened Persia to Muslim conquest, ending the Sassanid Empire and bringing Islam to the Iranian plateau.', category: 'battle', region: 'Persia' },
  { title: 'Treaty of Hudaybiyyah', event_date: '03-01', year: 628, hijri_date: 'Dhul Qadah 6 AH', description: 'A 10-year peace treaty between Muslims and the Quraysh of Mecca that demonstrated the Prophet\'s diplomatic wisdom and led to the Conquest of Mecca.', category: 'treaty', region: 'Arabian Peninsula' },
  { title: 'Founding of Baghdad', event_date: '07-30', year: 762, hijri_date: '145 AH', description: 'Caliph Al-Mansur founded Baghdad as the capital of the Abbasid Caliphate. It became the center of the Islamic Golden Age and one of the world\'s greatest cities.', category: 'culture', region: 'Iraq' },
  { title: 'Battle of Hattin', event_date: '07-04', year: 1187, hijri_date: '27 Rajab 583 AH', description: 'Salahuddin Ayyubi defeated the Crusader armies, leading to the recapture of Jerusalem and ending 88 years of Crusader occupation.', category: 'battle', region: 'Levant' },
  { title: 'Recapture of Jerusalem', event_date: '10-02', year: 1187, hijri_date: '27 Rajab 583 AH', description: 'Salahuddin Ayyubi entered Jerusalem peacefully after the Battle of Hattin, allowing Christian inhabitants safe passage and restoring Muslim control.', category: 'battle', region: 'Levant' },
  { title: 'Conquest of Constantinople', event_date: '05-29', year: 1453, hijri_date: '20 Jumada al-Ula 857 AH', description: 'Sultan Mehmed II conquered Constantinople, ending the Byzantine Empire and establishing the Ottoman Empire as a major world power.', category: 'battle', region: 'Turkey' },
  { title: 'Fall of Granada', event_date: '01-02', year: 1492, hijri_date: '1 Muharram 898 AH', description: 'The fall of the last Muslim kingdom in Spain, ending nearly 800 years of Islamic civilization in Al-Andalus (Iberian Peninsula).', category: 'battle', region: 'Spain' },
  { title: 'Battle of Vienna', event_date: '09-11', year: 1529, hijri_date: '935 AH', description: 'The Ottoman Empire\'s first attempt to capture Vienna was unsuccessful, marking the high-water mark of Ottoman expansion into Central Europe.', category: 'battle', region: 'Austria' },
  { title: 'Completion of the Quran', event_date: '06-01', year: 632, hijri_date: '9 Dhul Hijjah 10 AH', description: 'Under the caliphate of Abu Bakr, the Quran was compiled into a single manuscript by Zayd ibn Thabit, preserving the divine revelation.', category: 'culture', region: 'Arabian Peninsula' },
  { title: 'Death of Prophet Muhammad', event_date: '06-08', year: 632, hijri_date: '12 Rabi al-Thani 11 AH', description: 'The Prophet Muhammad (peace be upon him) passed away in Medina, leaving behind a complete way of life and a growing Muslim community.', category: 'caliphate', region: 'Arabian Peninsula' },
  { title: 'Battle of the Trench', event_date: '03-31', year: 627, hijri_date: '5 Shawwal 5 AH', description: 'Also known as Ghazwa-e-Khandaq, the Muslims defended Medina against a coalition of Meccan and allied tribes by digging a defensive trench.', category: 'battle', region: 'Arabian Peninsula' },
  { title: 'Opening of Al-Azhar University', event_date: '04-01', year: 972, hijri_date: '361 AH', description: 'The Fatimid Caliphate established Al-Azhar in Cairo, which became one of the oldest and most prestigious centers of Islamic learning in the world.', category: 'science', region: 'Egypt' },
  { title: 'Ibn Sina Completes The Canon of Medicine', event_date: '05-15', year: 1025, hijri_date: '416 AH', description: 'Ibn Sina (Avicenna) completed his monumental medical encyclopedia, which remained the standard medical textbook in Europe for over 500 years.', category: 'science', region: 'Persia' },
  { title: 'Al-Khwarizmi Publishes Al-Jabr', event_date: '02-10', year: 820, hijri_date: '204 AH', description: 'Muhammad ibn Musa al-Khwarizmi published his work on algebra, introducing systematic methods for solving linear and quadratic equations.', category: 'science', region: 'Persia' },
  { title: 'Partition of India', event_date: '08-14', year: 1947, hijri_date: '1366 AH', description: 'The British Indian Empire was divided into India and Pakistan, creating the first independent Muslim state in South Asia.', category: 'caliphate', region: 'South Asia' },
  { title: 'Creation of Pakistan', event_date: '08-14', year: 1947, hijri_date: '27 Ramadan 1366 AH', description: 'Pakistan gained independence as a homeland for Muslims of the subcontinent, with Muhammad Ali Jinnah as its first Governor-General.', category: 'caliphate', region: 'South Asia' },
  { title: 'Six-Day War', event_date: '06-05', year: 1967, hijri_date: '1387 AH', description: 'A brief but consequential war between Israel and neighboring Arab states, resulting in Israel\'s occupation of the West Bank, Gaza, Sinai, and Golan Heights.', category: 'battle', region: 'Middle East' },
  { title: 'Battle of Tours', event_date: '10-10', year: 732, hijri_date: '114 AH', description: 'Frankish forces under Charles Martel halted the advance of the Umayyad Caliphate into Western Europe near Tours, France.', category: 'battle', region: 'France' },
  { title: 'Ibn al-Haytham\'s Book of Optics', event_date: '07-01', year: 1011, hijri_date: '401 AH', description: 'Ibn al-Haytham (Alhazen) completed his groundbreaking work on optics, laying the foundation for modern optical science and the scientific method.', category: 'science', region: 'Egypt' },
  { title: 'Ottoman Siege of Vienna (1683)', event_date: '09-12', year: 1683, hijri_date: '1094 AH', description: 'The Ottoman Empire\'s second attempt to capture Vienna was repelled by a coalition of European forces, beginning the gradual Ottoman retreat from Central Europe.', category: 'battle', region: 'Austria' },
  { title: 'Mongol Sack of Baghdad', event_date: '02-10', year: 1258, hijri_date: '656 AH', description: 'The Mongols under Hulagu Khan destroyed Baghdad, ending the Abbasid Caliphate and killing an estimated 800,000 people. One of history\'s greatest catastrophes.', category: 'battle', region: 'Iraq' },
  { title: 'Battle of Ain Jalut', event_date: '09-03', year: 1260, hijri_date: '658 AH', description: 'The Mamluks of Egypt defeated the Mongol Empire at Ain Jalut in Palestine, halting the Mongol advance westward and saving the Islamic world.', category: 'battle', region: 'Palestine' },
  { title: 'Prophet\'s Migration to Medina (Hijrah)', event_date: '09-24', year: 622, hijri_date: '1 Muharram 1 AH', description: 'The Prophet Muhammad migrated from Mecca to Medina, marking the beginning of the Islamic calendar and the establishment of the first Muslim community.', category: 'caliphate', region: 'Arabian Peninsula' },
  { title: 'Compilation of Sahih al-Bukhari', event_date: '09-01', year: 846, hijri_date: '231 AH', description: 'Imam al-Bukhari completed his collection of authentic hadith, Sahih al-Bukhari, regarded as the most authoritative book after the Quran.', category: 'culture', region: 'Persia' },
  { title: 'Rumi Composes the Masnavi', event_date: '01-15', year: 1273, hijri_date: '671 AH', description: 'Jalal ad-Din Rumi composed the Masnavi, a six-volume spiritual poem that remains one of the greatest works of Islamic mystical literature.', category: 'culture', region: 'Turkey' },
  { title: 'Ibn Battuta Begins His Travels', event_date: '06-14', year: 1325, hijri_date: '725 AH', description: 'The great Moroccan traveler Ibn Battuta set out from Tangier, eventually traveling over 75,000 miles across the Islamic world and beyond.', category: 'culture', region: 'Morocco' },
  { title: 'Battle of Karbala', event_date: '10-10', year: 680, hijri_date: '10 Muharram 61 AH', description: 'Imam Husayn ibn Ali, the grandson of the Prophet, was martyred at Karbala along with 72 companions. One of the most significant events in Islamic history.', category: 'battle', region: 'Iraq' },
  { title: 'Treaty of Umar', event_date: '01-01', year: 637, hijri_date: '16 AH', description: 'The Pact of Umar established the rights and protections of non-Muslims (dhimmis) living under Muslim rule in Jerusalem.', category: 'treaty', region: 'Levant' },
  { title: 'Al-Biruni Measures Earth\'s Circumference', event_date: '11-01', year: 1020, hijri_date: '411 AH', description: 'Al-Biruni calculated the Earth\'s circumference with remarkable accuracy using trigonometric methods, centuries before modern measurements.', category: 'science', region: 'Persia' },
  { title: 'Fatima al-Fihri Founds University of Al-Qarawiyyin', event_date: '04-01', year: 859, hijri_date: '244 AH', description: 'Fatima al-Fihri founded the University of Al-Qarawiyyin in Fez, Morocco, recognized by UNESCO as the oldest existing university in the world.', category: 'science', region: 'Morocco' },
  { title: 'Suleiman the Magnificent Ascends the Throne', event_date: '09-30', year: 1520, hijri_date: '926 AH', description: 'Suleiman I became Ottoman Sultan, ushering in the golden age of the Ottoman Empire with major legal, architectural, and military achievements.', category: 'caliphate', region: 'Turkey' },
  { title: 'Omar Mukhtar Begins Libyan Resistance', event_date: '01-01', year: 1912, hijri_date: '1330 AH', description: 'Omar Mukhtar organized Libyan resistance against Italian colonization, leading guerrilla warfare for nearly 20 years before his capture and execution.', category: 'battle', region: 'Libya' },
  { title: 'Iqbal\'s Allahabad Address', event_date: '12-29', year: 1930, hijri_date: '1349 AH', description: 'Muhammad Iqbal delivered his famous address proposing a separate Muslim state in South Asia, laying the intellectual foundation for Pakistan.', category: 'culture', region: 'South Asia' },
  { title: 'Jabir ibn Hayyan\'s Chemical Works', event_date: '08-15', year: 800, hijri_date: '184 AH', description: 'Jabir ibn Hayyan, known as the father of chemistry, made pioneering contributions to alchemy, chemistry, and chemical engineering.', category: 'science', region: 'Persia' },
  { title: 'Battle of Siffin', event_date: '07-26', year: 657, hijri_date: '37 AH', description: 'A battle between the forces of Caliph Ali and Muawiyah ibn Abi Sufyan, leading to arbitration and deepening the first Muslim civil war (Fitna).', category: 'battle', region: 'Syria' },
  { title: 'Abd al-Malik Builds the Dome of the Rock', event_date: '09-01', year: 691, hijri_date: '72 AH', description: 'Umayyad Caliph Abd al-Malik completed the Dome of the Rock in Jerusalem, one of the oldest and most beautiful Islamic monuments in the world.', category: 'culture', region: 'Palestine' },
  { title: 'Ibn Khaldun Writes the Muqaddimah', event_date: '11-01', year: 1377, hijri_date: '779 AH', description: 'Ibn Khaldun completed the Muqaddimah, a revolutionary work on the philosophy of history and the rise and fall of civilizations.', category: 'science', region: 'North Africa' },
  { title: 'Mehmed II Builds Topkapi Palace', event_date: '04-01', year: 1465, hijri_date: '869 AH', description: 'Sultan Mehmed II began construction of the Topkapi Palace in Istanbul, which served as the administrative center of the Ottoman Empire for 400 years.', category: 'culture', region: 'Turkey' },
  { title: 'Shah Jahan Begins Building the Taj Mahal', event_date: '01-01', year: 1632, hijri_date: '1041 AH', description: 'Mughal Emperor Shah Jahan commissioned the Taj Mahal in Agra as a mausoleum for his wife Mumtaz Mahal, one of the world\'s most beautiful buildings.', category: 'culture', region: 'India' },
  { title: 'Al-Ghazali Writes Ihya Ulum al-Din', event_date: '05-01', year: 1106, hijri_date: '499 AH', description: 'Imam al-Ghazali completed his masterwork "The Revival of the Religious Sciences," a comprehensive guide to Islamic spirituality and ethics.', category: 'science', region: 'Persia' },
  { title: 'Battle of Guadalete', event_date: '07-19', year: 711, hijri_date: '92 AH', description: 'Tariq ibn Ziyad led Muslim forces to victory over the Visigoths in Spain, beginning 800 years of Islamic civilization in the Iberian Peninsula.', category: 'battle', region: 'Spain' },
  { title: 'Saladin Dies in Damascus', event_date: '03-04', year: 1193, hijri_date: '27 Safar 589 AH', description: 'Salahuddin Ayyubi, the great Muslim commander who recaptured Jerusalem, died in Damascus after a lifetime of service to Islam.', category: 'caliphate', region: 'Syria' },
  { title: 'Ibn Rushd\'s Commentaries on Aristotle', event_date: '12-01', year: 1180, hijri_date: '576 AH', description: 'Ibn Rushd (Averroes) completed his commentaries on Aristotle\'s works, which profoundly influenced European philosophy and the Renaissance.', category: 'science', region: 'Spain' },
  { title: 'Battle of Khanwa', event_date: '03-16', year: 1527, hijri_date: '933 AH', description: 'Babur defeated the Rajput confederacy, consolidating Mughal rule in India and establishing one of the greatest empires in Indian history.', category: 'battle', region: 'India' },
  { title: 'Khalid ibn al-Walid Appointed Commander', event_date: '01-01', year: 633, hijri_date: '12 AH', description: 'Khalid ibn al-Walid was appointed supreme commander of Muslim forces by Abu Bakr, earning the title "Sword of Allah" for his military genius.', category: 'battle', region: 'Arabian Peninsula' },
  { title: 'Umar ibn al-Khattab Becomes Caliph', event_date: '08-23', year: 634, hijri_date: '22 Dhul Hijjah 13 AH', description: 'Umar ibn al-Khattab became the second Caliph, establishing a just administration, expanding the Islamic state, and creating the Islamic calendar.', category: 'caliphate', region: 'Arabian Peninsula' },
  { title: 'Malik ibn Anas Writes Al-Muwatta', event_date: '04-01', year: 795, hijri_date: '179 AH', description: 'Imam Malik ibn Anas compiled the Muwatta, one of the earliest collections of hadith and Islamic jurisprudence, founding the Maliki school of law.', category: 'science', region: 'Arabia' },
  { title: 'Ibn Kathir Begins His Tafsir', event_date: '01-01', year: 1330, hijri_date: '730 AH', description: 'Ibn Kathir began writing his renowned Tafsir (Quranic exegesis), which remains one of the most widely read and respected Quranic commentaries.', category: 'science', region: 'Syria' },
];

// ──────────────────────────────────────────────────────────────────────────────
// 3. Muslim Figures (100 personalities)
// ──────────────────────────────────────────────────────────────────────────────

const figures = [
  { name: 'Muhammad', slug: 'muhammad', birth_date: null, death_date: '632-01-01', bio: 'Founder of Islam; unified the Arabian Peninsula and laid the foundation for the Islamic empire.', achievements: '["Founder of Islam","unified the Arabian Peninsula and laid the foundation for the Islamic empire."]', category: 'prophet', birthday_month: 4, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Abu Bakr', slug: 'abu-bakr', birth_date: null, death_date: '634-01-01', bio: 'First Rashidun Caliph; successfully navigated the Ridda Wars, preserving the nascent Muslim state.', achievements: '["First Rashidun Caliph","successfully navigated the Ridda Wars, preserving the nascent Muslim state."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Umar ibn al-Khattab', slug: 'umar-ibn-al-khattab', birth_date: null, death_date: '644-01-01', bio: 'Second Caliph; vastly expanded the empire and established its administrative and judicial systems.', achievements: '["Second Caliph","vastly expanded the empire and established its administrative and judicial systems."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Uthman ibn Affan', slug: 'uthman-ibn-affan', birth_date: null, death_date: '656-01-01', bio: 'Third Caliph; standardized and compiled the official written text of the Quran.', achievements: '["Third Caliph","standardized and compiled the official written text of the Quran."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Ali ibn Abi Talib', slug: 'ali-ibn-abi-talib', birth_date: null, death_date: '661-01-01', bio: 'Fourth Caliph; deeply revered for his profound theological knowledge, eloquence, and justice.', achievements: '["Fourth Caliph","deeply revered for his profound theological knowledge, eloquence, and justice."]', category: 'leader', birthday_month: 9, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Khadija bint Khuwaylid', slug: 'khadija-bint-khuwaylid', birth_date: null, death_date: '619-01-01', bio: 'Prominent and wealthy merchant; the first person to accept Islam and fiercely support its early movement.', achievements: '["Prominent and wealthy merchant","the first person to accept Islam and fiercely support its early movement."]', category: 'merchant', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Aisha bint Abi Bakr', slug: 'aisha-bint-abi-bakr', birth_date: null, death_date: '678-01-01', bio: 'One of the most prolific scholars of early Islam; transmitted over 2,000 Hadith shaping Islamic law.', achievements: '["One of the most prolific scholars of early Islam","transmitted over 2,000 Hadith shaping Islamic law."]', category: 'scholar', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Khalid ibn al-Walid', slug: 'khalid-ibn-al-walid', birth_date: null, death_date: '642-01-01', bio: 'Undefeated military commander known as "The Sword of Allah"; crucial to early Islamic conquests.', achievements: '["Undefeated military commander known as \"The Sword of Allah\"","crucial to early Islamic conquests."]', category: 'warrior', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Tariq ibn Ziyad', slug: 'tariq-ibn-ziyad', birth_date: null, death_date: '720-01-01', bio: 'Umayyad commander who led the Islamic conquest of Visigothic Hispania (Andalusia).', achievements: '["Umayyad commander who led the Islamic conquest of Visigothic Hispania (Andalusia)."]', category: 'warrior', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Abd al-Rahman I', slug: 'abd-al-rahman-i', birth_date: null, death_date: '788-01-01', bio: 'Founder of the Umayyad Emirate of Cordoba, establishing an enduring Islamic presence in Spain.', achievements: '["Founder of the Umayyad Emirate of Cordoba, establishing an enduring Islamic presence in Spain."]', category: 'leader', birthday_month: 3, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Abd al-Rahman III', slug: 'abd-al-rahman-iii', birth_date: '889-12-18', death_date: '961-01-01', bio: 'Greatest Caliph of Cordoba; transformed Al-Andalus into a European center of culture, science, and wealth.', achievements: '["Greatest Caliph of Cordoba","transformed Al-Andalus into a European center of culture, science, and wealth."]', category: 'leader', birthday_month: 12, birthday_day: 18, has_specific_birthday: 1 },
  { name: 'Harun al-Rashid', slug: 'harun-al-rashid', birth_date: '763-03-17', death_date: '809-01-01', bio: 'Abbasid Caliph; established the legendary House of Wisdom in Baghdad, sparking the Golden Age.', achievements: '["Abbasid Caliph","established the legendary House of Wisdom in Baghdad, sparking the Golden Age."]', category: 'leader', birthday_month: 3, birthday_day: 17, has_specific_birthday: 1 },
  { name: 'Al-Ma\'mun', slug: 'al-ma-mun', birth_date: '786-09-14', death_date: '833-01-01', bio: 'Abbasid Caliph who actively sponsored the massive translation movement of Greek and Persian texts.', achievements: '["Abbasid Caliph who actively sponsored the massive translation movement of Greek and Persian texts."]', category: 'leader', birthday_month: 9, birthday_day: 14, has_specific_birthday: 1 },
  { name: 'Jabir ibn Hayyan (Geber)', slug: 'jabir-ibn-hayyan', birth_date: null, death_date: '815-01-01', bio: '"Father of Chemistry"; invented distillation, crystallization, and many core chemical processes.', achievements: '["\"Father of Chemistry\"","invented distillation, crystallization, and many core chemical processes."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Khwarizmi', slug: 'al-khwarizmi', birth_date: null, death_date: '850-01-01', bio: 'Inventor of Algebra; his name is the root of the word "algorithm." Introduced Hindu-Arabic numerals.', achievements: '["Inventor of Algebra","his name is the root of the word \"algorithm.\" Introduced Hindu-Arabic numerals."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Kindi', slug: 'al-kindi', birth_date: null, death_date: '873-01-01', bio: '"Philosopher of the Arabs"; pioneer in cryptography and cryptanalysis (frequency analysis).', achievements: '["\"Philosopher of the Arabs\"","pioneer in cryptography and cryptanalysis (frequency analysis)."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Abbas ibn Firnas', slug: 'abbas-ibn-firnas', birth_date: null, death_date: '887-01-01', bio: 'Polymath who designed a water clock, manufactured glass, and made an early attempt at human flight.', achievements: '["Polymath who designed a water clock, manufactured glass, and made an early attempt at human flight."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Razi (Rhazes)', slug: 'al-razi', birth_date: null, death_date: '925-01-01', bio: 'Groundbreaking physician who first distinguished between measles and smallpox; pioneer of pediatrics.', achievements: '["Groundbreaking physician who first distinguished between measles and smallpox","pioneer of pediatrics."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Battani', slug: 'al-battani', birth_date: null, death_date: '929-01-01', bio: 'Astronomer whose precise measurements of the solar year were relied upon by Copernicus and Kepler.', achievements: '["Astronomer whose precise measurements of the solar year were relied upon by Copernicus and Kepler."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Farabi (Alpharabius)', slug: 'al-farabi', birth_date: null, death_date: '950-01-01', bio: 'Known as the "Second Master" (after Aristotle); synthesized Greek philosophy with Islamic theology.', achievements: '["Known as the \"Second Master\" (after Aristotle)","synthesized Greek philosophy with Islamic theology."]', category: 'philosopher', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Zahrawi (Abulcasis)', slug: 'al-zahrawi', birth_date: null, death_date: '1013-01-01', bio: '"Father of Modern Surgery"; invented numerous surgical instruments still in use today (e.g., forceps).', achievements: '["\"Father of Modern Surgery\"","invented numerous surgical instruments still in use today (e.g., forceps)."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Ibn al-Haytham (Alhazen)', slug: 'ibn-al-haytham', birth_date: null, death_date: '1040-01-01', bio: '"Father of Optics"; proved light travels in straight lines into the eye, establishing the scientific method.', achievements: '["\"Father of Optics\"","proved light travels in straight lines into the eye, establishing the scientific method."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Biruni', slug: 'al-biruni', birth_date: '973-09-04', death_date: '1050-01-01', bio: 'Polymath who calculated the Earth\'s radius with remarkable accuracy and founded modern Indology.', achievements: '["Polymath who calculated the Earth\'s radius with remarkable accuracy and founded modern Indology."]', category: 'scientist', birthday_month: 9, birthday_day: 4, has_specific_birthday: 1 },
  { name: 'Ibn Sina (Avicenna)', slug: 'ibn-sina', birth_date: null, death_date: '1037-01-01', bio: 'Wrote *The Canon of Medicine*, the standard medical text in Europe and the Islamic world for centuries.', achievements: '["Wrote *The Canon of Medicine*, the standard medical text in Europe and the Islamic world for centuries."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Ferdowsi', slug: 'ferdowsi', birth_date: null, death_date: '1020-01-01', bio: 'Author of the *Shahnameh* (Book of Kings), the world\'s longest epic poem by a single author.', achievements: '["Author of the *Shahnameh* (Book of Kings), the world\'s longest epic poem by a single author."]', category: 'poet', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Nizam al-Mulk', slug: 'nizam-al-mulk', birth_date: '1018-04-10', death_date: '1092-01-01', bio: 'Seljuk vizier who founded the influential Nizamiyya university system across the empire.', achievements: '["Seljuk vizier who founded the influential Nizamiyya university system across the empire."]', category: 'scholar', birthday_month: 4, birthday_day: 10, has_specific_birthday: 1 },
  { name: 'Omar Khayyam', slug: 'omar-khayyam', birth_date: '1048-05-18', death_date: '1131-01-01', bio: 'Reformer of the Jalali calendar (more accurate than the Gregorian) and author of the *Rubaiyat*.', achievements: '["Reformer of the Jalali calendar (more accurate than the Gregorian) and author of the *Rubaiyat*."]', category: 'scientist', birthday_month: 5, birthday_day: 18, has_specific_birthday: 1 },
  { name: 'Al-Ghazali', slug: 'al-ghazali', birth_date: null, death_date: '1111-01-01', bio: 'One of the most prominent theologians of Islam; successfully reconciled orthodox Islam with Sufism.', achievements: '["One of the most prominent theologians of Islam","successfully reconciled orthodox Islam with Sufism."]', category: 'scholar', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Ibn Zuhr (Avenzoar)', slug: 'ibn-zuhr', birth_date: null, death_date: '1162-01-01', bio: 'Groundbreaking physician who performed the first tracheotomy and proved the cause of scabies.', achievements: '["Groundbreaking physician who performed the first tracheotomy and proved the cause of scabies."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Idrisi', slug: 'al-idrisi', birth_date: null, death_date: '1165-01-01', bio: 'Created the *Tabula Rogeriana*, one of the most advanced and accurate medieval world maps.', achievements: '["Created the *Tabula Rogeriana*, one of the most advanced and accurate medieval world maps."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Nur ad-Din Zengi', slug: 'nur-ad-din-zengi', birth_date: '1118-02-11', death_date: '1174-01-01', bio: 'Leader who successfully united Muslim forces in Syria against the Crusaders, paving the way for Saladin.', achievements: '["Leader who successfully united Muslim forces in Syria against the Crusaders, paving the way for Saladin."]', category: 'leader', birthday_month: 2, birthday_day: 11, has_specific_birthday: 1 },
  { name: 'Ibn Rushd (Averroes)', slug: 'ibn-rushd', birth_date: '1126-04-14', death_date: '1198-01-01', bio: 'Philosopher whose commentaries on Aristotle heavily influenced the European Renaissance.', achievements: '["Philosopher whose commentaries on Aristotle heavily influenced the European Renaissance."]', category: 'scholar', birthday_month: 4, birthday_day: 14, has_specific_birthday: 1 },
  { name: 'Salahuddin (Saladin)', slug: 'salahuddin', birth_date: null, death_date: '1193-01-01', bio: 'Recaptured Jerusalem from the Crusaders; globally respected for his chivalry and military genius.', achievements: '["Recaptured Jerusalem from the Crusaders","globally respected for his chivalry and military genius."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Farid ud-Din Attar', slug: 'farid-ud-din-attar', birth_date: null, death_date: '1221-01-01', bio: 'Author of *The Conference of the Birds*, a masterpiece of Persian Sufi literature.', achievements: '["Author of *The Conference of the Birds*, a masterpiece of Persian Sufi literature."]', category: 'poet', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Fakhr al-Din al-Razi', slug: 'fakhr-al-din-al-razi', birth_date: '1150-01-26', death_date: '1210-01-01', bio: 'Polymath who wrote extensive works on theology, philosophy, and a monumental Quranic exegesis.', achievements: '["Polymath who wrote extensive works on theology, philosophy, and a monumental Quranic exegesis."]', category: 'scholar', birthday_month: 1, birthday_day: 26, has_specific_birthday: 1 },
  { name: 'Ibn Arabi', slug: 'ibn-arabi', birth_date: '1165-07-26', death_date: '1240-01-01', bio: 'Highly influential Sufi mystic and philosopher, often referred to as "The Greatest Master."', achievements: '["Highly influential Sufi mystic and philosopher, often referred to as \"The Greatest Master.\""]', category: 'scholar', birthday_month: 7, birthday_day: 26, has_specific_birthday: 1 },
  { name: 'Nasir al-Din al-Tusi', slug: 'nasir-al-din-al-tusi', birth_date: '1201-02-18', death_date: '1274-01-01', bio: 'Astronomer and mathematician who created the Tusi couple, later utilized by Copernicus.', achievements: '["Astronomer and mathematician who created the Tusi couple, later utilized by Copernicus."]', category: 'scientist', birthday_month: 2, birthday_day: 18, has_specific_birthday: 1 },
  { name: 'Saadi Shirazi', slug: 'saadi-shirazi', birth_date: null, death_date: '1292-01-01', bio: 'Persian poet known worldwide for his works *Bustan* and *Gulistan*, focusing on social and moral thought.', achievements: '["Persian poet known worldwide for his works *Bustan* and *Gulistan*, focusing on social and moral thought."]', category: 'poet', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Jalal ad-Din Rumi', slug: 'jalal-ad-din-rumi', birth_date: '1207-09-30', death_date: '1273-01-01', bio: 'Author of the *Masnavi*; his profound poetry of divine love remains globally popular today.', achievements: '["Author of the *Masnavi*","his profound poetry of divine love remains globally popular today."]', category: 'poet', birthday_month: 9, birthday_day: 30, has_specific_birthday: 1 },
  { name: 'Ibn al-Nafis', slug: 'ibn-al-nafis', birth_date: null, death_date: '1288-01-01', bio: 'Physician who first accurately described pulmonary circulation, centuries before William Harvey.', achievements: '["Physician who first accurately described pulmonary circulation, centuries before William Harvey."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Jazari', slug: 'al-jazari', birth_date: null, death_date: '1206-01-01', bio: 'Authored *The Book of Knowledge of Ingenious Mechanical Devices*; invented the crankshaft.', achievements: '["Authored *The Book of Knowledge of Ingenious Mechanical Devices*","invented the crankshaft."]', category: 'inventor', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Baibars', slug: 'baibars', birth_date: null, death_date: '1277-01-01', bio: 'Mamluk Sultan who defeated the seemingly invincible Mongol army at the Battle of Ain Jalut.', achievements: '["Mamluk Sultan who defeated the seemingly invincible Mongol army at the Battle of Ain Jalut."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Saif ad-Din Qutuz', slug: 'saif-ad-din-qutuz', birth_date: null, death_date: '1260-01-01', bio: 'Mamluk Sultan of Egypt who co-led the critical victory against the Mongols at Ain Jalut.', achievements: '["Mamluk Sultan of Egypt who co-led the critical victory against the Mongols at Ain Jalut."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Yunus Emre', slug: 'yunus-emre', birth_date: null, death_date: '1320-01-01', bio: 'Pioneer of Turkish poetry; his verses deeply influenced the culture of Anatolia.', achievements: '["Pioneer of Turkish poetry","his verses deeply influenced the culture of Anatolia."]', category: 'poet', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Osman I', slug: 'osman-i', birth_date: null, death_date: '1326-01-01', bio: 'Founder of the Ottoman Empire, which would go on to be a major global power for six centuries.', achievements: '["Founder of the Ottoman Empire, which would go on to be a major global power for six centuries."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Mansa Musa', slug: 'mansa-musa', birth_date: null, death_date: '1337-01-01', bio: 'Emperor of Mali; developed Timbuktu into a center of learning; often cited as history\'s wealthiest person.', achievements: '["Emperor of Mali","developed Timbuktu into a center of learning","often cited as history\'s wealthiest person."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Ibn Battuta', slug: 'ibn-battuta', birth_date: '1304-02-25', death_date: '1369-01-01', bio: 'Travelled further than any medieval explorer\u2014over 75,000 miles across Africa, Asia, and Europe.', achievements: '["Travelled further than any medieval explorer\u2014over 75,000 miles across Africa, Asia, and Europe."]', category: 'explorer', birthday_month: 2, birthday_day: 25, has_specific_birthday: 1 },
  { name: 'Ibn Khaldun', slug: 'ibn-khaldun', birth_date: '1332-05-27', death_date: '1406-01-01', bio: 'Authored the *Muqaddimah*; effectively founded the disciplines of modern sociology and historiography.', achievements: '["Authored the *Muqaddimah*","effectively founded the disciplines of modern sociology and historiography."]', category: 'scholar', birthday_month: 5, birthday_day: 27, has_specific_birthday: 1 },
  { name: 'Hafiz Shirazi', slug: 'hafiz-shirazi', birth_date: null, death_date: '1390-01-01', bio: 'One of the most celebrated Persian poets, whose *Divan* is a pinnacle of lyrical poetry.', achievements: '["One of the most celebrated Persian poets, whose *Divan* is a pinnacle of lyrical poetry."]', category: 'poet', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Timur (Tamerlane)', slug: 'timur', birth_date: '1336-04-09', death_date: '1405-01-01', bio: 'Founded the massive Timurid Empire; a brilliant, albeit ruthless, military tactician.', achievements: '["Founded the massive Timurid Empire","a brilliant, albeit ruthless, military tactician."]', category: 'leader', birthday_month: 4, birthday_day: 9, has_specific_birthday: 1 },
  { name: 'Zheng He', slug: 'zheng-he', birth_date: null, death_date: '1433-01-01', bio: 'Ming Dynasty admiral who led immense treasure fleets across the Indian Ocean to Africa and Arabia.', achievements: '["Ming Dynasty admiral who led immense treasure fleets across the Indian Ocean to Africa and Arabia."]', category: 'explorer', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Ulugh Beg', slug: 'ulugh-beg', birth_date: '1394-03-22', death_date: '1449-01-01', bio: 'Timurid ruler and brilliant astronomer who built a monumental observatory in Samarkand.', achievements: '["Timurid ruler and brilliant astronomer who built a monumental observatory in Samarkand."]', category: 'scientist', birthday_month: 3, birthday_day: 22, has_specific_birthday: 1 },
  { name: 'Mehmed the Conqueror', slug: 'mehmed-the-conqueror', birth_date: '1432-03-30', death_date: '1481-01-01', bio: 'Ottoman Sultan who conquered Constantinople in 1453, ending the Byzantine Empire.', achievements: '["Ottoman Sultan who conquered Constantinople in 1453, ending the Byzantine Empire."]', category: 'leader', birthday_month: 3, birthday_day: 30, has_specific_birthday: 1 },
  { name: 'Piri Reis', slug: 'piri-reis', birth_date: null, death_date: '1553-01-01', bio: 'Ottoman cartographer whose 1513 map is one of the oldest surviving maps showing the Americas.', achievements: '["Ottoman cartographer whose 1513 map is one of the oldest surviving maps showing the Americas."]', category: 'explorer', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Babur', slug: 'babur', birth_date: '1483-02-14', death_date: '1530-01-01', bio: 'Central Asian conqueror who founded the immensely wealthy Mughal Empire in the Indian subcontinent.', achievements: '["Central Asian conqueror who founded the immensely wealthy Mughal Empire in the Indian subcontinent."]', category: 'leader', birthday_month: 2, birthday_day: 14, has_specific_birthday: 1 },
  { name: 'Ismail I', slug: 'ismail-i', birth_date: '1487-07-17', death_date: '1524-01-01', bio: 'Founder of the Safavid Empire, establishing Twelver Shi\'ism as the official religion of Iran.', achievements: '["Founder of the Safavid Empire, establishing Twelver Shi\'ism as the official religion of Iran."]', category: 'leader', birthday_month: 7, birthday_day: 17, has_specific_birthday: 1 },
  { name: 'Selim I', slug: 'selim-i', birth_date: '1470-10-10', death_date: '1520-01-01', bio: 'Vastly expanded the Ottoman Empire, conquering the Mamluk Sultanate of Egypt and the holy cities.', achievements: '["Vastly expanded the Ottoman Empire, conquering the Mamluk Sultanate of Egypt and the holy cities."]', category: 'leader', birthday_month: 10, birthday_day: 10, has_specific_birthday: 1 },
  { name: 'Suleiman the Magnificent', slug: 'suleiman-the-magnificent', birth_date: '1494-11-06', death_date: '1566-01-01', bio: 'Presided over the apex of Ottoman military, political, and economic power; overhauled Islamic law.', achievements: '["Presided over the apex of Ottoman military, political, and economic power","overhauled Islamic law."]', category: 'leader', birthday_month: 11, birthday_day: 6, has_specific_birthday: 1 },
  { name: 'Hayreddin Barbarossa', slug: 'hayreddin-barbarossa', birth_date: null, death_date: '1546-01-01', bio: 'Legendary Ottoman corsair and admiral who secured Ottoman naval dominance in the Mediterranean.', achievements: '["Legendary Ottoman corsair and admiral who secured Ottoman naval dominance in the Mediterranean."]', category: 'admiral', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Mimar Sinan', slug: 'mimar-sinan', birth_date: null, death_date: '1588-01-01', bio: 'Chief Ottoman architect who designed over 300 structures, including the spectacular S\u00fcleymaniye Mosque.', achievements: '["Chief Ottoman architect who designed over 300 structures, including the spectacular S\u00fcleymaniye Mosque."]', category: 'architect', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Akbar the Great', slug: 'akbar-the-great', birth_date: '1542-10-15', death_date: '1605-01-01', bio: 'Mughal Emperor who greatly expanded the empire and established a culture of pluralism and tolerance.', achievements: '["Mughal Emperor who greatly expanded the empire and established a culture of pluralism and tolerance."]', category: 'leader', birthday_month: 10, birthday_day: 15, has_specific_birthday: 1 },
  { name: 'Shah Abbas I', slug: 'shah-abbas-i', birth_date: '1571-01-27', death_date: '1629-01-01', bio: 'The greatest ruler of the Safavid dynasty; transformed Isfahan into one of the world\'s most beautiful cities.', achievements: '["The greatest ruler of the Safavid dynasty","transformed Isfahan into one of the world\'s most beautiful cities."]', category: 'leader', birthday_month: 1, birthday_day: 27, has_specific_birthday: 1 },
  { name: 'Shah Jahan', slug: 'shah-jahan', birth_date: '1592-01-05', death_date: '1666-01-01', bio: 'Mughal Emperor whose reign was the golden age of Mughal architecture; commissioned the Taj Mahal.', achievements: '["Mughal Emperor whose reign was the golden age of Mughal architecture","commissioned the Taj Mahal."]', category: 'leader', birthday_month: 1, birthday_day: 5, has_specific_birthday: 1 },
  { name: 'Aurangzeb', slug: 'aurangzeb', birth_date: '1618-11-03', death_date: '1707-01-01', bio: 'Expanded the Mughal Empire to its greatest territorial extent; compiled the *Fatawa-e-Alamgiri* legal code.', achievements: '["Expanded the Mughal Empire to its greatest territorial extent","compiled the *Fatawa-e-Alamgiri* legal code."]', category: 'leader', birthday_month: 11, birthday_day: 3, has_specific_birthday: 1 },
  { name: 'Tipu Sultan', slug: 'tipu-sultan', birth_date: '1750-11-20', death_date: '1799-01-01', bio: '"Tiger of Mysore"; innovated the use of iron-cased rocket artillery against British colonial forces.', achievements: '["\"Tiger of Mysore\"","innovated the use of iron-cased rocket artillery against British colonial forces."]', category: 'leader', birthday_month: 11, birthday_day: 20, has_specific_birthday: 1 },
  { name: 'Abu Hanifa', slug: 'abu-hanifa', birth_date: null, death_date: '767-01-01', bio: 'Founder of the Hanafi school of Islamic jurisprudence, the most widely followed school in the world.', achievements: '["Founder of the Hanafi school of Islamic jurisprudence, the most widely followed school in the world."]', category: 'scholar', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Malik ibn Anas', slug: 'malik-ibn-anas', birth_date: null, death_date: '795-01-01', bio: 'Founder of the Maliki school of jurisprudence and compiler of the *Muwatta*, a foundational legal text.', achievements: '["Founder of the Maliki school of jurisprudence and compiler of the *Muwatta*, a foundational legal text."]', category: 'scholar', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Al-Shafi\'i', slug: 'al-shafi-i', birth_date: null, death_date: '820-01-01', bio: 'Architect of Islamic jurisprudence principles (*Usul al-Fiqh*) and founder of the Shafi\'i school.', achievements: '["Architect of Islamic jurisprudence principles (*Usul al-Fiqh*) and founder of the Shafi\'i school."]', category: 'scholar', birthday_month: 8, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Ahmad ibn Hanbal', slug: 'ahmad-ibn-hanbal', birth_date: null, death_date: '855-01-01', bio: 'Foremost traditionalist theologian; founder of the Hanbali school of jurisprudence.', achievements: '["Foremost traditionalist theologian","founder of the Hanbali school of jurisprudence."]', category: 'scholar', birthday_month: 11, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Imam Bukhari', slug: 'imam-bukhari', birth_date: '810-07-21', death_date: '870-01-01', bio: 'Compiled *Sahih al-Bukhari*, universally regarded by Sunni Muslims as the most authentic collection of Hadith.', achievements: '["Compiled *Sahih al-Bukhari*, universally regarded by Sunni Muslims as the most authentic collection of Hadith."]', category: 'scholar', birthday_month: 7, birthday_day: 21, has_specific_birthday: 1 },
  { name: 'Imam Muslim', slug: 'imam-muslim', birth_date: null, death_date: '875-01-01', bio: 'Compiled *Sahih Muslim*, the second most highly respected Sunni Hadith collection.', achievements: '["Compiled *Sahih Muslim*, the second most highly respected Sunni Hadith collection."]', category: 'scholar', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Fatima al-Fihri', slug: 'fatima-al-fihri', birth_date: null, death_date: '880-01-01', bio: 'Founded the University of al-Qarawiyyin in Morocco, the oldest continually operating university in the world.', achievements: '["Founded the University of al-Qarawiyyin in Morocco, the oldest continually operating university in the world."]', category: 'visionary', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Shajar al-Durr', slug: 'shajar-al-durr', birth_date: null, death_date: '1257-01-01', bio: 'Crucial female ruler of Egypt who played a vital role in defeating the Seventh Crusade.', achievements: '["Crucial female ruler of Egypt who played a vital role in defeating the Seventh Crusade."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Queen Amina of Zazzau', slug: 'queen-amina-of-zazzau', birth_date: null, death_date: '1610-01-01', bio: 'Legendary Hausa warrior queen who expanded the territory of the Zazzau kingdom in present-day Nigeria.', achievements: '["Legendary Hausa warrior queen who expanded the territory of the Zazzau kingdom in present-day Nigeria."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Razia Sultana', slug: 'razia-sultana', birth_date: null, death_date: '1240-01-01', bio: 'The first and only female ruler of the Delhi Sultanate in the Indian subcontinent.', achievements: '["The first and only female ruler of the Delhi Sultanate in the Indian subcontinent."]', category: 'leader', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Usman dan Fodio', slug: 'usman-dan-fodio', birth_date: '1754-12-15', death_date: '1817-01-01', bio: 'Islamic scholar and founder of the Sokoto Caliphate, profoundly influencing West African history.', achievements: '["Islamic scholar and founder of the Sokoto Caliphate, profoundly influencing West African history."]', category: 'scholar', birthday_month: 12, birthday_day: 15, has_specific_birthday: 1 },
  { name: 'Omar Mukhtar', slug: 'omar-mukhtar', birth_date: '1858-08-20', death_date: '1931-01-01', bio: '"Lion of the Desert"; led the native resistance against Italian colonization of Libya for decades.', achievements: '["\"Lion of the Desert\"","led the native resistance against Italian colonization of Libya for decades."]', category: 'warrior', birthday_month: 8, birthday_day: 20, has_specific_birthday: 1 },
  { name: 'Emir Abdelkader', slug: 'emir-abdelkader', birth_date: '1808-09-06', death_date: '1883-01-01', bio: 'Led the Algerian resistance against the French invasion; highly respected globally for his human rights principles.', achievements: '["Led the Algerian resistance against the French invasion","highly respected globally for his human rights principles."]', category: 'leader', birthday_month: 9, birthday_day: 6, has_specific_birthday: 1 },
  { name: 'Imam Shamil', slug: 'imam-shamil', birth_date: '1797-06-26', death_date: '1871-01-01', bio: 'Political and religious leader of the Muslim tribes of the Northern Caucasus against the Russian Empire.', achievements: '["Political and religious leader of the Muslim tribes of the Northern Caucasus against the Russian Empire."]', category: 'leader', birthday_month: 6, birthday_day: 26, has_specific_birthday: 1 },
  { name: 'Jamal al-Din al-Afghani', slug: 'jamal-al-din-al-afghani', birth_date: null, death_date: '1897-01-01', bio: 'Political activist and foundational thinker of Islamic Modernism and Pan-Islamism in the 19th century.', achievements: '["Political activist and foundational thinker of Islamic Modernism and Pan-Islamism in the 19th century."]', category: 'scholar', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Muhammad Abduh', slug: 'muhammad-abduh', birth_date: null, death_date: '1905-01-01', bio: 'Grand Mufti of Egypt; key founding figure of Islamic Modernism seeking to harmonize faith with modern reason.', achievements: '["Grand Mufti of Egypt","key founding figure of Islamic Modernism seeking to harmonize faith with modern reason."]', category: 'scholar', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
  { name: 'Shah Waliullah Dehlawi', slug: 'shah-waliullah-dehlawi', birth_date: '1703-02-21', death_date: '1762-01-01', bio: 'Crucial Islamic reformer in the Indian subcontinent who translated the Quran into Persian.', achievements: '["Crucial Islamic reformer in the Indian subcontinent who translated the Quran into Persian."]', category: 'scholar', birthday_month: 2, birthday_day: 21, has_specific_birthday: 1 },
  { name: 'Muhammad Iqbal', slug: 'muhammad-iqbal', birth_date: '1877-11-09', death_date: '1938-01-01', bio: '"Spiritual Father of Pakistan"; brilliant poet and philosopher who inspired the Pakistan movement.', achievements: '["\"Spiritual Father of Pakistan\"","brilliant poet and philosopher who inspired the Pakistan movement."]', category: 'poet', birthday_month: 11, birthday_day: 9, has_specific_birthday: 1 },
  { name: 'Muhammad Ali Jinnah', slug: 'muhammad-ali-jinnah', birth_date: '1876-12-25', death_date: '1948-01-01', bio: 'Politician and founder of Pakistan, securing an independent state for the Muslims of the subcontinent.', achievements: '["Politician and founder of Pakistan, securing an independent state for the Muslims of the subcontinent."]', category: 'statesman', birthday_month: 12, birthday_day: 25, has_specific_birthday: 1 },
  { name: 'Abdul Ghaffar Khan', slug: 'abdul-ghaffar-khan', birth_date: '1890-02-06', death_date: '1988-01-01', bio: '"Frontier Gandhi"; lifelong pacifist and devout Muslim who led a nonviolent resistance against British rule.', achievements: '["\"Frontier Gandhi\"","lifelong pacifist and devout Muslim who led a nonviolent resistance against British rule."]', category: 'activist', birthday_month: 2, birthday_day: 6, has_specific_birthday: 1 },
  { name: 'Sukarno', slug: 'sukarno', birth_date: '1901-06-06', death_date: '1970-01-01', bio: 'First President of Indonesia, securing the independence of the nation with the largest Muslim population.', achievements: '["First President of Indonesia, securing the independence of the nation with the largest Muslim population."]', category: 'leader', birthday_month: 6, birthday_day: 6, has_specific_birthday: 1 },
  { name: 'King Abdulaziz', slug: 'king-abdulaziz', birth_date: '1875-01-15', death_date: '1953-01-01', bio: 'Founder of modern Saudi Arabia, uniting the Arabian Peninsula under his leadership.', achievements: '["Founder of modern Saudi Arabia, uniting the Arabian Peninsula under his leadership."]', category: 'leader', birthday_month: 1, birthday_day: 15, has_specific_birthday: 1 },
  { name: 'Malcolm X', slug: 'malcolm-x', birth_date: '1925-05-19', death_date: '1965-01-01', bio: 'Courageous African American human rights leader and highly influential voice for racial justice.', achievements: '["Courageous African American human rights leader and highly influential voice for racial justice."]', category: 'activist', birthday_month: 5, birthday_day: 19, has_specific_birthday: 1 },
  { name: 'Muhammad Ali', slug: 'muhammad-ali', birth_date: '1942-01-17', death_date: '2016-01-01', bio: '"The Greatest" Heavyweight boxing champion; a global icon of civil rights, peace, and anti-war advocacy.', achievements: '["\"The Greatest\" Heavyweight boxing champion","a global icon of civil rights, peace, and anti-war advocacy."]', category: 'athlete', birthday_month: 1, birthday_day: 17, has_specific_birthday: 1 },
  { name: 'Fazlur Rahman Khan', slug: 'fazlur-rahman-khan', birth_date: '1929-04-03', death_date: '1982-01-01', bio: '"Einstein of Structural Engineering"; invented the tubular system that made modern skyscrapers (like the Sears Tower) possible.', achievements: '["\"Einstein of Structural Engineering\"","invented the tubular system that made modern skyscrapers (like the Sears Tower) possible."]', category: 'architect', birthday_month: 4, birthday_day: 3, has_specific_birthday: 1 },
  { name: 'Abdus Salam', slug: 'abdus-salam', birth_date: '1926-01-29', death_date: '1996-01-01', bio: 'First Muslim to win a Nobel Prize in Science (Physics, 1979) for his work on the electroweak unification theory.', achievements: '["First Muslim to win a Nobel Prize in Science (Physics, 1979) for his work on the electroweak unification theory."]', category: 'scientist', birthday_month: 1, birthday_day: 29, has_specific_birthday: 1 },
  { name: 'Ahmed Zewail', slug: 'ahmed-zewail', birth_date: '1946-02-26', death_date: '2016-01-01', bio: 'Nobel laureate in Chemistry (1999); known as the "Father of Femtochemistry."', achievements: '["Nobel laureate in Chemistry (1999)","known as the \"Father of Femtochemistry.\""]', category: 'scientist', birthday_month: 2, birthday_day: 26, has_specific_birthday: 1 },
  { name: 'Naguib Mahfouz', slug: 'naguib-mahfouz', birth_date: '1911-12-11', death_date: '2006-01-01', bio: 'Egyptian author who won the 1988 Nobel Prize in Literature, bringing modern Arabic literature to the global stage.', achievements: '["Egyptian author who won the 1988 Nobel Prize in Literature, bringing modern Arabic literature to the global stage."]', category: 'writer', birthday_month: 12, birthday_day: 11, has_specific_birthday: 1 },
  { name: 'Zaha Hadid', slug: 'zaha-hadid', birth_date: '1950-10-31', death_date: '2016-01-01', bio: 'Renowned architect ("Queen of the Curve"); the first woman to win the prestigious Pritzker Architecture Prize.', achievements: '["Renowned architect (\"Queen of the Curve\")","the first woman to win the prestigious Pritzker Architecture Prize."]', category: 'architect', birthday_month: 10, birthday_day: 31, has_specific_birthday: 1 },
  { name: 'Abdul Sattar Edhi', slug: 'abdul-sattar-edhi', birth_date: '1928-01-01', death_date: '2016-01-01', bio: 'Founded the Edhi Foundation in Pakistan, running the world\'s largest volunteer ambulance network.', achievements: '["Founded the Edhi Foundation in Pakistan, running the world\'s largest volunteer ambulance network."]', category: 'philanthropist', birthday_month: 1, birthday_day: 1, has_specific_birthday: 1 },
  { name: 'Alija Izetbegovi\u0107', slug: 'alija-izetbegovi', birth_date: '1925-08-08', death_date: '2003-01-01', bio: 'First President of Bosnia and Herzegovina; successfully led his people through a devastating war of independence.', achievements: '["First President of Bosnia and Herzegovina","successfully led his people through a devastating war of independence."]', category: 'leader', birthday_month: 8, birthday_day: 8, has_specific_birthday: 1 },
  { name: 'Shirin Ebadi', slug: 'shirin-ebadi', birth_date: '1947-06-21', death_date: null, bio: 'Iranian lawyer and human rights activist; first Muslim woman to receive the Nobel Peace Prize (2003).', achievements: '["Iranian lawyer and human rights activist","first Muslim woman to receive the Nobel Peace Prize (2003)."]', category: 'activist', birthday_month: 6, birthday_day: 21, has_specific_birthday: 1 },
  { name: 'Malala Yousafzai', slug: 'malala-yousafzai', birth_date: '1997-07-12', death_date: null, bio: 'Fearless advocate for female education; the youngest-ever Nobel Prize laureate (2014).', achievements: '["Fearless advocate for female education","the youngest-ever Nobel Prize laureate (2014)."]', category: 'activist', birthday_month: 7, birthday_day: 12, has_specific_birthday: 1 },
  { name: 'Muhammad Yunus', slug: 'muhammad-yunus', birth_date: '1940-06-28', death_date: null, bio: 'Nobel Peace Prize laureate (2006) who pioneered microcredit and microfinance, lifting millions out of poverty.', achievements: '["Nobel Peace Prize laureate (2006) who pioneered microcredit and microfinance, lifting millions out of poverty."]', category: 'economist', birthday_month: 6, birthday_day: 28, has_specific_birthday: 1 },
  { name: 'Mariam al-Astrulabi', slug: 'mariam-al-astrulabi', birth_date: null, death_date: null, bio: 'Innovative female astronomer in Syria; renowned for her intricate work developing astrolabes.', achievements: '["Innovative female astronomer in Syria","renowned for her intricate work developing astrolabes."]', category: 'scientist', birthday_month: null, birthday_day: null, has_specific_birthday: 0 },
];

// ──────────────────────────────────────────────────────────────────────────────
// 4. Translations (Arabic + Urdu for events and top 15 figures)
// ──────────────────────────────────────────────────────────────────────────────

// Event translations: [entity_id (1-based index), field, ar_text, ur_text]
const eventTranslations = [
  [1, 'title', 'رأس السنة الهجرية', 'اسلامی نیا سال'],
  [1, 'description', 'أول يوم من السنة الهجرية القمرية، يُحتفل به عادة بهدوء.', 'اسلامی قمری سال کا پہلا دن، عام طور پر خاموشی سے منایا جاتا ہے۔'],
  [2, 'title', 'يوم عاشوراء', 'یوم عاشوراء'],
  [2, 'description', 'السنة يصومون بينما يحيي الشيعة ذكرى استشهاد الحسين في كربلاء.', 'سنی روایت میں روزہ رکھتے ہیں جبکہ شیعہ کربلا میں حسین کی شہادت کی یاد مناتے ہیں۔'],
  [3, 'title', 'الأربعين', 'اربعین'],
  [3, 'description', 'أربعون يوماً بعد عاشوراء لذكرى الحسين، خاصة في العراق.', 'عاشوراء کے چالیس دن بعد حسین کی یاد، خاص طور پر عراق میں۔'],
  [4, 'title', 'مولد النبي', 'عید میلاد النبی'],
  [4, 'description', 'يحتفل بمولد النبي محمد، وإن تختلف طريقة الاحتفال حسب المنطقة والمذهب.', 'نبی محمد کی ولادت کا جشن، اگرچہ مشاہدہ علاقے اور مکتبہ فکر کے مطابق مختلف ہوتا ہے۔'],
  [5, 'title', 'الإسراء والمعراج', 'اسراء و معراج'],
  [5, 'description', 'يحيي ذكرى رحلة النبي محمد الليلية وصعوده.', 'نبی محمد کی شبانہ سفر اور معراج کی یاد۔'],
  [6, 'title', 'ليلة النصف من شعبان', 'شب نصف شعبان'],
  [6, 'description', 'ليلة الصلاة والتوبة والذكر في العديد من الثقافات الإسلامية.', 'بہت سے مسلمان ثقافتوں میں نماز، توبہ اور ذکر کی رات۔'],
  [7, 'title', 'بداية رمضان', 'رمضان کا آغاز'],
  [7, 'description', 'بداية شهر رمضان المبارك، مركزة على الصلاة والصيام والصدقة والتأمل.', 'ماہ رمضان کے روزوں کا آغاز، نماز، روزہ، صدقہ اور تفکر پر مرکوز۔'],
  [8, 'title', 'ليلة القدر', 'شب قدر'],
  [8, 'description', 'يحيي ذكرى نزول القرآن الكريم، تُلاحظ في العشر الأواخر من رمضان.', 'قرآن مجید کی پہلی نزول کی یاد، رمضان کے آخری دس راتوں میں منایا جاتا ہے۔'],
  [9, 'title', 'عيد الفطر', 'عید الفطر'],
  [9, 'description', 'يحتفل بنهاية رمضان بالصلوات الجماعية والوجبات والصدقة والزيارات.', 'رمضان کے اختتام پر اجتماعی نماز، کھانا، صدقہ اور ملاقاتوں کے ساتھ جشن۔'],
  [10, 'title', 'بداية الحج', 'حج کا آغاز'],
  [10, 'description', 'بداية مراسم الحج السنوية إلى مكة المكرمة.', 'مکہ مکرمہ کی سالانہ حج کی رسمیات کا آغاز۔'],
  [11, 'title', 'يوم عرفة', 'یوم عرفہ'],
  [11, 'description', 'أهم أيام الحج، يتميز بالوقوف في عرفة وصيام غير الحجاج.', 'حج کا سب سے اہم دن، عرفات پر کھڑے ہونا اور غیر حاجیوں کا روزہ۔'],
  [12, 'title', 'عيد الأضحى', 'عید الاضحی'],
  [12, 'description', 'يحيي ذكرى استعداد إبراهيم للتضحية ويصادف اكتمال الحج.', 'ابراہیم کی قربانی کی یاد اور حج کے مکمل ہونے کا موقع۔'],
];

// Figure translations for all 100 figures (name + achievements in Arabic and Urdu)
const figureTranslations = [
  [1, 'name', 'محمد (صلى الله عليه وسلم)', 'محمد (صلی اللہ علیہ وسلم)'],
  [1, 'achievements', 'مؤسس الإسلام؛ وحد شبه الجزيرة العربية وأرسى أسس الإمبراطورية الإسلامية.', 'اسلام کے بانی؛ جزیرہ نما عرب کو متحد کیا اور اسلامی سلطنت کی بنیاد رکھی۔'],
  [2, 'name', 'أبو بكر الصديق', 'ابو بکر صدیق'],
  [2, 'achievements', 'أول الخلفاء الراشدين؛ قاد حروب الردة بنجاح، وحافظ على الدولة الإسلامية الناشئة.', 'پہلے خلیفہ راشد؛ فتنہ ارتداد کی جنگوں میں کامیابی حاصل کی اور نوزائیدہ اسلامی ریاست کو محفوظ رکھا۔'],
  [3, 'name', 'عمر بن الخطاب', 'عمر بن خطاب'],
  [3, 'achievements', 'الخليفة الثاني؛ وسع الإمبراطورية بشكل كبير وأسس أنظمتها الإدارية والقضائية.', 'دوسرے خلیفہ؛ اسلامی سلطنت کو نمایاں وسعت دی اور اس کے انتظامی اور عدالتی نظام قائم کیے۔'],
  [4, 'name', 'عثمان بن عفان', 'عثمان بن عفان'],
  [4, 'achievements', 'الخليفة الثالث؛ قام بتوحيد وجمع النص الرسمي المكتوب للقرآن الكريم.', 'تیسرے خلیفہ؛ قرآن مجید کے سرکاری تحریری نسخے کو معیاری بنایا اور جمع کیا۔'],
  [5, 'name', 'علي بن أبي طالب', 'علی بن ابی طالب'],
  [5, 'achievements', 'الخليفة الرابع؛ يُبجل بعمق لمعرفته اللاهوتية العميقة، وفصاحته، وعدله.', 'چوتھے خلیفہ؛ اپنے گہرے مذہبی علم، فصاحت و بلاغت اور عدل و انصاف کی وجہ سے بے حد محترم مانے جاتے ہیں۔'],
  [6, 'name', 'خديجة بنت خويلد', 'خدیجہ بنت خویلد'],
  [6, 'achievements', 'تاجرة بارزة وثرية؛ أول من اعتنق الإسلام وداعمة قوية لحركته المبكرة.', 'ممتاز اور مالدار خاتون تاجر؛ اسلام قبول کرنے والی پہلی شخصیت اور ابتدائی تحریک کی زبردست حامی۔'],
  [7, 'name', 'عائشة بنت أبي بكر', 'عائشہ بنت ابی بکر'],
  [7, 'achievements', 'من أكثر علماء الإسلام المبكر غزارة في الإنتاج؛ روت أكثر من 2000 حديث ساهمت في تشكيل الفقه الإسلامي.', 'ابتدائی اسلام کی سب سے نامور عالمات میں سے ایک؛ 2000 سے زائد احادیث روایت کیں جنہوں نے اسلامی فقہ کو تشکیل دیا۔'],
  [8, 'name', 'خالد بن الوليد', 'خالد بن ولید'],
  [8, 'achievements', 'قائد عسكري لم يُهزم قط ويُعرف بـ "سيف الله المسلول"؛ كان حاسماً في الفتوحات الإسلامية المبكرة.', 'ناقابل شکست عسکری کمانڈر جنہیں "سیف اللہ" (اللہ کی تلوار) کہا جاتا ہے؛ ابتدائی اسلامی فتوحات میں کلیدی کردار ادا کیا۔'],
  [9, 'name', 'طارق بن زياد', 'طارق بن زیاد'],
  [9, 'achievements', 'قائد أموي قاد الفتح الإسلامي لهسبانيا القوطية (الأندلس).', 'اموی کمانڈر جنہوں نے ہسپانیہ (اندلس) کی اسلامی فتح کی قیادت کی۔'],
  [10, 'name', 'عبد الرحمن الداخل', 'عبدالرحمٰن الداخل'],
  [10, 'achievements', 'مؤسس إمارة قرطبة الأموية، مما أرسى وجوداً إسلامياً دائماً في إسبانيا.', 'قرطبہ کی اموی امارت کے بانی، جنہوں نے سپین میں ایک پائیدار اسلامی موجودگی قائم کی۔'],
  [11, 'name', 'عبد الرحمن الناصر', 'عبدالرحمٰن الناصر (الثالث)'],
  [11, 'achievements', 'أعظم خلفاء قرطبة؛ حوّل الأندلس إلى مركز أوروبي للثقافة والعلوم والثروة.', 'قرطبہ کے سب سے عظیم خلیفہ؛ اندلس کو ثقافت، سائنس اور دولت کے یورپی مرکز میں تبدیل کیا۔'],
  [12, 'name', 'هارون الرشيد', 'ہارون الرشید'],
  [12, 'achievements', 'خليفة عباسي؛ أسس "بيت الحكمة" الأسطوري في بغداد، مما أطلق شرارة العصر الذهبي.', 'عباسی خلیفہ؛ بغداد میں افسانوی "بیت الحکمت" قائم کیا، جس سے اسلامی سنہری دور کا آغاز ہوا۔'],
  [13, 'name', 'المأمون', 'المامون'],
  [13, 'achievements', 'خليفة عباسي رعى بنشاط حركة الترجمة الضخمة للنصوص اليونانية والفارسية.', 'عباسی خلیفہ جنہوں نے یونانی اور فارسی تحریروں کے وسیع ترجمے کی تحریک کی سرپرستی کی۔'],
  [14, 'name', 'جابر بن حيان', 'جابر بن حیان'],
  [14, 'achievements', '"أبو الكيمياء"؛ اخترع التقطير والتبلور والعديد من العمليات الكيميائية الأساسية.', '"کیمیا کے بانی"؛ عمل کشید (Distillation)، قلم کاری (Crystallization) اور کئی بنیادی کیمیائی عمل ایجاد کیے۔'],
  [15, 'name', 'الخوارزمي', 'الخوارزمی'],
  [15, 'achievements', 'مخترع علم الجبر؛ واسمه هو أصل كلمة "خوارزمية". أدخل الأرقام الهندية العربية إلى الغرب.', 'الجبرا کے موجد؛ ان کے نام سے لفظ "ایلگورتھم" (Algorithm) ماخوذ ہے۔ مغربی دنیا کو ہند-عربی ہندسوں سے متعارف کرایا۔'],
  [16, 'name', 'الكندي', 'الکندی'],
  [16, 'achievements', '"فيلسوف العرب"؛ رائد في التشفير وتحليل الشفرات (تحليل التكرار).', '"عربوں کے فلسفی"؛ کرپٹوگرافی اور فریکوئنسی تجزیہ کے علم کے علمبردار۔'],
  [17, 'name', 'عباس بن فرناس', 'عباس بن فرناس'],
  [17, 'achievements', 'عالم موسوعي صمم ساعة مائية، وصنع الزجاج، وقام بمحاولة مبكرة للطيران البشري.', 'جامع العلوم شخصیت جنہوں نے پانی کی گھڑی ڈیزائن کی، شیشہ بنایا، اور انسانی اڑان کی ابتدائی کوشش کی۔'],
  [18, 'name', 'الرازي', 'الرازی'],
  [18, 'achievements', 'طبيب رائد كان أول من ميّز بين الحصبة والجدري؛ رائد في طب الأطفال.', 'نامور معالج جو خسرہ اور چیچک کے درمیان فرق بتانے والے پہلے شخص تھے؛ علم امراض اطفال (Pediatrics) کے بانی۔'],
  [19, 'name', 'البتاني', 'البتانی'],
  [19, 'achievements', 'عالم فلك اعتمد كوبرنيكوس وكيبلر على قياساته الدقيقة للسنة الشمسية.', 'ماہر فلکیات جن کی شمسی سال کی درست پیمائش پر بعد میں کوپرنیکس اور کیپلر نے انحصار کیا۔'],
  [20, 'name', 'الفارابي', 'الفارابی'],
  [20, 'achievements', 'يُعرف بـ "المعلم الثاني" (بعد أرسطو)؛ دمج الفلسفة اليونانية مع اللاهوت الإسلامي.', '"معلم ثانی" (ارسطو کے بعد) کے نام سے مشہور؛ یونانی فلسفے کو اسلامی علم الکلام کے ساتھ ہم آہنگ کیا۔'],
  [21, 'name', 'الزهراوي', 'الزہراوی'],
  [21, 'achievements', '"أبو الجراحة الحديثة"؛ اخترع العديد من الأدوات الجراحية التي لا تزال مستخدمة حتى اليوم (مثل الملقط).', '"جدید سرجری کے بانی"؛ سرجری کے بے شمار آلات ایجاد کیے جو آج بھی استعمال ہوتے ہیں (جیسے فورسیپس)۔'],
  [22, 'name', 'ابن الهيثم', 'ابن الہیثم'],
  [22, 'achievements', '"أبو البصريات"؛ أثبت أن الضوء يسير في خطوط مستقيمة إلى العين، مما أرسى أسس المنهج العلمي.', '"علم البصریات کے بانی"؛ ثابت کیا کہ روشنی سیدھی لکیروں میں آنکھ کے اندر سفر کرتی ہے، جس سے سائنسی طریقہ کار کی بنیاد پڑی۔'],
  [23, 'name', 'البيروني', 'البیرونی'],
  [23, 'achievements', 'عالم موسوعي حسب نصف قطر الأرض بدقة ملحوظة وأسس علم الهنديات الحديث.', 'جامع العلوم، جنہوں نے حیرت انگیز درستگی کے ساتھ زمین کے رداس کا حساب لگایا اور جدید علم الہند (Indology) کی بنیاد رکھی۔'],
  [24, 'name', 'ابن سينا', 'ابن سینا'],
  [24, 'achievements', 'ألف "القانون في الطب"، وهو النص الطبي القياسي في أوروبا والعالم الإسلامي لقرون.', '"القانون فی الطب" نامی کتاب لکھی، جو صدیوں تک یورپ اور اسلامی دنیا میں طب کی معیاری کتاب رہی۔'],
  [25, 'name', 'الفردوسي', 'فردوسی'],
  [25, 'achievements', 'مؤلف "الشاهنامه" (كتاب الملوك)، أطول قصيدة ملحمية في العالم لمؤلف واحد.', '"شاہنامہ" کے مصنف، جو کسی ایک مصنف کی لکھی ہوئی دنیا کی طویل ترین رزمیہ نظم ہے۔'],
  [26, 'name', 'نظام الملك', 'نظام الملک طوسی'],
  [26, 'achievements', 'وزير سلجوقي أسس نظام المدارس النظامية المؤثرة في جميع أنحاء الإمبراطورية.', 'سلجوقی وزیر جنہوں نے سلطنت بھر میں بااثر "مدرسہ نظامیہ" کا نظام قائم کیا۔'],
  [27, 'name', 'عمر الخيام', 'عمر خیام'],
  [27, 'achievements', 'مصلح التقويم الجلالي (الأكثر دقة من الغريغوري) ومؤلف "الرباعيات".', 'جلالی کیلنڈر (جو گریگورین کیلنڈر سے زیادہ درست ہے) کے مصلح اور "رباعیات" کے مصنف۔'],
  [28, 'name', 'الغزالي', 'امام غزالی'],
  [28, 'achievements', 'من أبرز علماء اللاهوت في الإسلام؛ نجح في التوفيق بين الإسلام الأرثوذكسي والتصوف.', 'اسلام کے ممتاز ترین مفکرین میں سے ایک؛ اسلامی شریعت اور تصوف کے درمیان کامیابی سے ہم آہنگی پیدا کی۔'],
  [29, 'name', 'ابن زهر', 'ابن زہر'],
  [29, 'achievements', 'طبيب رائد أجرى أول عملية شق للقصبة الهوائية وأثبت سبب الإصابة بالجرب.', 'نامور معالج جنہوں نے پہلی بار ٹریکیوٹومی (سانس کی نالی کا آپریشن) کیا اور خارش کی وجہ ثابت کی۔'],
  [30, 'name', 'الإدريسي', 'الادریسی'],
  [30, 'achievements', 'ابتكر "لوحة روجر"، إحدى أكثر خرائط العالم في العصور الوسطى تقدماً ودقة.', 'قرون وسطیٰ کے دنیا کے جدید ترین اور درست نقشوں میں سے ایک "کتاب الرجار" (Tabula Rogeriana) تخلیق کیا۔'],
  [31, 'name', 'نور الدين زنكي', 'نور الدین زنگی'],
  [31, 'achievements', 'قائد نجح في توحيد القوات الإسلامية في سوريا ضد الصليبيين، مما مهد الطريق لصلاح الدين.', 'وہ رہنما جنہوں نے صلیبیوں کے خلاف شام میں مسلم افواج کو کامیابی سے متحد کیا، جس نے صلاح الدین کے لیے راہ ہموار کی۔'],
  [32, 'name', 'ابن رشد', 'ابن رشد'],
  [32, 'achievements', 'فيلسوف أثرت شروحاته لأرسطو بشكل كبير على عصر النهضة الأوروبي.', 'وہ فلسفی جن کی ارسطو پر لکھی گئی تشریحات نے یورپی نشاۃ الثانیہ کو گہرا متاثر کیا۔'],
  [33, 'name', 'صلاح الدين الأيوبي', 'صلاح الدین ایوبی'],
  [33, 'achievements', 'استعاد القدس من الصليبيين؛ يحظى باحترام عالمي لفروسيته وعبقريته العسكرية.', 'صلیبیوں سے یروشلم واپس لیا؛ اپنی شرافت اور فوجی ذہانت کی وجہ سے عالمی سطح پر محترم مانے جاتے ہیں۔'],
  [34, 'name', 'فريد الدين العطار', 'فرید الدین عطار'],
  [34, 'achievements', 'مؤلف "منطق الطير"، وهي تحفة من الأدب الصوفي الفارسي.', 'فارسی صوفی ادب کے شاہکار "منطق الطیر" کے مصنف۔'],
  [35, 'name', 'فخر الدين الرازي', 'فخر الدین رازی'],
  [35, 'achievements', 'موسوعي كتب أعمالاً مكثفة في اللاهوت والفلسفة، وتفسيراً ضخماً للقرآن.', 'جامع العلوم، جنہوں نے علم الکلام، فلسفہ، اور قرآن کی ایک ضخیم تفسیر (تفسیر کبیر) پر وسیع کام لکھا۔'],
  [36, 'name', 'محيي الدين بن عربي', 'محی الدین ابن عربی'],
  [36, 'achievements', 'متصوف وفيلسوف صوفي شديد التأثير، يُشار إليه غالباً بـ "الشيخ الأكبر".', 'انتہائی بااثر صوفی بزرگ اور فلسفی، جنہیں اکثر "الشیخ الاکبر" (سب سے بڑا استاد) کہا جاتا ہے۔'],
  [37, 'name', 'نصير الدين الطوسي', 'نصیر الدین طوسی'],
  [37, 'achievements', 'عالم فلك ورياضيات ابتكر "مزدوجة الطوسي" التي استخدمها كوبرنيكوس لاحقاً.', 'ماہر فلکیات اور ریاضی دان جنہوں نے "طوسی جوڑے" (Tusi couple) ایجاد کیے، جنہیں بعد میں کوپرنیکس نے استعمال کیا۔'],
  [38, 'name', 'سعدي الشيرازي', 'شیخ سعدی شیرازی'],
  [38, 'achievements', 'شاعر فارسي عُرف عالمياً بأعماله "بوستان" و"كلستان"، مع التركيز على الفكر الاجتماعي والأخلاقي.', 'فارسی شاعر جو سماجی اور اخلاقی افکار پر مبنی اپنی تصانیف "گلستان" اور "بوستان" کی وجہ سے دنیا بھر میں مشہور ہیں۔'],
  [39, 'name', 'جلال الدين الرومي', 'جلال الدین رومی'],
  [39, 'achievements', 'مؤلف "المثنوي"؛ لا يزال شعره العميق عن الحب الإلهي يحظى بشعبية عالمية حتى اليوم.', '"مثنوی" کے مصنف؛ عشق الٰہی پر ان کی گہری شاعری آج بھی عالمی سطح پر مقبول ہے۔'],
  [40, 'name', 'ابن النفيس', 'ابن النفیس'],
  [40, 'achievements', 'طبيب كان أول من وصف الدورة الدموية الصغرى بدقة، قبل قرون من ويليام هارفي.', 'وہ معالج جس نے ولیم ہاروی سے صدیوں پہلے سب سے پہلے پھیپھڑوں کی خون کی گردش کو درست طریقے سے بیان کیا۔'],
  [41, 'name', 'الجزري', 'الجزری'],
  [41, 'achievements', 'ألف "الجامع بين العلم والعمل النافع في صناعة الحيل"؛ اخترع العمود المرفقي.', 'مکینیکل ڈیوائسز پر مشہور کتاب کے مصنف؛ کرینک شافٹ (crankshaft) ایجاد کیا۔'],
  [42, 'name', 'الظاهر بيبرس', 'رکن الدین بیبرس'],
  [42, 'achievements', 'سلطان مملوكي هزم جيش المغول الذي كان يبدو لا يُقهر في معركة عين جالوت.', 'مملوک سلطان جنہوں نے جنگِ عین جالوت میں ناقابل شکست سمجھی جانے والی منگول فوج کو شکست دی۔'],
  [43, 'name', 'سيف الدين قطز', 'سیف الدین قطز'],
  [43, 'achievements', 'سلطان مصر المملوكي الذي شارك في قيادة النصر الحاسم ضد المغول في عين جالوت.', 'مصر کے مملوک سلطان جنہوں نے عین جالوت میں منگولوں کے خلاف فیصلہ کن فتح کی مشترکہ قیادت کی۔'],
  [44, 'name', 'يونس إمره', 'یونس امرہ'],
  [44, 'achievements', 'رائد الشعر التركي؛ أثرت أبياته بعمق على ثقافة الأناضول.', 'ترکی شاعری کے علمبردار؛ ان کے اشعار نے اناطولیہ کی ثقافت کو گہرا متاثر کیا۔'],
  [45, 'name', 'عثمان الأول', 'عثمان اول'],
  [45, 'achievements', 'مؤسس الإمبراطورية العثمانية، التي أصبحت قوة عالمية كبرى لستة قرون.', 'سلطنت عثمانیہ کے بانی، جو بعد میں چھ صدیوں تک ایک بڑی عالمی طاقت بنی رہی۔'],
  [46, 'name', 'مانسا موسى', 'مانسا موسیٰ'],
  [46, 'achievements', 'إمبراطور مالي؛ طوّر تمبكتو كمركز للتعليم؛ يُشار إليه غالباً كأغنى شخص في التاريخ.', 'مالی کے شہنشاہ؛ ٹمبکٹو کو علم کا مرکز بنایا؛ اکثر تاریخ کے امیر ترین شخص کے طور پر جانے جاتے ہیں۔'],
  [47, 'name', 'ابن بطوطة', 'ابن بطوطہ'],
  [47, 'achievements', 'سافر أبعد من أي مستكشف في العصور الوسطى - أكثر من 75,000 ميل عبر إفريقيا وآسيا وأوروبا.', 'قرون وسطیٰ کے کسی بھی سیاح سے زیادہ طویل سفر کیا— افریقہ، ایشیا اور یورپ بھر میں 75,000 میل سے زیادہ۔'],
  [48, 'name', 'ابن خلدون', 'ابن خلدون'],
  [48, 'achievements', 'ألف "المقدمة"؛ أسس فعلياً تخصصات علم الاجتماع الحديث والتأريخ.', '"مقدمہ" کے مصنف؛ مؤثر طریقے سے جدید عمرانیات (sociology) اور تاریخ نگاری کی بنیاد رکھی۔'],
  [49, 'name', 'حافظ الشيرازي', 'حافظ شیرازی'],
  [49, 'achievements', 'من أشهر الشعراء الفرس، ويُعد "ديوانه" قمة في الشعر الغنائي.', 'مشہور ترین فارسی شعراء میں سے ایک، جن کا "دیوان" غزل گوئی کی معراج سمجھا جاتا ہے۔'],
  [50, 'name', 'تيمورلنك', 'امیر تیمور (تیمور لنگ)'],
  [50, 'achievements', 'أسس الإمبراطورية التيمورية الضخمة؛ كان تكتيكياً عسكرياً عبقرياً، وإن كان قاسياً.', 'وسیع تیموری سلطنت کے بانی؛ ایک ذہین، اگرچہ بے رحم، عسکری حکمت عملی کے ماہر۔'],
  [51, 'name', 'تشينغ خه (محمود شمس الدين)', 'ژینگ ہی (Zheng He)'],
  [51, 'achievements', 'أميرال من سلالة مينغ قاد أساطيل كنوز ضخمة عبر المحيط الهندي إلى إفريقيا والجزيرة العربية.', 'منگ خاندان کے مسلمان ایڈمرل جنہوں نے بحر ہند سے افریقہ اور عرب تک بڑے بحری بیڑوں کی قیادت کی۔'],
  [52, 'name', 'أولوغ بيك', 'الغ بیگ'],
  [52, 'achievements', 'حاكم تيموري وعالم فلك لامع بنى مرصداً ضخماً في سمرقند.', 'تیموری حکمران اور شاندار ماہر فلکیات جنہوں نے سمرقند میں ایک عظیم رصد گاہ تعمیر کی۔'],
  [53, 'name', 'محمد الفاتح', 'سلطان محمد فاتح'],
  [53, 'achievements', 'سلطان عثماني فتح القسطنطينية عام 1453، منهياً الإمبراطورية البيزنطية.', 'عثمانی سلطان جنہوں نے 1453ء میں قسطنطنیہ فتح کر کے بازنطینی سلطنت کا خاتمہ کیا۔'],
  [54, 'name', 'بيري ريس', 'پیری رئیس'],
  [54, 'achievements', 'رسام خرائط عثماني تُعد خريطته لعام 1513 من أقدم الخرائط الباقية التي تُظهر الأمريكتين.', 'عثمانی نقشہ نگار جن کا 1513 کا نقشہ براعظم امریکہ کو دکھانے والے قدیم ترین نقشوں میں سے ایک ہے۔'],
  [55, 'name', 'ظهير الدين بابر', 'ظہیر الدین بابر'],
  [55, 'achievements', 'فاتح من آسيا الوسطى أسس إمبراطورية المغول (مغول الهند) شديدة الثراء في شبه القارة الهندية.', 'وسطی ایشیا کے فاتح جنہوں نے برصغیر پاک و ہند میں بے پناہ امیر مغلیہ سلطنت کی بنیاد رکھی۔'],
  [56, 'name', 'إسماعيل الأول', 'اسماعیل صفوی (اول)'],
  [56, 'achievements', 'مؤسس الإمبراطورية الصفوية، وجعل المذهب الشيعي الاثني عشري الدين الرسمي لإيران.', 'صفوی سلطنت کے بانی، جنہوں نے اثنا عشری شیعہ عقیدے کو ایران کا سرکاری مذہب بنایا۔'],
  [57, 'name', 'سليم الأول', 'سلیم اول'],
  [57, 'achievements', 'وسع الإمبراطورية العثمانية بشكل كبير، وقهر سلطنة المماليك في مصر والمدن المقدسة.', 'سلطنت عثمانیہ کو نمایاں وسعت دی، مصر کی مملوک سلطنت اور مقدس شہروں کو فتح کیا۔'],
  [58, 'name', 'سليمان القانوني', 'سلیمان اعظم (سلیمان قانونی)'],
  [58, 'achievements', 'ترأس ذروة القوة العسكرية والسياسية والاقتصادية العثمانية؛ أصلح القوانين الإسلامية.', 'عثمانی فوجی، سیاسی اور اقتصادی طاقت کے عروج پر حکومت کی؛ اسلامی قوانین میں اہم ترامیم کیں۔'],
  [59, 'name', 'خير الدين بربروسا', 'خیر الدین باربروسا'],
  [59, 'achievements', 'قرصان وأميرال عثماني أسطوري أمّن الهيمنة البحرية العثمانية في البحر الأبيض المتوسط.', 'افسانوی عثمانی ایڈمرل جس نے بحیرہ روم میں عثمانی بحری بالادستی کو یقینی بنایا۔'],
  [60, 'name', 'معمار سنان', 'معمار سنان'],
  [60, 'achievements', 'كبير المعماريين العثمانيين الذي صمم أكثر من 300 مبنى، بما في ذلك مسجد السليمانية المذهل.', 'سلطنت عثمانیہ کے چیف آرکیٹیکٹ جنہوں نے شاندار جامع سلیمانیہ سمیت 300 سے زیادہ عمارتیں ڈیزائن کیں۔'],
  [61, 'name', 'جلال الدين أكبر', 'جلال الدین اکبر'],
  [61, 'achievements', 'إمبراطور مغولي وسع الإمبراطورية بشكل كبير وأسس ثقافة التعددية والتسامح.', 'مغل شہنشاہ جس نے سلطنت کو وسیع کیا اور تکثیریت اور رواداری کی ثقافت کو فروغ دیا۔'],
  [62, 'name', 'الشاه عباس الأول', 'شاہ عباس اول'],
  [62, 'achievements', 'أعظم حكام السلالة الصفوية؛ حوّل أصفهان إلى واحدة من أجمل مدن العالم.', 'صفوی خاندان کا عظیم ترین حکمران؛ اصفہان کو دنیا کے خوبصورت ترین شہروں میں سے ایک میں تبدیل کیا۔'],
  [63, 'name', 'شاه جهان', 'شاہ جہاں'],
  [63, 'achievements', 'إمبراطور مغولي كان عهده العصر الذهبي للعمارة المغولية؛ أمر ببناء تاج محل.', 'مغل شہنشاہ جس کا دور مغل فن تعمیر کا سنہری دور تھا؛ تاج محل کی تعمیر کا حکم دیا۔'],
  [64, 'name', 'أورنكزيب', 'اورنگزیب عالمگیر'],
  [64, 'achievements', 'وسع إمبراطورية المغول إلى أقصى امتداد إقليمي لها; قام بتجميع قانون "الفتاوى العالمكيرية".', 'مغلیہ سلطنت کو اس کی وسیع ترین علاقائی حدود تک پھیلایا؛ "فتاویٰ عالمگیری" نامی قانونی ضابطہ مرتب کرایا۔'],
  [65, 'name', 'تيبو سلطان', 'ٹیپو سلطان'],
  [65, 'achievements', '"نمر ميسور"؛ ابتكر استخدام صواريخ المدفعية المغلفة بالحديد ضد القوات الاستعمارية البريطانية.', '"شیرِ میسور"؛ برطانوی نوآبادیاتی افواج کے خلاف لوہے کی خول والی راکٹ آرٹلری کے استعمال کے علمبردار۔'],
  [66, 'name', 'أبو حنيفة النعمان', 'امام ابو حنیفہ'],
  [66, 'achievements', 'مؤسس المذهب الحنفي في الفقه الإسلامي، وهو المذهب الأكثر اتباعاً في العالم.', 'فقہ اسلامی کے حنفی مکتبہ فکر کے بانی، جو دنیا میں سب سے زیادہ پیروی کیا جانے والا فقہی مسلک ہے۔'],
  [67, 'name', 'مالك بن أنس', 'امام مالک بن انس'],
  [67, 'achievements', 'مؤسس المذهب المالكي في الفقه وجامع "الموطأ"، وهو نص قانوني تأسيسي.', 'فقہ مالکی کے بانی اور "الموطأ" (بنیادی قانونی و حدیثی متن) کے مرتب۔'],
  [68, 'name', 'محمد بن إدريس الشافعي', 'امام شافعی'],
  [68, 'achievements', 'مهندس أصول الفقه الإسلامي ومؤسس المذهب الشافعي.', 'اسلامی اصول فقہ کے معمار اور شافعی مکتبہ فکر کے بانی۔'],
  [69, 'name', 'أحمد بن حنبل', 'امام احمد بن حنبل'],
  [69, 'achievements', 'أبرز علماء اللاهوت التقليديين؛ مؤسس المذهب الحنبلي في الفقه.', 'نامور روایتی عالم دین؛ فقہ حنبلی کے بانی۔'],
  [70, 'name', 'الإمام البخاري', 'امام بخاری'],
  [70, 'achievements', 'جمع "صحيح البخاري"، والذي يعتبره المسلمون السنّة عالمياً أصح كتاب لجمع الحديث.', '"صحیح بخاری" مرتب کی، جسے سنی مسلمانوں کی جانب سے حدیث کی سب سے مستند کتاب مانا جاتا ہے۔'],
  [71, 'name', 'الإمام مسلم', 'امام مسلم'],
  [71, 'achievements', 'جمع "صحيح مسلم"، وهو ثاني أكثر كتب الحديث السنية احتراماً.', '"صحیح مسلم" مرتب کی، جو دوسری سب سے زیادہ قابل احترام سنی حدیث کی کتاب ہے۔'],
  [72, 'name', 'فاطمة الفهرية', 'فاطمہ الفہری'],
  [72, 'achievements', 'أسست جامعة القرويين في المغرب، وهي أقدم جامعة تعمل باستمرار في العالم.', 'مراکش میں جامعہ قرویین کی بنیاد رکھی، جو دنیا کی قدیم ترین مسلسل کام کرنے والی یونیورسٹی ہے۔'],
  [73, 'name', 'شجرة الدر', 'شجر الدر'],
  [73, 'achievements', 'حاكمة مصرية حاسمة لعبت دوراً حيوياً في هزيمة الحملة الصليبية السابعة.', 'مصر کی اہم خاتون حکمران جنہوں نے ساتویں صلیبی جنگ کو شکست دینے میں اہم کردار ادا کیا۔'],
  [74, 'name', 'الملكة أمينة (زازاو)', 'ملکہ امینہ (زازاؤ)'],
  [74, 'achievements', 'ملكة محاربة أسطورية من الهوسا وسعت أراضي مملكة زازاو في نيجيريا الحالية.', 'ہوسا قبیلے کی افسانوی جنگجو ملکہ جس نے موجودہ نائیجیریا میں زازاؤ کی سلطنت کو وسعت دی۔'],
  [75, 'name', 'رضية سلطانة', 'رضیہ سلطانہ'],
  [75, 'achievements', 'الحاكمة الأولى والوحيدة لسلطنة دلهي في شبه القارة الهندية.', 'برصغیر میں دہلی سلطنت کی پہلی اور واحد خاتون حکمران۔'],
  [76, 'name', 'عثمان دان فوديو', 'عثمان دان فودیو'],
  [76, 'achievements', 'عالم إسلامي ومؤسس خلافة صكتو، أثر بعمق على تاريخ غرب إفريقيا.', 'اسلامی اسکالر اور خلافت سوکوٹو کے بانی، جنہوں نے مغربی افریقہ کی تاریخ پر گہرا اثر ڈالا۔'],
  [77, 'name', 'عمر المختار', 'عمر مختار'],
  [77, 'achievements', '"أسد الصحراء"؛ قاد المقاومة الوطنية ضد الاستعمار الإيطالي لليبيا لعقود.', '"صحرا کا شیر"؛ کئی دہائیوں تک لیبیا پر اطالوی قبضے کے خلاف مقامی مزاحمت کی قیادت کی۔'],
  [78, 'name', 'الأمير عبد القادر الجزائري', 'امیر عبدالقادر الجزائری'],
  [78, 'achievements', 'قاد المقاومة الجزائرية ضد الغزو الفرنسي؛ يحظى باحترام عالمي لمبادئه في حقوق الإنسان.', 'فرانسیسی حملے کے خلاف الجزائر کی مزاحمت کی قیادت کی؛ انسانی حقوق کے اصولوں کے حوالے سے عالمی سطح پر قابل احترام ہیں۔'],
  [79, 'name', 'الإمام شامل', 'امام شامل'],
  [79, 'achievements', 'القائد السياسي والديني للقبائل المسلمة في شمال القوقاز ضد الإمبراطورية الروسية.', 'روسی سلطنت کے خلاف شمالی قفقاز کے مسلم قبائل کے سیاسی اور مذہبی رہنما۔'],
  [80, 'name', 'جمال الدين الأفغاني', 'جمال الدین افغانی'],
  [80, 'achievements', 'ناشط سياسي ومفكر تأسيسي للحداثة الإسلامية والوحدة الإسلامية في القرن التاسع عشر.', 'انیسویں صدی میں اسلامی جدیدیت اور پین اسلامزم کے بنیادی مفکر اور سیاسی کارکن۔'],
  [81, 'name', 'محمد عبده', 'محمد عبدہ'],
  [81, 'achievements', 'مفتي الديار المصرية؛ شخصية مؤسسة رئيسية للحداثة الإسلامية التي تسعى للتوفيق بين الإيمان والعقل الحديث.', 'مصر کے مفتی اعظم؛ اسلامی جدیدیت کے کلیدی بانی جو جدید عقل کے ساتھ ایمان کو ہم آہنگ کرنے کے خواہاں تھے۔'],
  [82, 'name', 'شاه ولي الله الدهلوي', 'شاہ ولی اللہ دہلوی'],
  [82, 'achievements', 'مصلح إسلامي حاسم في شبه القارة الهندية ترجم القرآن إلى الفارسية.', 'برصغیر کے اہم اسلامی مصلح جنہوں نے قرآن کا فارسی میں ترجمہ کیا۔'],
  [83, 'name', 'محمد إقبال', 'علامہ محمد اقبال'],
  [83, 'achievements', '"الأب الروحي لباكستان"؛ شاعر وفيلسوف لامع ألهم حركة باكستان.', '"مفکر پاکستان"؛ شاندار شاعر اور فلسفی جنہوں نے تحریک پاکستان کو فکری بنیاد فراہم کی۔'],
  [84, 'name', 'محمد علي جناح', 'قائد اعظم محمد علی جناح'],
  [84, 'achievements', 'سياسي ومؤسس باكستان، أمن دولة مستقلة لمسلمي شبه القارة الهندية.', 'پاکستان کے بانی اور سیاستدان، جنہوں نے برصغیر کے مسلمانوں کے لیے ایک آزاد ریاست حاصل کی۔'],
  [85, 'name', 'عبد الغفار خان', 'عبدالغفار خان (باچا خان)'],
  [85, 'achievements', '"غاندي الحدود"؛ مسالم طوال حياته ومسلم متدين قاد مقاومة سلمية ضد الحكم البريطاني.', '"سرحدی گاندھی"؛ تاحیات امن پسند مسلم رہنما جنہوں نے برطانوی راج کے خلاف عدم تشدد کی مزاحمت کی۔'],
  [86, 'name', 'سوكارنو', 'سوکارنو'],
  [86, 'achievements', 'أول رئيس لإندونيسيا، حيث أمن استقلال الدولة التي تضم أكبر عدد من السكان المسلمين.', 'انڈونیشیا کے پہلے صدر، جنہوں نے سب سے بڑی مسلم آبادی والے ملک کی آزادی کو یقینی بنایا۔'],
  [87, 'name', 'الملك عبد العزيز آل سعود', 'شاہ عبدالعزیز آل سعود'],
  [87, 'achievements', 'مؤسس المملكة العربية السعودية الحديثة، ووحد شبه الجزيرة العربية تحت قيادته.', 'جدید سعودی عرب کے بانی، جنہوں نے جزیرہ نما عرب کو اپنی قیادت میں متحد کیا۔'],
  [88, 'name', 'مالكوم إكس', 'میلکم ایکس (Malcolm X)'],
  [88, 'achievements', 'زعيم حقوق إنسان أمريكي من أصل أفريقي شجاع وصوت مؤثر للغاية للعدالة العرقية.', 'جرات مند افریقی نژاد امریکی انسانی حقوق کے رہنما اور نسلی انصاف کے لیے انتہائی بااثر آواز۔'],
  [89, 'name', 'محمد علي كلاي', 'محمد علی کلے'],
  [89, 'achievements', 'بطل الملاكمة للوزن الثقيل "الأعظم"؛ أيقونة عالمية للحقوق المدنية والسلام ومعارضة الحرب.', 'ہیوی ویٹ باکسنگ چیمپیئن؛ شہری حقوق، امن اور جنگ مخالف مہمات کے عالمی آئیکن۔'],
  [90, 'name', 'فضل الرحمن خان', 'فضل الرحمٰن خان'],
  [90, 'achievements', '"أينشتاين الهندسة الإنشائية"؛ اخترع النظام الأنبوبي الذي جعل ناطحات السحاب الحديثة (مثل برج سيرز) ممكنة.', '"سٹرکچرل انجینئرنگ کے آئن سٹائن"؛ ایسا ٹیوب نما نظام وضع کیا جس نے جدید فلک بوس عمارتوں (جیسے سیئرز ٹاور) کو ممکن بنایا۔'],
  [91, 'name', 'محمد عبد السلام', 'ڈاکٹر عبدالسلام'],
  [91, 'achievements', 'أول مسلم يفوز بجائزة نوبل في العلوم (الفيزياء، 1979) لعمله في نظرية التوحيد الكهروضعيف.', 'سائنس میں نوبل انعام (فزکس، 1979) جیتنے والے پہلے مسلمان، الیکٹروویک یونیفکیشن تھیوری پر ان کے کام کے لیے۔'],
  [92, 'name', 'أحمد زويل', 'احمد زویل'],
  [92, 'achievements', 'الحائز على جائزة نوبل في الكيمياء (1999)؛ يُعرف بـ "أبو كيمياء الفيمتو".', 'کیمسٹری میں نوبل انعام یافتہ (1999)؛ "فیمٹو کیمسٹری کے بانی" کے طور پر جانے جاتے ہیں۔'],
  [93, 'name', 'نجيب محفوظ', 'نجیب محفوظ'],
  [93, 'achievements', 'مؤلف مصري حائز على جائزة نوبل في الأدب لعام 1988، جلب الأدب العربي الحديث إلى المسرح العالمي.', 'مصری مصنف جنہوں نے 1988 کا ادب کا نوبل انعام جیتا، اور جدید عربی ادب کو عالمی سطح پر روشناس کرایا۔'],
  [94, 'name', 'زها حديد', 'زہا حدید'],
  [94, 'achievements', 'مهندسة معمارية شهيرة ("ملكة المنحنيات")؛ أول امرأة تفوز بجائزة بريتزكر المرموقة للهندسة المعمارية.', 'نامور ماہر تعمیرات ("ملکہِ منحنی خطوط")؛ فن تعمیر کا باوقار پرٹزکر (Pritzker) انعام جیتنے والی پہلی خاتون۔'],
  [95, 'name', 'عبد الستار إيدهي', 'عبدالستار ایدھی'],
  [95, 'achievements', 'أسس مؤسسة إيدهي في باكستان، التي تدير أكبر شبكة سيارات إسعاف تطوعية في العالم.', 'پاکستان میں ایدھی فاؤنڈیشن قائم کی، جو دنیا کا سب سے بڑا رضاکارانہ ایمبولینس نیٹ ورک چلاتی ہے۔'],
  [96, 'name', 'علي عزت بيغوفيتش', 'علیجا عزت بیگووچ'],
  [96, 'achievements', 'أول رئيس للبوسنة والهرسك؛ قاد شعبه بنجاح عبر حرب استقلال مدمرة.', 'بوسنیا اور ہرزیگوینا کے پہلے صدر؛ آزادی کی تباہ کن جنگ میں کامیابی سے اپنے عوام کی قیادت کی۔'],
  [97, 'name', 'شيرين عبادي', 'شیریں عبادی'],
  [97, 'achievements', 'محامية وناشطة في مجال حقوق الإنسان إيرانية؛ أول امرأة مسلمة تحصل على جائزة نوبل للسلام (2003).', 'ایرانی وکیل اور انسانی حقوق کی کارکن؛ نوبل امن انعام (2003) حاصل کرنے والی پہلی مسلمان خاتون۔'],
  [98, 'name', 'ملالا يوسفزاي', 'ملالہ یوسفزئی'],
  [98, 'achievements', 'مدافعة شجاعة عن تعليم الإناث؛ أصغر حائزة على جائزة نوبل على الإطلاق (2014).', 'لڑکیوں کی تعلیم کے لیے نڈر وکیل؛ نوبل انعام حاصل کرنے والی اب تک کی سب سے کم عمر شخصیت (2014)۔'],
  [99, 'name', 'محمد يونس', 'محمد یونس'],
  [99, 'achievements', 'حائز على جائزة نوبل للسلام (2006) رائد في التمويل الأصغر والائتمان الأصغر، انتشل الملايين من براثن الفقر.', 'نوبل امن انعام یافتہ (2006) جنہوں نے مائیکرو کریڈٹ اور مائیکرو فنانس کا آغاز کیا، اور لاکھوں لوگوں کو غربت سے نکالا۔'],
  [100, 'name', 'مريم الأسطرلابي', 'مریم اصطرلابی'],
  [100, 'achievements', 'عالمة فلك مبتكرة في سوريا؛ اشتهرت بعملها المعقد في تطوير آلات الأسطرلاب.', 'شام میں ایک اختراعی ماہر فلکیات؛ اسطرلاب تیار کرنے میں اپنے پیچیدہ اور نفیس کام کی وجہ سے مشہور ہیں۔'],
];

// ──────────────────────────────────────────────────────────────────────────────
// 5. Date Mappings (current Gregorian year)
// ──────────────────────────────────────────────────────────────────────────────

function generateDateMappings(year) {
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const rows = [];
  const startDate = new Date(Date.UTC(year, 0, 1));
  const endDate = new Date(Date.UTC(year, 11, 31));

  for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
    const gy = d.getUTCFullYear();
    const gm = d.getUTCMonth() + 1;
    const gd = d.getUTCDate();
    const dateStr = `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
    const hijri = gregorianToHijri(gy, gm, gd);
    const dayOfWeek = (Math.floor(gregorianToJD(gy, gm, gd)) + 1) % 7;

    rows.push({
      gregorian_date: dateStr,
      hijri_day: hijri.day,
      hijri_month: hijri.month,
      hijri_year: hijri.year,
      day_of_week: dayOfWeek,
      hijri_day_name: DAY_NAMES[dayOfWeek],
    });
  }
  return rows;
}

// ──────────────────────────────────────────────────────────────────────────────
// Output SQL
// ──────────────────────────────────────────────────────────────────────────────

function generateSQL() {
  const lines = [];
  lines.push('-- ──────────────────────────────────────────────────────────────────────────────');
  lines.push('-- Ummah Calendar — Seed Data');
  lines.push(`-- Generated: ${new Date().toISOString()}`);
  lines.push('-- Run with: wrangler d1 execute ummah-calendar-db --file=seed.sql');
  lines.push('-- ──────────────────────────────────────────────────────────────────────────────');
  lines.push('');
  lines.push('BEGIN TRANSACTION;');
  lines.push('');

  // Events
  lines.push('-- ── Events ───────────────────────────────────────────────────────────────────');
  for (const ev of events) {
    lines.push(
      `INSERT INTO events (title, slug, hijri_month, hijri_day, description, significance) VALUES (${esc(ev.title)}, ${esc(ev.slug)}, ${ev.hijri_month}, ${ev.hijri_day}, ${esc(ev.description)}, ${esc(ev.significance)});`
    );
  }
  lines.push('');

  // Historical Events
  lines.push('-- ── Historical Events ────────────────────────────────────────────────────────');
  for (const ev of historicalEvents) {
    lines.push(
      `INSERT INTO historical_events (title, event_date, hijri_date, year, description, region, category) VALUES (${esc(ev.title)}, ${esc(ev.event_date)}, ${esc(ev.hijri_date)}, ${ev.year}, ${esc(ev.description)}, ${esc(ev.region)}, ${esc(ev.category)});`
    );
  }
  lines.push('');

  // Figures
  lines.push('-- ── Figures ──────────────────────────────────────────────────────────────────');
  for (const fig of figures) {
    lines.push(
      `INSERT INTO figures (name, slug, birth_date, death_date, bio, achievements, category, birthday_month, birthday_day, has_specific_birthday) VALUES (${esc(fig.name)}, ${esc(fig.slug)}, ${esc(fig.birth_date)}, ${esc(fig.death_date)}, ${esc(fig.bio)}, ${esc(fig.achievements)}, ${esc(fig.category)}, ${fig.birthday_month}, ${fig.birthday_day}, ${fig.has_specific_birthday});`
    );
  }
  lines.push('');

  // Translations
  lines.push('-- ── Translations ─────────────────────────────────────────────────────────────');
  for (const [entityId, field, arText, urText] of eventTranslations) {
    lines.push(`INSERT INTO translations (entity_type, entity_id, language_code, field, translated_text) VALUES ('event', ${entityId}, 'ar', ${esc(field)}, ${esc(arText)});`);
    lines.push(`INSERT INTO translations (entity_type, entity_id, language_code, field, translated_text) VALUES ('event', ${entityId}, 'ur', ${esc(field)}, ${esc(urText)});`);
  }
  for (const [entityId, field, arText, urText] of figureTranslations) {
    lines.push(`INSERT INTO translations (entity_type, entity_id, language_code, field, translated_text) VALUES ('figure', ${entityId}, 'ar', ${esc(field)}, ${esc(arText)});`);
    lines.push(`INSERT INTO translations (entity_type, entity_id, language_code, field, translated_text) VALUES ('figure', ${entityId}, 'ur', ${esc(field)}, ${esc(urText)});`);
  }
  lines.push('');

  // Date mappings for current year
  const currentYear = new Date().getFullYear();
  lines.push(`-- ── Date Mappings (${currentYear}) ───────────────────────────────────────────────`);
  const dateRows = generateDateMappings(currentYear);
  for (const row of dateRows) {
    lines.push(
      `INSERT INTO dates (gregorian_date, hijri_day, hijri_month, hijri_year, day_of_week, hijri_day_name) VALUES (${esc(row.gregorian_date)}, ${row.hijri_day}, ${row.hijri_month}, ${row.hijri_year}, ${row.day_of_week}, ${esc(row.hijri_day_name)});`
    );
  }
  lines.push('');

  lines.push('COMMIT;');
  lines.push('');
  lines.push(`-- Summary:`);
  lines.push(`--   Events:             ${events.length}`);
  lines.push(`--   Historical Events:  ${historicalEvents.length}`);
  lines.push(`--   Figures:            ${figures.length}`);
  lines.push(`--   Translations:       ${eventTranslations.length * 2 + figureTranslations.length * 2}`);
  lines.push(`--   Date Mappings:      ${dateRows.length}`);
  lines.push(`--   Total Statements:   ${events.length + historicalEvents.length + figures.length + eventTranslations.length * 2 + figureTranslations.length * 2 + dateRows.length}`);

  return lines.join('\n');
}

// ──────────────────────────────────────────────────────────────────────────────
// Main
// ──────────────────────────────────────────────────────────────────────────────

const sql = generateSQL();
process.stdout.write(sql);
