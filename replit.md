# AI Bags Market Analyst

## Overview

A full-stack AI-powered crypto market intelligence platform for the Bags token ecosystem. Combines real-time simulated Bags token market data with xAI SuperGrok (grok-3-mini) analysis to deliver actionable trading insights, trend detection, and an AI analyst chat interface.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Frontend**: React + Vite (artifacts/bags-analyst)
- **UI**: shadcn/ui + Tailwind CSS (dark terminal theme)
- **Charts**: Recharts
- **Routing**: Wouter
- **AI/LLM**: xAI SuperGrok (grok-3-mini) via OpenAI-compatible SDK
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

- **bags-analyst** (previewPath: `/`) — React+Vite frontend, dark Bloomberg-terminal UI
- **api-server** (previewPath: `/api`) — Express 5 backend

## Features

- **Dashboard** — Live market stats, trending tokens by momentum, AI alerts, real-time AI market summary
- **Token Explorer** — Searchable table of all Bags tokens with price/volume/sentiment
- **Token Detail** — Price history chart (48 data points, 30min intervals), AI insight, full analytics
- **AI Analyst Chat** — Streaming AI conversations with live market context injected into every response

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## API Routes

- `GET /api/bags/tokens` — all live tokens
- `GET /api/bags/tokens/:symbol` — token detail with AI insight
- `GET /api/bags/analytics/summary` — market summary with AI commentary
- `GET /api/bags/analytics/trending` — top momentum tokens
- `GET /api/bags/analytics/alerts` — active market alerts
- `POST /api/bags/analyze` — AI analysis SSE stream (live market context)
- `GET /api/bags/api-status` — Bags API connection status
- `GET /api/bags/onchain/:tokenMint/fees` — real Bags API lifetime fees
- `GET /api/bags/onchain/:tokenMint/creators` — real Bags API token creators
- `GET/POST /api/openai/conversations` — chat conversation CRUD
- `POST /api/openai/conversations/:id/messages` — streaming chat SSE

## DB Tables

- `conversations` — AI chat conversations
- `messages` — chat messages (user/assistant)

## Bags API Integration

Real Bags API connected via `BAGS_API_KEY` secret. Base URL: `https://public-api-v2.bags.fm/api/v1/`. Auth: `x-api-key` header.

The Bags API is a **Solana token launch/trading platform API** — provides:
- Token lifetime fee analytics (`/token-launch/lifetime-fees`)
- Token creator lookups (`/token-launch/creators`)
- Trade quotes and swaps
- Fee sharing configuration

It does NOT provide general market data (prices, volume, market cap). Market data comes from the built-in analytics engine (`bags-data.ts`).

Rate limit: 1,000 req/hour per user/IP.

API client: `artifacts/api-server/src/lib/bags-api.ts`
On-chain endpoints: `GET /api/bags/onchain/:tokenMint/fees`, `GET /api/bags/onchain/:tokenMint/creators`
Status endpoint: `GET /api/bags/api-status`

## AI Integration

Uses xAI SuperGrok (grok-3-mini) via the OpenAI-compatible SDK. Requires user-provided xAI API key.
Env vars: `XAI_API_KEY` (secret — xAI API key from https://console.x.ai/)
Base URL: `https://api.x.ai/v1`

The AI analyst system prompt includes live market data context and Bags API connection status. Both the `/bags/analyze` SSE endpoint and `/openai/conversations/:id/messages` SSE endpoint inject real-time market snapshots.

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
