import { useGetBagsMarketSummary, useGetBagsTrending, useGetBagsAlerts } from "@workspace/api-client-react";
import { StatCard } from "@/components/StatCard";
import { formatCurrency, formatPercent } from "@/lib/utils";
import { Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, BarChart3, Info, TrendingUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";

export default function Dashboard() {
  const { data: summary, isLoading: isSummaryLoading } = useGetBagsMarketSummary({
    query: { refetchInterval: 30000 }
  });
  
  const { data: trending, isLoading: isTrendingLoading } = useGetBagsTrending({
    query: { refetchInterval: 30000 }
  });
  
  const { data: alerts, isLoading: isAlertsLoading } = useGetBagsAlerts({
    query: { refetchInterval: 30000 }
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight font-mono text-primary">MARKET_OVERVIEW</h1>
        <p className="text-muted-foreground font-mono text-sm mt-1">Real-time Bags token ecosystem intelligence</p>
      </div>

      {isSummaryLoading || !summary ? (
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2"><Skeleton className="h-4 w-24" /></CardHeader>
              <CardContent><Skeleton className="h-8 w-full mt-2" /></CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard 
            title="Total Market Cap" 
            value={formatCurrency(summary.totalMarketCap)} 
            icon={<BarChart3 />}
          />
          <StatCard 
            title="24h Volume" 
            value={formatCurrency(summary.totalVolume24h)} 
            icon={<Activity />}
          />
          <StatCard 
            title="Market Mood" 
            value={summary.marketMood.toUpperCase()} 
            icon={summary.bullishCount > summary.bearishCount ? <ArrowUpRight className="text-chart-1" /> : <ArrowDownRight className="text-chart-2" />}
          />
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 border-border">
          <CardHeader>
            <CardTitle className="font-mono text-primary flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              TRENDING_TOKENS
            </CardTitle>
            <CardDescription>Top momentum tokens in the last 24 hours</CardDescription>
          </CardHeader>
          <CardContent>
            {isTrendingLoading || !trending ? (
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {trending.map((token) => (
                  <div key={token.symbol} className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-accent/30 hover:bg-accent/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="flex flex-col">
                        <Link href={`/tokens/${token.symbol}`} className="font-bold font-mono hover:text-primary transition-colors flex items-center gap-2">
                          {token.symbol}
                          <Badge variant="outline" className="text-[10px] uppercase font-mono px-1 py-0 h-4 border-primary/50 text-primary">
                            {token.pattern}
                          </Badge>
                        </Link>
                        <span className="text-xs text-muted-foreground">{token.name}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <div className="font-mono font-medium">{formatCurrency(token.price)}</div>
                        <div className={`text-xs font-mono ${token.priceChange1h > 0 ? "text-chart-1" : token.priceChange1h < 0 ? "text-chart-2" : "text-muted-foreground"}`}>
                          {formatPercent(token.priceChange1h)} (1h)
                        </div>
                      </div>
                      <div className="text-right hidden sm:block">
                        <div className="text-xs text-muted-foreground mb-1">Vol 24h</div>
                        <div className="text-sm font-mono">{formatCurrency(token.volume24h)}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="col-span-3 space-y-4">
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-mono text-primary flex items-center gap-2 text-lg">
                <AlertTriangle className="h-5 w-5 text-chart-4" />
                SYSTEM_ALERTS
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isAlertsLoading || !alerts ? (
                <div className="space-y-3">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : alerts.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground font-mono text-sm border border-dashed rounded-lg">
                  NO_ACTIVE_ALERTS
                </div>
              ) : (
                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                  {alerts.map((alert) => (
                    <div key={alert.id} className={`p-3 rounded-md border text-sm flex gap-3 items-start ${
                      alert.severity === 'high' ? 'bg-destructive/10 border-destructive/20 text-destructive-foreground' : 
                      alert.severity === 'medium' ? 'bg-chart-4/10 border-chart-4/20 text-foreground' : 
                      'bg-accent/50 border-border text-muted-foreground'
                    }`}>
                      {alert.severity === 'high' ? <AlertTriangle className="h-4 w-4 mt-0.5 text-destructive shrink-0" /> : <Info className="h-4 w-4 mt-0.5 shrink-0" />}
                      <div>
                        <div className="font-bold font-mono mb-1 flex items-center gap-2">
                          <Link href={`/tokens/${alert.symbol}`} className="hover:underline">{alert.symbol}</Link>
                          <span className="text-xs opacity-70 font-normal">{new Date(alert.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p>{alert.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-mono text-primary">AI_MARKET_SUMMARY</CardTitle>
            </CardHeader>
            <CardContent>
              {isSummaryLoading || !summary ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-4/6" />
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-foreground/80">
                  {summary.aiSummary}
                </p>
              )}
              <div className="mt-4 pt-4 border-t border-border flex justify-between text-xs font-mono">
                <span className="text-chart-1">BULL: {summary?.bullishCount || 0}</span>
                <span className="text-muted-foreground">NEUTRAL: {summary?.neutralCount || 0}</span>
                <span className="text-chart-2">BEAR: {summary?.bearishCount || 0}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
