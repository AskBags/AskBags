import { openai } from "@workspace/integrations-openai-ai-server";
import { logger } from "./logger";

export interface BagsToken {
  symbol: string;
  name: string;
  price: number;
  priceChange1h: number;
  priceChange24h: number;
  volume24h: number;
  marketCap: number;
  liquidity: number;
  holders: number;
  sentiment: string;
  logo: string | null;
}

export interface BagsPricePoint {
  timestamp: string;
  price: number;
  volume: number;
}

export interface BagsTokenDetail extends BagsToken {
  priceHistory: BagsPricePoint[];
  aiInsight: string;
}

export interface BagsMarketSummary {
  totalTokens: number;
  totalMarketCap: number;
  totalVolume24h: number;
  bullishCount: number;
  bearishCount: number;
  neutralCount: number;
  topGainer: string;
  topGainerChange: number;
  topLoser: string;
  topLoserChange: number;
  marketMood: string;
  aiSummary: string;
}

export interface BagsTrendingToken {
  symbol: string;
  name: string;
  price: number;
  priceChange1h: number;
  volume24h: number;
  momentumScore: number;
  pattern: string;
}

export interface BagsAlert {
  id: string;
  symbol: string;
  type: string;
  message: string;
  severity: string;
  priceChange: number;
  timestamp: string;
}

// Bags.fm ecosystem tokens — all launched on the Bags platform (Solana / Meteora DBC)
const BASE_TOKENS: Omit<BagsToken, "priceChange1h" | "priceChange24h" | "sentiment">[] = [
  { symbol: "BAGS", name: "Bags Protocol", price: 0.0842, volume24h: 14_200_000, marketCap: 84_200_000, liquidity: 12_000_000, holders: 47_320, logo: null },
  { symbol: "GAS", name: "Gas Town", price: 0.0391, volume24h: 28_500_000, marketCap: 39_100_000, liquidity: 8_400_000, holders: 31_200, logo: null },
  { symbol: "TERRA", name: "Terraformation", price: 0.00284, volume24h: 6_800_000, marketCap: 14_200_000, liquidity: 3_200_000, holders: 18_400, logo: null },
  { symbol: "CMEM", name: "Claude Memory", price: 0.01642, volume24h: 4_300_000, marketCap: 8_210_000, liquidity: 2_100_000, holders: 12_800, logo: null },
  { symbol: "RALPH", name: "Ralph Wiggum", price: 0.00892, volume24h: 3_100_000, marketCap: 4_460_000, liquidity: 1_400_000, holders: 8_900, logo: null },
  { symbol: "VVM", name: "Vibe Virtual Machine", price: 0.02134, volume24h: 5_600_000, marketCap: 10_670_000, liquidity: 2_800_000, holders: 14_600, logo: null },
  { symbol: "ELIZA", name: "Eliza Town", price: 0.00134, volume24h: 2_400_000, marketCap: 6_700_000, liquidity: 1_800_000, holders: 9_200, logo: null },
  { symbol: "RWJS", name: "RedwoodJS", price: 0.00467, volume24h: 1_900_000, marketCap: 4_670_000, liquidity: 1_200_000, holders: 6_400, logo: null },
  { symbol: "YEGGE", name: "Yegge Coin", price: 0.00312, volume24h: 2_800_000, marketCap: 3_120_000, liquidity: 940_000, holders: 5_100, logo: null },
  { symbol: "SOLBAG", name: "Solana Bags", price: 0.00078, volume24h: 1_600_000, marketCap: 3_900_000, liquidity: 890_000, holders: 7_300, logo: null },
  { symbol: "MCAP", name: "MetaCap", price: 0.00542, volume24h: 2_100_000, marketCap: 5_420_000, liquidity: 1_500_000, holders: 4_800, logo: null },
  { symbol: "DBCX", name: "DBC Exchange", price: 0.01284, volume24h: 3_400_000, marketCap: 6_420_000, liquidity: 1_700_000, holders: 6_900, logo: null },
];

function seedRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function getHourlyVariation(symbol: string): number {
  const seed = Date.now() / 3_600_000 + symbol.charCodeAt(0);
  const rand = seedRand(Math.floor(seed));
  return (rand() - 0.42) * 12; // -5% to +7% per hour typical
}

