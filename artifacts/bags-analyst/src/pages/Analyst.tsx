import { useState, useEffect, useRef } from "react";
import { 
  useListOpenaiConversations, 
  useCreateOpenaiConversation, 
  useGetOpenaiConversation, 
  useDeleteOpenaiConversation,
  useListOpenaiMessages 
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Bot, Send, User, MessageSquarePlus, Trash2, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Analyst() {
  const [activeId, setActiveId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [streamingContent, setStreamingContent] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: conversations, refetch: refetchConversations } = useListOpenaiConversations();
  const createConv = useCreateOpenaiConversation();
  const deleteConv = useDeleteOpenaiConversation();
  
  const { data: messagesData, isLoading: isLoadingMessages, refetch: refetchMessages } = useListOpenaiMessages(activeId || 0, {
    query: { enabled: !!activeId }
  });

  const handleCreate = () => {
    createConv.mutate({ data: { title: "New Analysis Session" } }, {
      onSuccess: (newConv) => {
        setActiveId(newConv.id);
        refetchConversations();
      }
    });
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteConv.mutate({ id }, {
      onSuccess: () => {
        if (activeId === id) setActiveId(null);
        refetchConversations();
      }
    });
  };

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messagesData, streamingContent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    let targetConvId = activeId;
    
    if (!targetConvId) {
      // Create a conversation implicitly if none selected
      const newConv = await createConv.mutateAsync({ data: { title: input.slice(0, 30) + "..." } });
      targetConvId = newConv.id;
      setActiveId(newConv.id);
      refetchConversations();
    }

    const currentInput = input;
    setInput("");
    setIsStreaming(true);
    setStreamingContent("");

    // Use raw fetch for SSE streaming
    try {
      const response = await fetch('/api/bags/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: currentInput, conversationId: targetConvId }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.done) break;
              if (parsed.content) {
                setStreamingContent(prev => prev + parsed.content);
              }
            } catch (e) {
              console.error("Error parsing SSE JSON", e);
            }
          }
        }
      }
    } catch (error) {
      console.error("Streaming error:", error);
    } finally {
      setIsStreaming(false);
      refetchMessages();
    }
  };

  return (
    <div className="grid lg:grid-cols-[280px_1fr] gap-6 h-[calc(100vh-8rem)]">
      {/* Conversations Sidebar */}
      <Card className="flex flex-col border-border h-full overflow-hidden">
        <CardHeader className="p-4 border-b border-border">
          <Button onClick={handleCreate} className="w-full justify-start gap-2 font-mono" data-testid="btn-new-chat">
            <MessageSquarePlus className="h-4 w-4" />
            NEW_SESSION
          </Button>
        </CardHeader>
        <CardContent className="flex-1 p-0 overflow-y-auto">
          <div className="flex flex-col divide-y divide-border">
            {!conversations ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="p-4"><Skeleton className="h-6 w-full" /></div>
              ))
            ) : conversations.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground font-mono">
                NO_SESSIONS_FOUND
              </div>
            ) : (
              conversations.map((conv) => (
                <div 
                  key={conv.id}
                  onClick={() => setActiveId(conv.id)}
                  className={cn(
                    "p-3 text-sm flex items-center justify-between cursor-pointer transition-colors hover:bg-accent/50",
                    activeId === conv.id ? "bg-accent border-l-2 border-l-primary" : ""
                  )}
                  data-testid={`session-${conv.id}`}
                >
                  <div className="font-mono truncate mr-2">{conv.title || "Untitled"}</div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => handleDelete(conv.id, e)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Chat Area */}
      <Card className="flex flex-col border-border h-full overflow-hidden relative">
        <CardHeader className="py-3 px-4 border-b border-border bg-card/80 backdrop-blur z-10">
          <CardTitle className="text-sm font-mono flex items-center gap-2 text-primary">
            <Terminal className="h-4 w-4" />
            {activeId ? "ACTIVE_SESSION" : "STANDBY_MODE"}
          </CardTitle>
        </CardHeader>
        
        <CardContent className="flex-1 p-0 overflow-hidden relative bg-black/20">
          <div className="absolute inset-0 overflow-y-auto p-4 space-y-6" ref={scrollRef}>
            {!activeId && !isStreaming ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-50">
                <Bot className="h-16 w-16 mb-4" />
                <div className="font-mono text-sm uppercase tracking-widest">Awaiting Input Query...</div>
              </div>
            ) : isLoadingMessages && activeId ? (
              <div className="space-y-4">
                <Skeleton className="h-20 w-3/4 ml-auto" />
                <Skeleton className="h-32 w-3/4" />
              </div>
            ) : (
              <>
                {messagesData?.map((msg) => (
                  <div key={msg.id} className={cn(
                    "flex flex-col max-w-[85%]",
                    msg.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
                  )}>
                    <div className="flex items-center gap-2 mb-1 opacity-50 text-[10px] uppercase font-mono tracking-wider">
                      {msg.role === "user" ? (
                        <><User className="h-3 w-3" /> User</>
                      ) : (
                        <><Bot className="h-3 w-3 text-primary" /> Analyst</>
                      )}
                    </div>
                    <div className={cn(
                      "p-3 rounded-lg text-sm whitespace-pre-wrap font-mono leading-relaxed",
                      msg.role === "user" 
                        ? "bg-primary text-primary-foreground" 
                        : "bg-card border border-border"
                    )}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                
                {isStreaming && (
                  <div className="flex flex-col max-w-[85%] mr-auto items-start">
                    <div className="flex items-center gap-2 mb-1 opacity-50 text-[10px] uppercase font-mono tracking-wider">
                      <Bot className="h-3 w-3 text-primary" /> Analyst
                    </div>
                    <div className="p-3 rounded-lg text-sm whitespace-pre-wrap font-mono leading-relaxed bg-card border border-border border-primary/50 relative">
                      {streamingContent}
                      <span className="inline-block w-2 h-4 bg-primary ml-1 animate-pulse align-middle" />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </CardContent>
        
        <CardFooter className="p-3 border-t border-border bg-card/80 backdrop-blur">
          <form onSubmit={handleSubmit} className="flex w-full gap-2">
            <Input 
              value={input} 
              onChange={e => setInput(e.target.value)} 
              placeholder="Ask about tokens, market sentiment, or specific assets..." 
              disabled={isStreaming}
              className="font-mono bg-background border-border focus-visible:ring-primary"
              data-testid="input-chat"
            />
            <Button type="submit" disabled={!input.trim() || isStreaming} size="icon" className="shrink-0" data-testid="btn-send-chat">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </CardFooter>
      </Card>
    </div>
  );
}
