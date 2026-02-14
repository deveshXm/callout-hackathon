"use client";

import { useEffect, useRef } from "react";
import { ChatMessage } from "@/components/chat-message";
import { ChatInput } from "@/components/chat-input";
import { ThinkingIndicator } from "@/components/thinking-indicator";

export function ChatInterface({
  messages,
  isThinking,
  onSend,
}: {
  messages: any[];
  isThinking: boolean;
  onSend: (content: string, attachments: string[]) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isThinking]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 md:px-6">
          {messages.length === 0 && !isThinking && (
            <div className="flex items-center justify-center py-20 text-center text-muted-foreground">
              Share your issue to start this callout
            </div>
          )}
          {messages.map((msg: any, i: number) => (
            <ChatMessage key={i} message={msg} />
          ))}
          {isThinking && <ThinkingIndicator />}
        </div>
      </div>
      <div className="shrink-0 border-t bg-background px-3 pb-3 pt-3 md:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <ChatInput onSend={onSend} disabled={isThinking} />
          <p className="mt-2 text-center text-xs text-muted-foreground">
            CallOut can make mistakes. Verify legal details before escalation.
          </p>
        </div>
      </div>
    </div>
  );
}
