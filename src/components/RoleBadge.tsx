import React from 'react';
import type { Lang } from '../types/bandon';

export type RoleKind = 'personalization' | 'ai' | 'verified' | 'user';

const TAG_MAP: Record<RoleKind, { cls: string; ko: string; en: string }> = {
  personalization: {
    cls: 'border-stone-300 bg-stone-100 text-stone-800',
    ko: '규칙·내 설정',
    en: 'Rule · Settings',
  },
  verified: {
    cls: 'border-emerald-800/20 bg-emerald-50 text-emerald-900',
    ko: '규칙·정답 확인',
    en: 'Key-Checked',
  },
  ai: {
    cls: 'border-[#1B365D]/25 bg-[#EFF4FA] text-[#1B365D]',
    ko: 'AI 생성 (검토 필요)',
    en: 'AI-Generated (Review)',
  },
  user: {
    cls: 'border-stone-300 bg-white text-stone-700',
    ko: '응시자 입력',
    en: 'Test Taker',
  },
};

export const RoleBadge: React.FC<{
  role: RoleKind;
  lang: Lang;
  customLabel?: string;
}> = ({ role, lang, customLabel }) => {
  const cfg = TAG_MAP[role];
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold tracking-tight ${cfg.cls}`}
    >
      {customLabel ?? (lang === 'ko' ? cfg.ko : cfg.en)}
    </span>
  );
};

export const RoleCard: React.FC<{
  role: RoleKind;
  lang: Lang;
  title: string;
  badgeLabel?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ role, lang, title, badgeLabel, headerRight, children, className = '' }) => (
  <section
    className={`exam-surface rounded-md border border-stone-200 bg-white p-5 ${className}`}
  >
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="text-[15px] font-bold tracking-tight text-stone-900">{title}</h2>
        <RoleBadge role={role} lang={lang} customLabel={badgeLabel} />
      </div>
      {headerRight}
    </div>
    {children}
  </section>
);
