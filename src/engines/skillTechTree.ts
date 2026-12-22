/**
 * Computer-Tree Skill Mastery Engine (Pass / Delay / Progress / Pending + % + Stuck-Point Detection)
 * Covers Grammar · RC · LC · WR · SP (and GRE VR · QR · AWA) across all 3 exams.
 */
import type { AttemptRecord, ExamSection } from '../data/examBank';
import type { ExamTrack, HermesMemoryState, Lang } from '../types/bandon';
import type { GrammarMistakeEntry } from './grammarMistakeLog';
import type { GrammarCategoryId } from '../data/grammarBank';

export type NodeStatus = 'pass' | 'delay' | 'progress' | 'pending';

export interface TechTreeNode {
  id: string;
  labelKo: string;
  labelEn: string;
  section: ExamSection | 'grammar';
  targetTask?: string;
  grammarCategory?: GrammarCategoryId;
  status: NodeStatus;
  pct: number | null;
  correct: number;
  total: number;
  avgSec: number | null;
  paceLimitSec: number | null;
  isPaceStuck: boolean;
  mistakeCount: number;
  stuckReasonKo?: string;
  stuckReasonEn?: string;
}

export interface TechTreeBranch {
  id: string;
  code: string;
  labelKo: string;
  labelEn: string;
  section: ExamSection | 'grammar';
  status: NodeStatus;
  pct: number | null;
  passCount: number;
  delayCount: number;
  nodes: TechTreeNode[];
}

export interface SkillTechTreeSummary {
  exam: ExamTrack;
  overallPct: number | null;
  passNodes: number;
  delayNodes: number;
  totalNodes: number;
  branches: TechTreeBranch[];
  priorityDelays: TechTreeNode[];
  stuckPoints: TechTreeNode[];
}

export interface DailyMissionStep {
  id: string;
  labelKo: string;
  labelEn: string;
  current: number;
  target: number;
  done: boolean;
  actionTab: 'practice' | 'prescription';
}

interface NodeBlueprint {
  id: string;
  labelKo: string;
  labelEn: string;
  section: ExamSection | 'grammar';
  targetTask?: string;
  grammarCategories?: GrammarCategoryId[];
  matchRegex?: RegExp;
  defaultPaceSec?: number;
}

interface BranchBlueprint {
  id: string;
  code: string;
  labelKo: string;
  labelEn: string;
  section: ExamSection | 'grammar';
  nodes: NodeBlueprint[];
}

const GRAMMAR_BRANCH: BranchBlueprint = {
  id: 'branch_grammar',
  code: 'GR',
  labelKo: '핵심 문법 (Grammar)',
  labelEn: 'Core Grammar',
  section: 'grammar',
  nodes: [
    {
      id: 'gr_agree_tense',
      labelKo: '수일치 · 시제',
      labelEn: 'Agreement & Tense',
      section: 'grammar',
      grammarCategories: ['agreement', 'tense'],
    },
    {
      id: 'gr_article_rel',
      labelKo: '관사 · 관계사',
      labelEn: 'Articles & Relative Clauses',
      section: 'grammar',
      grammarCategories: ['articles', 'relative'],
    },
    {
      id: 'gr_participle_inv',
      labelKo: '분사구문 · 도치',
      labelEn: 'Participles & Inversion',
      section: 'grammar',
      grammarCategories: ['participle', 'inversion'],
    },
    {
      id: 'gr_conj_par',
      labelKo: '양보·대조 · 병렬·가정',
      labelEn: 'Concession, Parallelism & Subjunctive',
      section: 'grammar',
      grammarCategories: ['conjunction', 'parallelism', 'subjunctive', 'comparison'],
    },
  ],
};

