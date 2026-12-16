import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  GitBranch,
} from 'lucide-react';
import type { AttemptRecord, ExamSection } from '../data/examBank';
import type { ExamTrack, Lang } from '../types/bandon';
import type { GrammarMistakeEntry } from '../engines/grammarMistakeLog';
import {
  buildSkillTechTree,
  type NodeStatus,
  type TechTreeNode,
} from '../engines/skillTechTree';

interface SkillTechTreeProps {
  lang: Lang;
  exam: ExamTrack;
  attempts: AttemptRecord[];
  grammarMistakes: GrammarMistakeEntry[];
  onSelectNode: (node: TechTreeNode) => void;
}

const STATUS_BADGE: Record<
  NodeStatus,
  { ko: string; en: string; cls: string; dot: string }
> = {
  pass: {
    ko: 'PASS',
    en: 'PASS',
    cls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    dot: 'bg-emerald-500',
  },
  delay: {
    ko: 'DELAY',
    en: 'DELAY',
    cls: 'bg-rose-100 text-rose-900 border-rose-300',
    dot: 'bg-rose-500',
  },
  progress: {
    ko: '진행 중',
    en: 'IN PROG',
    cls: 'bg-amber-100 text-amber-950 border-amber-300',
    dot: 'bg-amber-500',
  },
  pending: {
    ko: '대기',
    en: 'PENDING',
    cls: 'bg-stone-100 text-stone-600 border-stone-200',
    dot: 'bg-stone-300',
  },
};

