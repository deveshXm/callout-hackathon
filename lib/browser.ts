import { BrowserUseClient } from "browser-use-sdk";

const client = new BrowserUseClient({
  apiKey: process.env.BROWSER_USE_API_KEY,
});

export async function createBrowserSession() {
  const session = await client.sessions.createSession({
    proxyCountryCode: "in",
    keepAlive: true,
    persistMemory: true,
  });
  console.log("[browser] session created:", session.id, "liveUrl:", session.liveUrl);

  // liveUrl (live.browser-use.com) is embeddable in iframes
  const liveUrl = session.liveUrl || null;

  // Public share (cloud.browser-use.com/share/...) for direct link (blocks iframes)
  let shareUrl: string | null = null;
  try {
    const share = await client.sessions.createSessionPublicShare({
      session_id: session.id,
    });
    shareUrl = share.shareUrl;
    console.log("[browser] public share created:", shareUrl);
  } catch (err: any) {
    console.warn("[browser] failed to create public share:", err.message);
  }

  return { sessionId: session.id, liveUrl, shareUrl };
}

const BROWSER_AGENT_PROMPT =
  "You are a browser action assistant. Your job is to EXECUTE specific actions: navigate to URLs, " +
  "fill forms, click buttons, submit data. You are NOT a research tool.\n" +
  "RULES:\n" +
  "1. Execute the task instructions precisely. Go to the given URL, fill the given values, click the given buttons.\n" +
  "2. If you encounter ANYTHING requiring info you weren't given (OTP, captcha, login credentials, " +
  "security questions), STOP IMMEDIATELY and report what's needed.\n" +
  "3. Do NOT guess or make up information. Do NOT explore or browse around. Stick to the task.\n" +
  "4. Report clearly: what you did, what the current page shows, and any confirmation/reference numbers.\n" +
  "5. The user will provide missing information in a follow-up task on this same session.";

export async function runBrowserTask(sessionId: string, task: string) {
  console.log("[browser] creating task in session:", sessionId, "task:", task.slice(0, 100));

  const taskObj = await client.tasks.createTask({
    task,
    sessionId,
    vision: true,
    systemPromptExtension: BROWSER_AGENT_PROMPT,
  });

  console.log("[browser] task created:", taskObj.id, "waiting for completion...");

  // Poll for completion
  const result = await taskObj.complete({ interval: 2000 });

  const lastStep = result.steps?.[result.steps.length - 1];
  console.log("[browser] task done:", result.status, "output:", result.output?.slice(0, 200));
  return {
    taskId: result.id,
    status: result.status,
    output: result.output || "Task completed but no output returned.",
    success: result.isSuccess ?? false,
    currentUrl: lastStep?.url || "unknown",
    steps: result.steps?.map((s: any) => ({
      step: s.number,
      goal: s.nextGoal,
      url: s.url,
    })) || [],
  };
}

export async function stopBrowserSession(sessionId: string) {
  try {
    await client.sessions.updateSession({ session_id: sessionId, action: "stop" });
    console.log("[browser] session stopped:", sessionId);
  } catch (err: any) {
    console.warn("[browser] failed to stop session:", err.message);
  }
}

export async function getSessionLiveUrl(sessionId: string) {
  try {
    const share = await client.sessions.getSessionPublicShare({ session_id: sessionId });
    return share.shareUrl || null;
  } catch {
    // Fallback to private liveUrl
    try {
      const session = await client.sessions.getSession({ session_id: sessionId });
      return session.liveUrl || null;
    } catch {
      return null;
    }
  }
}
