import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Headphones, Search } from 'lucide-react';
import { getReciterById, RECITERS } from '@/src/data/reciters';

interface ReciterPickerProps {
  value: string;
  onChange: (reciterId: string) => void;
  variant?: 'default' | 'mushaf';
  labelId?: string;
  ariaLabel?: string;
}

const RosetteIcon: React.FC<{ active?: boolean; mushaf?: boolean }> = ({
  active = false,
  mushaf = false,
}) => (
  <span
    className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center transition-colors ${
      mushaf
        ? active
          ? 'text-[#E5C16A]'
          : 'text-[#C9A760]/75'
        : active
        ? 'text-[#B5904B] dark:text-[#DFBE73]'
        : 'text-[#2F6F58] dark:text-[#78B89F]'
    }`}
  >
    <svg aria-hidden="true" viewBox="0 0 36 36" className="absolute inset-0 h-full w-full">
      <rect
        x="7.5"
        y="7.5"
        width="21"
        height="21"
        rx="2"
        fill="currentColor"
        fillOpacity={active ? '0.18' : '0.09'}
        stroke="currentColor"
        strokeOpacity={active ? '0.7' : '0.35'}
        strokeWidth="1.2"
      />
      <rect
        x="7.5"
        y="7.5"
        width="21"
        height="21"
        rx="2"
        fill="currentColor"
        fillOpacity={active ? '0.18' : '0.09'}
        stroke="currentColor"
        strokeOpacity={active ? '0.7' : '0.35'}
        strokeWidth="1.2"
        transform="rotate(45 18 18)"
      />
    </svg>
    <Headphones className="relative z-10 h-3.5 w-3.5" />
  </span>
);

export const ReciterPicker: React.FC<ReciterPickerProps> = ({
  value,
  onChange,
  variant = 'default',
  labelId,
  ariaLabel = 'اختيار القارئ',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isMushaf = variant === 'mushaf';

  const selected = useMemo(() => getReciterById(value), [value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return RECITERS;
    return RECITERS.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.country.toLowerCase().includes(q) ||
        r.style.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const triggerClasses = isMushaf
    ? `flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border px-3 py-2 text-right transition-all ${
        open
          ? 'border-[#E0BE71] bg-[#211A12] text-[#FFF3D1] shadow-md'
          : 'border-[#C9A760]/36 bg-[#14100B] text-[#F2E8D0] hover:border-[#C9A760]/60'
      }`
    : `flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-right transition-all ${
        open
          ? 'border-[#B5904B] dark:border-[#C9A760] bg-[#FAF6EC] dark:bg-[#19211D] shadow-md'
          : 'border-[#2F6F58]/22 dark:border-[#5E9E85]/26 bg-[#F4F7F2] dark:bg-[#0F1613] hover:border-[#B5904B]/55 dark:hover:border-[#C9A760]/50'
      }`;

  const panelClasses = isMushaf
    ? 'border-[#C9A760]/45 bg-[#18130D] text-[#F2E8D0] shadow-2xl'
    : 'border-[#B5904B]/38 dark:border-[#C9A760]/36 bg-[#FDFBF5] dark:bg-[#131B17] text-[#16231D] dark:text-[#EBF2EE] shadow-2xl';

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        id={labelId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={triggerClasses}
      >
        <div className="flex items-center gap-3 min-w-0">
          <RosetteIcon active mushaf={isMushaf} />
          <div className="min-w-0">
            <div
              className={`truncate text-sm font-bold ${
                isMushaf ? 'text-[#F6EAD0]' : 'text-[#19382C] dark:text-[#E6EFEA]'
              }`}
            >
              {selected.name}
            </div>
            <div
              className={`mt-0.5 truncate text-[11px] font-medium ${
                isMushaf ? 'text-[#C8B287]' : 'text-[#6A624E] dark:text-[#9CB0A5]'
              }`}
            >
              {selected.style} · {selected.country}
              {selected.getAyahUrl ? ' · تلاوة آية بآية' : ''}
            </div>
          </div>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          } ${isMushaf ? 'text-[#E0BE71]' : 'text-[#9A7A3A] dark:text-[#C9A760]'}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="قائمة القراء"
          className={`mt-2 w-full overflow-hidden rounded-2xl border backdrop-blur-md animate-mushaf-popover z-40 ${panelClasses} ${
            isMushaf ? '' : 'absolute left-0 right-0'
          }`}
        >
          {/* Decorative Gold Hairline Top */}
          <div
            aria-hidden="true"
            className="h-0.5 w-full bg-gradient-to-l from-transparent via-[#C9A760]/70 to-transparent"
          />

          {/* Quick Filter */}
          <div
            className={`p-2.5 border-b ${
              isMushaf
                ? 'border-[#C9A760]/18'
                : 'border-[#2F6F58]/12 dark:border-[#C9A760]/16'
            }`}
          >
            <div className="relative">
              <Search
                className={`pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                  isMushaf ? 'text-[#C9A760]' : 'text-[#9A7A3A] dark:text-[#C9A760]'
                }`}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث باسم الشيخ أو البلد..."
                className={`h-9 w-full rounded-xl border pr-8 pl-3 text-xs focus:outline-none ${
                  isMushaf
                    ? 'border-[#C9A760]/25 bg-[#100C08] text-[#F2E8D0] placeholder:text-[#96835E] focus:border-[#C9A760]'
                    : 'border-[#2F6F58]/18 dark:border-[#C9A760]/22 bg-[#F2F5EF] dark:bg-[#0D1411] text-[#16231D] dark:text-[#EBF2EE] placeholder:text-[#789286] focus:border-[#B5904B]'
                }`}
              />
            </div>
          </div>

          {/* Scrollable Reciters List */}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
            {filtered.length === 0 ? (
              <div
                className={`py-5 text-center text-xs ${
                  isMushaf ? 'text-[#B8A682]' : 'text-[#526D61] dark:text-[#96ACA1]'
                }`}
              >
                لا يوجد قارئ مطابق للبحث
              </div>
            ) : (
              filtered.map((r) => {
                const isActive = r.id === selected.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      onChange(r.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-right transition-colors ${
                      isMushaf
                        ? isActive
                          ? 'bg-[#C9A760]/18 text-[#FFF4D6] border border-[#C9A760]/40'
                          : 'border border-transparent text-[#EADCC0] hover:bg-white/6'
                        : isActive
                        ? 'bg-[#2F6F58]/10 dark:bg-[#C9A760]/16 text-[#19382C] dark:text-[#F5EAD0] border border-[#B5904B]/45 dark:border-[#C9A760]/42'
                        : 'border border-transparent hover:bg-[#2F6F58]/6 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <RosetteIcon active={isActive} mushaf={isMushaf} />
                      <div className="min-w-0">
                        <div className="truncate text-xs sm:text-sm font-bold">{r.name}</div>
                        <div
                          className={`truncate text-[11px] ${
                            isMushaf
                              ? 'text-[#C2AE86]'
                              : 'text-[#6A624E] dark:text-[#9AB0A4]'
                          }`}
                        >
                          {r.style} · {r.country}
                          {r.getAyahUrl ? ' · يدعم الآيات' : ''}
                        </div>
                      </div>
                    </div>

                    {isActive && (
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                          isMushaf
                            ? 'bg-[#C9A760]/25 text-[#F5D380]'
                            : 'bg-[#2F6F58]/15 dark:bg-[#C9A760]/24 text-[#2F6F58] dark:text-[#E5C16A]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
