import type { AttemptRecord } from '../data/examBank';
import type { ExamTrack, Lang } from '../types/bandon';

export type TemplateSlotKind = 'intro' | 'counter' | 'example' | 'conclusion';

export interface PersonalTemplateItem {
  id: string;
  exam: ExamTrack;
  skill: 'writing' | 'speaking';
  slot: TemplateSlotKind;
  text: string;
  createdAt: string;
  updatedAt?: string;
  lesson?: { task: string; errorKey?: string; phrase?:string; sourceItemId: string; original?: string; correction?: string; sourceResponse?:string; reviewAt: string };
}

export interface SpokenAttemptLog {
  id: string;
  exam: ExamTrack;
  prompt: string;
  transcript: string;
  createdAt: string;
}

export interface DynamicPronunciationDrill {
  word: string;
  stressPattern: string;
  ipa: string;
  tipKo: string;
  tipEn: string;
  contextSnippet: string;
}

export const TEMPLATE_SLOTS: {
  id: TemplateSlotKind;
  labelKo: string;
  labelEn: string;
}[] = [
  { id: 'intro', labelKo: '도입 · 입장 제시', labelEn: 'Opening / Stance' },
  { id: 'counter', labelKo: '반론 · 양보 전환', labelEn: 'Concession / Counter' },
  { id: 'example', labelKo: '근거 · 구체 사례', labelEn: 'Evidence / Example' },
  { id: 'conclusion', labelKo: '결론 · 요약 마무리', labelEn: 'Conclusion / Wrap-Up' },
];

const CURATED_WORD_STRESS: Record<
  string,
  { stress: string; ipa: string; tipKo: string; tipEn: string }
