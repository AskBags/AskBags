import { useState } from "react";
import { useListBagsTokens } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency, formatPercent } from "@/lib/utils";
import { Link } from "wouter";
import { Search, ArrowUpDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

export default function Tokens() {
  const [search, setSearch] = useState("");
  const { data: tokens, isLoading } = useListBagsTokens(undefined, {
    query: { refetchInterval: 30000 }
  });

  const filteredTokens = tokens?.filter(t => 
    t.symbol.toLowerCase().includes(search.toLowerCase()) || 
    t.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-mono text-primary">TOKEN_EXPLORER</h1>
          <p className="text-muted-foreground font-mono text-sm mt-1">Browse and analyze all active Bags tokens</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search symbol or name..."
            className="pl-9 font-mono bg-card"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-token-search"
          />
        </div>
      </div>

      <Card className="border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border font-mono">
              <tr>
                <th className="px-4 py-3 font-medium">Asset</th>
                <th className="px-4 py-3 font-medium text-right cursor-pointer hover:text-foreground">Price <ArrowUpDown className="inline h-3 w-3 ml-1" /></th>
                <th className="px-4 py-3 font-medium text-right">1h %</th>
                <th className="px-4 py-3 font-medium text-right">24h %</th>
                <th className="px-4 py-3 font-medium text-right hidden md:table-cell">24h Vol</th>
                <th className="px-4 py-3 font-medium text-right hidden lg:table-cell">Mkt Cap</th>
                <th className="px-4 py-3 font-medium text-center">Sentiment</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="px-4 py-4"><Skeleton className="h-6 w-24" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-16 ml-auto" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-12 ml-auto" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-12 ml-auto" /></td>
                    <td className="px-4 py-4 hidden md:table-cell"><Skeleton className="h-4 w-20 ml-auto" /></td>
                    <td className="px-4 py-4 hidden lg:table-cell"><Skeleton className="h-4 w-20 ml-auto" /></td>
                    <td className="px-4 py-4 text-center"><Skeleton className="h-5 w-16 mx-auto" /></td>
                  </tr>
                ))
              ) : filteredTokens?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground font-mono">
                    NO_TOKENS_FOUND
                  </td>
                </tr>
              ) : (
                filteredTokens?.map((token) => (
                  <tr key={token.symbol} className="border-b border-border/50 hover:bg-muted/20 transition-colors group">
                    <td className="px-4 py-3">
                      <Link href={`/tokens/${token.symbol}`} className="flex items-center gap-3 w-fit" data-testid={`link-token-${token.symbol.toLowerCase()}`}>
                        <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center font-bold text-xs border border-border">
                          {token.symbol.slice(0, 2)}
                        </div>
                        <div>
                          <div className="font-bold font-mono group-hover:text-primary transition-colors">{token.symbol}</div>
                          <div className="text-xs text-muted-foreground">{token.name}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium">{formatCurrency(token.price)}</td>
                    <td className={`px-4 py-3 text-right font-mono ${token.priceChange1h > 0 ? "text-chart-1" : token.priceChange1h < 0 ? "text-chart-2" : "text-muted-foreground"}`}>
                      {formatPercent(token.priceChange1h)}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono ${token.priceChange24h > 0 ? "text-chart-1" : token.priceChange24h < 0 ? "text-chart-2" : "text-muted-foreground"}`}>
                      {formatPercent(token.priceChange24h)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-muted-foreground hidden md:table-cell">{formatCurrency(token.volume24h)}</td>
                    <td className="px-4 py-3 text-right font-mono text-muted-foreground hidden lg:table-cell">{formatCurrency(token.marketCap)}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="outline" className={`font-mono uppercase text-[10px] ${
                        token.sentiment === 'bullish' ? 'text-chart-1 border-chart-1/30' : 
                        token.sentiment === 'bearish' ? 'text-chart-2 border-chart-2/30' : 
                        'text-muted-foreground border-border'
                      }`}>
                        {token.sentiment}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
