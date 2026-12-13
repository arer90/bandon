import React, { useState } from 'react';
import { ArrowRight, Check, Lock } from 'lucide-react';
import type { ExamTrack, Lang } from '../types/bandon';
import { EXAM_SECTIONS, type ExamSection } from '../data/examBank';
import { pick } from '../i18n/translations';

interface ExamOnboardingViewProps {
  lang: Lang;
  initialExam: ExamTrack;
  initialFocusSections: ExamSection[];
  onSelectExam: (
    exam: ExamTrack,
    startDiagnostic: boolean,
    focusSections: ExamSection[]
  ) => void;
}

const EXAM_OPTIONS: {
  id: ExamTrack;
  title: string;
  subtitleKo: string;
  subtitleEn: string;
  sectionsKo: string;
  sectionsEn: string;
  scale: string;
}[] = [
  {
    id: 'ielts',
    title: 'IELTS Academic / OSR',
    subtitleKo: '영국·호주·유럽 대학원 및 단일 영역 재응시(OSR) 집중 대비',
    subtitleEn: 'Graduate admissions & One Skill Retake (OSR) focused prep',
    sectionsKo: 'Reading · Listening · Writing (Task 1·2) · Speaking (Part 1–3)',
    sectionsEn: 'Reading · Listening · Writing (Task 1 & 2) · Speaking (Part 1–3)',
    scale: 'Band 0–9 (0.5)',
  },
  {
    id: 'toefl2026',
    title: 'TOEFL iBT (2026 개편)',
    subtitleKo: '2026년 1월 개편 신유형(Complete the Words · Daily Life · Build a Sentence) 완벽 대응',
    subtitleEn: 'Full coverage of Jan 2026 adaptive format & new writing/speaking tasks',
    sectionsKo: 'Reading (30m) · Listening (29m) · Writing (23m) · Speaking (8m)',
    sectionsEn: 'Reading (30m) · Listening (29m) · Writing (23m) · Speaking (8m)',
    scale: 'Band 1–6 / 0–120',
  },
  {
    id: 'gre',
    title: 'GRE General (단축형)',
    subtitleKo: '미국 석·박사 및 MBA 진학용 Verbal · Quant · Analytical Writing 집중 대비',
    subtitleEn: 'Shortened 1h 58m GRE Verbal, Quantitative, and Issue Essay prep',
    sectionsKo: 'Verbal Reasoning · Quantitative Reasoning · Analytical Writing',
    sectionsEn: 'Verbal Reasoning · Quantitative Reasoning · Analytical Writing',
    scale: 'V/Q 130–170 · AWA 0–6',
  },
];

