"use client";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus } from "lucide-react";

export function ChatSidebar({
  conversations,
  activeId,
  onSelect,
  onCreate,
}: {
  conversations: any[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <div className="flex h-full w-72 flex-col border-r">
      <div className="space-y-3 p-3">
        <Button onClick={onCreate} className="w-full gap-2" variant="outline">
          <Plus className="h-4 w-4" />
          New Callout
        </Button>
        <p className="px-1 text-xs font-medium text-muted-foreground">Callouts</p>
      </div>
      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-1 px-2 pb-2">
          {conversations.map((c: any) => (
            <button
              key={c._id}
              onClick={() => onSelect(c._id)}
              className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${
                activeId === c._id ? "bg-accent font-medium" : ""
              }`}
            >
              <div className="truncate">{c.title}</div>
              <div className="text-xs text-muted-foreground">
                {new Date(c.createdAt).toLocaleDateString()}
              </div>
            </button>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
