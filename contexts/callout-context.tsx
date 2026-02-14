"use client";

import { createContext, useContext } from "react";

const CalloutContext = createContext<{
  refreshConversations: () => Promise<void>;
}>({
  refreshConversations: async () => {},
});

export const CalloutProvider = CalloutContext.Provider;
export const useCallout = () => useContext(CalloutContext);
