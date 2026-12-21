import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  GitBranch,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { AttemptRecord } from '../data/examBank';
import type {
  ErrorFlagRecord,
  ExamTrack,
  HermesMemoryState,
  Lang,
} from '../types/bandon';
import type { GrammarMistakeEntry } from '../engines/grammarMistakeLog';
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import {
  buildDailyMissions,
  buildSkillTechTree,
  type TechTreeNode,
} from '../engines/skillTechTree';

interface FloatingTutorWidgetProps {
  lang: Lang;
  exam: ExamTrack;
  hidden?: boolean;
  attempts: AttemptRecord[];
  grammarMistakes: GrammarMistakeEntry[];
  memory: HermesMemoryState;
  onSelectNode: (node: TechTreeNode) => void;
  onJumpTab: (tab: 'practice' | 'prescription') => void;
  onReportFlag: (flag: ErrorFlagRecord) => void;
}

type WidgetTab = 'tree' | 'tutor' | 'as';

export const FloatingTutorWidget: React.FC<FloatingTutorWidgetProps> = ({
  lang,
  exam,
  hidden = false,
  attempts,
  grammarMistakes,
  memory,
  onSelectNode,
  onJumpTab,
  onReportFlag,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<WidgetTab>('tree');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<
    { role: 'user' | 'tutor'; text: string }[]
  >([]);
  const [sessionInfo, setSessionInfo] = useState<{ id: string; token: string } | null>(null);

  const [asCategory, setAsCategory] = useState<'item' | 'audio' | 'grading' | 'idea'>('item');
  const [asNote, setAsNote] = useState('');
  const [asSubmittedRef, setAsSubmittedRef] = useState<string | null>(null);

  const tree = useMemo(
    () => buildSkillTechTree(exam, attempts, grammarMistakes),
    [exam, attempts, grammarMistakes]
  );
  const daily = useMemo(
    () => buildDailyMissions(exam, attempts, memory, lang),
    [exam, attempts, memory, lang]
  );
  const dailyDone = daily.filter((d) => d.done).length;

  if (hidden) return null;

  const handleAskTutor = async () => {
    const q = question.trim();
    if (!q || asking) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    setAsking(true);

    const topDelay = tree.priorityDelays[0];
    const fallbackAnswer = topDelay
      ? lang === 'ko'
        ? `현재 ${exam.toUpperCase()} 테크트리에서 가장 먼저 뚫어야 할 DELAY 노드는 [${topDelay.labelKo}] (${topDelay.stuckReasonKo ?? '집중 보완 필요'})입니다. "${q}" 고민은 이 노드에서 1~2문항만 교정한 뒤 무힌트 재시험으로 검증하면 가장 빠르게 해결됩니다.`
        : `Your #1 DELAY node right now is [${topDelay.labelEn}] (${topDelay.stuckReasonEn ?? 'needs focus'}). Address "${q}" by drilling that node first and verifying on a fresh unseen prompt.`
      : lang === 'ko'
        ? `현재 ${exam.toUpperCase()} 기록이 아직 적어 기본 추천 상태입니다. 오늘의 데일리 1단계(실전 3문항)를 풀면 테크트리에 PASS/DELAY와 막힘 포인트가 자동 계산되어 정밀 코칭이 시작됩니다.`
        : `Complete Step 1 of today's daily mission (3 practice items) so the tech-tree can pinpoint your PASS/DELAY nodes and bottlenecks.`;

    try {
      let sid = sessionInfo?.id;
      let tok = sessionInfo?.token;
      if (!sid || !tok) {
        const cr = await fetch('/api/v1/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agentId: 'agent_study_planner', exam, daysUntilExam: 14 }),
        });
        if (cr.ok) {
          const cj = (await cr.json()) as { ownerToken?: string; session?: { id: string } };
          if (cj.session?.id && cj.ownerToken) {
            sid = cj.session.id;
            tok = cj.ownerToken;
            setSessionInfo({ id: sid, token: tok });
          }
        }
      }
      if (sid && tok) {
        const weakVocab = memory.fsrsDeck
          .filter((c) => c.reps === 0 || c.stabilityDays <= 1.5 || c.difficulty >= 7)
          .slice(0, 5)
          .map((c) => c.word);
        const tr = await fetch(`/api/v1/sessions/${sid}/turns`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-BandOn-Session-Token': tok,
            ...getBandOnAiRequestHeaders(),
          },
          body: JSON.stringify({
            message: q,
            learnerContext: {
              lang,
              delayNodes: tree.priorityDelays
                .slice(0, 4)
                .map((n) => `${lang === 'ko' ? n.labelKo : n.labelEn}${n.pct !== null ? ` (${n.pct}%)` : ''}`),
              passNodes: tree.passNodes,
              stuckReasons: tree.priorityDelays
                .map((n) => (lang === 'ko' ? n.stuckReasonKo : n.stuckReasonEn))
                .filter((s): s is string => Boolean(s))
                .slice(0, 3),
              grammarMistakes: grammarMistakes
                .slice(0, 3)
                .map((g) => `${g.original} -> ${g.corrected}`),
              weakVocab,
              distilledSkills: memory.distilledSkills
                .slice(0, 3)
                .map((s) => (lang === 'ko' ? s.name.ko : s.name.en)),
              crossExamTransferred: memory.crossExamTransferred,
              attemptCount: attempts.filter((a) => a.exam === exam).length,
            },
          }),
        });
        if (tr.ok) {
          const tj = (await tr.json()) as { output?: { reply?: string }; reply?: string };
          const reply = tj.output?.reply ?? tj.reply;
          if (reply) {
            setMessages((prev) => [...prev, { role: 'tutor', text: reply }]);
            setAsking(false);
            return;
          }
        }
      }
    } catch {
      // use grounded local tutor answer below
    } finally {
      setAsking(false);
    }
    setMessages((prev) => [...prev, { role: 'tutor', text: fallbackAnswer }]);
  };

  const handleSubmitAs = (e: React.FormEvent) => {
    e.preventDefault();
    if (!asNote.trim()) return;
    const refId = `AS-${Date.now().toString().slice(-6)}`;
    onReportFlag({
      id: refId,
      timestamp: new Date().toISOString(),
      category: asCategory === 'grading' ? 'grading_error' : 'ambiguous_item',
      itemRef: `${exam.toUpperCase()}:${asCategory}`,
      note: asNote.trim(),
    });
    setAsSubmittedRef(refId);
    setAsNote('');
  };

  return (
    <div className="fixed bottom-16 right-4 z-40 md:bottom-5 md:right-5">
      {open && (
        <div className="mb-3 flex max-h-[75vh] w-[355px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-[#1B365D] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-300" />
              <div>
                <div className="text-xs font-bold">
                  {lang === 'ko' ? 'BandOn AI 튜터 · AS 센터' : 'BandOn AI Tutor & Support'}
                </div>
                <div className="text-[10px] text-white/75">
                  {lang === 'ko'
                    ? `PASS ${tree.passNodes} · DELAY ${tree.delayNodes} · 오늘 ${dailyDone}/${daily.length}`
                    : `PASS ${tree.passNodes} · DELAY ${tree.delayNodes} · Daily ${dailyDone}/${daily.length}`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Close tutor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 3 Tabs */}
          <div className="grid grid-cols-3 border-b border-stone-200 bg-stone-50 text-[11px] font-semibold">
            {(
              [
                ['tree', GitBranch, lang === 'ko' ? '테크트리·데일리' : 'Tree & Daily'],
                ['tutor', MessageSquare, lang === 'ko' ? 'AI 튜터' : 'AI Tutor'],
                ['as', LifeBuoy, lang === 'ko' ? 'AS · 오류신고' : 'AS / Report'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center justify-center gap-1 border-b-2 py-2.5 transition ${
                  tab === id
                    ? 'border-[#1B365D] bg-white text-[#1B365D]'
                    : 'border-transparent text-stone-500 hover:text-stone-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-3.5 text-xs">
            {tab === 'tree' && (
              <div className="space-y-3.5">
                {/* Daily 3-Step Mission */}
                <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <strong className="text-[11px] text-stone-900">
                      {lang === 'ko' ? '오늘의 데일리 보완 루틴' : 'Today’s Daily Routine'}
                    </strong>
                    <span className="font-mono text-[10px] font-bold text-[#1B365D]">
                      {dailyDone} / {daily.length}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {daily.map((step) => (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => {
                          onJumpTab(step.actionTab);
                          setOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-left hover:border-[#1B365D]"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[11px]">
                          {step.done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-stone-300" />
                          )}
                          <span className={step.done ? 'text-stone-400 line-through' : 'text-stone-800 font-medium'}>
                            {lang === 'ko' ? step.labelKo : step.labelEn}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-stone-500">
                          {step.current}/{step.target}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Priority DELAY Nodes */}
                <div>
                  <div className="mb-1.5 font-bold text-stone-900">
                    {lang === 'ko'
                      ? `지금 뚫어야 할 DELAY 테크트리 (${tree.priorityDelays.length})`
                      : `Priority DELAY Tech-Tree Nodes (${tree.priorityDelays.length})`}
                  </div>
                  {tree.priorityDelays.length > 0 ? (
                    <div className="space-y-1.5">
                      {tree.priorityDelays.slice(0, 5).map((node) => (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => {
                            onSelectNode(node);
                            setOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/40 px-3 py-2 text-left hover:border-rose-400"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-rose-900">
                                DELAY {node.pct !== null ? `${node.pct}%` : ''}
                              </span>
                              <span className="truncate font-semibold text-stone-900">
                                {lang === 'ko' ? node.labelKo : node.labelEn}
                              </span>
                            </div>
                            {node.stuckReasonKo && (
                              <div className="mt-0.5 truncate text-[10px] text-stone-600">
                                {lang === 'ko' ? node.stuckReasonKo : node.stuckReasonEn}
                              </div>
                            )}
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-rose-700" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-[11px] text-stone-600">
                      {lang === 'ko'
                        ? '아직 감지된 DELAY 노드가 없습니다. 아래 영역 중 하나를 바로 시작해 보세요.'
                        : 'No DELAY nodes yet. Pick any branch below to map your tree.'}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {tree.branches.slice(1).map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              if (b.nodes[0]) onSelectNode(b.nodes[0]);
                              setOpen(false);
                            }}
                            className="rounded-md border border-stone-300 bg-white px-2 py-1 text-[10px] font-semibold text-[#1B365D] hover:border-[#1B365D]"
                          >
                            {b.code} 시작 →
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Hermes Cognitive Memory: Auto-Learned Skills & Cross-Exam Transfer */}
                {memory.distilledSkills.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <strong className="text-[11px] text-emerald-950">
                        {lang === 'ko'
                          ? `에이전트 습득 개인 스킬 (${memory.distilledSkills.length})`
                          : `Auto-Distilled Skills (${memory.distilledSkills.length})`}
                      </strong>
                      {memory.crossExamTransferred && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-900">
                          GRE SYNC
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {memory.distilledSkills.slice(0, 2).map((sk) => (
                        <div key={sk.id} className="text-[10px] leading-snug text-stone-700">
                          <span className="font-semibold text-stone-900">
                            {lang === 'ko' ? sk.name.ko : sk.name.en}
                          </span>{' '}
                          — {lang === 'ko' ? sk.distilledRule.ko : sk.distilledRule.en}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'tutor' && (
              <div className="flex flex-col gap-2.5">
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {messages.length === 0 && (
                    <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3 text-[11px] leading-relaxed text-stone-600">
                      {lang === 'ko'
                        ? '현재 테크트리 기록을 바탕으로 1:1 학습 방향을 답해드립니다. 막히는 유형이나 시간 관리 고민을 질문해 보세요.'
                        : 'Ask me about any bottleneck, timing issue, or study priority based on your current tech-tree.'}
                    </div>
                  )}
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={`rounded-lg px-3 py-2 text-[11px] leading-relaxed ${
                        m.role === 'user'
                          ? 'ml-6 bg-[#1B365D] text-white'
                          : 'mr-4 border border-stone-200 bg-[#FAF9F6] text-stone-800'
                      }`}
                    >
                      {m.text}
                    </div>
                  ))}
                </div>

                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleAskTutor();
                    }}
                    placeholder={
                      lang === 'ko'
                        ? '예: 지금 어떤 영역부터 뚫어야 해?'
                        : 'e.g., Which node should I fix first?'
                    }
                    className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#1B365D] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={asking || !question.trim()}
                    onClick={() => void handleAskTutor()}
                    className="inline-flex items-center justify-center rounded-lg bg-[#1B365D] px-3 py-1.5 text-white hover:bg-[#142947] disabled:opacity-40"
                  >
                    {asking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            )}

            {tab === 'as' && (
              <form onSubmit={handleSubmitAs} className="space-y-2.5">
                <p className="text-[11px] leading-relaxed text-stone-600">
                  {lang === 'ko'
                    ? '문항 오류, 음원 재생 문제, 채점/전사 불편사항을 남겨주시면 기록되어 품질 개선에 즉시 반영됩니다.'
                    : 'Report any question, audio, or grading issue below.'}
                </p>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {(
                    [
                      ['item', lang === 'ko' ? '문항·정답 오류' : 'Item / Key'],
                      ['audio', lang === 'ko' ? '음원 재생 AS' : 'Audio Issue'],
                      ['grading', lang === 'ko' ? '채점·전사 문의' : 'Grading / STT'],
                      ['idea', lang === 'ko' ? '기능 제안' : 'Feature Idea'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAsCategory(id)}
                      className={`rounded-lg border px-2 py-1.5 font-semibold ${
                        asCategory === id
                          ? 'border-[#1B365D] bg-[#EFF4FA] text-[#1B365D]'
                          : 'border-stone-200 bg-white text-stone-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={asNote}
                  onChange={(e) => setAsNote(e.target.value)}
                  placeholder={
                    lang === 'ko'
                      ? '문항 번호나 불편했던 상황을 간단히 적어주세요...'
                      : 'Briefly describe the item or issue...'
                  }
                  className="w-full rounded-lg border border-stone-300 bg-white p-2.5 text-xs focus:border-[#1B365D] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!asNote.trim()}
                  className="w-full rounded-lg bg-[#1B365D] py-2 text-xs font-semibold text-white hover:bg-[#142947] disabled:opacity-40"
                >
                  {lang === 'ko' ? 'AS 접수하기' : 'Submit Report'}
                </button>
                {asSubmittedRef && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-900">
                    {lang === 'ko'
                      ? `✓ 접수 완료 (${asSubmittedRef}) — 검토 목록에 안전하게 기록되었습니다.`
                      : `✓ Logged (${asSubmittedRef}) — thank you for your report.`}
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* Compact Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-full bg-[#1B365D] px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:bg-[#142947]"
        aria-expanded={open}
      >
        <Sparkles className="h-4 w-4 text-emerald-300" />
        <span>{lang === 'ko' ? 'AI 튜터 · AS' : 'AI Tutor · AS'}</span>
        {tree.delayNodes > 0 && (
          <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
            {tree.delayNodes}
          </span>
        )}
      </button>
    </div>
  );
};
