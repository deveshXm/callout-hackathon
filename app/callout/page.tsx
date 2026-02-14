"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useCallout } from "@/contexts/callout-context";
import { ChatInterface } from "@/components/chat-interface";

export default function NewCalloutPage() {
  const { getToken } = useAuth();
  const { refreshConversations } = useCallout();
  const router = useRouter();
  const [messages, setMessages] = useState<any[]>([]);
  const [isThinking, setIsThinking] = useState(false);

  async function handleSend(content: string, attachments: string[]) {
    const userMsg = { role: "user", content, attachments, createdAt: new Date() };
    setMessages([userMsg]);
    setIsThinking(true);

    try {
      const token = await getToken();
      const headers: any = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };

      // Create conversation
      const convRes = await fetch("/api/conversations", { method: "POST", headers });
      const conv = await convRes.json();

      // Send first message
      const msgRes = await fetch(`/api/conversations/${conv._id}/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({ content, attachments }),
      });
      const data = await msgRes.json();

      setMessages([data.userMsg, data.assistantMsg]);
      setIsThinking(false);

      await refreshConversations();
      router.replace(`/callout/${conv._id}`);
    } catch (err) {
      console.error("Send failed:", err);
      setIsThinking(false);
    }
  }

  return <ChatInterface messages={messages} isThinking={isThinking} onSend={handleSend} />;
}
