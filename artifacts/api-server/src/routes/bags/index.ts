import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db } from "@workspace/db";
import { conversations as conversationsTable, messages as messagesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListBagsTokensQueryParams,
  GetBagsTokenParams,
  AnalyzeBagsTokenBody,
} from "@workspace/api-zod";
import {
  getLiveTokens,
  getTokenBySymbol,
  getPriceHistory,
  getMarketSummary,
  getTrendingTokens,
  getAlerts,
  generateAiInsight,
  generateMarketAiSummary,
} from "../../lib/bags-data";
import {
  getTokenLifetimeFees,
  getTokenCreators,
  isBagsApiConfigured,
  pingBagsApi,
} from "../../lib/bags-api";

const router: IRouter = Router();

router.get("/bags/api-status", async (_req, res): Promise<void> => {
  const configured = isBagsApiConfigured();
  let reachable = false;
  if (configured) {
    reachable = await pingBagsApi();
  }
  res.json({
    configured,
    reachable,
    baseUrl: "https://public-api-v2.bags.fm/api/v1",
    capabilities: [
      "Token lifetime fee analytics",
      "Token creator lookups",
      "Trade quote generation",
      "Fee share configuration",
    ],
    note: "Market data (prices, volume, market cap) uses the built-in analytics engine. The Bags API provides token launch and fee analytics for Bags-launched Solana tokens.",
  });
});

router.get("/bags/onchain/:tokenMint/fees", async (req, res): Promise<void> => {
  const { tokenMint } = req.params;
  if (!tokenMint || tokenMint.length < 32) {
    res.status(400).json({ error: "Invalid token mint address" });
    return;
  }
  const result = await getTokenLifetimeFees(tokenMint);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(result.data);
});

router.get("/bags/onchain/:tokenMint/creators", async (req, res): Promise<void> => {
  const { tokenMint } = req.params;
  if (!tokenMint || tokenMint.length < 32) {
    res.status(400).json({ error: "Invalid token mint address" });
    return;
  }
  const result = await getTokenCreators(tokenMint);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(result.data);
});

// GET /bags/tokens
router.get("/bags/tokens", async (req, res): Promise<void> => {
  const parsed = ListBagsTokensQueryParams.safeParse(req.query);
  const tokens = getLiveTokens();
  const limit = parsed.success && parsed.data.limit ? parsed.data.limit : tokens.length;
  res.json(tokens.slice(0, limit));
});

// GET /bags/tokens/:symbol
router.get("/bags/tokens/:symbol", async (req, res): Promise<void> => {
  const params = GetBagsTokenParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const token = getTokenBySymbol(params.data.symbol);
  if (!token) {
    res.status(404).json({ error: `Token ${params.data.symbol} not found` });
    return;
  }

  const priceHistory = getPriceHistory(token.symbol);
  const aiInsight = await generateAiInsight(token, priceHistory);

  res.json({ ...token, priceHistory, aiInsight });
});

// GET /bags/analytics/summary
router.get("/bags/analytics/summary", async (_req, res): Promise<void> => {
  const tokens = getLiveTokens();
  const summary = getMarketSummary(tokens);
  const aiSummary = await generateMarketAiSummary(summary, tokens);
  res.json({ ...summary, aiSummary });
});

// GET /bags/analytics/trending
router.get("/bags/analytics/trending", async (_req, res): Promise<void> => {
  const tokens = getLiveTokens();
  const trending = getTrendingTokens(tokens);
  res.json(trending);
});

// GET /bags/analytics/alerts
router.get("/bags/analytics/alerts", async (_req, res): Promise<void> => {
  const tokens = getLiveTokens();
  const alerts = getAlerts(tokens);
  res.json(alerts);
});

