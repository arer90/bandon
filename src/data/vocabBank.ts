import type { BilingualText, ExamTrack, FSRSCard } from '../types/bandon';

export type VocabCategoryId =
  | 'cause_change'
  | 'evidence_arg'
  | 'policy_econ'
  | 'tone_eval'
  | 'gre_precision'
  | 'data_trend';

export interface RichFSRSCard extends FSRSCard {
  category: VocabCategoryId;
  tier: 'core180' | 'gre_adv';
  collocations: string[];
  exampleSentence: string;
}

export const VOCAB_CATEGORIES: { id: VocabCategoryId; label: BilingualText }[] = [
  { id: 'cause_change', label: { ko: '원인·완화·변화 (30)', en: 'Cause & Change (30)' } },
  { id: 'evidence_arg', label: { ko: '증거·논증·반박 (30)', en: 'Evidence & Arg (30)' } },
  { id: 'policy_econ', label: { ko: '정책·경제·도시 (30)', en: 'Policy & Econ (30)' } },
  { id: 'tone_eval', label: { ko: '학술 논조·평가 (30)', en: 'Academic Tone (30)' } },
  { id: 'gre_precision', label: { ko: 'GRE·최상위 어휘 (30)', en: 'GRE High-Freq (30)' } },
  { id: 'data_trend', label: { ko: '데이터·과학·차트 (30)', en: 'Data & Science (30)' } },
];

type RawVocabRow = [
  word: string,
  ipa: string,
  polarity: '+' | '-' | '0',
  ko: string,
  en: string,
  syns: string,
  collocation: string,
  example: string,
  exams: ExamTrack[],
];

