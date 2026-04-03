import { Link, useLocation } from "wouter";
import { Activity, LineChart, MessageSquare, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [apiStatus, setApiStatus] = useState<"checking" | "connected" | "disconnected">("checking");

  useEffect(() => {
    const base = import.meta.env.BASE_URL || "/";
    fetch(`${base}api/bags/api-status`)
      .then((r) => r.json())
      .then((data) => setApiStatus(data.configured ? "connected" : "disconnected"))
      .catch(() => setApiStatus("disconnected"));
  }, []);

  const navigation = [
    { name: "Terminal", href: "/", icon: Activity },
    { name: "Tokens", href: "/tokens", icon: LineChart },
    { name: "AI Analyst", href: "/analyst", icon: MessageSquare },
  ];

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-card border-r border-border">
      <div className="flex h-14 items-center border-b border-border px-4 gap-2">
        <img src="/logo.png" alt="ASK BAGS" className="h-8 w-8" />
        <span className="font-mono text-primary font-bold text-lg">
          ASK_BAGS
        </span>
      </div>
      <div className="flex-1 overflow-y-auto py-4">
        <nav className="grid gap-1 px-2">
          {navigation.map((item) => {
            const active = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground ${
                  active ? "bg-accent text-accent-foreground border-l-2 border-primary rounded-l-none" : "text-muted-foreground"
                }`}
                data-testid={`nav-${item.name.toLowerCase()}`}
              >
                <item.icon className="h-4 w-4" />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="p-4 border-t border-border space-y-1">
        <div className="text-xs text-muted-foreground font-mono">
          System Status: <span className="text-primary">ONLINE</span>
        </div>
        <div className="text-xs text-muted-foreground font-mono">
          Bags API: <span className={apiStatus === "connected" ? "text-emerald-400" : apiStatus === "checking" ? "text-yellow-400" : "text-red-400"}>
            {apiStatus === "connected" ? "CONNECTED" : apiStatus === "checking" ? "CHECKING..." : "OFFLINE"}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <div className="hidden md:block">
        <SidebarContent />
      </div>
      <div className="flex flex-col">
        <header className="flex h-14 items-center gap-4 border-b border-border bg-card px-4 lg:px-6 md:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="shrink-0 md:hidden">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64 border-r-border bg-card">
              <SidebarContent />
            </SheetContent>
          </Sheet>
          <img src="/logo.png" alt="ASK BAGS" className="h-7 w-7" />
          <span className="font-mono text-primary font-bold">
            ASK_BAGS
          </span>
        </header>
        <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