const EXAM_BRANCHES: Record<ExamTrack, BranchBlueprint[]> = {
  toefl2026: [
    GRAMMAR_BRANCH,
    {
      id: 'branch_rc',
      code: 'RC',
      labelKo: 'Reading (독해)',
      labelEn: 'Reading',
      section: 'reading',
      nodes: [
        {
          id: 'toefl_rc_words',
          labelKo: 'Complete the Words (어휘 빈칸)',
          labelEn: 'Complete the Words',
          section: 'reading',
          targetTask: 'Complete the Words',
          matchRegex: /complete the words|gap|vocab|어휘/i,
          defaultPaceSec: 30,
        },
        {
          id: 'toefl_rc_daily',
          labelKo: 'Read in Daily Life (실생활 독해)',
          labelEn: 'Read in Daily Life',
          section: 'reading',
          targetTask: 'Read in Daily Life',
          matchRegex: /daily life|notice|email|실생활/i,
          defaultPaceSec: 55,
        },
        {
          id: 'toefl_rc_acad',
          labelKo: 'Read an Academic Passage (학술 독해)',
          labelEn: 'Read an Academic Passage',
          section: 'reading',
          targetTask: 'Read an Academic Passage',
          matchRegex: /academic|inference|detail|contrast|독해/i,
          defaultPaceSec: 75,
        },
      ],
    },
    {
      id: 'branch_lc',
      code: 'LC',
      labelKo: 'Listening (청해)',
      labelEn: 'Listening',
      section: 'listening',
      nodes: [
        {
          id: 'toefl_lc_resp',
          labelKo: 'Choose a Response (즉답 청해)',
          labelEn: 'Listen and Choose a Response',
          section: 'listening',
          targetTask: 'Listen and Choose a Response',
          matchRegex: /choose a response|reply|즉답/i,
          defaultPaceSec: 25,
        },
        {
          id: 'toefl_lc_conv',
          labelKo: 'Conversation & Announcement (캠퍼스)',
          labelEn: 'Conversation & Announcement',
          section: 'listening',
          targetTask: 'Listen to a Conversation',
          matchRegex: /conversation|announcement|campus|캠퍼스/i,
          defaultPaceSec: 55,
        },
        {
          id: 'toefl_lc_talk',
          labelKo: 'Academic Talk (강의 청해)',
          labelEn: 'Listen to an Academic Talk',
          section: 'listening',
          targetTask: 'Listen to an Academic Talk',
          matchRegex: /academic talk|lecture|강의/i,
          defaultPaceSec: 65,
        },
      ],
    },
    {
      id: 'branch_wr',
      code: 'WR',
      labelKo: 'Writing (쓰기)',
      labelEn: 'Writing',
      section: 'writing',
      nodes: [
        {
          id: 'toefl_wr_build',
          labelKo: 'Build a Sentence (문장 조립)',
          labelEn: 'Build a Sentence',
          section: 'writing',
          targetTask: 'Build a Sentence',
          matchRegex: /build a sentence|order|조립/i,
          defaultPaceSec: 40,
        },
        {
          id: 'toefl_wr_email',
          labelKo: 'Write an Email (이메일)',
          labelEn: 'Write an Email',
          section: 'writing',
          targetTask: 'Write an Email',
          matchRegex: /email|이메일/i,
          defaultPaceSec: 420,
        },
        {
          id: 'toefl_wr_disc',
          labelKo: 'Academic Discussion (학술 토론)',
          labelEn: 'Write for an Academic Discussion',
          section: 'writing',
          targetTask: 'Write for an Academic Discussion',
          matchRegex: /discussion|토론|essay/i,
          defaultPaceSec: 600,
        },
      ],
    },
    {
      id: 'branch_sp',
      code: 'SP',
      labelKo: 'Speaking (말하기)',
      labelEn: 'Speaking',
      section: 'speaking',
      nodes: [
        {
          id: 'toefl_sp_repeat',
          labelKo: 'Listen and Repeat (따라 말하기)',
          labelEn: 'Listen and Repeat',
          section: 'speaking',
          targetTask: 'Listen and Repeat',
          matchRegex: /repeat|shadow|따라/i,
          defaultPaceSec: 20,
        },
        {
          id: 'toefl_sp_interview',
          labelKo: 'Take an Interview (가상 인터뷰)',
          labelEn: 'Take an Interview',
          section: 'speaking',
          targetTask: 'Take an Interview',
          matchRegex: /interview|인터뷰/i,
          defaultPaceSec: 45,
        },
      ],
    },
  ],
  ielts: [
    GRAMMAR_BRANCH,
    {
      id: 'branch_ielts_rc',
      code: 'RC',
      labelKo: 'Reading (독해)',
      labelEn: 'Reading',
      section: 'reading',
      nodes: [
        { id: 'ielts_rc_tfng', labelKo: 'TFNG · 사실 일치', labelEn: 'True/False/Not Given', section: 'reading', matchRegex: /tfng|true|false|fact/i, defaultPaceSec: 75 },
        { id: 'ielts_rc_match', labelKo: '제목·세부 매칭 · 추론', labelEn: 'Matching & Inference', section: 'reading', matchRegex: /match|heading|infer|detail|summary/i, defaultPaceSec: 80 },
      ],
    },
    {
      id: 'branch_ielts_lc',
      code: 'LC',
      labelKo: 'Listening (청해)',
      labelEn: 'Listening',
      section: 'listening',
      nodes: [
        { id: 'ielts_lc_detail', labelKo: '지도·표·세부 함정', labelEn: 'Map & Detail Traps', section: 'listening', matchRegex: /map|form|detail|distract/i, defaultPaceSec: 60 },
        { id: 'ielts_lc_acad', labelKo: '학술 강의 · 전환어', labelEn: 'Academic Lecture', section: 'listening', matchRegex: /lecture|signpost|acad/i, defaultPaceSec: 70 },
      ],
    },
    {
      id: 'branch_ielts_wr',
      code: 'WR',
      labelKo: 'Writing (쓰기)',
      labelEn: 'Writing',
      section: 'writing',
      nodes: [
        { id: 'ielts_wr_t1', labelKo: 'Task 1 데이터·도표 요약', labelEn: 'Task 1 Visual Overview', section: 'writing', matchRegex: /task\s*1|chart|graph|overview/i, defaultPaceSec: 1200 },
        { id: 'ielts_wr_t2', labelKo: 'Task 2 논증·양보 에세이', labelEn: 'Task 2 Essay', section: 'writing', matchRegex: /task\s*2|essay|argument|concession/i, defaultPaceSec: 2400 },
      ],
    },
    {
      id: 'branch_ielts_sp',
      code: 'SP',
      labelKo: 'Speaking (말하기)',
      labelEn: 'Speaking',
      section: 'speaking',
      nodes: [
        { id: 'ielts_sp_fluency', labelKo: 'Part 2/3 유창성 · 논리 확장', labelEn: 'Part 2/3 Fluency & Extension', section: 'speaking', matchRegex: /part|speak|fluency|interview/i, defaultPaceSec: 60 },
      ],
    },
  ],
  gre: [
    GRAMMAR_BRANCH,
    {
      id: 'branch_gre_vr',
      code: 'VR',
      labelKo: 'Verbal Reasoning',
      labelEn: 'Verbal Reasoning',
      section: 'verbal',
      nodes: [
        { id: 'gre_vr_tc', labelKo: 'Text Completion · SE', labelEn: 'Text Completion & SE', section: 'verbal', matchRegex: /tc|se|blank|contrast|vocab/i, defaultPaceSec: 75 },
        { id: 'gre_vr_rc', labelKo: 'Reading & Logic Inference', labelEn: 'Reading & Logic', section: 'verbal', matchRegex: /rc|passage|infer|logic|argument/i, defaultPaceSec: 95 },
      ],
    },
    {
      id: 'branch_gre_qr',
      code: 'QR',
      labelKo: 'Quantitative Reasoning',
      labelEn: 'Quantitative Reasoning',
      section: 'quant',
      nodes: [
        { id: 'gre_qr_qc', labelKo: 'Quantitative Comparison', labelEn: 'Quant Comparison', section: 'quant', matchRegex: /qc|compar|bound|inequal/i, defaultPaceSec: 90 },
        { id: 'gre_qr_ps', labelKo: 'Data & Problem Solving', labelEn: 'Problem Solving', section: 'quant', matchRegex: /data|prob|algebra|rate|percent/i, defaultPaceSec: 105 },
      ],
    },
    {
      id: 'branch_gre_awa',
      code: 'AWA',
      labelKo: 'Analytical Writing',
      labelEn: 'Analytical Writing',
      section: 'awa',
      nodes: [
        { id: 'gre_awa_issue', labelKo: 'Issue Essay · 반론 검증', labelEn: 'Issue Essay', section: 'awa', matchRegex: /awa|issue|essay/i, defaultPaceSec: 1800 },
      ],
    },
  ],
};