function hydrateCategory(
  category: VocabCategoryId,
  tier: 'core180' | 'gre_adv',
  rows: RawVocabRow[]
): RichFSRSCard[] {
  return rows.map(([word, ipa, polarity, ko, en, syns, collocation, example, exams], i) => ({
    id: `v_${category}_${word.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    category,
    tier,
    word,
    ipa,
    polarity,
    meaning: { ko, en },
    synonyms: syns.split(',').map((s) => s.trim()),
    collocations: collocation.split('|').map((s) => s.trim()),
    exampleSentence: example,
    examTags: exams,
    stabilityDays: Number((1.4 + (i % 6) * 0.4).toFixed(1)),
    difficulty: Number((4.4 + (i % 5) * 0.45).toFixed(1)),
    reps: (i % 3) + 1,
    nextReviewLabel: {
      ko: i % 3 === 0 ? '오늘 복습 필요' : i % 3 === 1 ? '내일 복습' : '2일 후 복습',
      en: i % 3 === 0 ? 'Due today' : i % 3 === 1 ? 'Due tomorrow' : 'In 2 days',
    },
    source: tier === 'gre_adv' ? 'GRE High-Freq / NAWL' : 'AWL / NAWL Past-Exam Core',
  }));
}

const ALL_EXAMS: ExamTrack[] = ['toefl2026', 'ielts', 'gre'];
const ENG_EXAMS: ExamTrack[] = ['toefl2026', 'ielts'];
const GRE_IELTS: ExamTrack[] = ['gre', 'ielts'];
const GRE_TOEFL: ExamTrack[] = ['gre', 'toefl2026'];
const GRE_ONLY: ExamTrack[] = ['gre'];

// 1. 원인·완화·변화 동사 (30 words)
const CAUSE_CHANGE_ROWS: RawVocabRow[] = [
  ['mitigate', '/ˈmɪt.ɪ.ɡeɪt/', '+', '완화하다, 경감하다', 'make less severe or painful', 'alleviate, curb, attenuate', 'mitigate emissions|mitigate risk', 'Solar microgrids help cities mitigate cascading summer blackouts.', ALL_EXAMS],
  ['exacerbate', '/ɪɡˈzæs.ər.beɪt/', '-', '악화시키다', 'make an existing problem worse', 'aggravate, compound, worsen', 'exacerbate inequality|exacerbate congestion', 'Widening urban highways without transit options can exacerbate congestion.', ALL_EXAMS],
  ['bolster', '/ˈboʊl.stər/', '+', '강화하다, 뒷받침하다', 'strengthen or support', 'reinforce, fortify, underpin', 'bolster public trust|bolster resilience', 'Pilot audits bolstered municipal support for retrofit grants.', ALL_EXAMS],
  ['undermine', '/ˌʌn.dərˈmaɪn/', '-', '약화시키다, 훼손하다', 'erode effectiveness gradually', 'erode, subvert, weaken', 'undermine credibility|undermine cohesion', 'Short-term shortcuts can undermine long-term institutional trust.', ALL_EXAMS],
  ['catalyze', '/ˈkæt.ə.laɪz/', '+', '촉발하다, 가속화하다', 'cause or accelerate change', 'spark, spur, accelerate', 'catalyze innovation|catalyze investment', 'Clean-tech rebates can catalyze private investment in battery grids.', ALL_EXAMS],
  ['precipitate', '/prɪˈsɪp.ɪ.teɪt/', '-', '갑작스럽게 초래하다', 'cause an undesirable event suddenly', 'trigger, hasten, induce', 'precipitate a crisis|precipitate collapse', 'Trade disruptions precipitated severe metal shortages across city-states.', ALL_EXAMS],
  ['alleviate', '/əˈliː.vi.eɪt/', '+', '경감하다, 덜어주다', 'make suffering or deficiency less severe', 'ease, relieve, mitigate', 'alleviate poverty|alleviate pressure', 'Dedicated bus lanes alleviate peak-hour pressure on central arteries.', ALL_EXAMS],
  ['curtail', '/kɜːrˈteɪl/', '-', '축소하다, 제한하다', 'reduce in extent or quantity', 'restrict, trim, limit', 'curtail spending|curtail emissions', 'Budget shortfalls forced the district to curtail evening library hours.', ALL_EXAMS],
  ['proliferate', '/prəˈlɪf.ə.reɪt/', '0', '급증하다, 확산되다', 'increase rapidly in numbers', 'multiply, mushroom, spread', 'proliferate rapidly|digital tools proliferate', 'Asynchronous learning platforms proliferated rapidly after 2020.', ALL_EXAMS],
  ['erode', '/ɪˈroʊd/', '-', '서서히 침식·약화시키다', 'gradually wear away or weaken', 'wear down, diminish, undermine', 'erode public confidence|erode purchasing power', 'Opaque pricing policies gradually erode consumer confidence.', ALL_EXAMS],
  ['deteriorate', '/dɪˈtɪə.ri.ə.reɪt/', '-', '악화되다, 저하되다', 'become progressively worse', 'decline, worsen, degrade', 'deteriorate rapidly|air quality deteriorates', 'Without preventive maintenance, coastal bridges deteriorate rapidly.', ALL_EXAMS],
  ['ameliorate', '/əˈmiː.li.ə.reɪt/', '+', '개선하다, 완화하다', 'make something unsatisfactory better', 'improve, mend, alleviate', 'ameliorate living conditions|ameliorate disparity', 'Targeted transit subsidies ameliorated commuting burdens for night workers.', GRE_IELTS],
  ['impede', '/ɪmˈpiːd/', '-', '방해하다, 지연시키다', 'delay or prevent progress', 'hinder, obstruct, hamper', 'impede progress|impede adoption', 'Fragmented zoning codes often impede affordable housing construction.', ALL_EXAMS],
  ['facilitate', '/fəˈsɪl.ɪ.teɪt/', '+', '촉진하다, 용이하게 하다', 'make a process easier or smoother', 'enable, streamline, assist', 'facilitate collaboration|facilitate access', 'Shared digital repositories facilitate cross-disciplinary research.', ALL_EXAMS],
  ['augment', '/ɔːɡˈment/', '+', '증대시키다, 보강하다', 'make greater by adding to it', 'enhance, expand, supplement', 'augment capacity|augment human judgment', 'Diagnostic models should augment rather than replace clinical judgment.', ALL_EXAMS],
  ['diminish', '/dɪˈmɪn.ɪʃ/', '-', '감소하다, 줄어들다', 'make or become less', 'decrease, dwindle, decline', 'diminish returns|diminish effectiveness', 'Excessive screen scrolling can diminish deep reading comprehension.', ALL_EXAMS],
  ['stifle', '/ˈstaɪ.fəl/', '-', '억누르다, 위축시키다', 'restrain or prevent from developing', 'suppress, curb, smother', 'stifle creativity|stifle competition', 'Overly rigid testing regimes can stifle student intellectual curiosity.', ALL_EXAMS],
  ['foster', '/ˈfɒs.tər/', '+', '조성하다, 육성하다', 'encourage development of something desirable', 'nurture, cultivate, promote', 'foster innovation|foster civic engagement', 'Small seminar formats foster vigorous debate and critical inquiry.', ALL_EXAMS],
  ['propagate', '/ˈprɒp.ə.ɡeɪt/', '0', '전파하다, 번식시키다', 'spread and promote widely', 'disseminate, spread, transmit', 'propagate misinformation|propagate sound waves', 'Low-frequency ship noise propagates hundreds of kilometers underwater.', ALL_EXAMS],
  ['attenuate', '/əˈten.ju.eɪt/', '-', '약화시키다, 감쇠시키다', 'reduce the force, effect, or value of', 'weaken, dampen, lessen', 'attenuate signals|attenuate impact', 'Higher-pitched bird calls attenuate faster through dense concrete blocks.', GRE_TOEFL],
  ['subvert', '/səbˈvɜːrt/', '-', '전복하다, 근본을 훼손하다', 'undermine the power or authority of an established system', 'undermine, destabilize, overturn', 'subvert accountability|subvert norms', 'Unchecked conflicts of interest can subvert regulatory oversight.', GRE_IELTS],
  ['obstruct', '/əbˈstrʌkt/', '-', '가로막다, 저지하다', 'block or deliberately hinder', 'block, impede, thwart', 'obstruct reform|obstruct airflow', 'High-altitude cloud decks can obstruct exoplanet spectral readings.', ALL_EXAMS],
  ['galvanize', '/ˈɡæl.və.naɪz/', '+', '자극해 행동하게 만들다', 'shock or excite into taking action', 'spur, mobilize, energize', 'galvanize public support|galvanize reform', 'Severe summer blackouts galvanized city councils to fund local storage.', ALL_EXAMS],
  ['destabilize', '/ˌdiːˈsteɪ.bə.laɪz/', '-', '불안정하게 만들다', 'upset the stability of a region or system', 'unsettle, disrupt, shake', 'destabilize supply chains|destabilize ecosystems', 'Abrupt permafrost slumping can destabilize Arctic road foundations.', ALL_EXAMS],
  ['rejuvenate', '/rɪˈdʒuː.və.neɪt/', '+', '되살리다, 활력을 불어넣다', 'give new energy or vigor to', 'revitalize, renew, restore', 'rejuvenate historic districts|rejuvenate soil', 'Pedestrian plazas rejuvenated declining ground-floor retail corridors.', ENG_EXAMS],
  ['exert', '/ɪɡˈzɜːrt/', '0', '(영향력·압력을) 행사하다', 'apply or bring to bear force or influence', 'apply, exercise, wield', 'exert pressure|exert influence', 'Commercial vessels exert constant acoustic pressure on whale habitats.', ALL_EXAMS],
  ['induce', '/ɪnˈdjuːs/', '0', '유발하다, 유도하다', 'bring about or give rise to', 'cause, trigger, prompt', 'induce behavioral change|induce fatigue', 'Adding extra highway lanes frequently induces even greater car demand.', ALL_EXAMS],
  ['culminate', '/ˈkʌl.mɪ.neɪt/', '0', '(정점·결과에) 이르다', 'reach a climax or point of highest development', 'peak, conclude, result in', 'culminate in reform|culminate after years', 'Five years of field trials culminated in a citywide solar mandate.', ALL_EXAMS],
  ['disrupt', '/dɪsˈrʌpt/', '-', '붕괴시키다, 차질을 주다', 'interrupt an event, process, or system', 'disturb, unsettle, interrupt', 'disrupt port schedules|disrupt routines', 'Coordinated arrival slots ensured slower ships did not disrupt port schedules.', ALL_EXAMS],
  ['sustain', '/səˈsteɪn/', '+', '지속·유지하다', 'strengthen or support continuously over time', 'maintain, uphold, preserve', 'sustain growth|sustain engagement', 'Hybrid courses sustain motivation when paired with weekly peer check-ins.', ALL_EXAMS],
];

// 2. 증거·논증·반박 동사 (30 words)
const EVIDENCE_ARG_ROWS: RawVocabRow[] = [
  ['substantiate', '/səbˈstæn.ʃi.eɪt/', '+', '증거로 입증하다', 'provide solid evidence to prove a claim', 'corroborate, validate, verify', 'substantiate a claim|empirical data', 'Lidar surveys substantiated warnings about abrupt permafrost thaw.', ALL_EXAMS],
  ['corroborate', '/kəˈrɒb.ə.reɪt/', '+', '확증하다, 뒷받침하다', 'confirm or give support to a theory', 'confirm, verify, bear out', 'corroborate findings|corroborating evidence', 'Isotope readings from two shipwrecks corroborated the trade model.', ALL_EXAMS],
  ['refute', '/rɪˈfjuːt/', '-', '반박하다, 오류를 입증하다', 'prove a statement or theory to be wrong', 'rebut, disprove, debunk', 'refute an assumption|decisively refute', 'Acoustic data refuted the myth that wind carried voices at Epidaurus.', ALL_EXAMS],
  ['scrutinize', '/ˈskruː.tə.naɪz/', '0', '면밀히 검증·조사하다', 'examine or inspect closely', 'examine, audit, dissect', 'scrutinize methodology|under scrutiny', 'Auditors must scrutinize sample size before scaling local pilots.', ALL_EXAMS],
  ['reconcile', '/ˈrek.ən.saɪl/', '+', '조화시키다, 절충하다', 'make conflicting goals compatible', 'harmonize, align, bridge', 'reconcile growth with conservation|reconcile views', 'Planners must reconcile housing density with heritage preservation.', ALL_EXAMS],
  ['extrapolate', '/ɪkˈstræp.ə.leɪt/', '0', '추론·외삽하다', 'extend known data to infer unknown outcomes', 'project, infer, generalize', 'extrapolate from limited data|extrapolate trends', 'Researchers cautioned against extrapolating global trends from one city.', ALL_EXAMS],
  ['postulate', '/ˈpɒs.tʃə.leɪt/', '0', '가설로 상정하다', 'suggest or assume the existence or truth of', 'hypothesize, propose, posit', 'postulate a mechanism|postulate a link', 'Early geologists postulated a gradual top-down thaw across all latitudes.', ALL_EXAMS],
  ['contend', '/kənˈtend/', '0', '주장하다, 논쟁하다', 'assert something as a position in an argument', 'argue, maintain, assert', 'critics contend|firmly contend', 'Critics contend that congestion fees place extra strain on outer-ring drivers.', ALL_EXAMS],
  ['repudiate', '/rɪˈpjuː.di.eɪt/', '-', '거부하다, 부인하다', 'refuse to accept or reject validity of', 'reject, renounce, disavow', 'repudiate an earlier model|repudiate claims', 'Subsequent meta-analyses repudiated the claim that nudges alone suffice.', GRE_IELTS],
  ['concede', '/kənˈsiːd/', '0', '인정하다, 양보하다', 'admit that something is true after resistance', 'acknowledge, admit, grant', 'concede a limitation|readily concede', 'Even proponents concede that upfront battery procurement remains costly.', ALL_EXAMS],
  ['elucidate', '/ɪˈluː.sɪ.deɪt/', '+', '명확히 해명·설명하다', 'make something clear; explain thoroughly', 'clarify, illuminate, expound', 'elucidate the mechanism|elucidate findings', 'Spectroscopy helps astronomers elucidate the chemistry of distant worlds.', ALL_EXAMS],
  ['discredit', '/dɪsˈkred.ɪt/', '-', '신빙성을 떨어뜨리다', 'harm the reputation or validity of an idea', 'undermine, debunk, invalidate', 'discredit a hypothesis|discredit a source', 'Flawed sampling methods quickly discredited the preliminary forecast.', ALL_EXAMS],
  ['underscore', '/ˌʌn.dərˈskɔːr/', '+', '강조하다, 분명히 보여주다', 'emphasize the importance of', 'highlight, stress, accentuate', 'underscore the urgency|underscore the need', 'Rising hospital outages underscore the need for backup microgrids.', ALL_EXAMS],
  ['infer', '/ɪnˈfɜːr/', '0', '추론하다', 'deduce or conclude from evidence and reasoning', 'deduce, conclude, surmise', 'infer from context|reasonably infer', 'Historians inferred merchant routes from trace tin isotopes.', ALL_EXAMS],
  ['deduce', '/dɪˈdjuːs/', '0', '연역적으로 도출하다', 'arrive at a fact or conclusion by reasoning', 'infer, conclude, derive', 'deduce logically|deduce the cause', 'From the missing spectral lines, scientists deduced water vapor.', ALL_EXAMS],
  ['validate', '/ˈvæl.ɪ.deɪt/', '+', '타당성을 입증·검증하다', 'check or prove the accuracy or validity of', 'verify, confirm, authenticate', 'validate a model|independently validate', 'Independent coastal trials validated the 40% noise reduction figure.', ALL_EXAMS],
  ['rebut', '/rɪˈbʌt/', '-', '반박하다', 'claim or prove that evidence or an accusation is false', 'refute, counter, contradict', 'rebut an objection|rebut effectively', 'A strong essay anticipates and rebuts the strongest opposing argument.', ALL_EXAMS],
  ['assert', '/əˈsɜːrt/', '0', '단언하다, 주장하다', 'state a fact or belief confidently', 'claim, declare, contend', 'assert a stance|assert without proof', 'Some commentators assert that remote work eliminates mentorship.', ALL_EXAMS],
  ['confute', '/kənˈfjuːt/', '-', '논파하다, 틀렸음을 증명하다', 'prove a person or assertion to be wrong', 'refute, disprove, demolish', 'confute a fallacy|confute critics', 'Longitudinal data confuted fears of a permanent productivity drop.', GRE_ONLY],
  ['attribute', '/əˈtrɪb.juːt/', '0', '~의 탓·원인으로 돌리다', 'regard something as being caused by', 'ascribe, credit, trace to', 'attribute A to B|widely attributed', 'Tour guides mistakenly attributed the theater’s acoustics to wind.', ALL_EXAMS],
  ['ascribe', '/əˈskraɪb/', '0', '~에 기인한다고 보다', 'regard a quality or effect as belonging to', 'attribute, assign, impute', 'ascribe motives|ascribe success to', 'Economists ascribed the turnaround to coordinated port scheduling.', GRE_TOEFL],
  ['delineate', '/dɪˈlɪn.i.eɪt/', '0', '윤곽을 명확히 기술하다', 'describe or portray precisely', 'outline, define, map out', 'delineate boundaries|clearly delineate', 'The report delineates where behavioral nudges succeed and where they fail.', ALL_EXAMS],
  ['synthesize', '/ˈsɪn.θə.saɪz/', '+', '종합하다, 통합하다', 'combine separate elements into a coherent whole', 'integrate, combine, fuse', 'synthesize evidence|synthesize findings', 'Graduate seminars train students to synthesize competing perspectives.', ALL_EXAMS],
  ['contradict', '/ˌkɒn.trəˈdɪkt/', '-', '모순되다, 정면 배치되다', 'deny the truth of or be in direct conflict with', 'conflict with, negate, oppose', 'directly contradict|contradict the text', 'In IELTS TFNG, a statement that contradicts the passage is FALSE.', ALL_EXAMS],
  ['espouse', '/ɪˈspaʊz/', '+', '(신념·정책을) 지지·채택하다', 'adopt or support a cause, belief, or way of life', 'advocate, embrace, champion', 'espouse reform|espouse a theory', 'Urban economists increasingly espouse congestion pricing models.', GRE_IELTS],
  ['advocate', '/ˈæd.və.keɪt/', '+', '옹호하다, 지지하다', 'publicly recommend or support', 'champion, endorse, promote', 'advocate for investment|strongly advocate', 'Engineers advocate pairing national grids with neighborhood storage.', ALL_EXAMS],
  ['cite', '/saɪt/', '0', '인용하다, 근거로 들다', 'refer to as evidence for or justification of an argument', 'quote, reference, invoke', 'cite empirical studies|frequently cited', 'Employees frequently cite reduced commuting stress as a key gain.', ALL_EXAMS],
  ['verify', '/ˈver.ɪ.faɪ/', '+', '확인·검증하다', 'make sure or demonstrate that something is true', 'confirm, substantiate, check', 'verify derivations|verify claims', 'Recorded lectures let learners pause and verify complex derivations.', ALL_EXAMS],
  ['speculate', '/ˈspek.jə.leɪt/', '0', '추측하다, 가설을 세우다', 'form a theory without firm evidence', 'conjecture, guess, hypothesize', 'speculate about causes|mere speculation', 'Avoid selecting answers that merely speculate beyond the passage.', ALL_EXAMS],
  ['warrant', '/ˈwɒr.ənt/', '+', '정당화하다, 필요로 하다', 'justify or necessitate a certain course of action', 'justify, merit, call for', 'warrant caution|warrant further study', 'The modest sample size was small enough to warrant caution.', ALL_EXAMS],
];

// 3. 정책·경제·사회·도시 핵심 (30 words)
const POLICY_ECON_ROWS: RawVocabRow[] = [
  ['viable', '/ˈvaɪ.ə.bəl/', '+', '실현 가능한, 지속 가능한', 'capable of working successfully; feasible', 'feasible, workable, sustainable', 'economically viable|viable alternative', 'Falling battery costs made neighborhood microgrids economically viable.', ALL_EXAMS],
  ['prohibitive', '/prəˈhɪb.ə.tɪv/', '-', '감당 못 할 만큼 비싼', 'so high in cost as to prevent adoption', 'exorbitant, unaffordable, steep', 'prohibitive upfront costs|prohibitively expensive', 'Subsidies help households overcome prohibitive upfront solar costs.', ALL_EXAMS],
  ['equitable', '/ˈek.wɪ.tə.bəl/', '+', '공정한, 형평성 있는', 'fair and impartial in distribution', 'fair, just, balanced', 'equitable access|equitable transition', 'Reinvesting toll revenue into buses creates an equitable transit system.', ALL_EXAMS],
  ['disparity', '/dɪˈspær.ə.ti/', '-', '격차, 불균형', 'a great difference or inequality', 'gap, inequality, imbalance', 'widening disparity|regional disparity', 'Scholarships narrow the disparity between urban and rural schools.', ALL_EXAMS],
  ['allocation', '/ˌæl.əˈkeɪ.ʃən/', '0', '배분, 할당', 'distribution of resources for specific purposes', 'distribution, allotment, budgeting', 'budget allocation|resource allocation', 'Transparent budget allocation strengthens citizen trust in local taxes.', ALL_EXAMS],
  ['incentivize', '/ɪnˈsen.tɪ.vaɪz/', '+', '유인을 제공하다, 장려하다', 'encourage action through rewards or policy', 'motivate, encourage, stimulate', 'incentivize conservation|financially incentivize', 'Tax rebates incentivize landlords to upgrade inefficient boilers.', ALL_EXAMS],
  ['subsidize', '/ˈsʌb.sɪ.daɪz/', '+', '보조금을 지급하다', 'support financially with public funds', 'fund, underwrite, finance', 'subsidize public transit|heavily subsidized', 'Cities often subsidize off-peak commuter rail to ease highway loads.', ALL_EXAMS],
  ['mandate', '/ˈmæn.deɪt/', '0', '의무화하다; 공식 명령', 'officially require or authorize', 'require, decree, directive', 'policy mandate|mandate disclosure', 'Several regions mandate solar panels on newly constructed warehouses.', ALL_EXAMS],
  ['jurisdiction', '/ˌdʒʊə.rɪsˈdɪk.ʃən/', '0', '관할권, 사법·행정 구역', 'official power to make legal decisions in an area', 'authority, domain, territory', 'municipal jurisdiction|overlapping jurisdictions', 'Cross-border air pollution requires cooperation across jurisdictions.', ALL_EXAMS],
  ['infrastructure', '/ˈɪn.frə.strʌk.tʃər/', '0', '사회기반시설, 인프라', 'basic physical and organizational facilities', 'public works, utilities, facilities', 'green infrastructure|aging infrastructure', 'Modernizing aging power infrastructure prevents heatwave outages.', ALL_EXAMS],
  ['deficit', '/ˈdef.ɪ.sɪt/', '-', '적자, 부족분', 'amount by which something falls short', 'shortfall, shortage, gap', 'fiscal deficit|infrastructure deficit', 'Municipalities must weigh transit investments against budget deficits.', ALL_EXAMS],
  ['surplus', '/ˈsɜːr.pləs/', '+', '잉여, 흑자', 'amount left over when requirements are met', 'excess, remainder, reserve', 'energy surplus|budget surplus', 'Microgrids store midday solar surplus for evening peak demand.', ALL_EXAMS],
  ['austerity', '/ɔːˈster.ə.ti/', '-', '긴축 재정', 'strict economic policies to cut public spending', 'belt-tightening, frugality, restraint', 'fiscal austerity|austerity measures', 'Prolonged austerity measures delayed essential hospital upgrades.', GRE_IELTS],
  ['privatize', '/ˈpraɪ.və.taɪz/', '0', '민영화하다', 'transfer a service from public to private ownership', 'commercialize, denationalize', 'privatize utilities|partially privatized', 'Debates persist over whether to privatize regional rail operators.', ALL_EXAMS],
  ['deregulate', '/ˌdiːˈreɡ.jə.leɪt/', '0', '규제를 완화·철폐하다', 'remove regulations or restrictions in an industry', 'liberalize, loosen rules', 'deregulate energy markets|deregulation', 'Policymakers disagree on whether to deregulate emerging AI services.', ALL_EXAMS],
  ['monopoly', '/məˈnɒp.ə.li/', '-', '독점', 'exclusive possession or control of a trade or service', 'dominance, sole control', 'natural monopoly|break a monopoly', 'Lack of competition in a monopoly often leads to higher user fees.', ALL_EXAMS],
  ['tariff', '/ˈtær.ɪf/', '0', '관세, 공공요금표', 'tax on imports or schedule of utility charges', 'duty, levy, rate schedule', 'import tariff|peak-hour tariff', 'Time-of-use electricity tariffs encourage off-peak EV charging.', ALL_EXAMS],
  ['revenue', '/ˈrev.ə.njuː/', '+', '세수, 수익', 'income generated by a government or business', 'income, proceeds, receipts', 'tax revenue|reinvest revenue', 'Cities reinvest congestion toll revenue directly into electric buses.', ALL_EXAMS],
  ['fiscal', '/ˈfɪs.kəl/', '0', '재정의, 국고의', 'relating to government revenue and public spending', 'budgetary, financial, public-finance', 'fiscally prudent|fiscal constraints', 'Fiscally prudent planners evaluate lifecycle savings, not just sticker price.', ALL_EXAMS],
  ['monetary', '/ˈmʌn.ɪ.tər.i/', '0', '통화의, 금전적인', 'relating to money or currency policy', 'financial, pecuniary, currency', 'monetary incentives|monetary policy', 'Non-monetary benefits like cleaner air rarely appear in narrow ledgers.', ALL_EXAMS],
  ['inflation', '/ɪnˈfleɪ.ʃən/', '-', '인플레이션, 물가 상승', 'general increase in prices and fall in purchasing value', 'price surge, escalation', 'outpace inflation|inflationary pressure', 'Construction material inflation pushed several highway bids over budget.', ALL_EXAMS],
  ['recession', '/rɪˈseʃ.ən/', '-', '경기 침체', 'period of temporary economic decline', 'downturn, slump, contraction', 'economic recession|weather a recession', 'Counter-cyclical public works can cushion jobs during a recession.', ALL_EXAMS],
  ['compliance', '/kəmˈplaɪ.əns/', '+', '규정 준수, 순응', 'acting in accordance with rules or standards', 'adherence, conformity, obedience', 'regulatory compliance|ensure compliance', 'Automated monitoring simplifies emissions compliance for small factories.', ALL_EXAMS],
  ['accountability', '/əˌkaʊn.təˈbɪl.ə.ti/', '+', '책임성, 투명한 소명 의무', 'fact or condition of being responsible and answerable', 'responsibility, transparency, oversight', 'public accountability|algorithmic accountability', 'Independent audits strengthen public accountability for green budgets.', ALL_EXAMS],
  ['governance', '/ˈɡʌv.ə.nəns/', '0', '거버넌스, 통치·운영 체계', 'manner of governing or managing institutions', 'administration, stewardship, oversight', 'AI governance|urban governance', 'Effective AI governance balances innovation speed with citizen privacy.', ALL_EXAMS],
  ['sustainability', '/səˌsteɪ.nəˈbɪl.ə.ti/', '+', '지속가능성', 'avoidance of resource depletion for long-term balance', 'durability, viability, ecological balance', 'urban sustainability|environmental sustainability', 'Campus energy dashboards turned sustainability into a measurable habit.', ALL_EXAMS],
  ['urbanization', '/ˌɜːr.bə.naɪˈzeɪ.ʃən/', '0', '도시화', 'process of making an area more urban', 'city growth, metropolitan expansion', 'rapid urbanization|manage urbanization', 'Rapid urbanization intensifies demand for stormwater-absorbing green roofs.', ALL_EXAMS],
  ['gentrification', '/ˌdʒen.trɪ.fɪˈkeɪ.ʃən/', '-', '젠트리피케이션 (원주민 밀려남)', 'renovation of districts that raises rents and displaces residents', 'upscaling, displacement', 'curb gentrification|urban gentrification', 'New transit hubs must pair with rent protections to prevent gentrification.', ENG_EXAMS],
  ['bureaucracy', '/bjʊəˈrɒk.rə.si/', '-', '관료주의, 과도한 행정 절차', 'excessively complicated administrative procedure', 'red tape, officialdom', 'cut bureaucracy|entrenched bureaucracy', 'Streamlining permit bureaucracy sped up rooftop solar approvals.', ALL_EXAMS],
  ['consensus', '/kənˈsen.səs/', '+', '합의, 의견 일치', 'general agreement among a group', 'agreement, accord, harmony', 'scientific consensus|build consensus', 'Transparent pilot outcomes helped build consensus among skeptical voters.', ALL_EXAMS],
];

// 4. 학술 논조·평가 형용사 (30 words)
const TONE_EVAL_ROWS: RawVocabRow[] = [
  ['equivocal', '/ɪˈkwɪv.ə.kəl/', '-', '모호한, 양면적인', 'open to more than one interpretation', 'ambiguous, evasive, unclear', 'equivocal results|equivocal stance', 'Initial trial results remained equivocal until researchers doubled sample size.', ALL_EXAMS],
  ['tentative', '/ˈten.tə.tɪv/', '0', '잠정적인, 시험적인', 'not certain or fixed; provisional', 'provisional, preliminary, cautious', 'tentative conclusion|tentative timeline', 'Because the fossil record is sparse, the chronology remains tentative.', ALL_EXAMS],
  ['pragmatic', '/præɡˈmæt.ɪk/', '+', '실용적인, 현실적인', 'dealing with problems sensibly and realistically', 'practical, realistic, sensible', 'pragmatic compromise|pragmatic policy', 'Hybrid seminars represent a pragmatic compromise between flexibility and debate.', ALL_EXAMS],
  ['ubiquitous', '/juːˈbɪk.wɪ.təs/', '0', '어디에나 있는, 보편화된', 'present or found everywhere', 'pervasive, omnipresent, widespread', 'become ubiquitous|ubiquitous devices', 'As AI assistants become ubiquitous, evaluation standards must evolve.', ALL_EXAMS],
  ['salient', '/ˈseɪ.li.ənt/', '+', '가장 두드러진, 핵심적인', 'most noticeable or important', 'prominent, notable, striking', 'salient feature|salient trend', 'The most salient shift in the chart is solar overtaking wind by 2021.', ALL_EXAMS],
  ['prudent', '/ˈpruː.dənt/', '+', '신중한, 선견지명 있는', 'showing care and thought for the future', 'judicious, wise, farsighted', 'fiscally prudent|prudent investment', 'Upgrading flood barriers before extreme storms arrive is fiscally prudent.', ALL_EXAMS],
  ['ambivalent', '/æmˈbɪv.ə.lənt/', '0', '양가감정이 있는, 찬반이 공존하는', 'having mixed feelings or contradictory ideas', 'conflicted, uncertain, torn', 'ambivalent attitude|remain ambivalent', 'Residents felt ambivalent about higher upfront taxes despite cleaner air.', ALL_EXAMS],
  ['plausible', '/ˈplɔː.zə.bəl/', '+', '타당한, 그럴듯한', 'seeming reasonable or probable', 'credible, believable, logical', 'plausible explanation|economically plausible', 'Corrugated limestone filtering offered a far more plausible acoustic model.', ALL_EXAMS],
  ['stringent', '/ˈstrɪn.dʒənt/', '0', '엄격한, 까다로운', 'strict, precise, and exacting', 'strict, rigorous, demanding', 'stringent emissions rules|stringent criteria', 'Stringent safety rules reduced industrial solvent leaks by half.', ALL_EXAMS],
  ['lenient', '/ˈliː.ni.ənt/', '0', '관대한, 느슨한', 'more merciful or tolerant than expected', 'permissive, lax, forgiving', 'lenient enforcement|lenient penalties', 'Overly lenient fines failed to deter illegal commercial dumping.', ALL_EXAMS],
  ['arbitrary', '/ˈɑːr.bɪ.trər.i/', '-', '자의적인, 임의적인', 'based on random choice rather than reason', 'capricious, random, unreasoned', 'arbitrary cutoff|seemingly arbitrary', 'Critics argued that a flat curfew without traffic data felt arbitrary.', ALL_EXAMS],
  ['inherent', '/ɪnˈher.ənt/', '0', '내재된, 본질적인', 'existing as a permanent, essential attribute', 'intrinsic, built-in, innate', 'inherent trade-off|inherent limitation', 'Every battery chemistry carries an inherent trade-off between weight and cost.', ALL_EXAMS],
  ['integral', '/ˈɪn.tɪ.ɡrəl/', '+', '필수 불가결한', 'necessary to make a whole complete', 'essential, vital, indispensable', 'integral component|integral part', 'Asynchronous review has become an integral part of quantitative courses.', ALL_EXAMS],
  ['paramount', '/ˈpær.ə.maʊnt/', '+', '최우선적인, 지극히 중요한', 'more important than anything else', 'supreme, foremost, overriding', 'of paramount importance|paramount concern', 'Protecting hospital power during heatwaves is of paramount importance.', ALL_EXAMS],
  ['negligible', '/ˈneɡ.lɪ.dʒə.bəl/', '-', '무시해도 될 만큼 미미한', 'so small or unimportant as to be not worth considering', 'trivial, minimal, insignificant', 'negligible effect|negligible delay', 'Coordinated arrival slots kept shipping delays nearly negligible.', ALL_EXAMS],
  ['profound', '/prəˈfaʊnd/', '+', '심오한, 지대한', 'very great or intense; showing deep insight', 'deep, far-reaching, substantial', 'profound impact|profound shift', 'Microgrid adoption could have a profound impact on coastal resilience.', ALL_EXAMS],
  ['superficial', '/ˌsuː.pərˈfɪʃ.əl/', '-', '피상적인, 표면적인', 'existing or occurring at the surface only; shallow', 'shallow, cursory, skin-deep', 'superficial grasp|superficial fix', 'Rapid screen skimming often yields only a superficial grasp of arguments.', ALL_EXAMS],
  ['tenuous', '/ˈten.ju.əs/', '-', '빈약한, 설득력이 약한', 'very weak or slight', 'flimsy, shaky, fragile', 'tenuous link|tenuous evidence', 'Reviewers noted only a tenuous link between highway width and growth.', GRE_IELTS],
  ['compelling', '/kəmˈpel.ɪŋ/', '+', '설득력 있는, 강력한', 'evoking interest or conviction powerfully', 'convincing, persuasive, forceful', 'compelling evidence|compelling case', 'A 40% underwater noise drop offers compelling evidence for speed limits.', ALL_EXAMS],
  ['rigorous', '/ˈrɪɡ.ər.əs/', '+', '엄밀한, 철저한', 'extremely thorough, exhaustive, or accurate', 'thorough, meticulous, strict', 'rigorous testing|rigorous peer review', 'Rigorous peer review prevents premature claims from shaping public health.', ALL_EXAMS],
  ['comprehensive', '/ˌkɒm.prɪˈhen.sɪv/', '+', '포괄적인, 종합적인', 'complete and including all or nearly all elements', 'thorough, exhaustive, all-encompassing', 'comprehensive reform|comprehensive audit', 'A comprehensive strategy pairs behavioral nudges with transit investment.', ALL_EXAMS],
  ['unprecedented', '/ʌnˈpres.ɪ.den.tɪd/', '0', '전례 없는', 'never done or known before', 'unparalleled, unmatched, novel', 'unprecedented scale|unprecedented warming', 'Arctic permafrost regions are undergoing warming at an unprecedented pace.', ALL_EXAMS],
  ['obsolete', '/ˌɒb.səˈliːt/', '-', '구식이 된, 쓸모없어진', 'no longer produced or used; out of date', 'outdated, antiquated, redundant', 'render obsolete|obsolete technology', 'Microgrids do not render national transmission lines obsolete.', ALL_EXAMS],
  ['resilient', '/rɪˈzɪl.jənt/', '+', '회복탄력성이 높은', 'able to withstand or recover quickly from difficult conditions', 'robust, adaptable, hardy', 'climate-resilient|resilient grid', 'Distributed generation makes municipal power far more resilient.', ALL_EXAMS],
  ['vulnerable', '/ˈvʌl.nər.ə.bəl/', '-', '취약한', 'exposed to the possibility of being harmed', 'susceptible, exposed, fragile', 'vulnerable populations|vulnerable lines', 'Long-distance overhead lines remain vulnerable to extreme windstorms.', ALL_EXAMS],
  ['detrimental', '/ˌdet.rɪˈmen.təl/', '-', '해로운, 악영향을 미치는', 'tending to cause harm', 'harmful, damaging, injurious', 'detrimental effect|detrimental to health', 'Unchecked shipping noise is detrimental to baleen whale breeding.', ALL_EXAMS],
  ['beneficial', '/ˌben.ɪˈfɪʃ.əl/', '+', '유익한, 이로운', 'resulting in good; favorable or advantageous', 'advantageous, constructive, helpful', 'mutually beneficial|beneficial outcome', 'Green roofs are simultaneously beneficial for cooling and flood control.', ALL_EXAMS],
  ['conducive', '/kənˈdjuː.sɪv/', '+', '~에 도움이 되는, 좋은 환경을 만드는', 'making a certain situation or outcome likely', 'favorable, helpful, instrumental', 'conducive to deep focus|conducive environment', 'Quiet libraries remain more conducive to deep reading than crowded cafes.', ALL_EXAMS],
  ['feasible', '/ˈfiː.zə.bəl/', '+', '실행 가능한', 'possible to do easily or conveniently', 'viable, practicable, achievable', 'technically feasible|economically feasible', 'Installing smart thermostats proved both affordable and technically feasible.', ALL_EXAMS],
  ['contentious', '/kənˈten.ʃəs/', '-', '논란이 많은, 논쟁적인', 'causing or likely to cause heated argument', 'controversial, disputed, divisive', 'contentious issue|contentious policy', 'Downtown congestion tolls remain a contentious municipal debate.', ALL_EXAMS],
];

// 5. GRE·최상위 고빈출 정밀 어휘 (30 words)
const GRE_PRECISION_ROWS: RawVocabRow[] = [
  ['ephemeral', '/ɪˈfem.ər.əl/', '-', '일시적인, 단명하는', 'lasting for a very short time', 'transient, fleeting, short-lived', 'ephemeral gains|ephemeral fad', 'Durable infrastructure outlasts ephemeral consumer trends.', ALL_EXAMS],
  ['anomalous', '/əˈnɒm.ə.ləs/', '0', '이례적인, 변칙적인', 'deviating from what is standard or expected', 'atypical, aberrant, irregular', 'anomalous reading|statistically anomalous', 'Scientists investigated the anomalous spike rather than discarding it.', GRE_TOEFL],
  ['esoteric', '/ˌes.əˈter.ɪk/', '-', '난해한, 소수만 이해하는', 'understood by only a small specialist group', 'arcane, obscure, recondite', 'esoteric jargon|seemingly esoteric', 'Seemingly esoteric physics research often yields vital medical tools.', GRE_IELTS],
  ['capricious', '/kəˈprɪʃ.əs/', '-', '변덕스러운, 예측 불가한', 'given to sudden unaccountable changes', 'mercurial, fickle, erratic', 'capricious weather|capricious policy', 'Coastal farmers face increasingly capricious monsoon timing.', GRE_ONLY],
  ['fastidious', '/fæˈstɪd.i.əs/', '0', '극도로 꼼꼼한, 까다로운', 'very attentive to accuracy and detail', 'meticulous, scrupulous, exacting', 'fastidious calibration|fastidious notes', 'Fastidious spectrometer calibration removed background noise.', GRE_ONLY],
  ['reticent', '/ˈret.ɪ.sənt/', '0', '과묵한, 쉽게 드러내지 않는', 'not revealing thoughts or feelings readily', 'reserved, taciturn, guarded', 'reticent to endorse|remain reticent', 'Officials remained reticent to raise parking fees before elections.', GRE_IELTS],
  ['laconic', '/ləˈkɒn.ɪk/', '0', '간결한, 말수가 극도로 적은', 'using very few words', 'concise, terse, succinct', 'laconic reply|laconic style', 'Her laconic summary captured the entire audit in three sentences.', GRE_ONLY],
  ['loquacious', '/ləˈkweɪ.ʃəs/', '0', '수다스러운, 말이 많은', 'tending to talk a great deal', 'garrulous, talkative, voluble', 'loquacious host|unexpectedly loquacious', 'Unlike his laconic mentor, the junior researcher was loquacious.', GRE_ONLY],
  ['pernicious', '/pəˈnɪʃ.əs/', '-', '치명적으로 해로운, 은밀히 해치는', 'having a harmful effect gradually or subtly', 'destructive, deleterious, baneful', 'pernicious effect|pernicious bias', 'Unchecked algorithmic bias can have a pernicious effect on hiring.', GRE_IELTS],
  ['benign', '/bɪˈnaɪn/', '+', '온화한, 무해한, 양성의', 'gentle and kindly; not harmful in effect', 'harmless, mild, favorable', 'benign outcome|environmentally benign', 'What appeared to be a benign software glitch soon stalled transit ticketing.', ALL_EXAMS],
  ['banal', '/bəˈnɑːl/', '-', '진부한, 뻔한', 'so lacking in originality as to be obvious and boring', 'trite, hackneyed, mundane', 'banal cliché|banal remark', 'Memorized templates sound banal to trained IELTS examiners.', GRE_IELTS],
  ['candid', '/ˈkæn.dɪd/', '+', '솔직한, 가식 없는', 'truthful and straightforward; frank', 'frank, forthright, blunt', 'candid assessment|candid feedback', 'Candid peer reviews helped our lab fix flawed experimental controls.', ALL_EXAMS],
  ['cynical', '/ˈsɪn.ɪ.kəl/', '-', '냉소적인', 'believing people are motivated purely by self-interest', 'skeptical, distrustful, jaded', 'cynical view|grow cynical', 'Voters grew cynical when temporary tolls were never invested in transit.', ALL_EXAMS],
  ['didactic', '/daɪˈdæk.tɪk/', '0', '교훈적인, (지나치게) 가르치려 드는', 'intended to teach, sometimes patronizingly', 'instructive, pedagogical, moralizing', 'didactic tone|overly didactic', 'Critics found the documentary overly didactic rather than exploratory.', GRE_ONLY],
  ['disparate', '/ˈdɪs.pər.ət/', '0', '이질적인, 완전히 다른', 'essentially different in kind; not comparable', 'divergent, distinct, dissimilar', 'disparate datasets|disparate disciplines', 'Interdisciplinary teams integrate disparate datasets into coherent models.', ALL_EXAMS],
  ['ebullient', '/ɪˈbʌl.jənt/', '+', '열정 넘치는, 활기찬', 'cheerful and full of energy', 'exuberant, buoyant, enthusiastic', 'ebullient optimism|ebullient tone', 'Investors’ ebullient optimism cooled once battery supply bottlenecks emerged.', GRE_ONLY],
  ['enervate', '/ˈen.ə.veɪt/', '-', '기력을 쇠진시키다, 약화시키다', 'cause someone to feel drained of energy', 'exhaust, debilitate, sap', 'enervate morale|enervating heat', 'Two-hour daily commutes enervate workers before meetings even start.', GRE_ONLY],
  ['engender', '/ɪnˈdʒen.dər/', '0', '야기하다, 낳다', 'cause or give rise to a feeling or situation', 'generate, breed, foster', 'engender trust|engender resentment', 'Transparent pilot reports engender lasting community trust.', GRE_IELTS],
  ['erudite', '/ˈer.ʊ.daɪt/', '+', '박식한, 학식 깊은', 'having or showing great scholarly knowledge', 'learned, scholarly, knowledgeable', 'erudite treatise|erudite commentary', 'The professor’s erudite lecture connected archaeology with geochemistry.', GRE_ONLY],
  ['iconoclast', '/aɪˈkɒn.ə.klæst/', '0', '인습 타파주의자', 'person who attacks cherished beliefs or institutions', 'rebel, maverick, nonconformist', 'scientific iconoclast|bold iconoclast', 'Once dismissed as an iconoclast, the biologist transformed reef ecology.', GRE_ONLY],
  ['immutable', '/ɪˈmjuː.tə.bəl/', '0', '불변의, 바꿀 수 없는', 'unchanging over time or unable to be changed', 'unchangeable, fixed, permanent', 'immutable law|far from immutable', 'Coral thermal limits turned out to be far from immutable.', GRE_TOEFL],
  ['lucid', '/ˈluː.sɪd/', '+', '명쾌한, 명료한', 'expressed clearly; easy to understand', 'clear, coherent, articulate', 'lucid explanation|lucid prose', 'A lucid thesis statement guides examiners effortlessly through your essay.', ALL_EXAMS],
  ['magnanimous', '/mæɡˈnæn.ɪ.məs/', '+', '관대한, 도량 넓은', 'generous or forgiving, especially toward a rival', 'generous, noble, benevolent', 'magnanimous gesture|magnanimous concession', 'A magnanimous concession acknowledges valid points from opposing critics.', GRE_ONLY],
  ['mollify', '/ˈmɒl.ɪ.faɪ/', '+', '달래다, 누그러뜨리다', 'appease the anger or anxiety of someone', 'appease, placate, soothe', 'mollify critics|mollify commuters', 'Free shuttle passes helped mollify commuters upset by downtown tolls.', GRE_ONLY],
  ['obdurate', '/ˈɒb.djʊ.rət/', '-', '완고한, 고집 센', 'stubbornly refusing to change one’s opinion', 'stubborn, obstinate, unyielding', 'obdurate opposition|remain obdurate', 'Despite clear cost savings, obdurate agencies resisted digital records.', GRE_ONLY],
  ['ostentatious', '/ˌɒs.tenˈteɪ.ʃəs/', '-', '과시적인, 허세 부리는', 'characterized by vulgar or pretentious display', 'showy, flamboyant, pretentious', 'ostentatious display|ostentatious monument', 'Planners favored functional bike corridors over ostentatious plazas.', GRE_ONLY],
  ['pedantic', '/pɪˈdæn.tɪk/', '-', '현학적인, 사소한 규칙에 얽매인', 'excessively concerned with minor details or rules', 'nitpicking, dogmatic, bookish', 'pedantic critique|overly pedantic', 'Good coaching fixes high-impact logic errors instead of pedantic trivia.', GRE_ONLY],
  ['prescient', '/ˈpres.i.ənt/', '+', '선견지명이 있는', 'having or showing knowledge of events before they happen', 'farsighted, prophetic, visionary', 'remarkably prescient|prescient warning', 'Early warnings about urban heat islands proved remarkably prescient.', GRE_IELTS],
  ['taciturn', '/ˈtæs.ɪ.tɜːrn/', '0', '말수가 적은, 과묵한', 'reserved or uncommunicative in speech', 'reticent, quiet, unforthcoming', 'taciturn observer|typically taciturn', 'Though typically taciturn in large halls, she excelled in small seminars.', GRE_ONLY],
  ['zealous', '/ˈzel.əs/', '0', '열성적인, 열광적인', 'having or showing great energy or enthusiasm', 'fervent, ardent, passionate', 'zealous advocate|overly zealous', 'Even zealous supporters of AI tutors admit live debate remains vital.', GRE_IELTS],
];

// 6. 데이터·과학·차트·비교 (30 words)
const DATA_TREND_ROWS: RawVocabRow[] = [
  ['outpace', '/ˌaʊtˈpeɪs/', '+', '속도를 앞지르다, 추월하다', 'rise or improve faster than something else', 'surpass, overtake, exceed', 'outpace wind power|outpace inflation', 'Solar capacity growth sharply outpaced wind expansion after 2019.', ALL_EXAMS],
  ['plateau', '/plæˈtoʊ/', '0', '정체기에 접어들다', 'reach a state of little or no change after growth', 'level off, stabilize, flatten', 'reach a plateau|plateau at 44 MW', 'Car ownership climbed for a decade before beginning to plateau.', ENG_EXAMS],
  ['fluctuate', '/ˈflʌk.tʃu.eɪt/', '0', '변동하다, 오르내리다', 'rise and fall irregularly in number or amount', 'oscillate, vary, swing', 'fluctuate seasonally|minor fluctuations', 'Solar output fluctuates seasonally, requiring battery storage buffers.', ENG_EXAMS],
  ['disproportionate', '/ˌdɪs.prəˈpɔːr.ʃən.ət/', '-', '불균형적인, 비율 대비 과도한', 'too large or small in comparison with something else', 'skewed, inordinate, excessive', 'disproportionate impact|disproportionate share', 'Abrupt thaw affects under 20% of Arctic land yet has a disproportionate impact.', ALL_EXAMS],
  ['concomitant', '/kənˈkɒm.ɪ.tənt/', '0', '수반되는, 동시에 발생하는', 'naturally accompanying or associated with', 'concurrent, accompanying, parallel', 'concomitant decline|concomitant rise', 'Higher solar share drove a concomitant drop in carbon intensity.', GRE_IELTS],
  ['marginal', '/ˈmɑːr.dʒɪ.nəl/', '0', '미미한, 근소한', 'minor and not important; slight', 'slight, minimal, modest', 'marginal gain|marginal cost', 'Expanding the highway yielded only a marginal cut in rush-hour delays.', ALL_EXAMS],
  ['plummet', '/ˈplʌm.ɪt/', '-', '급락하다, 수직 낙하하다', 'fall or drop straight down at high speed', 'plunge, tumble, nosedive', 'plummet sharply|emissions plummeted', 'Grid carbon intensity plummeted from 420 to 210 g/kWh over ten years.', ENG_EXAMS],
  ['surge', '/sɜːrdʒ/', '+', '급증하다, 치솟다', 'increase suddenly and powerfully', 'soar, spike, jump', 'surge dramatically|demand surged', 'Clean battery installations surged once procurement costs dropped.', ENG_EXAMS],
  ['soar', '/sɔːr/', '+', '치솟다, 급등하다', 'increase rapidly above the usual level', 'skyrocket, surge, climb steeply', 'soar to a peak|costs soared', 'Solar generation soared nearly fivefold between 2015 and 2025.', ENG_EXAMS],
  ['stagnate', '/stæɡˈneɪt/', '-', '정체되다, 침체하다', 'cease developing; become inactive or dull', 'stall, plateau, languish', 'stagnate for years|wages stagnate', 'Without R&D funding, domestic clean-tech exports risked stagnating.', ALL_EXAMS],
  ['diverge', '/daɪˈvɜːrdʒ/', '0', '갈라지다, 격차가 벌어지다', 'separate from another route and go in different directions', 'split, branch off, separate', 'diverge sharply|trends diverge', 'After 2019, solar and wind growth trajectories diverged sharply.', ALL_EXAMS],
  ['converge', '/kənˈvɜːrdʒ/', '0', '수렴하다, 한 점으로 모이다', 'tend to meet at a point or become similar', 'merge, meet, align', 'converge on a solution|data converge', 'Multiple climate models converge on rapid Arctic warming.', ALL_EXAMS],
  ['correlate', '/ˈkɒr.ə.leɪt/', '0', '상관관계가 있다', 'have a mutual relationship or connection', 'link, correspond, associate', 'strongly correlate|correlate with', 'Slower vessel speeds correlate strongly with lower underwater noise.', ALL_EXAMS],
  ['skew', '/skjuː/', '-', '왜곡하다, 한쪽으로 치우치다', 'make biased or distorted in a certain direction', 'distort, bias, slant', 'skew the average|heavily skewed', 'A few extreme outliers can skew mean household income figures.', ALL_EXAMS],
  ['outlier', '/ˈaʊt.laɪ.ər/', '0', '이상치, 예외적 표본', 'observation lying at an abnormal distance from others', 'anomaly, exception, extreme value', 'statistical outlier|exclude outliers', 'Check whether an outlier reflects a sensor error or a real discovery.', ALL_EXAMS],
  ['baseline', '/ˈbeɪs.laɪn/', '0', '기준선, 초기 측정치', 'minimum or starting point used for comparisons', 'benchmark, reference point', 'baseline measurement|above baseline', 'The 2015 carbon level served as the ten-year municipal baseline.', ALL_EXAMS],
  ['threshold', '/ˈθreʃ.hoʊld/', '0', '임계점, 기준선', 'level or point at which something begins to happen', 'tipping point, limit, cutoff', 'thermal threshold|cross a threshold', 'Early models assumed all coral reefs shared one thermal threshold.', ALL_EXAMS],
  ['magnitude', '/ˈmæɡ.nɪ.tjuːd/', '0', '규모, 크기, 중대성', 'great size or extent of something', 'scale, scope, extent', 'order of magnitude|sheer magnitude', 'Maps underestimated the magnitude of abrupt Arctic hillslope collapse.', ALL_EXAMS],
  ['trajectory', '/trəˈdʒek.tər.i/', '0', '궤적, 추이, 진행 방향', 'path followed by a trend or development over time', 'path, course, trendline', 'upward trajectory|alter the trajectory', 'Coordinated transit funding shifted the city onto a lower-carbon trajectory.', ALL_EXAMS],
  ['proportion', '/prəˈpɔːr.ʃən/', '0', '비율, 비중', 'part, share, or number considered in comparative relation', 'share, ratio, fraction', 'growing proportion|in proportion to', 'A growing proportion of electricity now comes from distributed solar.', ALL_EXAMS],
  ['aggregate', '/ˈæɡ.rɪ.ɡət/', '0', '총합, 집계된', 'whole formed by combining several separate elements', 'total, combined, cumulative', 'aggregate demand|in the aggregate', 'In the aggregate, small rooftop arrays match a full power plant.', ALL_EXAMS],
  ['cumulative', '/ˈkjuː.mjə.lə.tɪv/', '0', '누적된, 점증하는', 'increasing in quantity or force by successive additions', 'accumulated, collective, compounded', 'cumulative effect|cumulative emissions', 'The cumulative savings over ten years far outweigh installation fees.', ALL_EXAMS],
  ['exponential', '/ˌek.spəˈnen.ʃəl/', '0', '기하급수적인', 'becoming more and more rapid', 'rapid, accelerating, geometric', 'exponential growth|exponential rise', 'Battery storage deployment followed an exponential curve after 2020.', ALL_EXAMS],
  ['linear', '/ˈlɪn.i.ər/', '0', '선형적인, 일정 속도의', 'progressing uniformly from one stage to another', 'steady, gradual, straight-line', 'linear model|non-linear shift', 'Linear thaw models missed sudden ice-wedge slumping events.', ALL_EXAMS],
  ['empirical', '/ɪmˈpɪr.ɪ.kəl/', '+', '실증적인, 경험·관측에 근거한', 'based on observation or experience rather than pure theory', 'observational, experimental, data-backed', 'empirical evidence|empirical study', 'Empirical pilot data resolved the debate more effectively than theory.', ALL_EXAMS],
  ['quantitative', '/ˈkwɒn.tɪ.tə.tɪv/', '0', '정량적인, 수치 기반의', 'relating to measuring quantity or numerical data', 'numerical, statistical, measurable', 'quantitative analysis|quantitative rigor', 'Pairing quantitative rigor with ethics prepares graduates for real decisions.', ALL_EXAMS],
  ['qualitative', '/ˈkwɒl.ɪ.tə.tɪv/', '0', '정성적인, 질적인', 'relating to qualities and descriptive depth rather than numbers', 'descriptive, contextual, interpretive', 'qualitative interview|qualitative shift', 'Qualitative interviews explained why residents hesitated over new taxes.', ALL_EXAMS],
  ['hypothesis', '/haɪˈpɒθ.ə.sɪs/', '0', '가설', 'proposed explanation made as a starting point for investigation', 'theory, premise, proposition', 'test a hypothesis|working hypothesis', 'Shipwreck isotope data overturned the royal-expedition hypothesis.', ALL_EXAMS],
  ['variable', '/ˈveə.ri.ə.bəl/', '0', '변수; 가변적인', 'element or factor liable to vary or change', 'factor, parameter, fluctuating', 'control variables|confounding variable', 'Researchers isolated vessel speed while controlling seasonal variables.', ALL_EXAMS],
  ['anomaly', '/əˈnɒm.ə.li/', '0', '이상 현상, 예외 사례', 'something that deviates from what is standard or expected', 'irregularity, deviation, outlier', 'statistical anomaly|explain an anomaly', 'What first looked like an anomaly revealed a hidden ocean current.', ALL_EXAMS],
];

export const RICH_FSRS_VOCAB_DECK: RichFSRSCard[] = [
  ...hydrateCategory('cause_change', 'core180', CAUSE_CHANGE_ROWS),
  ...hydrateCategory('evidence_arg', 'core180', EVIDENCE_ARG_ROWS),
  ...hydrateCategory('policy_econ', 'core180', POLICY_ECON_ROWS),
  ...hydrateCategory('tone_eval', 'core180', TONE_EVAL_ROWS),
  ...hydrateCategory('gre_precision', 'gre_adv', GRE_PRECISION_ROWS),
  ...hydrateCategory('data_trend', 'core180', DATA_TREND_ROWS),
];