export const SkillTechTree: React.FC<SkillTechTreeProps> = ({
  lang,
  exam,
  attempts,
  grammarMistakes,
  onSelectNode,
}) => {
  const tree = useMemo(
    () => buildSkillTechTree(exam, attempts, grammarMistakes),
    [exam, attempts, grammarMistakes]
  );
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [filterDelayOnly, setFilterDelayOnly] = useState(false);

  const isExpanded = (id: string, delayCount: number) =>
    expanded[id] !== undefined ? expanded[id] : delayCount > 0 || tree.passNodes === 0;

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm text-xs">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#1B365D]">
            <GitBranch className="h-3.5 w-3.5" />
            {lang === 'ko'
              ? `${exam.toUpperCase()} 학습 테크트리 · PASS / DELAY 진단`
              : `${exam.toUpperCase()} Skill Tech-Tree · PASS / DELAY`}
          </div>
          <h2 className="mt-1 font-serif text-lg font-bold text-stone-900">
            {lang === 'ko'
              ? '분야별 통과(PASS) · 지연(DELAY) 및 막힘 포인트 트리'
              : 'Branch-by-Branch Mastery & Bottleneck Tree'}
          </h2>
          <p className="mt-0.5 text-xs text-stone-600">
            {lang === 'ko'
              ? '문법·RC·LC·WR·SP 세부 유형별 정답률(%)과 시간 초과 막힘 구간을 컴퓨터 트리 구조로 한눈에 확인하고, DELAY 노드를 클릭해 바로 보완하세요.'
              : 'Inspect Grammar, RC, LC, WR, and SP accuracy (%) and pace bottlenecks in a dependency tree. Click any DELAY node to drill immediately.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 font-mono text-[11px]">
            <span className="font-bold text-emerald-700">PASS {tree.passNodes}</span>
            <span className="text-stone-300">|</span>
            <span className="font-bold text-rose-700">DELAY {tree.delayNodes}</span>
            <span className="text-stone-300">|</span>
            <span className="font-bold text-[#1B365D]">
              {tree.overallPct !== null ? `${tree.overallPct}%` : '—'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFilterDelayOnly((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition ${
              filterDelayOnly
                ? 'border-rose-600 bg-rose-600 text-white'
                : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
            }`}
          >
            {lang === 'ko' ? 'DELAY만 보기' : 'DELAY Only'}
          </button>
        </div>
      </div>

      {/* Top Stuck-Point Alert Strip (#6 Where User Gets Stuck!) */}
      {tree.stuckPoints.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/60 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-rose-950">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              <strong>{lang === 'ko' ? '핵심 막힘 포인트:' : 'Top Bottleneck:'}</strong>{' '}
              {lang === 'ko'
                ? `${tree.stuckPoints[0].labelKo} — ${tree.stuckPoints[0].stuckReasonKo ?? '보완 필요'}`
                : `${tree.stuckPoints[0].labelEn} — ${tree.stuckPoints[0].stuckReasonEn ?? 'Needs focus'}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectNode(tree.stuckPoints[0])}
            className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-800"
          >
            {lang === 'ko' ? '지금 뚫기' : 'Fix Now'}
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Computer Tree View */}
      <div className="mt-4 space-y-2.5 font-sans">
        <div className="inline-flex items-center gap-2 rounded-md bg-[#1B365D] px-3 py-1 font-mono text-[11px] font-bold text-white">
          <span>ROOT:// {exam.toUpperCase()}</span>
          <span className="text-white/70">
            ({tree.passNodes}/{tree.totalNodes} PASS)
          </span>
        </div>

        <div className="ml-3 space-y-2 border-l-2 border-stone-200 pl-4">
          {tree.branches.map((branch) => {
            const visibleNodes = filterDelayOnly
              ? branch.nodes.filter((n) => n.status === 'delay')
              : branch.nodes;
            if (filterDelayOnly && visibleNodes.length === 0) return null;
            const open = isExpanded(branch.id, branch.delayCount);
            const bMeta = STATUS_BADGE[branch.status];

            return (
              <div key={branch.id} className="rounded-lg border border-stone-200 bg-[#FAF9F6]/70">
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => ({ ...prev, [branch.id]: !open }))}
                  className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-stone-100/60"
                >
                  <div className="flex items-center gap-2">
                    {open ? (
                      <ChevronDown className="h-3.5 w-3.5 text-stone-500" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-stone-500" />
                    )}
                    <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {branch.code}
                    </span>
                    <strong className="text-stone-900">
                      {lang === 'ko' ? branch.labelKo : branch.labelEn}
                    </strong>
                    <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${bMeta.cls}`}>
                      {lang === 'ko' ? bMeta.ko : bMeta.en}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-stone-200 sm:block">
                      <div
                        className={`h-full rounded-full ${bMeta.dot}`}
                        style={{ width: `${branch.pct ?? 0}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono font-bold text-stone-800">
                      {branch.pct !== null ? `${branch.pct}%` : '—'}
                    </span>
                  </div>
                </button>

                {open && (
                  <div className="border-t border-stone-200/80 px-3.5 py-2.5">
                    <div className="ml-2 space-y-1.5 border-l border-dashed border-stone-300 pl-3.5">
                      {visibleNodes.map((node, i) => {
                        const nMeta = STATUS_BADGE[node.status];
                        const isLast = i === visibleNodes.length - 1;
                        return (
                          <div
                            key={node.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200/90 bg-white px-3 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-stone-400">
                                  {isLast ? '└─' : '├─'}
                                </span>
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${nMeta.dot}`}
                                />
                                <span className="font-semibold text-stone-900">
                                  {lang === 'ko' ? node.labelKo : node.labelEn}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${nMeta.cls}`}
                                >
                                  {lang === 'ko' ? nMeta.ko : nMeta.en}
                                </span>
                                {node.isPaceStuck && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                                    <Clock className="h-2.5 w-2.5" />
                                    {node.avgSec}s / {node.paceLimitSec}s
                                  </span>
                                )}
                              </div>
                              {(node.stuckReasonKo || node.total > 0) && (
                                <div className="ml-6 mt-0.5 text-[11px] text-stone-500">
                                  {node.stuckReasonKo
                                    ? lang === 'ko'
                                      ? node.stuckReasonKo
                                      : node.stuckReasonEn
                                    : node.status === 'pass'
                                      ? lang === 'ko'
                                        ? `안정 통과 (${node.correct}/${node.total}${node.avgSec ? ` · 평균 ${node.avgSec}초` : ''})`
                                        : `Passed (${node.correct}/${node.total})`
                                      : `${node.correct}/${node.total}`}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5">
                              <span className="w-10 text-right font-mono font-bold text-stone-800">
                                {node.pct !== null ? `${node.pct}%` : '—'}
                              </span>
                              {node.status === 'pass' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  OK
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onSelectNode(node)}
                                  className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold text-[#1B365D] hover:border-[#1B365D] hover:bg-[#EFF4FA]"
                                >
                                  {node.status === 'delay'
                                    ? lang === 'ko'
                                      ? '보완'
                                      : 'Fix'
                                    : lang === 'ko'
                                      ? '풀기'
                                      : 'Start'}
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
