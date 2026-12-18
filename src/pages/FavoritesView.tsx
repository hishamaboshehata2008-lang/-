import React from 'react';
import { Bookmark, BookOpen, ScrollText, Trash2 } from 'lucide-react';
import { toArabicDigits } from '@/src/services/quranService';
import type { BookmarkItem } from '@/src/types/noor';

interface FavoritesViewProps {
  bookmarks: BookmarkItem[];
  onRemoveBookmark: (id: string) => void;
  onOpenInQuran: (surahNumber: number, ayahNumber: number) => void;
  onOpenInTafsir: (surahNumber: number, ayahNumber: number) => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  bookmarks,
  onRemoveBookmark,
  onOpenInQuran,
  onOpenInTafsir,
}) => {
  return (
    <div className="space-y-7 animate-noor-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-[#19382C] dark:text-[#DCEBE4]">الآيات المفضلة</h1>
          <p className="mt-0.5 text-xs text-[#526D61] dark:text-[#96ACA1]">
            الآيات المحفوظة للرجوع السريع ({toArabicDigits(bookmarks.length)})
          </p>
        </div>
      </div>

      {bookmarks.length === 0 ? (
        <div className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-12 text-center space-y-3">
          <Bookmark className="mx-auto h-10 w-10 text-[#2F6F58]/60 dark:text-[#78B89F]/60" />
          <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">لا توجد آيات محفوظة بعد</h2>
          <p className="text-xs text-[#526D61] dark:text-[#96ACA1]">
            اضغط على أي آية في المصحف الشريف أو في آية اليوم ثم اختر «مفضلة» لإضافتها هنا.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookmarks.map((item) => (
            <article
              key={item.id}
              className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 space-y-4"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#2F6F58] dark:text-[#78B89F]">
                <span>
                  {item.surahName} · الآية {toArabicDigits(item.ayahNumber)}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(item.id)}
                  aria-label="إزالة من المفضلة"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <p className="font-quran text-2xl leading-[2.35] text-[#16231D] dark:text-[#EBF2EE]">
                ﴿{item.text}﴾
              </p>

              <div className="flex flex-wrap gap-2.5 border-t border-[#2F6F58]/12 dark:border-[#5E9E85]/12 pt-4">
                <button
                  type="button"
                  onClick={() => onOpenInQuran(item.surahNumber, item.ayahNumber)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#2F6F58]/12 dark:bg-[#3B8067]/20 px-4 py-2 text-xs font-bold text-[#19382C] dark:text-[#DCEBE4]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>فتح في المصحف</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInTafsir(item.surahNumber, item.ayahNumber)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/20 px-4 py-2 text-xs font-semibold text-[#526D61] dark:text-[#C5D8CE]"
                >
                  <ScrollText className="h-3.5 w-3.5 text-[#2F6F58] dark:text-[#78B89F]" />
                  <span>عرض التفسير</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