export const ExamOnboardingView: React.FC<ExamOnboardingViewProps> = ({
  lang,
  initialExam,
  initialFocusSections,
  onSelectExam,
}) => {
  const [chosen, setChosen] = useState<ExamTrack>(initialExam);
  // Empty array = All sections enabled; non-empty = Locked strictly to selected focus areas
  const [focusSections, setFocusSections] = useState<ExamSection[]>(initialFocusSections);

  const availableSections = EXAM_SECTIONS[chosen];

  const handleChooseExam = (nextExam: ExamTrack) => {
    setChosen(nextExam);
    setFocusSections([]); // Reset focus lock to All when switching exams
  };

  const toggleFocusSection = (secId: ExamSection) => {
    setFocusSections((prev) => {
      if (prev.includes(secId)) {
        return prev.filter((id) => id !== secId);
      }
      const next = [...prev, secId];
      // If user manually selected every section, normalize back to [] (All)
      return next.length === availableSections.length ? [] : next;
    });
  };

  const isAllSelected = focusSections.length === 0;

  return (
    <div className="mx-auto max-w-4xl py-8">
      <div className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/70 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-900">
          {lang === 'ko'
            ? 'BandOn Demo · 공개 파일럿 배포 버전'
            : 'BandOn Demo · Public Pilot Preview'}
        </div>
        <h1 className="mt-3 font-serif text-3xl font-bold text-stone-900">
          {lang === 'ko'
            ? '준비 중인 시험과 집중 영역을 선택하세요'
            : 'Select your exam and target focus areas'}
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          {lang === 'ko'
            ? '선택한 시험과 집중 영역(예: 전체 또는 RC·WR만 집중)에 맞춰 진단·실전·취약점 보드가 자동 잠금 구성됩니다.'
            : 'Your Diagnostic, Section Practice, and Personal Board will lock exclusively to your chosen exam and focus skills.'}
        </p>
      </div>

      {/* Step 1: Exam Picker */}
      <div className="grid gap-4 md:grid-cols-3">
        {EXAM_OPTIONS.map((opt) => {
          const active = chosen === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleChooseExam(opt.id)}
              className={`flex flex-col justify-between rounded-md border p-5 text-left transition ${
                active
                  ? 'border-[#1B365D] bg-white ring-2 ring-[#1B365D]/20'
                  : 'border-stone-300 bg-white hover:border-stone-500'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-stone-500">
                    {opt.scale}
                  </span>
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1B365D] text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
                <h2 className="mt-2 font-serif text-lg font-bold text-stone-900">
                  {opt.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-stone-600">
                  {lang === 'ko' ? opt.subtitleKo : opt.subtitleEn}
                </p>
              </div>
              <div className="mt-4 border-t border-stone-200 pt-3 text-[11px] font-medium text-stone-500">
                {lang === 'ko' ? opt.sectionsKo : opt.sectionsEn}
              </div>
            </button>
          );
        })}
      </div>

      {/* Step 2: Focus-Area Lock Selector */}
      <section className="mt-6 rounded-md border border-stone-300 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
              <Lock className="h-3.5 w-3.5 text-[#1B365D]" />
              {lang === 'ko' ? '집중 학습 영역 잠금 (선택 사항)' : 'Focus-Area Lock (Optional)'}
            </div>
            <p className="mt-0.5 text-xs text-stone-600">
              {lang === 'ko'
                ? '특정 영역만 집중(예: IELTS OSR Writing만, 또는 TOEFL RC+LC만)하면 해당 영역만 진단·실전에 집중 노출됩니다. 언제든 개인 보드에서 변경할 수 있습니다.'
                : 'Lock to specific skills (e.g., OSR Writing only or RC + LC) to filter diagnostic & practice exclusively to them.'}
            </p>
          </div>
          <span className="rounded bg-stone-100 px-2.5 py-1 font-mono text-[11px] font-bold text-[#1B365D]">
            {isAllSelected
              ? lang === 'ko'
                ? '전체 영역 (All)'
                : 'All Sections'
              : focusSections.map((s) => s.toUpperCase()).join(' · ')}
          </span>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFocusSections([])}
            className={`rounded border px-3.5 py-2 text-xs font-semibold transition ${
              isAllSelected
                ? 'border-[#1B365D] bg-[#1B365D] text-white'
                : 'border-stone-300 bg-[#FAF9F6] text-stone-700 hover:border-stone-500'
            }`}
          >
            {lang === 'ko' ? '전체 영역 모두 학습' : 'All Skills'}
          </button>

          {availableSections.map((sec) => {
            const active = focusSections.includes(sec.id);
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => toggleFocusSection(sec.id)}
                className={`inline-flex items-center gap-1.5 rounded border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-[#1B365D] bg-[#EFF4FA] text-[#1B365D] ring-1 ring-[#1B365D]'
                    : 'border-stone-300 bg-white text-stone-700 hover:border-stone-500'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" />}
                {pick(lang, sec.label)}
              </button>
            );
          })}
        </div>
      </section>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onSelectExam(chosen, true, focusSections)}
          className="inline-flex items-center gap-2 rounded bg-[#1B365D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#142947]"
        >
          {isAllSelected
            ? lang === 'ko'
              ? (chosen === 'toefl2026' ? 'TOEFL 유형 연습 시작' : '15분 실력 진단 시작 (12분 하드 4영역 + 무제한 기초 · 5종 랜덤)')
              : (chosen === 'toefl2026' ? 'Start TOEFL practice' : 'Start 15-Min Diagnostic (12m Hard + Untimed Foundation · 5 Random Forms)')
            : lang === 'ko'
              ? `선택 영역(${focusSections.map((s) => s.toUpperCase()).join('·')}) 집중 진단 시작`
              : `Start Focused Diagnostic (${focusSections.join(', ')})`}
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onSelectExam(chosen, false, focusSections)}
          className="rounded border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-stone-800 hover:bg-stone-50"
        >
          {lang === 'ko' ? '개인 보드로 바로 들어가기' : 'Go Directly to Personal Board'}
        </button>
      </div>
    </div>
  );
};
