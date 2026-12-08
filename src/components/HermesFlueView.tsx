import React, { useState } from 'react';
import {
  Bot,
  Cpu,
  Database,
  MessageSquare,
  Send,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  FlueCheckpoint,
  GatewayConfig,
  GatewayTraceEvent,
  HermesMemoryState,
  Lang,
  PersonalizationPolicy,
} from '../types/bandon';
import { FLUE_AGENT_SOURCE_SNIPPET } from '../agents/flueHarness';
import { runHermesCoachChat } from '../engines/agentsApi';
import { pick } from '../i18n/translations';
import { RoleCard } from './RoleBadge';

interface HermesFlueViewProps {
  lang: Lang;
  policy: PersonalizationPolicy;
  memory: HermesMemoryState;
  checkpoint: FlueCheckpoint;
  gatewayConfig: GatewayConfig;
  onUpdateMemory: (next: HermesMemoryState) => void;
  onAddTraces: (traces: GatewayTraceEvent[]) => void;
}

interface ChatTurn {
  role: 'user' | 'hermes';
  text: string;
  cited?: string[];
}

export const HermesFlueView: React.FC<HermesFlueViewProps> = ({
  lang,
  policy,
  memory,
  checkpoint,
  gatewayConfig,
  onUpdateMemory,
  onAddTraces,
}) => {
  const [input, setInput] = useState('');
  const [chat, setChat] = useState<ChatTurn[]>([
    {
      role: 'hermes',
      text:
        lang === 'ko'
          ? '안녕하세요! Hermes 기반 BandOn 1:1 개인화 코치입니다. 영구 메모리(Learner State DB)와 Flue 세션을 연동해 오늘 학습 전략을 안내해 드립니다. (예: "Writing 반론 어떻게 보완해?" 또는 "GRE 수리 전략 알려줘")'
          : 'Hello! I am your Hermes-powered 1:1 BandOn coach synced with your persistent Learner State DB and Flue checkpoint. Try asking about Writing counterarguments or GRE Quant!',
      cited: ['weakness_vector', 'fsrs_deck'],
    },
  ]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed) return;

    const res = runHermesCoachChat({
      message: trimmed,
      memory,
      policy,
      gatewayConfig,
    });
    onAddTraces(res.traces);

    if (!res.ok || !res.data) {
      setChat((prev) => [
        ...prev,
        { role: 'user', text: trimmed },
        {
          role: 'hermes',
          text: res.blockedReason ? pick(lang, res.blockedReason) : 'Blocked',
          cited: ['ai_gateway_injection_shield'],
        },
      ]);
      setInput('');
      return;
    }

    setChat((prev) => [
      ...prev,
      { role: 'user', text: trimmed },
      {
        role: 'hermes',
        text: pick(lang, res.data!.reply),
        cited: res.data!.citedMemoryKeys,
      },
    ]);
    setInput('');
  };

  const toggleTool = (id: string) => {
    if (id === 'web_scraper_disabled') return;
    onUpdateMemory({
      ...memory,
      blankSlateTools: memory.blankSlateTools.map((t) =>
        t.id === id ? { ...t, enabled: !t.enabled } : t
      ),
    });
  };

  const toggleChannel = (key: keyof HermesMemoryState['channels']) => {
    if (key === 'web') return;
    onUpdateMemory({
      ...memory,
      channels: {
        ...memory.channels,
        [key]: !memory.channels[key],
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Hermes 1:1 Personalized Customer/Learner Agent Chat */}
        <RoleCard
          role="ai"
          lang={lang}
          title={
            lang === 'ko'
              ? '🧠 Hermes Agent — 고객(수험생) 맞춤 1:1 코치'
              : '🧠 Hermes Agent — Personalized 1:1 Learner Coach'
          }
          className="lg:col-span-7"
          headerRight={
            <span className="rounded-full bg-pers-100 px-2.5 py-0.5 text-[11px] font-bold text-pers-900">
              Persistent Memory + Agents API
            </span>
          }
        >
          <div className="mb-3 h-64 space-y-2.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
            {chat.map((turn, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  turn.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-user-500 font-medium text-white'
                      : 'border border-ai-200 bg-white text-slate-800 shadow-sm'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase opacity-75">
                    {turn.role === 'user' ? (
                      <>🟡 Learner</>
                    ) : (
                      <>
                        <Bot className="h-3 w-3" /> Hermes Agent
                      </>
                    )}
                  </div>
                  {turn.text}
                </div>
                {turn.cited && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {turn.cited.map((k) => (
                      <span
                        key={k}
                        className="rounded bg-pers-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-pers-900"
                      >
                        mem:{k}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={
                lang === 'ko'
                  ? '예: Writing 반론 보완법이나 GRE Quant 전략 물어보기...'
                  : 'Ask about Writing counterarguments, GRE Quant, or your roadmap...'
              }
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-ai-500 focus:outline-none focus:ring-2 focus:ring-ai-500/20"
            />
            <button
              type="button"
              onClick={handleSend}
              className="inline-flex items-center gap-1 rounded-lg bg-ai-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-ai-700"
            >
              <Send className="h-3.5 w-3.5" />
              {lang === 'ko' ? '전송' : 'Send'}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              lang === 'ko' ? 'Writing 반론 어떻게 보완할까?' : 'How do I fix missing Writing counterarguments?',
              lang === 'ko' ? 'GRE Quant 수리 전략 추천해줘' : 'Recommend my GRE Quant strategy',
              lang === 'ko' ? '오늘 로드맵 요약해줘' : 'Summarize today’s study plan',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setInput(q)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
              >
                {q}
              </button>
            ))}
          </div>
        </RoleCard>

        {/* Hermes Self-Improving Skills + Blank Slate Tool Scoping */}
        <RoleCard
          role="personalization"
          lang={lang}
          title={
            lang === 'ko'
              ? 'Hermes 영구 스킬 루프 & Blank Slate 도구 권한'
              : 'Hermes Self-Improving Skills & Blank Slate Tools'
          }
          className="lg:col-span-5"
        >
          <div className="space-y-4 text-xs">
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 font-bold text-pers-900">
                <Sparkles className="h-3.5 w-3.5" />
                {lang === 'ko'
                  ? `자동 습득된 개인 스킬 (${memory.distilledSkills.length}개)`
                  : `Auto-Distilled Learner Skills (${memory.distilledSkills.length})`}
              </div>
              <div className="max-h-36 space-y-2 overflow-y-auto">
                {memory.distilledSkills.map((sk) => (
                  <div
                    key={sk.id}
                    className="rounded-lg border border-pers-200 bg-pers-50/60 p-2.5"
                  >
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>{pick(lang, sk.name)}</span>
                      <span className="font-mono text-[10px] text-pers-700">
                        {sk.createdAt}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-700">
                      {pick(lang, sk.distilledRule)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center gap-1.5 font-bold text-slate-800">
                <Wrench className="h-3.5 w-3.5" />
                {lang === 'ko'
                  ? 'Blank Slate Mode — 최소 권한 MCP 도구 스코핑'
                  : 'Blank Slate Mode — Scoped MCP Tool Permissions'}
              </div>
              <div className="space-y-1.5">
                {memory.blankSlateTools.map((tool) => (
                  <label
                    key={tool.id}
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                  >
                    <div>
                      <code className="font-bold text-slate-900">{tool.name}</code>
                      <div className="text-[11px] text-slate-500">
                        {pick(lang, tool.description)}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={tool.enabled}
                      disabled={tool.id === 'web_scraper_disabled'}
                      onChange={() => toggleTool(tool.id)}
                      className="h-4 w-4 accent-pers-600"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center gap-1.5 font-bold text-slate-800">
                <MessageSquare className="h-3.5 w-3.5" />
                {lang === 'ko' ? '멀티채널 리마인더 게이트웨이' : 'Multi-Channel Reminder Gateways'}
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-verified-100 px-2.5 py-1 font-semibold text-verified-900">
                  Web App (Active)
                </span>
                <button
                  type="button"
                  onClick={() => toggleChannel('telegramReminder')}
                  className={`rounded-full px-2.5 py-1 font-semibold ${
                    memory.channels.telegramReminder
                      ? 'bg-pers-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  Telegram FSRS Bot: {memory.channels.telegramReminder ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleChannel('slackDigest')}
                  className={`rounded-full px-2.5 py-1 font-semibold ${
                    memory.channels.slackDigest
                      ? 'bg-pers-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  Slack Digest: {memory.channels.slackDigest ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        </RoleCard>
      </div>

      {/* Flue Harness-First Durable Execution Section */}
      <RoleCard
        role="verified"
        lang={lang}
        title={
          lang === 'ko'
            ? '🪶 Flue Harness-First 실전 AI 런타임 (`use agent` · Durable Execution)'
            : '🪶 Flue Harness-First Agent Runtime (`use agent` · Durable Execution)'
        }
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 text-xs lg:col-span-5">
            <div className="rounded-xl border border-verified-200 bg-verified-50/70 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 font-bold text-verified-900">
                <Database className="h-4 w-4" />
                {lang === 'ko' ? '실시간 Durable 체크포인트 상태' : 'Live Durable Checkpoint State'}
              </div>
              <dl className="space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between">
                  <dt className="text-slate-600">sessionId</dt>
                  <dd className="font-bold text-slate-900">{checkpoint.sessionId}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">agentName</dt>
                  <dd className="font-bold text-pers-800">{checkpoint.agentName}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">step / streak</dt>
                  <dd className="font-bold text-slate-900">
                    Step {checkpoint.step} · Streak {checkpoint.consecutiveStreak}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">completedItems</dt>
                  <dd className="font-bold text-slate-900">
                    {checkpoint.completedItemIds.length}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">adapter</dt>
                  <dd className="text-verified-800">{checkpoint.durableAdapter}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">lastSavedAt</dt>
                  <dd className="text-slate-700">{checkpoint.lastSavedAt}</dd>
                </div>
              </dl>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 leading-relaxed text-slate-700">
              <div className="mb-1 flex items-center gap-1 font-bold text-slate-900">
                <Cpu className="h-3.5 w-3.5 text-pers-600" />
                {lang === 'ko' ? '왜 Flue 하네스인가?' : 'Why Flue Harness?'}
              </div>
              {lang === 'ko'
                ? '에이전트를 순수 TypeScript 함수(`use agent`)와 React 스타일 훅(`useGatewayGuard`, `useSystemOne`, `useHermesMemory`, `useDurableCheckpoint`)으로 조립해, 모델 교체·장애 복구·Vite/Edge 배포를 단순화합니다.'
                : 'Authors agents as plain TypeScript functions (`use agent`) composed with hooks (`useGatewayGuard`, `useSystemOne`, `useHermesMemory`, `useDurableCheckpoint`), making model portability and crash-safe resume effortless.'}
            </div>
          </div>

          <div className="lg:col-span-7">
            <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-[11px] leading-relaxed text-slate-100">
              <code>{FLUE_AGENT_SOURCE_SNIPPET}</code>
            </pre>
          </div>
        </div>
      </RoleCard>
    </div>
  );
};