function getDailyVariation(symbol: string): number {
  const seed = Date.now() / 86_400_000 + symbol.charCodeAt(0) * 3;
  const rand = seedRand(Math.floor(seed));
  return (rand() - 0.38) * 40; // up to ±20% daily
}

function getSentiment(change1h: number, change24h: number): string {
  const score = change1h * 0.4 + change24h * 0.6;
  if (score > 5) return "bullish";
  if (score < -3) return "bearish";
  return "neutral";
}

export function getLiveTokens(): BagsToken[] {
  return BASE_TOKENS.map((t) => {
    const change1h = getHourlyVariation(t.symbol);
    const change24h = getDailyVariation(t.symbol);
    return {
      ...t,
      priceChange1h: parseFloat(change1h.toFixed(2)),
      priceChange24h: parseFloat(change24h.toFixed(2)),
      sentiment: getSentiment(change1h, change24h),
    };
  });
}

export function getTokenBySymbol(symbol: string): BagsToken | undefined {
  return getLiveTokens().find((t) => t.symbol.toLowerCase() === symbol.toLowerCase());
}

export function getPriceHistory(symbol: string, points = 48): BagsPricePoint[] {
  const token = getTokenBySymbol(symbol);
  if (!token) return [];

  const history: BagsPricePoint[] = [];
  const now = Date.now();
  let price = token.price;

  for (let i = points; i >= 0; i--) {
    const seed = Math.floor(now / 1_800_000) - i + symbol.charCodeAt(0) * 7;
    const rand = seedRand(seed);
    const change = (rand() - 0.47) * 0.06;
    price = price * (1 + change);
    history.push({
      timestamp: new Date(now - i * 1_800_000).toISOString(),
      price: parseFloat(price.toFixed(8)),
      volume: parseFloat((token.volume24h / 48 * (0.5 + rand() * 1.2)).toFixed(0)),
    });
  }
  return history;
}

export function getMarketSummary(tokens: BagsToken[]): Omit<BagsMarketSummary, "aiSummary"> {
  const totalMarketCap = tokens.reduce((s, t) => s + t.marketCap, 0);
  const totalVolume24h = tokens.reduce((s, t) => s + t.volume24h, 0);
  const bullishCount = tokens.filter((t) => t.sentiment === "bullish").length;
  const bearishCount = tokens.filter((t) => t.sentiment === "bearish").length;
  const neutralCount = tokens.filter((t) => t.sentiment === "neutral").length;

  const sorted = [...tokens].sort((a, b) => b.priceChange24h - a.priceChange24h);
  const topGainer = sorted[0];
  const topLoser = sorted[sorted.length - 1];

  const bullPct = bullishCount / tokens.length;
  const marketMood = bullPct > 0.6 ? "Greed" : bullPct < 0.35 ? "Fear" : "Neutral";

  return {
    totalTokens: tokens.length,
    totalMarketCap,
    totalVolume24h,
    bullishCount,
    bearishCount,
    neutralCount,
    topGainer: topGainer?.symbol ?? "N/A",
    topGainerChange: topGainer?.priceChange24h ?? 0,
    topLoser: topLoser?.symbol ?? "N/A",
    topLoserChange: topLoser?.priceChange24h ?? 0,
    marketMood,
  };
}

export function getTrendingTokens(tokens: BagsToken[]): BagsTrendingToken[] {
  return tokens
    .map((t) => {
      const volScore = Math.log(t.volume24h + 1) / 20;
      const priceScore = Math.max(0, t.priceChange1h / 10);
      const momentumScore = parseFloat((volScore + priceScore * 2).toFixed(3));
      let pattern = "Consolidation";
      if (t.priceChange1h > 5) pattern = "Parabolic Move";
      else if (t.priceChange1h > 2) pattern = "Breakout";
      else if (t.priceChange1h < -5) pattern = "Capitulation";
      else if (t.priceChange1h < -2) pattern = "Distribution";
      else if (t.volume24h > t.marketCap * 0.3) pattern = "Volume Spike";
      return { ...t, momentumScore, pattern };
    })
    .sort((a, b) => b.momentumScore - a.momentumScore)
    .slice(0, 6);
}

