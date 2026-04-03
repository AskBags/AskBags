import { useParams } from "wouter";
import { useGetBagsToken } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatPercent } from "@/lib/utils";
import { StatCard } from "@/components/StatCard";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Activity, Droplets, Users, Bot, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function TokenDetail() {
  const params = useParams();
  const symbol = params.symbol as string;

  const { data: token, isLoading } = useGetBagsToken(symbol, {
    query: { 
      enabled: !!symbol,
      refetchInterval: 30000 
    }
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-32 mb-8" />
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          <Skeleton className="h-[400px] col-span-2" />
          <Skeleton className="h-[400px]" />
        </div>
      </div>
    );
  }

  if (!token) {
    return <div className="text-center py-12 font-mono text-muted-foreground">TOKEN_NOT_FOUND</div>;
  }

  const isBullish = token.sentiment === 'bullish';
  const isBearish = token.sentiment === 'bearish';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tokens">
          <Button variant="outline" size="icon" className="h-8 w-8">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center font-bold text-sm border border-border">
            {token.symbol.slice(0, 2)}
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight font-mono text-primary flex items-center gap-2">
              {token.symbol}
              <Badge variant="outline" className={`font-mono uppercase text-[10px] ${
                isBullish ? 'text-chart-1 border-chart-1/30' : 
                isBearish ? 'text-chart-2 border-chart-2/30' : 
                'text-muted-foreground border-border'
              }`}>
                {token.sentiment}
              </Badge>
            </h1>
            <p className="text-muted-foreground font-mono text-sm">{token.name}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Current Price" 
          value={formatCurrency(token.price)} 
          change={token.priceChange24h}
        />
        <StatCard 
          title="Market Cap" 
          value={formatCurrency(token.marketCap)} 
        />
        <StatCard 
          title="24h Volume" 
          value={formatCurrency(token.volume24h)} 
          icon={<Activity />}
        />
        <StatCard 
          title="Liquidity" 
          value={formatCurrency(token.liquidity)} 
          icon={<Droplets />}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="col-span-2 border-border">
          <CardHeader>
            <CardTitle className="font-mono text-primary text-sm">PRICE_HISTORY</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={token.priceHistory} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={token.priceChange24h >= 0 ? "hsl(var(--chart-1))" : "hsl(var(--chart-2))"} stopOpacity={0.3}/>
                      <stop offset="95%" stopColor={token.priceChange24h >= 0 ? "hsl(var(--chart-1))" : "hsl(var(--chart-2))"} stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis 
                    dataKey="timestamp" 
                    tickFormatter={(val) => new Date(val).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={10}
                    tickMargin={10}
                  />
                  <YAxis 
                    domain={['auto', 'auto']}
                    tickFormatter={(val) => formatCurrency(val)}
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={10}
                    tickMargin={10}
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', fontFamily: 'monospace', fontSize: '12px' }}
                    labelFormatter={(val) => new Date(val).toLocaleString()}
                    formatter={(val: number) => [formatCurrency(val), "Price"]}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="price" 
                    stroke={token.priceChange24h >= 0 ? "hsl(var(--chart-1))" : "hsl(var(--chart-2))"} 
                    fillOpacity={1} 
                    fill="url(#colorPrice)" 
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="font-mono text-primary text-sm flex items-center gap-2">
                <Users className="h-4 w-4" />
                HOLDER_STATS
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-mono tracking-tight">{token.holders.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground font-mono mt-1">Unique Wallets</p>
            </CardContent>
          </Card>

          <Card className="border-primary/20 bg-primary/5 h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-mono text-primary flex items-center gap-2">
                <Bot className="h-4 w-4" />
                AI_INSIGHT
              </CardTitle>
              <CardDescription className="text-xs font-mono">Live analysis generated from on-chain data</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-foreground/80 font-mono">
                {token.aiInsight}
              </p>
              <div className="mt-4 pt-4 border-t border-border/50">
                <Link href={`/analyst?symbol=${token.symbol}`}>
                  <Button variant="outline" className="w-full font-mono text-xs h-8 bg-transparent border-primary/30 text-primary hover:bg-primary/10">
                    ASK_ANALYST_ABOUT_{token.symbol}
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
