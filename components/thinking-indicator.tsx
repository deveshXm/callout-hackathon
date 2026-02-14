"use client";

export function ThinkingIndicator() {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
        CO
      </div>
      <div className="flex items-center gap-1 rounded-2xl border bg-muted/40 px-4 py-3">
        <span className="thinking-dot h-2 w-2 rounded-full bg-muted-foreground/50" />
        <span className="thinking-dot h-2 w-2 rounded-full bg-muted-foreground/50 [animation-delay:0.2s]" />
        <span className="thinking-dot h-2 w-2 rounded-full bg-muted-foreground/50 [animation-delay:0.4s]" />
      </div>
    </div>
  );
}
