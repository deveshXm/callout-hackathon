"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";

export function ChatMessage({ message }: { message: any }) {
  const isUser = message.role === "user";
  const { getToken } = useAuth();
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  useEffect(() => {
    if (!message.attachments?.length) return;

    async function loadImages() {
      const token = await getToken();
      const urls = await Promise.all(
        message.attachments.map(async (key: string) => {
          const res = await fetch("/api/read-url", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ key }),
          });
          const data = await res.json();
          return data.url;
        })
      );
      setImageUrls(urls.filter(Boolean));
    }

    loadImages();
  }, [message.attachments, getToken]);

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[90%] gap-3 md:max-w-[80%] ${isUser ? "flex-row-reverse" : ""}`}>
        {!isUser && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
            CO
          </div>
        )}
        <div
          className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${
            isUser ? "bg-primary text-primary-foreground" : "border bg-muted/40"
          }`}
        >
          {imageUrls.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {imageUrls.map((url, i) => (
                <img
                  key={i}
                  src={url}
                  alt="attachment"
                  className="max-h-48 rounded border object-cover"
                />
              ))}
            </div>
          )}
          {message.content}
        </div>
      </div>
    </div>
  );
}
