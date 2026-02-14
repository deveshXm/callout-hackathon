"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Monitor, ExternalLink } from "lucide-react";

// live.browser-use.com URLs are embeddable in iframes
const LIVE_URL_REGEX = /https:\/\/live\.browser-use\.com[^\s)>\]]+/g;
// cloud.browser-use.com share URLs for "open in new tab" link
const SHARE_URL_REGEX = /https:\/\/cloud\.browser-use\.com\/share\/[^\s)>\]]+/g;

function BrowserLiveView({ embedUrl, linkUrl }: { embedUrl: string; linkUrl?: string }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-blue-200 bg-blue-50">
      <div
        className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm font-medium text-blue-700"
        onClick={() => setExpanded(!expanded)}
      >
        <Monitor className="h-4 w-4" />
        <span>Live Browser View</span>
        <span className="text-xs font-normal text-blue-400">
          {expanded ? "(click to collapse)" : "(click to expand)"}
        </span>
        <a
          href={linkUrl || embedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700"
          onClick={(e) => e.stopPropagation()}
        >
          Open in new tab <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      {expanded && (
        <div className="border-t border-blue-200 bg-neutral-900">
          <iframe
            src={embedUrl}
            className="h-[450px] w-full"
            allow="clipboard-read; clipboard-write"
          />
        </div>
      )}
    </div>
  );
}

export function ChatMessage({ message }: { message: any }) {
  const isUser = message.role === "user";
  const { getToken } = useAuth();
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  // Extract browser URLs from assistant messages
  const embedUrls = !isUser ? (message.content.match(LIVE_URL_REGEX) || []) : [];
  const shareUrls = !isUser ? (message.content.match(SHARE_URL_REGEX) || []) : [];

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
          className={`rounded-2xl px-4 py-3 text-sm ${
            isUser
              ? "whitespace-pre-wrap bg-primary text-primary-foreground"
              : "border bg-muted/40"
          }`}
        >
          {imageUrls.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {imageUrls.map((url, i) => (
                <div key={i} className="h-12 w-12 shrink-0 overflow-hidden rounded border">
                  <img
                    src={url}
                    alt="attachment"
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
          {isUser ? (
            message.content
          ) : (
            <>
              <div className="prose prose-sm prose-neutral max-w-none prose-p:my-1 prose-headings:mb-2 prose-headings:mt-3 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-pre:my-2 prose-pre:rounded-lg prose-pre:bg-neutral-900 prose-pre:text-neutral-100 prose-code:rounded prose-code:bg-neutral-200 prose-code:px-1 prose-code:py-0.5 prose-code:text-xs prose-code:before:content-none prose-code:after:content-none prose-a:text-blue-600 prose-a:underline prose-blockquote:my-2 prose-blockquote:border-neutral-300 prose-hr:my-3 prose-table:my-2 prose-th:border prose-th:border-neutral-300 prose-th:px-2 prose-th:py-1 prose-td:border prose-td:border-neutral-300 prose-td:px-2 prose-td:py-1">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {message.content}
                </ReactMarkdown>
              </div>
              {embedUrls.length > 0 && (
                <BrowserLiveView embedUrl={embedUrls[0]} linkUrl={shareUrls[0]} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