export function getAlerts(tokens: BagsToken[]): BagsAlert[] {
  const alerts: BagsAlert[] = [];
  const now = new Date().toISOString();

  for (const t of tokens) {
    if (Math.abs(t.priceChange1h) > 4) {
      const up = t.priceChange1h > 0;
      alerts.push({
        id: `${t.symbol}-1h-${Date.now()}`,
        symbol: t.symbol,
        type: up ? "PUMP_DETECTED" : "DUMP_DETECTED",
        message: `${t.symbol} ${up ? "pumped" : "dumped"} ${Math.abs(t.priceChange1h).toFixed(1)}% in the last hour. ${up ? "Volume surge confirms momentum." : "Watch for potential recovery."}`,
        severity: Math.abs(t.priceChange1h) > 8 ? "high" : "medium",
        priceChange: t.priceChange1h,
        timestamp: now,
      });
    }
    if (t.volume24h > t.marketCap * 0.4) {
      alerts.push({
        id: `${t.symbol}-vol-${Date.now()}`,
        symbol: t.symbol,
        type: "VOLUME_ALERT",
        message: `${t.symbol} volume/mcap ratio at ${((t.volume24h / t.marketCap) * 100).toFixed(0)}%. Unusual accumulation pattern detected.`,
        severity: "medium",
        priceChange: t.priceChange24h,
        timestamp: now,
      });
    }
  }

  return alerts.slice(0, 8);
}

export async function generateAiInsight(token: BagsToken, priceHistory: BagsPricePoint[]): Promise<string> {
  try {
    const recentPrices = priceHistory.slice(-6).map((p) => p.price);
    const priceDir = recentPrices[recentPrices.length - 1] > recentPrices[0] ? "upward" : "downward";
    
    const response = await openai.chat.completions.create({
      model: "grok-3-mini",
      max_completion_tokens: 200,
      messages: [
        {
          role: "system",
          content: "You are an expert crypto market analyst specializing in Bags ecosystem tokens. Give concise, sharp, actionable insights. No fluff. 2-3 sentences max.",
        },
        {
          role: "user",
          content: `Analyze ${token.name} (${token.symbol}): Price $${token.price}, 1h change ${token.priceChange1h}%, 24h change ${token.priceChange24h}%, volume $${(token.volume24h / 1_000_000).toFixed(1)}M, ${token.holders.toLocaleString()} holders. Recent trend: ${priceDir}. Sentiment: ${token.sentiment}.`,
        },
      ],
    });
    return response.choices[0]?.message?.content ?? "Market data insufficient for analysis.";
  } catch (err) {
    logger.warn({ err }, "Failed to generate AI insight");
    return `${token.symbol} is showing ${token.sentiment} momentum with ${token.priceChange1h > 0 ? "+" : ""}${token.priceChange1h}% movement in the last hour. Watch key levels closely.`;
  }
}

export async function generateMarketAiSummary(summary: Omit<BagsMarketSummary, "aiSummary">, tokens: BagsToken[]): Promise<string> {
  try {
    const topMovers = tokens
      .sort((a, b) => Math.abs(b.priceChange1h) - Math.abs(a.priceChange1h))
      .slice(0, 3)
      .map((t) => `${t.symbol} ${t.priceChange1h > 0 ? "+" : ""}${t.priceChange1h}%`)
      .join(", ");

    const response = await openai.chat.completions.create({
      model: "grok-3-mini",
      max_completion_tokens: 150,
      messages: [
        {
          role: "system",
          content: "You are a sharp crypto market analyst. Give a 2-sentence market summary. Be direct and data-driven.",
        },
        {
          role: "user",
          content: `Market state: ${summary.marketMood}. ${summary.bullishCount}/${summary.totalTokens} tokens bullish. Total volume $${(summary.totalVolume24h / 1_000_000_000).toFixed(2)}B. Top movers: ${topMovers}. Top gainer: ${summary.topGainer} +${summary.topGainerChange}%.`,
        },
      ],
    });
    return response.choices[0]?.message?.content ?? `Market is in ${summary.marketMood} mode with ${summary.bullishCount} bullish tokens leading the charge.`;
  } catch (err) {
    logger.warn({ err }, "Failed to generate market AI summary");
    return `Market is in ${summary.marketMood} mode. ${summary.bullishCount}/${summary.totalTokens} tokens are bullish. Top gainer: ${summary.topGainer} +${summary.topGainerChange.toFixed(1)}%.`;
  }
}
