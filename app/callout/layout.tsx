"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { CalloutProvider } from "@/contexts/callout-context";
import { AppHeader } from "@/components/app-header";
import { ChatSidebar } from "@/components/chat-sidebar";
import { Sheet, SheetContent } from "@/components/ui/sheet";

export default function CalloutLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, getToken } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [conversations, setConversations] = useState<any[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeId = pathname.startsWith("/callout/") ? pathname.split("/")[2] || null : null;

  useEffect(() => {
    if (!loading && !user) router.push("/");
  }, [user, loading, router]);

  const refreshConversations = useCallback(async () => {
    const token = await getToken();
    const res = await fetch("/api/conversations", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    setConversations(data);
  }, [getToken]);

  useEffect(() => {
    if (user) refreshConversations();
  }, [user, refreshConversations]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  const sidebar = (
    <ChatSidebar
      conversations={conversations}
      activeId={activeId}
      onSelect={(id) => {
        setSidebarOpen(false);
        router.push(`/callout/${id}`);
      }}
      onCreate={() => {
        setSidebarOpen(false);
        router.push("/callout");
      }}
    />
  );

  return (
    <CalloutProvider value={{ refreshConversations }}>
      <div className="flex h-screen flex-col">
        <AppHeader onToggleSidebar={() => setSidebarOpen(true)} />
        <div className="flex flex-1 overflow-hidden">
          <div className="hidden md:block">{sidebar}</div>
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetContent side="left" className="w-72 p-0">
              {sidebar}
            </SheetContent>
          </Sheet>
          <div className="flex flex-1 flex-col overflow-hidden">
            {children}
          </div>
        </div>
      </div>
    </CalloutProvider>
  );
}
