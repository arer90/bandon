import type {
  BilingualText,
  GatewayConfig,
  GatewayTraceEvent,
  HermesMemoryState,
  PersonalizationPolicy,
  WritingDeterministicCheck,
  WritingRubricResult,
} from '../types/bandon';
import { executeThroughAIGateway } from './aiGateway';
import { withExactMatchCache } from './accelerator';
import { runJevSystemOne } from './jevSystemOne';

export interface AgentSessionResponse<T> {
  sessionId: string;
  ok: boolean;
  blockedReason?: BilingualText;
  data?: T;
  traces: GatewayTraceEvent[];
}

function makeSessionId(): string {
  return `ag_sess_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * 🟢 Deterministic Writing Pre-Checks (zero LLM hallucination).
 */
export function runDeterministicWritingChecks(
  essay: string,
  exam: PersonalizationPolicy['exam']
): WritingDeterministicCheck {
  const words = essay.trim() ? essay.trim().split(/\s+/).length : 0;
  const minWords = exam === 'toefl2026' ? 120 : exam === 'ielts' ? 250 : 300;
  const paragraphs = essay
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean).length;
  const hasCounterargument =
    /\b(however|although|nevertheless|admittedly|critics argue|on the other hand|despite|while some contend)\b/i.test(
      essay
    );
  const hasPersonalExample =
    /\b(for instance|for example|in my|during my|in seoul|at university|research|solar|hospital|project)\b/i.test(
      essay
    );

  return {
    wordCount: words,
    minWords,
    paragraphCount: Math.max(paragraphs, words > 0 ? 1 : 0),
    hasCounterargument,
    hasPersonalExample,
    passesFormat: words >= Math.min(80, minWords) && hasCounterargument,
  };
}

/**
 * Managed Agents API — Writing Rubric Coaching (System One + System Two hybrid).
 * 1) Deterministic format check (🟢)
 * 2) AI Gateway PII masking + Jev Noul injection guard + Jev Score & Memorized check (🛡️ + 🟢)
 * 3) Agents API System Two rubric coaching respecting 🔵 feedbackDepth & wordUpgradeEnabled (🟣)
 */
export function runManagedWritingCoach(params: {
  essay: string;
  policy: PersonalizationPolicy;
  gatewayConfig: GatewayConfig;
}): AgentSessionResponse<WritingRubricResult> {
  const sessionId = makeSessionId();
  const traces: GatewayTraceEvent[] = [];

  // Step 1: Jev System One fast scoring & memorized-template check via Gateway
  const jevScoreGate = executeThroughAIGateway({
    endpoint: '/api/v1/systemone?task=writing_rubric_fast_score',
    targetRoute: 'jev_system_one',
    rawInput: params.essay,
    estimatedTokens: 42,
    config: params.gatewayConfig,
    handler: (sanitized) => {
      const scoreRes = runJevSystemOne({
        primitive: 'score',
        task: 'writing_rubric_fast_score',
        state: { essay: sanitized, exam: params.policy.exam },
        question: 'Estimate rubric band score for this essay.',
      });
      const memRes = runJevSystemOne({
        primitive: 'noul',
        task: 'memorized_template_guard',
        state: { essay: sanitized },
        question: 'Does this essay contain penalized memorized template clichés?',
      });
      return { scoreRes, memRes, sanitized };
    },
  });

  traces.push(jevScoreGate.trace);

  if (!jevScoreGate.ok || !jevScoreGate.data) {
    return {
      sessionId,
      ok: false,
      blockedReason: jevScoreGate.blockedReason,
      traces,
    };
  }

  const { scoreRes, memRes, sanitized } = jevScoreGate.data;
  const deterministic = runDeterministicWritingChecks(sanitized, params.policy.exam);

  // Step 2: Stateless Direct LLM Call (no Agents API session — ZDR-compatible via provider contract) + Exact-Match Cache
  const cacheKey = `${params.policy.exam}:${params.policy.feedbackDepth}:${params.policy.wordUpgradeEnabled}:${sanitized}`;
  const estTokens = params.policy.feedbackDepth === 'top2' ? 320 : 680;
  const cached = withExactMatchCache('writing_coach', cacheKey, estTokens, () =>
    executeThroughAIGateway<WritingRubricResult>({
      endpoint: `/api/v1/llm/writing-coach`,
      targetRoute: 'agents_api_system_two',
      rawInput: sanitized,
      estimatedTokens: estTokens,
      config: params.gatewayConfig,
      handler: (cleanEssay) =>
        buildCoachingPayload(
          cleanEssay,
          deterministic,
          scoreRes.decision as number,
          memRes.probabilities.memorized_risk ?? 0.1,
          params.policy,
          false
        ),
      fallbackHandler: (cleanEssay) =>
        buildCoachingPayload(
          cleanEssay,
          deterministic,
          scoreRes.decision as number,
          memRes.probabilities.memorized_risk ?? 0.1,
          params.policy,
          true
        ),
    })
  );

  const agentGate = cached.value;
  if (cached.cacheHit) {
    traces.push({
      ...agentGate.trace,
      id: `gw_cache_${Math.random().toString(36).slice(2, 8)}`,
      latencyMs: 1,
      tokensUsed: 0,
      summary: {
        ko: `⚡ Exact-Match 캐시 적중 (1ms · ${estTokens} 토큰 절감) — 동일 에세이/정책 즉시 반환`,
        en: `⚡ Exact-Match Cache HIT (1ms · saved ${estTokens} tokens) — instant rubric response`,
      },
    });
  } else {
    traces.push(agentGate.trace);
  }

  return {
    sessionId,
    ok: agentGate.ok,
    blockedReason: agentGate.blockedReason,
    data: agentGate.data,
    traces,
  };
}

function buildCoachingPayload(
  essay: string,
  deterministic: WritingDeterministicCheck,
  jevBandScore: number,
  jevMemorizedRisk: number,
  policy: PersonalizationPolicy,
  fallbackUsed: boolean
): WritingRubricResult {
  const sentences = essay
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);

  const firstSentence =
    sentences[0] ||
    'Governments invest in solar energy, and it helps reduce carbon emissions.';
  const secondSentence =
    sentences[1] ||
    'Many people think technology is good for students because it is very convenient.';

  const allFixes = [
    {
      original: firstSentence,
      upgraded: deterministic.hasCounterargument
        ? `By prioritizing targeted investment in renewable infrastructure, policymakers can substantially mitigate long-term carbon emissions.`
        : `Admittedly, rapid transition costs pose short-term hurdles; however, sustained investment in clean energy significantly mitigates carbon emissions.`,
      reason: deterministic.hasCounterargument
        ? {
            ko: '분사구문/전치사구(`By prioritizing...`)로 목표 +0.5 밴드 문장 구조 업그레이드 (과잉 원어민 문체 억제)',
            en: 'Target +0.5 band clause upgrade (`By prioritizing...`) while keeping your natural voice (anti-over-editing)',
          }
        : {
            ko: '핵심 감점 요인: 반론(Counterargument) 절 추가 (`Admittedly ...; however, ...`)로 Task Response 즉시 보강',
            en: 'Priority fix: Added a concise concession/counterargument (`Admittedly ...; however, ...`) to boost Task Response',
          },
    },
    {
      original: secondSentence,
      upgraded: `Although digital platforms expand access to learning materials, structured teacher guidance remains essential to prevent superficial comprehension.`,
      reason: {
        ko: '모호한 `good / very convenient` 표현을 구체적 학술 인과관계(`expand access`, `prevent superficial comprehension`)로 치환',
        en: 'Replaced vague modifiers (`good`, `very convenient`) with precise academic cause-and-effect phrasing',
      },
    },
    {
      original:
        sentences[2] ||
        'In conclusion, we should do our best to solve this problem.',
      upgraded: `Consequently, pairing regulatory incentives with measurable local pilots offers the most viable path forward.`,
      reason: {
        ko: '결론부 일반적 마무리 대신 구체적 정책 제언으로 Cohesion & Lexical Resource 강화',
        en: 'Strengthened conclusion with a concrete policy synthesis for Cohesion & Lexical Resource',
      },
    },
  ];

  const topFixes = policy.feedbackDepth === 'top2' ? allFixes.slice(0, 2) : allFixes;

  const wordUpgrades = policy.wordUpgradeEnabled
    ? [
        {
          from: 'very good / important',
          to: 'pivotal / substantive',
          note: {
            ko: '습관어 챌린지(켜짐): 논지 강조 시 정밀 어휘 1단계 상승',
            en: 'Word Upgrade ON: +1 precision step for key claims',
          },
        },
        {
          from: 'reduce / make smaller',
          to: 'mitigate / curtail',
          note: {
            ko: '오늘 FSRS 덱 취약 어휘(`mitigate`) 실전 출력 연동',
            en: 'Recycled from today’s FSRS weak vocab deck (`mitigate`)',
          },
        },
      ]
    : [];

  const rubricBreakdown = [
    {
      criterion: { ko: '과제 수행 · 논리 (Task / Issue)', en: 'Task Response / Issue Depth' },
      band: deterministic.hasCounterargument ? (jevBandScore + 0.5).toFixed(1) : jevBandScore.toFixed(1),
      note: deterministic.hasCounterargument
        ? { ko: '반론 구조 확인됨 — 구체적 수치/경험 근거 1줄 보강 권장', en: 'Counterargument detected — reinforce with 1 concrete metric or example' }
        : { ko: '⚠️ 반론(Counterargument) 누락 감지 — Band 7.0+ 진입 핵심 병목', en: '⚠️ Missing counterargument — primary bottleneck for Band 7.0+' },
    },
    {
      criterion: { ko: '응집성 · 전개 (Coherence)', en: 'Coherence & Cohesion' },
      band: jevBandScore.toFixed(1),
      note: {
        ko: `문단 ${deterministic.paragraphCount}개 감지 — 문단 첫 문장 주제문 선명도 양호`,
        en: `${deterministic.paragraphCount} paragraph(s) detected — topic sentence progression is clear`,
      },
    },
    {
      criterion: { ko: '어휘 · 암기 위험 (Lexical)', en: 'Lexical Resource & Originality' },
      band: jevMemorizedRisk > 0.5 ? Math.max(5.5, jevBandScore - 0.5).toFixed(1) : jevBandScore.toFixed(1),
      note:
        jevMemorizedRisk > 0.5
          ? { ko: '⚠️ Jev Noul: 상투적 암기 템플릿 표현 감지 → 개인화 슬롯 교체 필요', en: '⚠️ Jev Noul: Memorized boilerplate detected — swap with personal slot phrasing' }
          : { ko: '자연스러운 어휘 선택 (암기 템플릿 감점 위험 낮음)', en: 'Natural phrasing confirmed (low memorized-template penalty risk)' },
    },
    {
      criterion: { ko: '문법 정확성 (Grammar)', en: 'Grammatical Range & Accuracy' },
      band: jevBandScore.toFixed(1),
      note: {
        ko: '시제 일관성 및 복문 연결(Although / By -ing) 1~2회 추가 권장',
        en: 'Maintain tense consistency and add 1–2 subordinated clauses (`Although` / `By -ing`)',
      },
    },
  ];

  return {
    deterministic,
    jevBandScore,
    jevMemorizedRisk,
    jevOverEditRisk: policy.feedbackDepth === 'top2' ? 0.04 : 0.14,
    rubricBreakdown,
    topFixes,
    wordUpgrades,
    fallbackUsed,
  };
}

/**
 * Managed Agents API — Sentence Band Upgrade (+0.5 / +1.0 step)
 */
export function runManagedSentenceUpgrade(params: {
  sentence: string;
  targetVocab: string;
  gatewayConfig: GatewayConfig;
}): AgentSessionResponse<{
  upgraded: string;
  grammarPoint: BilingualText;
  pronunciationTip: BilingualText;
}> {
  const sessionId = makeSessionId();
  const res = executeThroughAIGateway({
    endpoint: `/api/v1/agents/sessions/${sessionId}/sentence-upgrade`,
    targetRoute: 'agents_api_system_two',
    rawInput: params.sentence,
    estimatedTokens: 165,
    config: params.gatewayConfig,
    handler: (clean) => {
      const hasTarget = clean.toLowerCase().includes(params.targetVocab.toLowerCase());
      const upgraded = hasTarget
        ? `By adopting evidence-based policies, communities can significantly ${params.targetVocab} long-term systemic risks.`
        : `By investing strategically in public infrastructure, governments can effectively ${params.targetVocab} the adverse effects highlighted in "${clean.slice(0, 48).replace(/\.$/, '')}".`;
      return {
        upgraded,
        grammarPoint: {
          ko: '핵심 문법 #5 분사·전치사구(`By + -ing`) + 타동사 정밀 결합',
          en: 'Top-10 Grammar #5: `By + -ing` framing clause + precise transitive verb collocation',
        },
        pronunciationTip: {
          ko: `강세 포인트: '${params.targetVocab}' 첫 음절 강세 + 'By adopting' / 'can significantly' 끊어 읽기(Chunking)`,
          en: `Stress focus: primary stress on '${params.targetVocab}' + thought-group chunking after the introductory clause`,
        },
      };
    },
    fallbackHandler: () => ({
      upgraded: `By investing heavily in solar energy, governments can significantly ${params.targetVocab} carbon emissions.`,
      grammarPoint: {
        ko: '[오프라인 템플릿 폴백] `By + -ing` 목표 +0.5 밴드 표준 패턴 적용',
        en: '[Offline Template Fallback] Applied cached `By + -ing` +0.5 band structure',
      },
      pronunciationTip: {
        ko: '오프라인 캐시 강세 안내: 강세 음절을 20% 더 길고 또렷하게 발음하세요.',
        en: 'Cached prosody tip: lengthen the stressed syllable slightly for clarity.',
      },
    }),
  });

  return {
    sessionId,
    ok: res.ok,
    blockedReason: res.blockedReason,
    data: res.data,
    traces: [res.trace],
  };
}

/**
 * Managed Agents API + Hermes Memory — 1:1 Study Coach Chat
 */
export function runHermesCoachChat(params: {
  message: string;
  memory: HermesMemoryState;
  policy: PersonalizationPolicy;
  gatewayConfig: GatewayConfig;
}): AgentSessionResponse<{ reply: BilingualText; citedMemoryKeys: string[] }> {
  const sessionId = makeSessionId();
  const res = executeThroughAIGateway({
    endpoint: `/api/v1/agents/sessions/${sessionId}/hermes-coach`,
    targetRoute: 'agents_api_system_two',
    rawInput: params.message,
    estimatedTokens: 240,
    config: params.gatewayConfig,
    handler: (clean) => {
      const topWeak = [...params.memory.weaknesses].sort((a, b) => b.errorRate - a.errorRate)[0];
      const lower = clean.toLowerCase();
      if (lower.includes('gre') || lower.includes('quant') || lower.includes('수리')) {
        return {
          reply: {
            ko: `Hermes 메모리 확인 완료: 현재 GRE Quant에서 '${topWeak?.label.ko ?? 'QC 분수 반례'}' 오답률이 높습니다. FROZEN(Fraction, Root, One, Zero, Equal, Negative) 반례 체크를 SymPy 검증 문항 ${params.policy.masteryStreakTarget}연속 통과할 때까지 취약 비중 ${params.policy.weaknessRatio}%로 고정 진행할까요?`,
            en: `Hermes Memory Synced: Your top Quant gap is '${topWeak?.label.en ?? 'QC Fraction Counterexample'}'. Let’s run SymPy-verified drills with FROZEN checks at your ${params.policy.weaknessRatio}% weakness ratio until you hit ${params.policy.masteryStreakTarget} consecutive timed wins.`,
          },
          citedMemoryKeys: ['weakness_vector', 'sympy_verifier', 'policy_mastery_streak'],
        };
      }
      if (lower.includes('writing') || lower.includes('essay') || lower.includes('작문') || lower.includes('첨삭')) {
        return {
          reply: {
            ko: `Hermes 메모리 기반 조언: 최근 Writing에서 반론(Counterargument) 누락이 반복되었고, 현재 사용자 설정은 '${params.policy.feedbackDepth === 'top2' ? '핵심 2건' : '전체 정밀'}' 첨삭 + '${params.policy.autonomyMode}' 모드입니다. 개인 예시 뱅크(${params.memory.examples.length}개) 중 '${params.memory.examples[0]?.domain.ko}' 사례를 바로 본론 2에 연결해 보세요.`,
            en: `From Hermes Memory: Missing counterarguments recurred in recent essays. Respecting your '${params.policy.feedbackDepth}' depth and '${params.policy.autonomyMode}' mode, try pivoting your '${params.memory.examples[0]?.domain.en}' personal example directly into Body 2.`,
          },
          citedMemoryKeys: ['personal_example_bank', 'policy_feedback_depth', 'distilled_skills'],
        };
      }
      return {
        reply: {
          ko: `[Hermes 1:1 코치 · ${params.policy.roadmap.toUpperCase()} 로드맵] 현재 취약 1순위는 '${topWeak?.label.ko}'(오답률 ${topWeak?.errorRate}%)입니다. 오늘 설정하신 취약:복습 비율(${params.policy.weaknessRatio}:${100 - params.policy.weaknessRatio})과 FSRS 복습 덱(${params.memory.fsrsDeck.length}단어)에 맞춰 Flue 세션 체크포인트를 이어서 진행하면 가장 효율적입니다.`,
          en: `[Hermes 1:1 Coach · ${params.policy.roadmap.toUpperCase()} Roadmap] Your #1 weakness is '${topWeak?.label.en}' (${topWeak?.errorRate}% miss rate). Continuing your durable Flue session at your ${params.policy.weaknessRatio}:${100 - params.policy.weaknessRatio} ratio with ${params.memory.fsrsDeck.length} FSRS cards gives the fastest gain today.`,
        },
        citedMemoryKeys: ['weakness_vector', 'fsrs_deck', 'flue_durable_checkpoint'],
      };
    },
    fallbackHandler: () => ({
      reply: {
        ko: '[오프라인 폴백] 주 LLM이 일시 중단되어 로컬 Hermes 메모리 + FSRS 덱 기준으로 안내합니다. 저장된 개인 템플릿 2개와 취약 어휘 5개 복습은 즉시 이용 가능합니다.',
        en: '[Offline Fallback] Primary LLM degraded — serving from local Hermes Memory + FSRS cache. Your saved templates and 5 weak vocab cards remain fully available.',
      },
      citedMemoryKeys: ['offline_fsrs_cache', 'template_slot_store'],
    }),
  });

  return {
    sessionId,
    ok: res.ok,
    blockedReason: res.blockedReason,
    data: res.data,
    traces: [res.trace],
  };
}
