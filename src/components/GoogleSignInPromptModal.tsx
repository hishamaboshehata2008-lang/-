import React, { useEffect } from 'react';
import { Bookmark, BookOpen, Cloud, Loader2, X } from 'lucide-react';
import {
  IslamicArchCrest,
  IslamicCornerFiligree,
  IslamicDivider,
} from '@/src/components/IslamicOrnaments';
import { useAuth } from '@/src/context/AuthContext';

export const GOOGLE_PROMPT_DISMISSED_KEY = 'noor_google_prompt_dismissed_v1';

interface GoogleSignInPromptModalProps {
  open: boolean;
  onDismiss: () => void;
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

export const GoogleSignInPromptModal: React.FC<GoogleSignInPromptModalProps> = ({
  open,
  onDismiss,
}) => {
  const { signingIn, authError, signInWithGoogle, clearAuthError } = useAuth();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !signingIn) {
        clearAuthError();
        onDismiss();
      }
    };
    const onBack = (e: Event) => {
      e.preventDefault();
      if (!signingIn) {
        clearAuthError();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('noor:android-back', onBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('noor:android-back', onBack);
    };
  }, [open, signingIn, onDismiss, clearAuthError]);

  if (!open) return null;

  const handleClose = () => {
    if (signingIn) return;
    clearAuthError();
    onDismiss();
  };

  const handleSignIn = async () => {
    const signedUser = await signInWithGoogle();
    if (signedUser) {
      onDismiss();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-prompt-title"
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6 bg-[#09120E]/60 backdrop-blur-md animate-noor-in"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#B5904B]/35 bg-[#FAF8F2] dark:bg-[#121B17] p-6 sm:p-8 shadow-2xl islamic-lattice"
      >
        <IslamicCornerFiligree position="tr" className="text-[#B5904B]/30" />
        <IslamicCornerFiligree position="tl" className="text-[#B5904B]/30" />
        <IslamicCornerFiligree position="br" className="text-[#B5904B]/22" />
        <IslamicCornerFiligree position="bl" className="text-[#B5904B]/22" />

        <button
          type="button"
          onClick={handleClose}
          disabled={signingIn}
          aria-label="إغلاق"
          className="absolute left-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#2F6F58]/15 dark:border-[#5E9E85]/20 bg-white/80 dark:bg-[#0E1613]/80 text-[#526D61] dark:text-[#9CB2A7] hover:text-[#19382C] dark:hover:text-[#EBF2EE] transition disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative text-center space-y-5">
          <IslamicArchCrest className="text-[#B5904B]/55" />

          <img
            src="/src/assets/images/noor_quran_emblem_1797607559887.jpg"
            alt="شعار نور"
            referrerPolicy="no-referrer"
            className="mx-auto h-20 w-20 rounded-full object-cover [mask-image:radial-gradient(circle,black_55%,transparent_94%)]"
          />

          <div className="space-y-2">
            <h2
              id="google-prompt-title"
              className="font-display text-2xl sm:text-[26px] font-bold text-[#19382C] dark:text-[#E8F1EC]"
            >
              أهلًا بك في تطبيق نور
            </h2>
            <p className="text-sm leading-relaxed text-[#526D61] dark:text-[#9BB0A5]">
              سجّل دخولك بحساب جوجل لحفظ تقدمك في القراءة وعلامات الوقف ومزامنة بياناتك على جميع أجهزتك.
            </p>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-[#2F6F58]/12 dark:border-[#5E9E85]/16 bg-white/75 dark:bg-[#0E1512]/75 p-3.5 text-right">
            <div className="flex items-center gap-3 text-xs font-semibold text-[#233C31] dark:text-[#D9E7E0]">
              <BookOpen className="h-4 w-4 shrink-0 text-[#2F6F58] dark:text-[#78B89F]" />
              <span>العودة تلقائيًا لنفس الآية والصفحة</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-[#233C31] dark:text-[#D9E7E0]">
              <Bookmark className="h-4 w-4 shrink-0 text-[#9C7B3C] dark:text-[#DFC178]" />
              <span>حفظ المفضلة وعلامات الوقف بأمان</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-[#233C31] dark:text-[#D9E7E0]">
              <Cloud className="h-4 w-4 shrink-0 text-[#2F6F58] dark:text-[#78B89F]" />
              <span>مزامنة الإعدادات والختمة والورد اليومي</span>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignIn()}
              className="flex min-h-[50px] w-full items-center justify-center gap-3 rounded-2xl border border-[#B5904B]/40 bg-white dark:bg-[#19241F] px-5 py-3 text-sm font-bold text-[#16231D] dark:text-[#EFF5F2] shadow-sm hover:border-[#B5904B]/75 hover:bg-[#F5EFE0] dark:hover:bg-[#1F2D26] active:scale-[0.99] disabled:opacity-65 transition"
            >
              {signingIn ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#2F6F58] dark:text-[#78B89F]" />
              ) : (
                <GoogleGlyph />
              )}
              <span>{signingIn ? 'جارٍ تسجيل الدخول...' : 'المتابعة باستخدام حساب Google'}</span>
            </button>

            <button
              type="button"
              disabled={signingIn}
              onClick={handleClose}
              className="min-h-[42px] w-full rounded-xl px-4 py-2 text-xs font-bold text-[#5C776B] dark:text-[#8FA59A] hover:text-[#19382C] dark:hover:text-[#DCEBE4] transition disabled:opacity-50"
            >
              المتابعة بدون تسجيل دخول الآن
            </button>
          </div>

          {authError && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
              {authError}
            </p>
          )}

          <IslamicDivider className="text-[#B5904B]/35" />
          <p className="text-[11px] text-[#667F73] dark:text-[#7F968B]">
            يمكنك تسجيل الدخول في أي وقت لاحقًا من قسم «حسابي».
          </p>
        </div>
      </div>
    </div>
  );
};