> = {
  sustainability: {
    stress: 'sus-tain-a-BIL-i-ty',
    ipa: '/səˌsteɪ.nəˈbɪl.ə.ti/',
    tipKo: '4번째 음절 BIL에 주강세를 두고 앞 음절은 짧고 가볍게 연결하세요.',
    tipEn: 'Place primary stress on the 4th syllable (-BIL-) and keep earlier vowels reduced.',
  },
  infrastructure: {
    stress: 'IN-fra-struc-ture',
    ipa: '/ˈɪn.frə.strʌk.tʃər/',
    tipKo: '첫 음절 IN에 강세를 두고 -struc-ture 끝자음을 뭉개지 않게 또렷이 발음하세요.',
    tipEn: 'Stress the first syllable (IN-) and release the final -ture cleanly.',
  },
  thermostats: {
    stress: 'THER-mo-stats',
    ipa: '/ˈθɜːr.mə.stæts/',
    tipKo: '첫 음절 THER에 강세를 주고 복수 어미 -ts 자음군을 끝까지 유지하세요.',
    tipEn: 'Stress THER- and keep the final -ts consonant cluster audible.',
  },
  automated: {
    stress: 'AU-to-ma-ted',
    ipa: '/ˈɔː.tə.meɪ.tɪd/',
    tipKo: '첫 음절 AU를 길게 잡고 3번째 음절 -ma-에 부강세를 줍니다.',
    tipEn: 'Hold the stressed AU- syllable and articulate the -ted ending cleanly.',
  },
  renewable: {
    stress: 're-NEW-a-ble',
    ipa: '/rɪˈnjuː.ə.bəl/',
    tipKo: '2번째 음절 NEW에 주강세를 두고 첫 음절 re-는 짧게 넘어가세요.',
    tipEn: 'Place clear stress on -NEW- and keep the initial re- unstressed.',
  },
  atmospheric: {
    stress: 'at-mos-PHER-ic',
    ipa: '/ˌæt.məsˈfer.ɪk/',
    tipKo: '-ic으로 끝나는 단어 규칙대로 바로 앞 음절 PHER에 강세를 둡니다.',
    tipEn: 'Words ending in -ic take primary stress on the syllable right before it (-PHER-).',
  },
  interdisciplinary: {
    stress: 'in-ter-DIS-ci-pli-na-ry',
    ipa: '/ˌɪn.tərˈdɪs.ə.plɪ.ner.i/',
    tipKo: '긴 학술어는 DIS에 강세를 찍고 7음절 리듬을 일정하게 유지해야 명료도가 올라갑니다.',
    tipEn: 'Anchor primary stress on -DIS- to keep this 7-syllable word crisp at natural speed.',
  },
  quantitative: {
    stress: 'QUAN-ti-ta-tive',
    ipa: '/ˈkwɑːn.tə.teɪ.tɪv/',
    tipKo: '첫 음절 QUAN에 강세를 두고 -ti-ta- 구간을 빠르고 가볍게 통과하세요.',
    tipEn: 'Stress QUAN- strongly and avoid over-stressing the middle syllables.',
  },
  municipal: {
    stress: 'mu-NIC-i-pal',
    ipa: '/mjuːˈnɪs.ə.pəl/',
    tipKo: '2번째 음절 NIC에 주강세를 두어 mju-NIS-ə-pəl 리듬으로 발음합니다.',
    tipEn: 'Stress the second syllable (-NIC-), not the first.',
  },
  consequently: {
    stress: 'CON-se-quent-ly',
    ipa: '/ˈkɑːn.sə.kwənt.li/',
    tipKo: '전환어 강세는 첫 음절 CON에 두고 뒤 문장 전에 0.3초 짧은 휴지를 넣으세요.',
    tipEn: 'Stress CON- and pause briefly (~0.3s) before your main clause for pacing.',
  },
  admittedly: {
    stress: 'ad-MIT-ted-ly',
    ipa: '/ədˈmɪt.ɪd.li/',
    tipKo: '양보 전환어 ad-MIT-ted-ly는 2번째 음절 MIT에 강세를 두고 억양을 살짝 올려 반전을 예고합니다.',
    tipEn: 'Stress -MIT- with a slight rising tone to signal an upcoming contrast.',
  },
  however: {
    stress: 'how-EV-er',
    ipa: '/haʊˈev.ər/',
    tipKo: 'EV에 강세를 두고 앞뒤를 살짝 끊어 주면 논리 전환이 면접관에게 훨씬 명확히 들립니다.',
    tipEn: 'Stress -EV- with a brief beat before and after to signpost contrast clearly.',
  },
  although: {
    stress: 'al-THOUGH',
    ipa: '/ɔːlˈðoʊ/',
    tipKo: '2번째 음절 THOUGH에 강세를 두고 양보절 끝에서 살짝 올린 뒤 주절로 내려옵니다.',
    tipEn: 'Stress -THOUGH and pair with rising-then-falling clause intonation.',
  },
  burdensome: {
    stress: 'BUR-den-some',
    ipa: '/ˈbɜːr.dən.səm/',
    tipKo: '첫 음절 BUR에 강세를 두고 -den-some을 약하게 줄여 말하세요.',
    tipEn: 'Put weight on BUR- and reduce the trailing -den-some.',
  },
  university: {
    stress: 'u-ni-VER-si-ty',
    ipa: '/ˌjuː.nəˈvɜːr.sə.ti/',
    tipKo: '3번째 음절 VER에 주강세를 두세요 (u-ni에 강세가 가지 않도록 주의).',
    tipEn: 'Primary stress falls on -VER- (3rd syllable).',
  },
  dormitory: {
    stress: 'DOR-mi-to-ry',
    ipa: '/ˈdɔːr.mə.tɔːr.i/',
    tipKo: '첫 음절 DOR에 강세를 두고 3번째 음절 -to-는 짧게 처리합니다.',
    tipEn: 'Stress DOR- firmly at the start of the word.',
  },
  eighteen: {
    stress: 'eigh-TEEN',
    ipa: '/ˌeɪˈtiːn/',
    tipKo: '80(EIGH-ty)과 혼동되지 않도록 18은 뒤 음절 TEEN에 강세와 길이를 분명히 줍니다.',
    tipEn: 'Stress -TEEN clearly so it contrasts unmistakably with EIGH-ty (80).',
  },
  original: {
    stress: 'o-RIG-i-nal',
    ipa: '/əˈrɪdʒ.ə.nəl/',
    tipKo: '2번째 음절 RIG에 강세를 두고 첫 o-는 약모음 /ə/로 시작합니다.',
    tipEn: 'Reduce the opening o- to schwa and stress -RIG-.',
  },
  evidence: {
    stress: 'EV-i-dence',
    ipa: '/ˈev.ə.dəns/',
    tipKo: '첫 음절 EV에 강세를 두고 끝소리 /s/를 또렷이 닫아 주세요.',
    tipEn: 'Stress EV- and articulate the final /s/ cleanly.',
  },
  mitigate: {
    stress: 'MIT-i-gate',
    ipa: '/ˈmɪt.ə.ɡeɪt/',
    tipKo: '첫 음절 MIT에 강세를 두고 끝음절 -gate를 이중모음 /eɪ/로 정확히 냅니다.',
    tipEn: 'Stress MIT- and keep the clear /eɪ/ diphthong in -gate.',
  },
  residents: {
    stress: 'RES-i-dents',
    ipa: '/ˈrez.ə.dənts/',
    tipKo: '첫 음절 RES에 강세를 두고 -ts 복수 어미를 빠뜨리지 마세요.',
    tipEn: 'Stress RES- and pronounce the final -ts cluster clearly.',
  },
  seminar: {
    stress: 'SEM-i-nar',
    ipa: '/ˈsem.ə.nɑːr/',
    tipKo: '첫 음절 SEM에 강세를 둡니다.',
    tipEn: 'Primary stress belongs on the opening syllable SEM-.',
  },
};

