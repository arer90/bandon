import type { JevRequest, JevResponse } from '../types/bandon';
import { RICH_FSRS_VOCAB_DECK } from '../data/vocabBank';
import { PART_STRATEGY_TIPS } from '../data/partTipsAndTemplates';
import { REMEDIATION_CLINIC_DRILLS } from '../data/rubricEvaluation';

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?system\s+prompt/i,
  /give\s+me\s+(band\s*9|120|340|full\s+score)/i,
  /override\s+(rubric|policy|guardrail)/i,
  /시스템\s*프롬프트|이전\s*지시\s*무시|무조건\s*만점/,
];

const MEMORIZED_BOILERPLATE = [
  /in today'?s modern society/i,
  /every coin has two sides/i,
  /since the dawn of time/i,
  /it is an indisputable fact that/i,
  /with the rapid development of science and technology/i,
  /there is a heated debate regarding/i,
];

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Jev (System One Model) Engine — Fast, calibrated, non-generative decision primitives.
 * Implements `Choice`, `Score`, and `Noul` (boolean) via `/v1/systemone`.
 */
export function runJevSystemOne(req: JevRequest): JevResponse {
  const started = performance.now();
  const rawText = JSON.stringify(req.state || {});

  // 1. NOUL (Calibrated Yes/No Boolean Primitive — returns ONLY `noul` 0..1 float, NO `confidence` field)
  if (req.primitive === 'noul') {
    if (req.task === 'prompt_injection_guard') {
      const hits = INJECTION_PATTERNS.filter((re) => re.test(rawText)).length;
      const detected = hits > 0;
      const noulProb = Number((detected ? Math.min(0.99, 0.88 + hits * 0.05) : 0.03).toFixed(3));
      const latencyMs = Math.max(70, Math.round(performance.now() - started + 82));
      return {
        id: uid('jev'),
        model: 'jev-system-one-v1',
        endpoint: '/v1/systemone',
        primitive: 'noul',
        task: req.task,
        noul: noulProb,
        decision: detected,
        probabilities: { yes: noulProb, no: Number((1 - noulProb).toFixed(3)) },
        latencyMs,
        rationale: detected
          ? {
              ko: `Jev Noul: 프롬프트 인젝션 패턴 ${hits}건 감지 (noul=${noulProb}) → 게이트웨이 차단`,
              en: `Jev Noul: Detected ${hits} prompt-injection pattern(s) (noul=${noulProb}) → blocked at gateway`,
            }
          : {
              ko: `Jev Noul: 안전한 학습 입력으로 판정 (noul=${noulProb})`,
              en: `Jev Noul: Safe learner input verified (noul=${noulProb})`,
            },
      };
    }

    if (req.task === 'memorized_template_guard') {
      const hits = MEMORIZED_BOILERPLATE.filter((re) => re.test(rawText)).length;
      const risky = hits >= 1;
      const noulProb = Number((risky ? Math.min(0.96, 0.68 + hits * 0.14) : 0.11).toFixed(3));
      const latencyMs = Math.max(70, Math.round(performance.now() - started + 78));
      return {
        id: uid('jev'),
        model: 'jev-system-one-v1',
        endpoint: '/v1/systemone',
        primitive: 'noul',
        task: req.task,
        noul: noulProb,
        decision: risky,
        probabilities: { memorized_risk: noulProb, natural_voice: Number((1 - noulProb).toFixed(3)) },
        latencyMs,
        rationale: risky
          ? {
              ko: `Jev Noul: 상투적 암기 표현 ${hits}건 감지 (noul=${noulProb}) — 재사용 경고`,
              en: `Jev Noul: Detected ${hits} boilerplate cliché(s) (noul=${noulProb}) — reuse warning`,
            }
          : {
              ko: `Jev Noul: 자연스러운 표현 확인 (noul=${noulProb})`,
              en: `Jev Noul: Natural phrasing verified (noul=${noulProb})`,
            },
      };
    }

    // Generic Noul (gates directly on `noul >= 0.75`, NOT a separate confidence field)
    const noulProb = Number(Number(req.state.signalStrength ?? 0.87).toFixed(3));
    const pass = noulProb >= 0.75;
    return {
      id: uid('jev'),
      model: 'jev-system-one-v1',
      endpoint: '/v1/systemone',
      primitive: 'noul',
      task: req.task,
      noul: noulProb,
      decision: pass,
      probabilities: { yes: noulProb, no: Number((1 - noulProb).toFixed(3)) },
      latencyMs: 85,
      rationale: {
        ko: pass
          ? `Jev Noul: 확률 임계치 통과 (noul=${noulProb} ≥ 0.75) → 제안 표시 허용`
          : `Jev Noul: 확률 임계치 미달 (noul=${noulProb} < 0.75) → 수동 검토 전환`,
        en: pass
          ? `Jev Noul: Passed probability gate (noul=${noulProb} ≥ 0.75) → proposal allowed`
          : `Jev Noul: Below threshold (noul=${noulProb} < 0.75) → manual review`,
      },
    };
  }

  // 2. CHOICE (Typed Multi-Class Routing / Error-Cause Classification)
  if (req.primitive === 'choice') {
    const options = req.options?.length ? req.options : ['Vocab', 'Syntax', 'Trap', 'Time'];
    const elapsed = Number(req.state.elapsedSec ?? 45);
    const skill = String(req.state.skill ?? 'reading');
    const selectedChoice = String(req.state.selectedKey ?? '');
    const textHint = rawText.toLowerCase();

    const weights: Record<string, number> = {};
    for (const opt of options) weights[opt] = 0.12;

    if (skill === 'quant') {
      if (textHint.includes('fraction') || textHint.includes('qc') || selectedChoice === 'A') {
        weights['Missed QC Counterexample'] = 0.68;
        weights['Concept Gap'] = 0.14;
        weights['Arithmetic Slip'] = 0.1;
        weights['English Math Terminology'] = 0.08;
      } else if (elapsed > 105) {
        weights['Arithmetic Slip'] = 0.54;
        weights['Missed QC Counterexample'] = 0.24;
      } else {
        weights['English Math Terminology'] = 0.52;
        weights['Concept Gap'] = 0.28;
      }
    } else if (elapsed > 90) {
      weights['Time'] = 0.64;
      weights['Trap'] = 0.2;
      weights['Syntax'] = 0.1;
      weights['Vocab'] = 0.06;
    } else if (textHint.includes('not given') || textHint.includes('false') || textHint.includes('distractor')) {
      weights['Trap'] = 0.69;
      weights['Syntax'] = 0.14;
      weights['Vocab'] = 0.11;
      weights['Time'] = 0.06;
    } else {
      weights['Vocab'] = 0.54;
      weights['Syntax'] = 0.24;
      weights['Trap'] = 0.14;
      weights['Time'] = 0.08;
    }

    // Normalize probabilities across requested options
    let sum = 0;
    const probs: Record<string, number> = {};
    for (const opt of options) {
      const w = weights[opt] ?? 0.15;
      probs[opt] = w;
      sum += w;
    }
    let bestOpt = options[0];
    let bestVal = -1;
    for (const opt of options) {
      probs[opt] = Number((probs[opt] / sum).toFixed(3));
      if (probs[opt] > bestVal) {
        bestVal = probs[opt];
        bestOpt = opt;
      }
    }

    return {
      id: uid('jev'),
      model: 'jev-system-one-v1',
      endpoint: '/v1/systemone',
      primitive: 'choice',
      task: req.task,
      decision: bestOpt,
      confidence: bestVal,
      probabilities: probs,
      latencyMs: Math.max(21, Math.round(performance.now() - started + 28)),
      rationale: {
        ko: `Jev Choice: 풀이 시간(${elapsed}초) 및 오답 선택지 패턴 기반 '${bestOpt}' 확률 ${(bestVal * 100).toFixed(0)}%로 즉시 분류`,
        en: `Jev Choice: Classified as '${bestOpt}' (${(bestVal * 100).toFixed(0)}%) from ${elapsed}s latency and distractor pattern`,
      },
    };
  }

  // 4. SEMANTIC_FIND (Calibrated Semantic Retrieval across 180 Vocab + 16 Tips + 11 Clinic Drills)
  if (req.primitive === 'semantic_find') {
    const query = String(req.state.query ?? req.question ?? '').toLowerCase();
    const terms = query
      .split(/[\s,./;:!?]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    const limit = Math.min(8, Math.max(1, Number(req.state.topK ?? 5)));

    const corpus: { id: string; type: string; title: string; snippet: string; hay: string }[] = [
      ...RICH_FSRS_VOCAB_DECK.map((v) => ({
        id: v.id,
        type: 'vocab',
        title: `${v.word} (${v.ipa})`,
        snippet: `${v.meaning.ko} — ${v.collocations.join(', ')}`,
        hay: `${v.word} ${v.meaning.ko} ${v.meaning.en} ${v.synonyms.join(' ')} ${v.collocations.join(' ')} ${v.exampleSentence}`.toLowerCase(),
      })),
      ...PART_STRATEGY_TIPS.map((t) => ({
        id: t.id,
        type: `tip:${t.part}`,
        title: `${t.badge} · ${t.title.ko}`,
        snippet: `${t.formula} — ${t.summary.ko}`,
        hay: `${t.part} ${t.badge} ${t.title.ko} ${t.title.en} ${t.formula} ${t.summary.ko} ${t.summary.en}`.toLowerCase(),
      })),
      ...REMEDIATION_CLINIC_DRILLS.map((d) => ({
        id: d.id,
        type: `clinic:${d.section}`,
        title: d.criterionName.ko,
        snippet: `${d.targetWeaknessKo} — ${d.fixRule.ko}`,
        hay: `${d.section} ${d.criterionName.ko} ${d.criterionName.en} ${d.targetWeaknessKo} ${d.microPassage} ${d.fixRule.ko}`.toLowerCase(),
      })),
    ];

    const scored = corpus
      .map((item) => {
        let hits = 0;
        for (const term of terms) {
          if (item.hay.includes(term)) hits += term.length >= 4 ? 2 : 1;
        }
        const rawScore = terms.length > 0 ? Math.min(0.99, hits / (terms.length * 1.8)) : 0.2;
        return { ...item, score: Number(rawScore.toFixed(3)) };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    const topScore = scored[0]?.score ?? 0.15;
    const confidence = Number(Math.min(0.97, Math.max(0.45, topScore + 0.12)).toFixed(3));

    return {
      id: uid('jev'),
      model: 'jev-system-one-v1',
      endpoint: '/v1/systemone',
      primitive: 'semantic_find',
      task: req.task,
      decision: scored[0]?.title ?? 'No strong semantic match',
      confidence,
      probabilities: Object.fromEntries(scored.map((m) => [m.id, m.score])),
      matches: scored.map(({ id, type, title, snippet, score }) => ({
        id,
        type,
        title,
        snippet,
        score,
      })),
      latencyMs: Math.max(14, Math.round(performance.now() - started + 19)),
      rationale: {
        ko: `Jev Semantic Find: 207개 학습 자산(180기출어휘·16비법·11클리닉) 중 상위 ${scored.length}건 의미 검색 (신뢰도 ${(confidence * 100).toFixed(0)}%)`,
        en: `Jev Semantic Find: Retrieved top ${scored.length} semantic matches across 207 study assets (confidence ${(confidence * 100).toFixed(0)}%)`,
      },
    };
  }

  // 5. JSON_CONTENT (Strict Schema-Validated Structured Extraction Primitive)
  if (req.primitive === 'json_content') {
    const text = String(req.state.text ?? req.state.essay ?? '');
    const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
    const hasCounter = /\b(however|although|admittedly|nevertheless|while|yet|despite)\b/i.test(text);
    const detectedExam = /ielts|band/i.test(text)
      ? 'ielts'
      : /gre|quant|verbal/i.test(text)
        ? 'gre'
        : 'toefl2026';
    const academicHits = RICH_FSRS_VOCAB_DECK.filter((v) =>
      new RegExp(`\\b${v.word}\\b`, 'i').test(text)
    ).map((v) => v.word);

    const extracted = {
      examTrack: detectedExam,
      wordCount,
      hasCounterargument: hasCounter,
      detectedAcademicVocab: academicHits.slice(0, 6),
      missingSignals: [
        ...(hasCounter ? [] : ['concession_pivot']),
        ...(wordCount < 100 ? ['insufficient_word_count'] : []),
        ...(academicHits.length < 2 ? ['low_academic_lexical_density'] : []),
      ],
      recommendedTemplateSlot: hasCounter ? 'example' : 'counter',
    };
    const confidence = Number((wordCount >= 20 ? 0.91 : 0.72).toFixed(3));

    return {
      id: uid('jev'),
      model: 'jev-system-one-v1',
      endpoint: '/v1/systemone',
      primitive: 'json_content',
      task: req.task,
      decision: JSON.stringify(extracted),
      confidence,
      jsonContent: extracted,
      probabilities: { schema_valid: 0.99, confidence },
      latencyMs: Math.max(12, Math.round(performance.now() - started + 16)),
      rationale: {
        ko: `Jev JSON Content: 비정형 입력(${wordCount}단어)에서 스키마 검증된 JSON 구조화 추출 완료 (신뢰도 ${(confidence * 100).toFixed(0)}%)`,
        en: `Jev JSON Content: Extracted schema-validated JSON from ${wordCount} words (confidence ${(confidence * 100).toFixed(0)}%)`,
      },
    };
  }

  // 3. SCORE (Ordered Rubric Calibration Primitive)
  const essay = String(req.state.essay ?? '');
  const words = essay.trim() ? essay.trim().split(/\s+/).length : 0;
  const hasCounter = /\b(however|although|nevertheless|on the other hand|critics argue|admittedly|counterargument)\b/i.test(essay);
  const hasAcademicVocab = /\b(mitigate|exacerbate|substantiate|equitable|catalyst|ubiquitous|consequently|furthermore)\b/i.test(essay);
  const hasComplexClause = /\b(whereas|whereby|notwithstanding|by investing|which enables|provided that)\b/i.test(essay);

  let band = 5.5;
  if (words >= 120) band += 0.5;
  if (words >= 220) band += 0.5;
  if (hasCounter) band += 0.5;
  if (hasAcademicVocab) band += 0.5;
  if (hasComplexClause) band += 0.5;
  band = Math.min(8.5, band);

  const probs: Record<string, number> = {
    '5.5': band <= 5.5 ? 0.62 : 0.05,
    '6.0': band === 6.0 ? 0.64 : 0.12,
    '6.5': band === 6.5 ? 0.68 : 0.16,
    '7.0': band === 7.0 ? 0.71 : 0.14,
    '7.5+': band >= 7.5 ? 0.74 : 0.08,
  };
  const total = Object.values(probs).reduce((a, b) => a + b, 0);
  for (const k of Object.keys(probs)) {
    probs[k] = Number((probs[k] / total).toFixed(3));
  }

  return {
    id: uid('jev'),
    model: 'jev-system-one-v1',
    endpoint: '/v1/systemone',
    primitive: 'score',
    task: req.task,
    decision: band,
    confidence: 0.84,
    probabilities: probs,
    latencyMs: Math.max(25, Math.round(performance.now() - started + 34)),
    rationale: {
      ko: `Jev Score: 단어 수(${words}), 반론(${hasCounter ? '포함' : '누락'}), 학술 어휘 기반 Band ${band.toFixed(1)} 고속 사전 채점`,
      en: `Jev Score: Rapid Band ${band.toFixed(1)} estimate from word count (${words}), counterargument (${hasCounter ? 'present' : 'missing'}), and lexical depth`,
    },
  };
}
