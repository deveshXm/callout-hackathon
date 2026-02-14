"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useCallout } from "@/contexts/callout-context";
import { ChatInterface } from "@/components/chat-interface";

export default function CalloutPage() {
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const { refreshConversations } = useCallout();
  const [messages, setMessages] = useState<any[] | null>(null);
  const [isThinking, setIsThinking] = useState(false);

  useEffect(() => {
    async function load() {
      const token = await getToken();
      const res = await fetch(`/api/conversations/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setMessages(data.messages || []);
    }
    load();
  }, [id, getToken]);

  async function handleSend(content: string, attachments: string[]) {
    const userMsg = { role: "user", content, attachments, createdAt: new Date() };
    setMessages((prev) => [...(prev || []), userMsg]);
    setIsThinking(true);

    try {
      const token = await getToken();
      const res = await fetch(`/api/conversations/${id}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content, attachments }),
      });
      const data = await res.json();

      setMessages((prev) => {
        const without = (prev || []).slice(0, -1);
        return [...without, data.userMsg, data.assistantMsg];
      });

      await refreshConversations();
    } catch (err) {
      console.error("Send failed:", err);
    } finally {
      setIsThinking(false);
    }
  }

  if (!messages) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  return <ChatInterface messages={messages} isThinking={isThinking} onSend={handleSend} />;
}
