"use client";

import { useState, useRef } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Paperclip, Send, X, FileText } from "lucide-react";

export function ChatInput({
  onSend,
  disabled,
}: {
  onSend: (content: string, attachments: string[]) => void;
  disabled?: boolean;
}) {
  const { getToken } = useAuth();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<{ file: File; key: string; preview: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPng = file.name.endsWith(".png");
    const isPdf = file.name.endsWith(".pdf");
    if (!isPng && !isPdf) return;

    setUploading(true);
    try {
      const token = await getToken();
      const contentType = isPdf ? "application/pdf" : "image/png";

      const res = await fetch("/api/upload-url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ filename: file.name }),
      });
      if (!res.ok) throw new Error("Failed to get upload URL");
      const { url, key } = await res.json();

      const uploadRes = await fetch(url, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": contentType },
      });
      if (!uploadRes.ok) throw new Error("Upload to storage failed");

      const preview = isPdf ? "" : URL.createObjectURL(file);
      setFiles((prev) => [...prev, { file, key, preview }]);
    } catch (err) {
      console.error("Upload failed:", err);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function removeFile(idx: number) {
    setFiles((prev) => {
      if (prev[idx].preview) URL.revokeObjectURL(prev[idx].preview);
      return prev.filter((_, i) => i !== idx);
    });
  }

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed && files.length === 0) return;

    onSend(trimmed, files.map((f) => f.key));
    setText("");
    files.forEach((f) => { if (f.preview) URL.revokeObjectURL(f.preview); });
    setFiles([]);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="rounded-2xl border bg-card p-2 shadow-sm">
      {files.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2 px-1 pt-1">
          {files.map((f, i) => (
            <div key={i} className="relative">
              {f.preview ? (
                <img
                  src={f.preview}
                  alt="preview"
                  className="h-16 w-16 rounded border object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded border bg-muted">
                  <FileText className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
              <button
                onClick={() => removeFile(i)}
                className="absolute -right-1 -top-1 rounded-full bg-destructive p-0.5 text-destructive-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-1">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,application/pdf"
          className="hidden"
          onChange={handleFile}
        />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => fileRef.current?.click()}
          disabled={disabled || uploading}
          className="shrink-0 rounded-xl"
        >
          <Paperclip className="h-5 w-5" />
        </Button>

        <Textarea
          placeholder="Describe your issue..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          rows={1}
          className="min-h-[42px] max-h-40 resize-none border-0 bg-transparent px-2 py-2.5 shadow-none focus-visible:border-0 focus-visible:ring-0"
        />

        <Button
          size="icon"
          onClick={handleSend}
          disabled={disabled || uploading || (!text.trim() && files.length === 0)}
          className="shrink-0 rounded-xl"
        >
          <Send className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
