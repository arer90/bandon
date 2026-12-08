/**
 * Flue-Style Harness-First Agent Runtime ("Flue로 쉽게 만드는 실전 AI")
 *
 * Demonstrates Flue's core developer abstractions:
 * - `'use agent'` plain TypeScript function authoring
 * - React-like hooks composition (`useGatewayGuard`, `useSystemOne`, `useDurableCheckpoint`)
 * - Durable execution so network drops / page reloads resume at the exact item, timer & streak
 */
import type { FlueCheckpoint, GatewayConfig, JevResponse } from '../types/bandon';
import { runProtectedJevCall } from '../engines/aiGateway';

const CHECKPOINT_STORAGE_KEY = 'bandon_flue_durable_checkpoint_v1';

export const DEFAULT_FLUE_CHECKPOINT: FlueCheckpoint = {
  sessionId: 'flue_sess_bandon_01',
  agentName: 'weaknessMasteryAgent',
  step: 1,
  activeDrillIndex: 0,
  consecutiveStreak: 2, // Mirrors BandOn doc example "Progress 2/3"!
  consecutiveMisses: 0,
  elapsedSec: 0,
  completedItemIds: [],
  lastSavedAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
  durableAdapter: 'LocalStorage + SQLite/Postgres Adapter',
};

export function loadDurableCheckpoint(): FlueCheckpoint {
  try {
    if (typeof window === 'undefined') return DEFAULT_FLUE_CHECKPOINT;
    const raw = window.localStorage.getItem(CHECKPOINT_STORAGE_KEY);
    if (!raw) return DEFAULT_FLUE_CHECKPOINT;
    return { ...DEFAULT_FLUE_CHECKPOINT, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_FLUE_CHECKPOINT;
  }
}

export function saveDurableCheckpoint(cp: FlueCheckpoint): FlueCheckpoint {
  const updated: FlueCheckpoint = {
    ...cp,
    lastSavedAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
  };
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // ignore storage quota issues in private browsing
  }
  return updated;
}

export function resetDurableCheckpoint(): FlueCheckpoint {
  const fresh = {
    ...DEFAULT_FLUE_CHECKPOINT,
    sessionId: `flue_sess_${Math.random().toString(36).slice(2, 7)}`,
    consecutiveStreak: 0,
    consecutiveMisses: 0,
    activeDrillIndex: 0,
    step: 1,
    completedItemIds: [],
  };
  return saveDurableCheckpoint(fresh);
}

/**
 * Flue-style `'use agent'` step executor:
 * Runs a single durable weakness-drill evaluation turn using:
 * 1) AI Gateway + Jev System One `Choice` (4-cause error classification)
 * 2) Deterministic rule engine check (streak & auto-hint trigger)
 * 3) Durable checkpoint commit (resume-safe)
 */
export function weaknessMasteryAgentTurn(params: {
  checkpoint: FlueCheckpoint;
  itemId: string;
  skill: 'reading' | 'listening' | 'quant';
  selectedKey: string;
  correctKey: string;
  elapsedSec: number;
  autoHintAfterMisses: number;
  gatewayConfig: GatewayConfig;
}) {
  'use agent';
  const isCorrect = params.selectedKey === params.correctKey;

  const options =
    params.skill === 'quant'
      ? [
          'Missed QC Counterexample',
          'English Math Terminology',
          'Arithmetic Slip',
          'Concept Gap',
        ]
      : ['Vocab', 'Syntax', 'Trap', 'Time'];

  const jevResult = runProtectedJevCall(
    {
      primitive: 'choice',
      task: 'error_cause_classifier',
      state: {
        itemId: params.itemId,
        skill: params.skill,
        selectedKey: params.selectedKey,
        correctKey: params.correctKey,
        elapsedSec: params.elapsedSec,
        isCorrect,
      },
      question: 'Classify the most probable error cause for this drill attempt.',
      options,
    },
    params.gatewayConfig
  );

  const nextStreak = isCorrect ? params.checkpoint.consecutiveStreak + 1 : 0;
  const nextMisses = isCorrect ? 0 : params.checkpoint.consecutiveMisses + 1;
  const shouldShowAutoHint =
    !isCorrect &&
    params.autoHintAfterMisses > 0 &&
    nextMisses >= params.autoHintAfterMisses;

  const nextCheckpoint = saveDurableCheckpoint({
    ...params.checkpoint,
    step: params.checkpoint.step + 1,
    consecutiveStreak: nextStreak,
    consecutiveMisses: nextMisses,
    elapsedSec: params.elapsedSec,
    completedItemIds: Array.from(
      new Set([...params.checkpoint.completedItemIds, params.itemId])
    ),
  });

  return {
    isCorrect,
    shouldShowAutoHint,
    jevResponse: jevResult.data as JevResponse | undefined,
    trace: jevResult.trace,
    nextCheckpoint,
  };
}

export const FLUE_AGENT_SOURCE_SNIPPET = `// src/agents/weaknessMastery.agent.ts (Flue Harness-First Pattern)
export async function weaknessMasteryAgent(attempt: DrillAttempt) {
  'use agent';
  const gateway = useGatewayGuard({ piiMask: true, zdr: true, injectionShield: true });
  const memory  = useHermesMemory(attempt.learnerId, { blankSlateTools: ['fsrs', 'sympy'] });
  const state   = useDurableCheckpoint('postgres://learner_sessions');

  // Fast System One decision (<40ms) via Jev /v1/systemone
  const cause = await useSystemOne('choice', {
    state: attempt,
    options: ['Vocab', 'Syntax', 'Trap', 'Time'],
  });

  // Deterministic Personalization Rule Engine (zero hallucination)
  const mastered = state.updateStreak(attempt.correct) >= memory.policy.masteryStreakTarget;
  if (mastered) await memory.distillSkill(attempt.weaknessId);

  return { cause, mastered, checkpointId: state.commit() };
}`;