export function buildSkillTechTree(
  exam: ExamTrack,
  attempts: AttemptRecord[],
  grammarMistakes: GrammarMistakeEntry[]
): SkillTechTreeSummary {
  const examAttempts = attempts.filter((a) => a.exam === exam && a.toefl?.result !== 'media-error');
  const examMistakes = grammarMistakes.filter((m) => m.exam === exam);
  const blueprints = EXAM_BRANCHES[exam] ?? EXAM_BRANCHES.toefl2026;

  const branches: TechTreeBranch[] = blueprints.map((bp) => {
    const nodes: TechTreeNode[] = bp.nodes.map((nb) => {
      if (nb.section === 'grammar') {
        const cats = nb.grammarCategories ?? [];
        const matchedMistakes = examMistakes.filter((m) => cats.includes(m.category));
        const mistakeCount = matchedMistakes.length;
        const status: NodeStatus = mistakeCount >= 1 ? 'delay' : 'pending';
        const pct = mistakeCount >= 1 ? Math.max(20, 80 - mistakeCount * 20) : null;
        return {
          id: nb.id,
          labelKo: nb.labelKo,
          labelEn: nb.labelEn,
          section: 'grammar',
          grammarCategory: cats[0],
          status,
          pct,
          correct: 0,
          total: mistakeCount,
          avgSec: null,
          paceLimitSec: null,
          isPaceStuck: false,
          mistakeCount,
          stuckReasonKo: mistakeCount > 0 ? `실제 답안 문법 실수 ${mistakeCount}건 누적` : undefined,
          stuckReasonEn: mistakeCount > 0 ? `${mistakeCount} logged grammar error(s)` : undefined,
        };
      }

      const sectionRows = examAttempts.filter((a) => a.section === nb.section);
      const matched = sectionRows.filter((a) => {
        if (nb.targetTask && a.taskId === nb.targetTask) return true;
        const hay = `${a.taskId ?? ''} ${a.patternTag ?? ''} ${a.patternLabel?.en ?? ''} ${a.patternLabel?.ko ?? ''}`;
        return nb.matchRegex ? nb.matchRegex.test(hay) : false;
      });
      // If a section has attempts that didn't match a specific sub-regex, attribute them to the last node in that branch
      const isLastNode = bp.nodes[bp.nodes.length - 1].id === nb.id;
      const rows =
        matched.length > 0
          ? matched
          : isLastNode
            ? sectionRows.filter(
                (a) =>
                  !bp.nodes.slice(0, -1).some((prev) => {
                    if (prev.targetTask && a.taskId === prev.targetTask) return true;
                    const hay = `${a.taskId ?? ''} ${a.patternTag ?? ''} ${a.patternLabel?.en ?? ''}`;
                    return prev.matchRegex ? prev.matchRegex.test(hay) : false;
                  })
              )
            : [];

      const scoredRows = rows.filter((r) => r.toefl?.result !== 'ungraded');
      const ungradedRows = rows.filter((r) => r.toefl?.result === 'ungraded');
      const total = scoredRows.length;
      const correct = scoredRows.filter((r) => r.correct).length;
      const pct = total > 0 ? Math.round((correct / total) * 100) : null;

      const avgSec =
        rows.length > 0
          ? Math.round(rows.reduce((sum, r) => sum + Math.max(1, r.elapsedSec || 0), 0) / rows.length)
          : null;
      const paceLimitSec =
        rows.length > 0
          ? Math.round(rows.reduce((sum, r) => sum + (r.paceLimitSec || nb.defaultPaceSec || 60), 0) / rows.length)
          : (nb.defaultPaceSec ?? 60);
      const isPaceStuck = avgSec !== null && paceLimitSec > 0 && avgSec > paceLimitSec * 1.15;

      const skillMistakes =
        nb.section === 'writing' || nb.section === 'speaking' || nb.section === 'awa'
          ? examMistakes.filter((m) => m.skill === (nb.section === 'speaking' ? 'speaking' : 'writing')).length
          : 0;
      const ungradedErrors = ungradedRows.reduce((n, r) => n + (r.toefl?.correctionKeys?.length ?? 0), 0);
      const totalMistakes = skillMistakes + ungradedErrors;

      let status: NodeStatus = 'pending';
      let stuckReasonKo: string | undefined;
      let stuckReasonEn: string | undefined;

      if (pct !== null) {
        if (pct < 65 || isPaceStuck) {
          status = 'delay';
          if (pct < 65 && isPaceStuck) {
            stuckReasonKo = `정답률 ${pct}% · 시간 초과 (${avgSec}초 / 기준 ${paceLimitSec}초)`;
            stuckReasonEn = `${pct}% accuracy · overtime (${avgSec}s / ${paceLimitSec}s)`;
          } else if (isPaceStuck) {
            stuckReasonKo = `시간 막힘 포인트 (평균 ${avgSec}초 / 기준 ${paceLimitSec}초)`;
            stuckReasonEn = `Pace bottleneck (avg ${avgSec}s / limit ${paceLimitSec}s)`;
          } else {
            stuckReasonKo = `정답률 ${pct}% (${correct}/${total}) — 개념·근거 재확인 필요`;
            stuckReasonEn = `${pct}% accuracy (${correct}/${total}) — review evidence`;
          }
        } else if (pct >= 80) {
          status = 'pass';
        } else {
          status = 'progress';
        }
      } else if (ungradedRows.length > 0) {
        if (totalMistakes > 0 || isPaceStuck) {
          status = 'delay';
          stuckReasonKo =
            totalMistakes > 0
              ? `서술·말하기 보완 포인트 ${totalMistakes}건 감지`
              : `시간 막힘 (평균 ${avgSec}초 / 기준 ${paceLimitSec}초)`;
          stuckReasonEn =
            totalMistakes > 0
              ? `${totalMistakes} revision point(s) observed`
              : `Pace bottleneck (${avgSec}s / ${paceLimitSec}s)`;
        } else {
          status = 'progress';
        }
      }

      return {
        id: nb.id,
        labelKo: nb.labelKo,
        labelEn: nb.labelEn,
        section: nb.section,
        targetTask: nb.targetTask,
        status,
        pct: pct ?? (ungradedRows.length > 0 ? (totalMistakes > 0 ? 55 : 75) : null),
        correct,
        total: total || ungradedRows.length,
        avgSec,
        paceLimitSec,
        isPaceStuck,
        mistakeCount: totalMistakes,
        stuckReasonKo,
        stuckReasonEn,
      };
    });

    const measuredNodes = nodes.filter((n) => n.pct !== null);
    const branchPct =
      measuredNodes.length > 0
        ? Math.round(measuredNodes.reduce((s, n) => s + (n.pct ?? 0), 0) / measuredNodes.length)
        : null;
    const passCount = nodes.filter((n) => n.status === 'pass').length;
    const delayCount = nodes.filter((n) => n.status === 'delay').length;
    const status: NodeStatus =
      delayCount > 0
        ? 'delay'
        : measuredNodes.length === 0
          ? 'pending'
          : passCount === nodes.length
            ? 'pass'
            : 'progress';

    return {
      id: bp.id,
      code: bp.code,
      labelKo: bp.labelKo,
      labelEn: bp.labelEn,
      section: bp.section,
      status,
      pct: branchPct,
      passCount,
      delayCount,
      nodes,
    };
  });

  const allNodes = branches.flatMap((b) => b.nodes);
  const evaluated = allNodes.filter((n) => n.pct !== null);
  const overallPct =
    evaluated.length > 0
      ? Math.round(evaluated.reduce((s, n) => s + (n.pct ?? 0), 0) / evaluated.length)
      : null;

  const priorityDelays = allNodes
    .filter((n) => n.status === 'delay')
    .sort((a, b) => (a.pct ?? 50) - (b.pct ?? 50) || b.mistakeCount - a.mistakeCount);

  const stuckPoints = allNodes
    .filter((n) => n.isPaceStuck || n.status === 'delay')
    .sort((a, b) => Number(b.isPaceStuck) - Number(a.isPaceStuck) || (a.pct ?? 50) - (b.pct ?? 50));

  return {
    exam,
    overallPct,
    passNodes: allNodes.filter((n) => n.status === 'pass').length,
    delayNodes: priorityDelays.length,
    totalNodes: allNodes.length,
    branches,
    priorityDelays,
    stuckPoints,
  };
}