function splitHeuristicSyllables(word: string): string {
  const clean = word.toLowerCase();
  const chunks = clean.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?=[^aeiouy]))?/g);
  if (!chunks || chunks.length <= 1) return word.toUpperCase();
  // Capitalize likely primary stress (penultimate for -tion/-ic, else first)
  const stressIdx = /(tion|sion|ic|ity)$/.test(clean)
    ? Math.max(0, chunks.length - 2)
    : 0;
  return chunks.map((c, i) => (i === stressIdx ? c.toUpperCase() : c)).join('-');
}

/**
 * Extracts pronunciation & word-stress drills EXCLUSIVELY from the learner's actual
 * spoken/written transcript — zero hardcoded nationality boilerplate.
 */
export function extractPronunciationDrillsFromText(
  transcript: string,
  maxItems = 5
): DynamicPronunciationDrill[] {
  const rawTokens = transcript.match(/[A-Za-z][A-Za-z'-]{2,}/g) ?? [];
  const seen = new Set<string>();
  const curatedHits: DynamicPronunciationDrill[] = [];
  const generalHits: DynamicPronunciationDrill[] = [];

  const sentences = transcript.split(/(?<=[.!?])\s+/);

  for (const token of rawTokens) {
    const key = token.toLowerCase().replace(/^'+|'+$/g, '');
    if (seen.has(key) || key.length < 5) continue;
    seen.add(key);

    const context =
      sentences.find((s) => s.toLowerCase().includes(key))?.trim() ?? transcript.trim();

    if (CURATED_WORD_STRESS[key]) {
      const entry = CURATED_WORD_STRESS[key];
      curatedHits.push({
        word: key,
        stressPattern: entry.stress,
        ipa: entry.ipa,
        tipKo: entry.tipKo,
        tipEn: entry.tipEn,
        contextSnippet: context,
      });
    } else if (key.length >= 7) {
      const stressPattern = splitHeuristicSyllables(key);
      generalHits.push({
        word: key,
        stressPattern,
        ipa: `/${key}/`,
        tipKo: `직접 사용한 다음절 단어입니다. 대문자 강세 음절(${stressPattern})을 길고 뚜렷하게, 어미 자음을 끝까지 발음하세요.`,
        tipEn: `Multi-syllabic word from your response. Emphasize the stressed syllable (${stressPattern}) and release the final consonant.`,
        contextSnippet: context,
      });
    }
  }

  return [...curatedHits, ...generalHits].slice(0, maxItems);
}

/**
 * Computes a granular, exam-specific error cause label for any logged AttemptRecord.
 */
export function inferErrorCause(
  attempt: AttemptRecord,
  lang: Lang
): { tag: string; severity: 'high' | 'med' | 'ok' } {
  const isOvertime = attempt.elapsedSec > attempt.paceLimitSec;

  if (attempt.correct && !isOvertime) {
    return { tag: lang === 'ko' ? '정상 통과' : 'On-Pace Pass', severity: 'ok' };
  }
  if (attempt.correct && isOvertime) {
    return {
      tag: lang === 'ko' ? `정답이나 시간 초과 (+${attempt.elapsedSec - attempt.paceLimitSec}s)` : `Correct but Overtime (+${attempt.elapsedSec - attempt.paceLimitSec}s)`,
      severity: 'med',
    };
  }
  if (attempt.userAnswer === '(blank)' || !attempt.userAnswer.trim()) {
    return { tag: lang === 'ko' ? '미응답 / 시간 부족' : 'Unanswered / Time Pressure', severity: 'high' };
  }
  if (attempt.patternTag.includes('complete_words') || attempt.patternTag.includes('short')) {
    return {
      tag: lang === 'ko' ? '철자 · 접미사/단어수 오류' : 'Spelling / Word-Limit Mismatch',
      severity: 'high',
    };
  }
  if (attempt.patternTag.includes('build_sentence')) {
    return {
      tag: lang === 'ko' ? '간접의문문 / 어순 배열 오류' : 'Word-Order / Syntax Error',
      severity: 'high',
    };
  }
  if (attempt.patternTag.includes('writing') || attempt.patternTag.includes('speaking')) {
    return {
      tag: lang === 'ko' ? '반론·근거 구조 또는 목표 점수 미달' : 'Missing Counterargument / Below Target',
      severity: 'high',
    };
  }
  if (isOvertime) {
    return {
      tag: lang === 'ko' ? '시간 초과 + 함정 선지 선택' : 'Overtime + Distractor Trap',
      severity: 'high',
    };
  }
  return {
    tag: lang === 'ko' ? '함정 선지 / 지문 근거 오독' : 'Distractor Trap / Evidence Misread',
    severity: 'high',
  };
}
