import type { AttemptRecord } from '../data/examBank';
import type { PersonalTemplateItem, SpokenAttemptLog } from './personalCoachTools';
import type { GrammarMistakeEntry } from './grammarMistakeLog';
import type { FSRSCard, HermesSkill, WeaknessNode } from '../types/bandon';
import type { BandOnCloudPayload } from './supabaseSync';

function timeOf(value: string | undefined): number {
  if (!value || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return 0;
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : 0;
}

function chronological<T>(left: T[] | undefined, right: T[], key: (v:T)=>string, time: (v:T)=>number): T[] {
  const records = new Map<string,T>();
  for (const item of [...right, ...(left??[])]) {
    const id = key(item);
    if (!id) continue;
    const old = records.get(id);
    if (!old || time(item) > time(old)) records.set(id,item);
  }
  return [...records.values()].sort((a,b)=>time(b)-time(a));
}

function mergeDeck(left: FSRSCard[] | undefined, right: FSRSCard[]): FSRSCard[] {
  const deck = new Map<string,FSRSCard>();
  for (const item of [...right, ...(left??[])]) {
    const key = item.word.trim().normalize('NFKC').toLowerCase();
    if (!key) continue;
    const current = deck.get(key);
    if (!current || item.reps > current.reps) deck.set(key,item);
  }
  return [...deck.values()];
}

export function mergeBandOnStudyState(remote: BandOnCloudPayload | null, local: BandOnCloudPayload): BandOnCloudPayload {
  const mergedWeaknesses = chronological<WeaknessNode>(
    remote?.memory?.weaknesses,
    local.memory.weaknesses ?? [],
    w => w.id,
    w => w.streak * 1000 + (w.mastered ? 100000 : 0)
  );
  const mergedSkills = chronological<HermesSkill>(
    remote?.memory?.distilledSkills,
    local.memory.distilledSkills ?? [],
    s => s.id,
    s => s.uses
  );
  return {
    ...local,
    attempts: chronological<AttemptRecord>(remote?.attempts,local.attempts,r=>r.id,r=>timeOf(r.timestamp)),
    personalTemplates: chronological<PersonalTemplateItem>(remote?.personalTemplates,local.personalTemplates,r=>r.id,r=>timeOf(r.updatedAt??r.createdAt)),
    spokenLogs: chronological<SpokenAttemptLog>(remote?.spokenLogs,local.spokenLogs,r=>r.id,r=>timeOf(r.createdAt)),
    grammarMistakes: chronological<GrammarMistakeEntry>(
      remote?.grammarMistakes,
      local.grammarMistakes ?? [],
      g => `${g.skill}:${g.original.trim().toLowerCase()}`,
      g => timeOf(g.createdAt)
    ),
    memory: {
      ...local.memory,
      crossExamTransferred: Boolean(local.memory.crossExamTransferred || remote?.memory?.crossExamTransferred),
      weaknesses: mergedWeaknesses,
      distilledSkills: mergedSkills,
      fsrsDeck: mergeDeck(remote?.memory?.fsrsDeck,local.memory.fsrsDeck),
    },
  };
}
