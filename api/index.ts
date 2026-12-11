/**
 * Vercel Serverless Entry Point — Zero-Sleep Express API & MCP Handler
 * Serves all `/api/*` and `/mcp*` routes with instant edge cold starts on Vercel Free.
 */
process.env.BANDON_NO_LISTEN = '1';
import { app } from '../server/index';

export default app;
