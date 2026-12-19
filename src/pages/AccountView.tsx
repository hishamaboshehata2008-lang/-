import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  IslamicArchCrest,
  IslamicCornerFiligree,
  IslamicDivider,
} from '@/src/components/IslamicOrnaments';
import { useAuth } from '@/src/context/AuthContext';
import { toArabicDigits } from '@/src/services/quranService';

interface AccountViewProps {
  bookmarksCount: number;
  lastReadLabel: string | null;
  khatmahCompletedCount: number;
  syncing: boolean;
  lastSyncMessage: string | null;
  onSyncNow: () => Promise<void>;
}

const GoogleGlyph: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const AccountView: React.FC<AccountViewProps> = ({
  bookmarksCount,
  lastReadLabel,
  khatmahCompletedCount,
  syncing,
  lastSyncMessage,
  onSyncNow,
}) => {
  const { user, authReady, signingIn, authError, signInWithGoogle, signOut } = useAuth();
  const [avatarFailed, setAvatarFailed] = useState(false);

  const handleSignIn = async () => {
    const signedUser = await signInWithGoogle();
    if (signedUser) {
      await onSyncNow();
    }
  };

  if (!authReady) {
    return (
      <div className="rounded-3xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white dark:bg-[#141D19] p-12 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#2F6F58] dark:text-[#78B89F]" />
        <p className="mt-3 text-xs font-semibold text-[#526D61] dark:text-[#96ACA1]">
          جاري التحقق من حالة الحساب...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 animate-noor-in">
      {!user ? (
        <section className="relative overflow-hidden rounded-3xl border border-[#2F6F58]/18 dark:border-[#5E9E85]/22 bg-white dark:bg-[#141D19] p-7 sm:p-10 shadow-sm islamic-lattice">
          <IslamicCornerFiligree position="tr" className="text-[#2F6F58]/24 dark:text-[#78B89F]/24" />
          <IslamicCornerFiligree position="tl" className="text-[#2F6F58]/24 dark:text-[#78B89F]/24" />
          <IslamicCornerFiligree position="br" className="text-[#2F6F58]/18 dark:text-[#78B89F]/18" />
          <IslamicCornerFiligree position="bl" className="text-[#2F6F58]/18 dark:text-[#78B89F]/18" />

          <div className="relative mx-auto max-w-lg text-center space-y-6">
            <IslamicArchCrest className="text-[#2F6F58]/35 dark:text-[#78B89F]/35" />

            <img
              src="/src/assets/images/noor_quran_emblem_1797607559887.jpg"
              alt="شعار نور"
              referrerPolicy="no-referrer"
              className="mx-auto h-24 w-24 rounded-full object-cover [mask-image:radial-gradient(circle,black_55%,transparent_94%)]"
            />

            <div className="space-y-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#19382C] dark:text-[#DCEBE4]">
                تسجيل الدخول إلى تطبيق نور
              </h1>
              <p className="text-sm leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
                سجّل دخولك بواسطة حساب جوجل لحفظ آخر موضع قراءة، وعلاماتك المرجعية، وإعدادات المصحف ومزامنتها بأمان على جميع أجهزتك.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="mx-auto flex min-h-[54px] w-full max-w-sm items-center justify-center gap-3 rounded-2xl border border-[#2F6F58]/24 dark:border-[#5E9E85]/28 bg-white dark:bg-[#0F1613] px-6 py-3 text-sm font-bold text-[#16231D] dark:text-[#EBF2EE] shadow-sm hover:bg-[#F1F5F0] dark:hover:bg-[#19241F] active:scale-[0.98] disabled:opacity-65 transition"
              >
                {signingIn ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#2F6F58] dark:text-[#78B89F]" />
                ) : (
                  <GoogleGlyph />
                )}
                <span>{signingIn ? 'جاري تسجيل الدخول...' : 'المتابعة بواسطة حساب Google'}</span>
              </button>
            </div>

            {authError && (
              <p className="rounded-xl border border-amber-500/25 bg-amber-950/15 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                {authError}
              </p>
            )}

            <IslamicDivider className="text-[#2F6F58]/30 dark:text-[#78B89F]/30 pt-2" />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-right">
              <div className="rounded-2xl border border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-[#F1F5F0]/80 dark:bg-[#0F1613]/80 p-4 space-y-1.5">
                <BookOpen className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
                <div className="text-xs font-bold text-[#19382C] dark:text-[#DCEBE4]">موضع القراءة</div>
                <p className="text-[11px] leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
                  واصل تلاوتك من نفس الآية والصفحة على أي جهاز.
                </p>
              </div>

              <div className="rounded-2xl border border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-[#F1F5F0]/80 dark:bg-[#0F1613]/80 p-4 space-y-1.5">
                <Bookmark className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
                <div className="text-xs font-bold text-[#19382C] dark:text-[#DCEBE4]">المفضلة والعلامات</div>
                <p className="text-[11px] leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
                  نسخة سحابية آمنة لجميع الآيات التي تحفظها.
                </p>
              </div>

              <div className="rounded-2xl border border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-[#F1F5F0]/80 dark:bg-[#0F1613]/80 p-4 space-y-1.5">
                <ShieldCheck className="h-4 w-4 text-[#2F6F58] dark:text-[#78B89F]" />
                <div className="text-xs font-bold text-[#19382C] dark:text-[#DCEBE4]">خصوصية تامة</div>
                <p className="text-[11px] leading-relaxed text-[#526D61] dark:text-[#96ACA1]">
                  بياناتك مرتبطة بحسابك فقط ولا يراها أي مستخدم آخر.
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-3xl border border-[#5E9E85]/22 bg-gradient-to-l from-[#17241E] to-[#101614] p-7 sm:p-8 text-[#EBF2EE] shadow-md islamic-lattice">
            <IslamicCornerFiligree position="tr" className="text-[#78B89F]/26" />
            <IslamicCornerFiligree position="tl" className="text-[#78B89F]/26" />

            <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
              <div className="flex items-center gap-4 min-w-0">
                {user.photoURL && !avatarFailed ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'صورة الحساب'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-16 w-16 shrink-0 rounded-2xl border border-[#78B89F]/40 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#78B89F]/35 bg-[#1F3129] text-[#DCEBE4]">
                    <UserIcon className="h-7 w-7 text-[#78B89F]" />
                  </div>
                )}

                <div className="min-w-0 space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#78B89F]">
                    <Cloud className="h-3.5 w-3.5" />
                    <span>حساب Google متصل ومُزامَن</span>
                  </div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#DCEBE4] truncate">
                    {user.displayName || 'مستخدم تطبيق نور'}
                  </h1>
                  <p className="text-xs text-[#B7C9C0] truncate" dir="ltr">
                    {user.email}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void onSyncNow()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#3B8067] px-4 py-2 text-xs font-bold text-white hover:bg-[#469176] disabled:opacity-60 transition"
                >
                  <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'جاري المزامنة...' : 'مزامنة الآن'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#5E9E85]/30 px-4 py-2 text-xs font-semibold text-[#DCEBE4] hover:bg-white/8 transition"
                >
                  <LogOut className="h-4 w-4 text-[#78B89F]" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-white dark:bg-[#141D19] p-6 sm:p-7 space-y-5">
            <h2 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">
              ملخص البيانات المتزامنة
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5">
                <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">المفضلة المحفوظة</div>
                <div className="mt-1.5 text-xl font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                  {toArabicDigits(bookmarksCount)} آية
                </div>
              </div>

              <div className="rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5">
                <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">الختمات المكتملة</div>
                <div className="mt-1.5 text-xl font-bold text-[#19382C] dark:text-[#DCEBE4] tabular-nums">
                  {toArabicDigits(khatmahCompletedCount)} ختمة
                </div>
              </div>

              <div className="rounded-2xl border border-[#2F6F58]/14 dark:border-[#5E9E85]/16 bg-[#F1F5F0] dark:bg-[#0F1613] p-5">
                <div className="text-xs text-[#526D61] dark:text-[#96ACA1]">آخر موضع قراءة</div>
                <div className="mt-1.5 text-sm font-bold text-[#19382C] dark:text-[#DCEBE4] truncate">
                  {lastReadLabel || 'لم يُحفظ بعد'}
                </div>
              </div>
            </div>

            {lastSyncMessage && (
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#2F6F58] dark:text-[#78B89F]">
                <Cloud className="h-3.5 w-3.5" />
                <span>{lastSyncMessage}</span>
              </p>
            )}

            {authError && (
              <p className="inline-flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
                <CloudOff className="h-3.5 w-3.5" />
                <span>{authError}</span>
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
};
