import type { Express } from 'express';
import { runJevSystemOne } from '../src/engines/jevSystemOne';
import { RICH_FSRS_VOCAB_DECK } from '../src/data/vocabBank';
import {
  generateStudyCalendar,
  listWorkspaceDocFiles,
  readWorkspaceDocFile,
  runExternalWebAndDictLookup,
} from './agentApi';

export interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const BANDON_MCP_TOOLS: McpToolDef[] = [
  {
    name: 'bandon_get_study_calendar',
    description:
      'Generate a personalized D-Day exam study calendar (TOEFL 2026 / IELTS / GRE) with structured schedule context and .ics export link.',
    inputSchema: {
      type: 'object',
      properties: {
        exam: { type: 'string', enum: ['toefl2026', 'ielts', 'gre'] },
        daysUntilExam: { type: 'number', default: 7 },
        weakSkill: { type: 'string', default: 'writing' },
      },
    },
  },
  {
    name: 'bandon_read_study_docs',
    description:
      'Read BandOn specification, rubric, or evaluation documents from the sandboxed docs/ workspace.',
    inputSchema: {
      type: 'object',
      properties: {
        fileName: {
          type: 'string',
          description: 'Optional document filename in docs/ (omit to list available files)',
        },
      },
    },
  },
  {
    name: 'bandon_lookup_vocab',
    description:
      'Search the 180-word FSRS past-exam academic vocabulary bank AND query the external dictionary REST API.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'English word or Korean meaning (e.g. mitigate)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'bandon_jev_evaluate',
    description:
      'Invoke any of the 5 Jev System One calibrated primitives (noul, choice, score, semantic_find, json_content).',
    inputSchema: {
      type: 'object',
      properties: {
        primitive: {
          type: 'string',
          enum: ['noul', 'choice', 'score', 'semantic_find', 'json_content'],
        },
        task: { type: 'string' },
        text: { type: 'string' },
      },
      required: ['primitive', 'text'],
    },
  },
  {
    name: 'bandon_route_next_drill',
    description:
      'Use Jev Choice + Semantic Find to recommend the next highest-leverage study drill and vocabulary set.',
    inputSchema: {
      type: 'object',
      properties: {
        exam: { type: 'string', enum: ['toefl2026', 'ielts', 'gre'] },
        weakTopic: { type: 'string' },
      },
    },
  },
];

