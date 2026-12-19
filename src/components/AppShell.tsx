import React, { useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Bookmark,
  CalendarCheck2,
  Clock,
  Compass,
  Headphones,
  Home,
  LayoutGrid,
  Moon,
  ScrollText,
  Settings,
  Sparkles,
  Sun,
  SunMoon,
  User,
  X,
} from 'lucide-react';
import { IslamicDivider } from '@/src/components/IslamicOrnaments';
import { MiniAudioPlayer } from '@/src/components/MiniAudioPlayer';
import { OfflineBanner, PWAInstallButton } from '@/src/components/PWAInstallButton';
import { useAuth } from '@/src/context/AuthContext';
import type { AppSectionId } from '@/src/types/noor';

export interface NavItemDef {
  id: AppSectionId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const ALL_SECTIONS: NavItemDef[] = [
  { id: 'home', label: 'الرئيسية', shortLabel: 'الرئيسية', icon: Home },
  { id: 'quran', label: 'القرآن الكريم', shortLabel: 'المصحف', icon: BookOpen },
  { id: 'audio', label: 'التلاوات الصوتية', shortLabel: 'التلاوات', icon: Headphones },
  { id: 'tafsir', label: 'التفسير الميسر', shortLabel: 'التفسير', icon: ScrollText },
  { id: 'prayer', label: 'مواقيت الصلاة', shortLabel: 'الصلاة', icon: Clock },
  { id: 'qibla', label: 'اتجاه القبلة', shortLabel: 'القبلة', icon: Compass },
  { id: 'adhkar', label: 'الأذكار اليومية', shortLabel: 'الأذكار', icon: SunMoon },
  { id: 'tasbeeh', label: 'السبحة الإلكترونية', shortLabel: 'السبحة', icon: Sparkles },
  { id: 'wird', label: 'الورد اليومي', shortLabel: 'الورد', icon: CalendarCheck2 },
  { id: 'khatmah', label: 'تختيم القرآن', shortLabel: 'الختمة', icon: BookMarked },
  { id: 'daily-verse', label: 'آية اليوم', shortLabel: 'آية اليوم', icon: BookOpen },
  { id: 'favorites', label: 'المفضلة', shortLabel: 'المفضلة', icon: Bookmark },
  { id: 'account', label: 'حسابي', shortLabel: 'حسابي', icon: User },
  { id: 'settings', label: 'الإعدادات', shortLabel: 'الإعدادات', icon: Settings },
];

interface AppShellProps {
  activeSection: AppSectionId;
  onSelectSection: (section: AppSectionId) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  hijriDate: string;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  hijriDate,
  children,
}) => {
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const { user } = useAuth();

  // Intercept Android Back button to close the sections drawer before leaving the screen
  useEffect(() => {
    if (!moreDrawerOpen) return;
    const onBack = (e: Event) => {
      e.preventDefault();
      setMoreDrawerOpen(false);
    };
    window.addEventListener('noor:android-back', onBack);
    return () => window.removeEventListener('noor:android-back', onBack);
  }, [moreDrawerOpen]);

  const mobilePrimaryTabs: AppSectionId[] = ['home', 'quran', 'audio', 'adhkar'];
  const currentDef = ALL_SECTIONS.find((s) => s.id === activeSection) || ALL_SECTIONS[0];

  const handleNav = (id: AppSectionId) => {
    onSelectSection(id);
    setMoreDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F6F7F3] text-[#16231D] dark:bg-[#0C110F] dark:text-[#EBF2EE] islamic-backdrop transition-colors duration-200">
      <div className="flex min-h-screen">
        {/* Desktop Serene Right Sidebar (RTL) */}
        <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col border-l border-[#B5904B]/20 dark:border-[#C9A760]/18 bg-[#F0F1EA] dark:bg-[#101614] relative">
          <div className="relative flex h-18 items-center gap-3 border-b border-[#B5904B]/18 dark:border-[#C9A760]/16 px-6">
            <img
              src="/src/assets/images/noor_quran_emblem_1797607559887.jpg"
              alt="نور"
              referrerPolicy="no-referrer"
              className="h-11 w-11 shrink-0 rounded-full object-cover scale-105 [mask-image:radial-gradient(circle,black_58%,transparent_98%)]"
            />
            <span className="font-display text-xl font-bold tracking-wide text-[#19382C] dark:text-[#E5DFCE] whitespace-nowrap">
              نُور | NOOR
            </span>
          </div>

          <nav aria-label="الأقسام الرئيسية" className="flex-1 overflow-y-auto px-4 py-6 space-y-1.5">
            {ALL_SECTIONS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex min-h-[44px] w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#2F6F58]/12 text-[#19382C] dark:bg-[#3B8067]/22 dark:text-[#DCEBE4] border border-[#2F6F58]/25 dark:border-[#5E9E85]/30'
                      : 'text-[#4D695D] hover:bg-[#2F6F58]/6 hover:text-[#16231D] dark:text-[#96ACA1] dark:hover:bg-[#18221D] dark:hover:text-[#EBF2EE] border border-transparent'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#2F6F58] dark:text-[#78B89F]' : ''}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="px-5 pt-2">
            <IslamicDivider className="text-[#9E7C3B]/45 dark:text-[#C9A760]/38" />
          </div>

          <div className="p-5 pt-3">
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[#2F6F58]/16 dark:border-[#5E9E85]/18 bg-white/80 dark:bg-[#141D19] px-4 py-2.5 text-xs font-semibold text-[#3C584C] dark:text-[#C5D8CE] hover:border-[#2F6F58]/35 dark:hover:border-[#5E9E85]/35 transition-colors"
            >
              <span>{theme === 'dark' ? 'الوضع النهاري الهادئ' : 'الوضع الليلي الهادئ'}</span>
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#78B89F]" />
              ) : (
                <Moon className="h-4 w-4 text-[#2F6F58]" />
              )}
            </button>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Spacious Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#B5904B]/18 dark:border-[#C9A760]/16 bg-[#F6F5EE]/92 dark:bg-[#0C110F]/92 px-5 sm:px-8 lg:px-12 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => handleNav('home')}
                className="lg:hidden flex items-center gap-2 shrink-0"
              >
                <img
                  src="/src/assets/images/noor_quran_emblem_1797607559887.jpg"
                  alt="نور"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-full object-cover scale-105 [mask-image:radial-gradient(circle,black_58%,transparent_98%)]"
                />
                <span className="font-display text-lg font-bold text-[#19382C] dark:text-[#E5DFCE] whitespace-nowrap">
                  نُور
                </span>
              </button>
              <h2 className="hidden lg:block text-base font-bold text-[#19382C] dark:text-[#DCEBE4] truncate">
                {currentDef.label}
              </h2>
              <span className="lg:hidden text-xs font-semibold text-[#526D61] dark:text-[#96ACA1] truncate">
                {currentDef.label}
              </span>
            </div>

            <div className="hidden md:block text-xs text-[#526D61] dark:text-[#96ACA1] whitespace-nowrap truncate">
              {hijriDate}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => handleNav('account')}
                aria-label={user ? 'حسابي المتصل' : 'تسجيل الدخول بحساب جوجل'}
                title={user ? user.displayName || 'حسابي' : 'تسجيل الدخول'}
                className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 transition-colors ${
                  activeSection === 'account'
                    ? 'border-[#2F6F58] dark:border-[#5E9E85] bg-[#2F6F58]/10 dark:bg-[#3B8067]/20 text-[#19382C] dark:text-[#DCEBE4]'
                    : 'border-[#2F6F58]/20 dark:border-[#5E9E85]/22 text-[#2F6F58] dark:text-[#78B89F] hover:bg-[#2F6F58]/6 dark:hover:bg-[#18221D]'
                }`}
              >
                {user?.photoURL && !avatarError ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'حسابي'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-6 w-6 rounded-full object-cover border border-[#2F6F58]/30 dark:border-[#78B89F]/40"
                  />
                ) : (
                  <User className="h-4 w-4 shrink-0" />
                )}
                <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">
                  {user ? 'حسابي' : 'دخول'}
                </span>
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
                className="lg:hidden flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#2F6F58]/20 dark:border-[#5E9E85]/22 text-[#2F6F58] dark:text-[#78B89F]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Wide Breathable Page Content */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-7 pb-28 sm:px-8 lg:px-12 lg:py-10 lg:pb-12">
            <OfflineBanner />
            {children}
          </main>

          {/* Persistent Mini Audio Player */}
          <div className="sticky bottom-[60px] lg:bottom-0 z-30">
            <MiniAudioPlayer onOpenAudio={() => handleNav('audio')} />
          </div>
        </div>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="التنقل السفلي"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 grid h-[60px] grid-cols-5 items-center border-t border-[#2F6F58]/15 dark:border-[#5E9E85]/16 bg-[#F6F7F3]/95 dark:bg-[#0E1412]/95 backdrop-blur-md"
      >
        {mobilePrimaryTabs.map((tabId) => {
          const def = ALL_SECTIONS.find((s) => s.id === tabId)!;
          const Icon = def.icon;
          const isActive = activeSection === tabId;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => handleNav(tabId)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                isActive
                  ? 'text-[#2F6F58] dark:text-[#78B89F]'
                  : 'text-[#5C776B] dark:text-[#869C91]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full px-1">{def.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreDrawerOpen(true)}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            !mobilePrimaryTabs.includes(activeSection)
              ? 'text-[#2F6F58] dark:text-[#78B89F]'
              : 'text-[#5C776B] dark:text-[#869C91]'
          }`}
        >
          <LayoutGrid className="h-5 w-5" />
          <span>الأقسام</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet for all 12 Sections */}
      {moreDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/55 backdrop-blur-sm"
          onClick={() => setMoreDrawerOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-[#2F6F58]/20 dark:border-[#5E9E85]/22 bg-[#F6F7F3] dark:bg-[#121916] p-6 pb-9 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#2F6F58]/25 dark:bg-[#5E9E85]/25" />
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#19382C] dark:text-[#DCEBE4]">جميع أقسام نور</h3>
              <button
                type="button"
                onClick={() => setMoreDrawerOpen(false)}
                aria-label="إغلاق القائمة"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#526D61] dark:text-[#96ACA1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {ALL_SECTIONS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-2xl border p-2.5 text-center text-xs font-semibold transition-colors ${
                      isActive
                        ? 'border-[#2F6F58] dark:border-[#5E9E85] bg-[#2F6F58]/12 dark:bg-[#3B8067]/20 text-[#19382C] dark:text-[#DCEBE4]'
                        : 'border-[#2F6F58]/12 dark:border-[#5E9E85]/14 bg-white dark:bg-[#16201B] text-[#284438] dark:text-[#C5D8CE]'
                    }`}
                  >
                    <Icon className="h-5 w-5 text-[#2F6F58] dark:text-[#78B89F]" />
                    <span className="line-clamp-1">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
