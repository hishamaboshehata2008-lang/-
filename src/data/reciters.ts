import type { Reciter } from '@/src/types/noor';

const pad3 = (n: number) => String(n).padStart(3, '0');

export const RECITERS: Reciter[] = [
  {
    id: 'alafasy',
    name: 'مشاري راشد العفاسي',
    style: 'مرتل',
    country: 'الكويت',
    getSurahUrl: (s) => `https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/${s}.mp3`,
    getAyahUrl: (_s, _a, globalAyah) =>
      `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalAyah}.mp3`,
  },
  {
    id: 'abdulbasit',
    name: 'عبد الباسط عبد الصمد',
    style: 'مرتل',
    country: 'مصر',
    getSurahUrl: (s) => `https://download.quranicaudio.com/qdc/abdul_baset/murattal/${s}.mp3`,
    getAyahUrl: (_s, _a, globalAyah) =>
      `https://cdn.islamic.network/quran/audio/64/ar.abdulbasitmurattal/${globalAyah}.mp3`,
  },
  {
    id: 'husary',
    name: 'محمود خليل الحصري',
    style: 'مرتل',
    country: 'مصر',
    getSurahUrl: (s) => `https://download.quranicaudio.com/qdc/khalil_al_husary/murattal/${s}.mp3`,
    getAyahUrl: (_s, _a, globalAyah) =>
      `https://cdn.islamic.network/quran/audio/128/ar.husary/${globalAyah}.mp3`,
  },
  {
    id: 'minshawi',
    name: 'محمد صديق المنشاوي',
    style: 'مرتل',
    country: 'مصر',
    getSurahUrl: (s) => `https://download.quranicaudio.com/qdc/siddiq_minshawi/murattal/${s}.mp3`,
    getAyahUrl: (_s, _a, globalAyah) =>
      `https://cdn.islamic.network/quran/audio/128/ar.minshawi/${globalAyah}.mp3`,
  },
  {
    id: 'sudais',
    name: 'عبد الرحمن السديس',
    style: 'مرتل',
    country: 'السعودية',
    getSurahUrl: (s) => `https://download.quranicaudio.com/qdc/abdurrahmaan_as_sudais/murattal/${s}.mp3`,
    getAyahUrl: (s, a) =>
      `https://everyayah.com/data/Abdurrahmaan_As-Sudais_192kbps/${pad3(s)}${pad3(a)}.mp3`,
  },
  {
    id: 'muaiqly',
    name: 'ماهر المعيقلي',
    style: 'مرتل',
    country: 'السعودية',
    getSurahUrl: (s) => `https://cdn.mp3quran.net/audio/maher-muaiqly/r1/${pad3(s)}.mp3`,
    getAyahUrl: (_s, _a, globalAyah) =>
      `https://cdn.islamic.network/quran/audio/128/ar.mahermuaiqly/${globalAyah}.mp3`,
  },
  {
    id: 'ghamdi',
    name: 'سعد الغامدي',
    style: 'مرتل',
    country: 'السعودية',
    getSurahUrl: (s) => `https://cdn.mp3quran.net/audio/saad-ghamdi/r1/${pad3(s)}.mp3`,
    getAyahUrl: (s, a) =>
      `https://everyayah.com/data/Ghamadi_40kbps/${pad3(s)}${pad3(a)}.mp3`,
  },
  {
    id: 'fares',
    name: 'فارس عباد',
    style: 'مرتل',
    country: 'اليمن',
    getSurahUrl: (s) => `https://cdn.mp3quran.net/audio/fares-abbad/r1/${pad3(s)}.mp3`,
    getAyahUrl: (s, a) =>
      `https://everyayah.com/data/Fares_Abbad_64kbps/${pad3(s)}${pad3(a)}.mp3`,
  },
  {
    id: 'shatri',
    name: 'أبو بكر الشاطري',
    style: 'مرتل',
    country: 'السعودية',
    getSurahUrl: (s) => `https://download.quranicaudio.com/qdc/abu_bakr_shatri/murattal/${s}.mp3`,
  },
  {
    id: 'shuraym',
    name: 'سعود الشريم',
    style: 'مرتل',
    country: 'السعودية',
    getSurahUrl: (s) => `https://download.quranicaudio.com/qdc/saud_ash-shuraym/murattal/${pad3(s)}.mp3`,
  },
  {
    id: 'rifai',
    name: 'هاني الرفاعي',
    style: 'مرتل',
    country: 'السعودية',
    getSurahUrl: (s) => `https://download.quranicaudio.com/qdc/hani_ar_rifai/murattal/${s}.mp3`,
  },
];

export function getReciterById(id: string): Reciter {
  return RECITERS.find((r) => r.id === id) || RECITERS[0];
}