export async function invokeBandonMcpTool(
  toolName: string,
  args: Record<string, unknown> = {}
): Promise<{
  content: { type: 'text'; text: string }[];
  structuredContent: Record<string, unknown>;
  isError?: boolean;
}> {
  if (toolName === 'bandon_get_study_calendar') {
    const exam = String(args.exam ?? 'toefl2026');
    const daysUntilExam = Number(args.daysUntilExam ?? 7);
    const weakSkill = String(args.weakSkill ?? 'writing');
    const events = generateStudyCalendar({ exam, daysUntilExam, weakSkill });
    return {
      content: [
        {
          type: 'text',
          text: `Generated ${events.length}-day ${exam.toUpperCase()} study calendar prioritizing ${weakSkill}.`,
        },
      ],
      structuredContent: {
        type: 'bandon.study_calendar.v1',
        exam,
        weakSkill,
        icsDownloadUrl: `/api/v1/tools/calendar.ics?exam=${exam}&days=${daysUntilExam}&weak=${weakSkill}`,
        events,
      },
    };
  }

  if (toolName === 'bandon_read_study_docs') {
    const fileName = typeof args.fileName === 'string' && args.fileName.trim() ? args.fileName : '';
    if (!fileName) {
      const files = await listWorkspaceDocFiles();
      return {
        content: [{ type: 'text', text: `Found ${files.length} study documents in docs/.` }],
        structuredContent: { type: 'bandon.doc_list.v1', root: 'docs/', files },
      };
    }
    const doc = await readWorkspaceDocFile(fileName);
    return {
      content: [
        {
          type: 'text',
          text: doc.ok
            ? `Read ${doc.name} (${doc.totalChars} chars).`
            : `Error reading ${doc.name}: ${doc.error}`,
        },
      ],
      structuredContent: { type: 'bandon.doc_content.v1', ...doc },
      isError: !doc.ok,
    };
  }

  if (toolName === 'bandon_lookup_vocab') {
    const query = String(args.query ?? 'mitigate');
    const lookup = await runExternalWebAndDictLookup(query);
    return {
      content: [
        {
          type: 'text',
          text: `${query}: ${lookup.definition} (Matched ${lookup.bandonMatches.length} BandOn FSRS entries)`,
        },
      ],
      structuredContent: {
        type: 'bandon.vocab_lookup.v1',
        totalBankSize: RICH_FSRS_VOCAB_DECK.length,
        ...lookup,
      },
    };
  }

  if (toolName === 'bandon_jev_evaluate') {
    const primitive = String(args.primitive ?? 'semantic_find') as
      | 'noul'
      | 'choice'
      | 'score'
      | 'semantic_find'
      | 'json_content';
    const text = String(args.text ?? '');
    const task = String(args.task ?? (primitive === 'noul' ? 'memorized_template_guard' : 'mcp_eval'));
    const out = runJevSystemOne({
      primitive,
      task,
      state: { essay: text, text, query: text, input: text, elapsedSec: 55 },
      question: text,
      options: ['Vocab', 'Syntax', 'Trap', 'Time'],
    });
    return {
      content: [{ type: 'text', text: out.rationale.ko }],
      structuredContent: { type: 'bandon.jev_result.v1', ...out },
    };
  }

  if (toolName === 'bandon_route_next_drill') {
    const exam = String(args.exam ?? 'toefl2026');
    const weakTopic = String(args.weakTopic ?? 'contrast concession writing');
    const sem = runJevSystemOne({
      primitive: 'semantic_find',
      task: 'route_next_drill',
      state: { query: weakTopic, topK: 4 },
      question: weakTopic,
    });
    const choice = runJevSystemOne({
      primitive: 'choice',
      task: 'drill_selector',
      state: { skill: 'reading', elapsedSec: 65, text: weakTopic },
      question: 'Select optimal next drill',
      options: ['Remediation Clinic (20s)', 'Section Practice', 'Mock Exam Set', 'FSRS Vocab 180'],
    });
    return {
      content: [
        {
          type: 'text',
          text: `Routed ${exam.toUpperCase()} learner to "${choice.decision}" (confidence ${Math.round((choice.confidence ?? 0.8) * 100)}%).`,
        },
      ],
      structuredContent: {
        type: 'bandon.drill_route.v1',
        exam,
        recommendedModule: choice.decision,
        confidence: choice.confidence,
        matchedAssets: sem.matches ?? [],
      },
    };
  }

  return {
    content: [{ type: 'text', text: `Unknown MCP tool: ${toolName}` }],
    structuredContent: { error: 'UNKNOWN_TOOL', toolName },
    isError: true,
  };
}

/**
 * Global Entry Point for ChatGPT App Extension / MCP Streamable HTTP JSON-RPC 2.0
 * Ready to expose via any Tunnel URL (e.g. `cloudflared tunnel --url http://localhost:8787`).
 */
export function mountMcpExtensionRoutes(app: Express) {
  app.get('/mcp/tools', (req, res) => {
    const tunnelUrl = process.env.TUNNEL_URL || `${req.protocol}://${req.get('host')}`;
    res.json({
      ok: true,
      protocol: 'MCP JSON-RPC 2.0 / ChatGPT App Extension',
      globalEntryPoint: `${tunnelUrl}/mcp`,
      pluginManifest: `${tunnelUrl}/.well-known/ai-plugin.json`,
      tools: BANDON_MCP_TOOLS,
    });
  });

  app.post('/mcp', async (req, res) => {
    const { jsonrpc, id, method, params } = req.body ?? {};
    const rpcId = id ?? 1;

    if (method === 'initialize') {
      res.json({
        jsonrpc: jsonrpc || '2.0',
        id: rpcId,
        result: {
          protocolVersion: '2025-03-26',
          serverInfo: { name: 'bandon-mcp-extension', version: '0.9.0' },
          capabilities: { tools: { listChanged: false } },
        },
      });
      return;
    }

    if (method === 'tools/list') {
      res.json({
        jsonrpc: jsonrpc || '2.0',
        id: rpcId,
        result: { tools: BANDON_MCP_TOOLS },
      });
      return;
    }

    if (method === 'tools/call') {
      const toolName = String(params?.name ?? '');
      const toolArgs = (params?.arguments ?? {}) as Record<string, unknown>;
      const result = await invokeBandonMcpTool(toolName, toolArgs);
      res.json({
        jsonrpc: jsonrpc || '2.0',
        id: rpcId,
        result,
      });
      return;
    }

    res.status(400).json({
      jsonrpc: '2.0',
      id: rpcId,
      error: { code: -32601, message: `Method not found: ${String(method)}` },
    });
  });
}