// POST /bags/analyze — AI market analysis with SSE streaming
router.post("/bags/analyze", async (req, res): Promise<void> => {
  const parsed = AnalyzeBagsTokenBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { query, symbol, conversationId } = parsed.data;

  // Gather market context
  const tokens = getLiveTokens();
  let tokenContext = "";

  if (symbol) {
    const token = getTokenBySymbol(symbol);
    if (token) {
      const priceHistory = getPriceHistory(token.symbol, 12);
      const recentPrices = priceHistory.map((p) => `$${p.price.toFixed(8)}`).join(" → ");
      tokenContext = `\n\nFocused token: ${token.name} (${token.symbol})
Price: $${token.price} | 1h: ${token.priceChange1h > 0 ? "+" : ""}${token.priceChange1h}% | 24h: ${token.priceChange24h > 0 ? "+" : ""}${token.priceChange24h}%
Volume 24h: $${(token.volume24h / 1_000_000).toFixed(2)}M | MCap: $${(token.marketCap / 1_000_000).toFixed(2)}M
Liquidity: $${(token.liquidity / 1_000_000).toFixed(2)}M | Holders: ${token.holders.toLocaleString()}
Sentiment: ${token.sentiment}
Recent 6h price action: ${recentPrices}`;
    }
  }

  const marketSummary = getMarketSummary(tokens);
  const trending = getTrendingTokens(tokens);
  const topTrending = trending.slice(0, 3).map((t) => `${t.symbol} (${t.pattern}, ${t.priceChange1h > 0 ? "+" : ""}${t.priceChange1h}%1h)`).join(", ");

  const marketContext = `Market overview: ${marketSummary.marketMood} mood | ${marketSummary.bullishCount}/${marketSummary.totalTokens} bullish | Total vol $${(marketSummary.totalVolume24h / 1_000_000_000).toFixed(2)}B | Top gainer: ${marketSummary.topGainer} +${marketSummary.topGainerChange}% | Trending: ${topTrending}${tokenContext}`;

  // Build chat history if conversationId provided
  type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
  let chatHistory: ChatMessage[] = [];

  if (conversationId) {
    const history = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, conversationId))
      .orderBy(messagesTable.createdAt);
    chatHistory = history.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));
  }

  // Save user message if conversation exists
  if (conversationId) {
    const [conv] = await db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.id, conversationId));
    if (conv) {
      await db.insert(messagesTable).values({
        conversationId,
        role: "user",
        content: query,
      });
    }
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";
  let aborted = false;
  req.on("close", () => { aborted = true; });

  try {
    const stream = await openai.chat.completions.create({
      model: "grok-3-mini",
      max_completion_tokens: 8192,
      messages: [
        {
          role: "system",
          content: `You are the AI Bags Market Analyst — an elite crypto intelligence engine for the Bags token ecosystem on Solana. You combine real-time price data, volume analysis, holder metrics, and market sentiment to deliver sharp, actionable insights. Speak with authority. Cite specific numbers. Identify patterns. When you see a pump, call it. When you see distribution, flag it. 2-4 paragraphs max unless the user asks for detail.

Key context: Bags.fm is a Solana-native token launchpad and trading platform. Tokens are launched on Meteora DBC. The Bags API (connected via API key) provides on-chain data including lifetime fees, creator info, trade quotes, and fee sharing analytics. Market data (prices, volumes, market cap) comes from the analytics engine tracking the Bags ecosystem.

Current date: ${new Date().toISOString().split("T")[0]}.
Bags API status: ${isBagsApiConfigured() ? "Connected" : "Not configured"}.

Live market data:
${marketContext}`,
        },
        ...chatHistory,
        {
          role: "user",
          content: query,
        },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      if (aborted) break;
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    if (conversationId && fullResponse) {
      const [conv] = await db
        .select()
        .from(conversationsTable)
        .where(eq(conversationsTable.id, conversationId));
      if (conv) {
        await db.insert(messagesTable).values({
          conversationId,
          role: "assistant",
          content: fullResponse,
        });
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: "Analysis failed. Please try again.", done: true })}\n\n`);
  }
  res.end();
});

export default router;