export function buildDailyMissions(
  exam: ExamTrack,
  attempts: AttemptRecord[],
  memory: HermesMemoryState,
  lang: Lang
): DailyMissionStep[] {
  void lang;
  const today = new Date().toISOString().slice(0, 10);
  const isToday = (ts: string) => ts.startsWith(today) || /^\d{2}:\d{2}:\d{2}$/.test(ts);
  const todayAttempts = attempts.filter((a) => a.exam === exam && isToday(a.timestamp));
  const todayWrSp = todayAttempts.filter(
    (a) => a.section === 'writing' || a.section === 'speaking' || a.section === 'awa'
  );
  const reviewedVocab = memory.fsrsDeck.filter((c) => c.lastReviewedDate === today).length;

  return [
    {
      id: 'daily_items',
      labelKo: '오늘 실전/약점 3문항 풀기',
      labelEn: 'Complete 3 practice items today',
      current: Math.min(3, todayAttempts.length),
      target: 3,
      done: todayAttempts.length >= 3,
      actionTab: 'practice',
    },
    {
      id: 'daily_wr_sp',
      labelKo: 'WR · SP 또는 문법 1회 교정',
      labelEn: 'Submit 1 WR/SP or grammar drill',
      current: Math.min(1, todayWrSp.length),
      target: 1,
      done: todayWrSp.length >= 1,
      actionTab: 'practice',
    },
    {
      id: 'daily_vocab',
      labelKo: 'FSRS 약점 어휘 3단어 복습',
      labelEn: 'Review 3 FSRS weak words',
      current: Math.min(3, reviewedVocab),
      target: 3,
      done: reviewedVocab >= 3,
      actionTab: 'prescription',
    },
  ];
}
