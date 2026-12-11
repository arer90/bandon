import React, { useState } from 'react';
import { BookOpen, Loader2, Plus, Volume2, X } from 'lucide-react';
import type { ExamTrack, FSRSCard, Lang } from '../types/bandon';
import { speakEnglish } from '../i18n/translations';

interface InteractivePassageProps {
  lang: Lang;
  exam: ExamTrack;
  passage: string;
  evidenceSpan?: string;
  showEvidenceHighlight: boolean;
  playbackSpeed: number;
  onAddWordToFsrs?: (card: FSRSCard) => void;
}

interface LookupPopupState {
  word: string;
  loading: boolean;
  phonetic?: string;
  definition?: string;
  example?: string;
  liveExternalApi?: boolean;
  added?: boolean;
}

/**
 * Click-to-Lookup Interactive Passage Component:
 * Clicking any English word (>=4 letters) immediately asks BandOn's Agent Tool
 * (`/api/v1/tools/web-search` -> Wiktionary CC-BY-SA + BandOn Lexicon) for definition/IPA
 * and lets the learner save it straight into their FSRS deck in 1 click!
 */
export const InteractivePassage: React.FC<InteractivePassageProps> = ({
  lang,
  exam,
  passage,
  evidenceSpan,
  showEvidenceHighlight,
  playbackSpeed,
  onAddWordToFsrs,
}) => {
  const [popup, setPopup] = useState<LookupPopupState | null>(null);

  const handleWordClick = async (rawToken: string) => {
    const clean = rawToken.replace(/[^a-zA-Z-]/g, '').toLowerCase();
    if (clean.length < 4) return;
    setPopup({ word: clean, loading: true });
    try {
      const r = await fetch(`/api/v1/tools/web-search?q=${encodeURIComponent(clean)}`);
      if (r.ok) {
        const j = (await r.json()) as {
          definition?: string;
          phonetic?: string;
          example?: string;
          liveExternalApi?: boolean;
        };
        setPopup({
          word: clean,
          loading: false,
          phonetic: j.phonetic,
          definition: j.definition,
          example: j.example,
          liveExternalApi: j.liveExternalApi,
        });
        return;
      }
    } catch {
      // fallback below
    }
    setPopup({
      word: clean,
      loading: false,
      definition:
        lang === 'ko'
          ? '사전 조회 응답이 지연되었습니다. 잠시 후 다시 클릭해 보세요.'
          : 'Dictionary lookup delayed. Click again shortly.',
    });
  };

  const renderClickableSegment = (text: string, keyPrefix: string) => {
    const parts = text.split(/(\s+)/);
    return parts.map((part, i) => {
      const letters = part.replace(/[^a-zA-Z]/g, '');
      if (letters.length < 4) {
        return <React.Fragment key={`${keyPrefix}_${i}`}>{part}</React.Fragment>;
      }
      return (
        <span
          key={`${keyPrefix}_${i}`}
          role="button"
          tabIndex={0}
          onClick={() => void handleWordClick(part)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleWordClick(part);
          }}
          title={lang === 'ko' ? '클릭해 에이전트 오픈사전 뜻 보기' : 'Click for instant dictionary lookup'}
          className="cursor-pointer rounded px-0.5 transition hover:bg-purple-100 hover:text-[#6D28D9]"
        >
          {part}
        </span>
      );
    });
  };

  const renderPassageBody = () => {
    if (!showEvidenceHighlight || !evidenceSpan) {
      return renderClickableSegment(passage, 'full');
    }
    const needle = evidenceSpan.trim();
    const idx = passage.toLowerCase().indexOf(needle.toLowerCase());
    if (idx < 0 || needle.length < 6) {
      return renderClickableSegment(passage, 'full');
    }
    return (
      <>
        {renderClickableSegment(passage.slice(0, idx), 'pre')}
        <mark className="rounded bg-amber-200/80 px-1 py-0.5 font-semibold text-stone-950 ring-1 ring-amber-400">
          {renderClickableSegment(passage.slice(idx, idx + needle.length), 'ev')}
        </mark>
        {renderClickableSegment(passage.slice(idx + needle.length), 'post')}
      </>
    );
  };

  const handleSaveToFsrs = () => {
    if (!popup || !onAddWordToFsrs || !popup.definition) return;
    onAddWordToFsrs({
      id: `passage_word_${Date.now()}`,
      word: popup.word,
      ipa: popup.phonetic || `/${popup.word}/`,
      meaning: { ko: popup.definition, en: popup.definition },
      synonyms: ['from-passage'],
      polarity: '0',
      examTags: [exam],
      stabilityDays: 1.5,
      difficulty: 5.0,
      reps: 0,
      nextReviewLabel: { ko: '1일 후 복습', en: 'Review in 1d' },
      source: popup.liveExternalApi ? 'Wiktionary (CC-BY-SA)' : 'BandOn Passage Agent',
    });
    setPopup((prev) => (prev ? { ...prev, added: true } : null));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[10px] text-stone-500">
        <span className="inline-flex items-center gap-1 font-semibold text-[#6D28D9]">
          <BookOpen className="h-3 w-3" />
          {lang === 'ko'
            ? '💡 지문 속 모르는 영어 단어를 클릭하면 에이전트가 바로 뜻·발음을 찾아 FSRS 단어장에 넣어줍니다.'
            : '💡 Click any word in the passage for instant Agent dictionary lookup & 1-click FSRS save.'}
        </span>
      </div>

      <div className="whitespace-pre-line exam-serif text-[15px] leading-7 text-stone-800">
        {renderPassageBody()}
      </div>

      {popup && (
        <div className="rounded-md border border-purple-300 bg-purple-50/90 p-3 text-xs shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <strong className="font-serif text-sm text-stone-950">{popup.word}</strong>
              {popup.phonetic && (
                <span className="font-mono text-[11px] text-stone-600">{popup.phonetic}</span>
              )}
              <button
                type="button"
                onClick={() => speakEnglish(popup.word, playbackSpeed)}
                className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-800 hover:bg-stone-100"
              >
                <Volume2 className="h-3 w-3" />
                {lang === 'ko' ? '발음' : 'Audio'}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {onAddWordToFsrs && !popup.loading && popup.definition && (
                <button
                  type="button"
                  disabled={popup.added}
                  onClick={handleSaveToFsrs}
                  className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#142947] disabled:bg-emerald-700"
                >
                  <Plus className="h-3 w-3" />
                  {popup.added
                    ? lang === 'ko'
                      ? 'FSRS 단어장 추가됨!'
                      : 'Added to FSRS!'
                    : lang === 'ko'
                      ? '내 FSRS 단어장에 추가'
                      : 'Save to FSRS'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPopup(null)}
                className="rounded p-0.5 text-stone-500 hover:bg-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {popup.loading ? (
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-purple-900">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {lang === 'ko' ? '에이전트가 Wiktionary 오픈사전에서 조회 중...' : 'Looking up in Open Dictionary...'}
            </div>
          ) : (
            <div className="mt-1.5 space-y-1 text-stone-800">
              <p className="leading-relaxed">{popup.definition}</p>
              {popup.example && (
                <p className="italic text-stone-600">“{popup.example}”</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
