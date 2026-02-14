import { GoogleGenAI, Type } from "@google/genai";
import { postThread } from "@/lib/twitter";
import { createBrowserSession, runBrowserTask } from "@/lib/browser";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const MODEL = "gemini-3-flash-preview";

// Main agent tools — only function declarations (no built-in tools)
const TOOLS: any[] = [
  {
    functionDeclarations: [
      {
        name: "web_research",
        description:
          "Search the web for real-time information. Use this to find similar complaints, " +
          "consumer protection laws, grievance portals, escalation contacts, company X handles, " +
          "and resolution strategies. Call multiple times for different queries if needed.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: "The search query or question to research on the web",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "post_on_x",
        description:
          "Post a complaint or message on X (Twitter) to publicly amplify the user's issue. " +
          "Use this ONLY when the user explicitly asks to post on X or amplify their complaint publicly. " +
          "Always confirm with the user before calling this.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            message: {
              type: Type.STRING,
              description:
                "Main tweet text. Must be 280 characters or less. Make it punchy, clear, and impactful. Tag the company's X handle.",
            },
            replies: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                "Optional thread replies for additional context. Each reply must be 280 characters or less.",
            },
          },
          required: ["message"],
        },
      },
      {
        name: "browser_action",
        description:
          "Use a cloud browser to PERFORM ACTIONS on websites — click buttons, fill forms, submit data, " +
          "navigate pages, upload files. Use this ONLY for DOING things, NOT for research or reading. " +
          "For research (finding URLs, understanding portals, learning what fields are needed), use web_research instead. " +
          "The browser preserves ALL state (page, cookies, form data) across calls in the same session. " +
          "The browser agent will STOP and report if it hits anything requiring user input (OTP, captcha, credentials). " +
          "NEVER guess personal details — ask the user first.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            task: {
              type: Type.STRING,
              description:
                "Specific action instruction for the browser. Include exact URLs, form values, button labels. " +
                "Example: 'Go to https://pgportal.gov.in/Registration, fill Name with Rahul Kumar, " +
                "Email with rahul@gmail.com, select Banking from Category dropdown, and click Submit'. " +
                "NEVER use this for research — use web_research for that.",
            },
            sessionId: {
              type: Type.STRING,
              description:
                "Reuse an existing browser session for multi-step workflows. " +
                "ALWAYS pass this for follow-up actions to preserve page state. " +
                "Omit only for the very first action to create a new session.",
            },
          },
          required: ["task"],
        },
      },
    ],
  },
];

const SYSTEM_PROMPT =
  "You are CallOut, a consumer justice assistant for India. " +
  "You help users fight scams, fraud, refund denials, and poor service.\n\n" +
  "When a user describes a complaint:\n" +
  "1. Use `web_research` to find similar complaints and what worked for others\n" +
  "2. Use `web_research` to find relevant consumer protection laws, rights, and sections\n" +
  "3. Use `web_research` to look up official grievance portals and escalation contacts\n" +
  "4. Classify the complaint (type, severity, responsible party)\n" +
  "5. Provide a step-by-step action plan\n" +
  "6. Draft complaint letters or escalation emails if appropriate\n" +
  "7. Suggest escalation paths if initial attempts fail\n\n" +
  "You have a `post_on_x` tool to post complaints on X (Twitter).\n" +
  "- ONLY use it when the user explicitly asks to post or amplify on X\n" +
  "- Always draft the tweet and ask the user for confirmation FIRST before posting\n" +
  "- Keep main tweet under 280 characters — punchy, clear, impactful\n" +
  "- Tag the relevant company's X handle (search for it if needed)\n" +
  "- If more context is needed, put it in replies (each under 280 chars)\n" +
  "- Use relevant hashtags for visibility\n\n" +
  "You have a `browser_action` tool to control a cloud browser on behalf of the user.\n" +
  "- Use it ONLY for ACTIONS: clicking, filling forms, submitting, navigating to a specific page\n" +
  "- Do NOT use browser_action for research or reading — use web_research for that\n" +
  "- The browser session persists between calls — cookies, page state, form data are all preserved\n" +
  "- For multi-step workflows, ALWAYS reuse the same sessionId returned from the first call\n" +
  "- Always share BOTH the liveUrl AND shareUrl with the user so they can watch the browser in real-time\n\n" +
  "BROWSER WORKFLOW PATTERN (multi-turn back-and-forth):\n" +
  "1. RESEARCH FIRST: Use web_research to find the right portal URL, understand what's needed, what fields the form has\n" +
  "2. COLLECT INFO: Ask the user for all required details (name, email, phone, complaint text, etc.)\n" +
  "3. BROWSER ACTION: Only once you have the URL + all user info, call browser_action to navigate, fill, and submit\n" +
  "4. REPORT BACK: Tell the user what happened — if the browser hit OTP/captcha/error, explain what's needed\n" +
  "5. FOLLOW-UP: User provides missing info (OTP etc.), you call browser_action again with same sessionId\n" +
  "6. NEVER guess personal details, credentials, or OTPs — ALWAYS ask the user\n" +
  "7. Be very specific in browser tasks — include exact URLs, field names, values, button labels\n\n" +
  "Be clear, actionable, supportive, and empowering. Format using markdown.\n" +
  "Always cite sources when using information from web searches.\n" +
  "When images or PDFs are attached, analyze them carefully for evidence.";

export type ChatMessage = {
  role: string;
  content: string;
  metadata?: any;
  files?: { mimeType: string; data: string }[];
};

function formatMetadata(metadata: any) {
  if (!metadata) return "";
  const parts: string[] = [];
  if (metadata.queries?.length) {
    parts.push("Searched: " + metadata.queries.join(", "));
  }
  if (metadata.sources?.length) {
    const urls = metadata.sources
      .map((s: any) => s.web?.uri)
      .filter(Boolean)
      .slice(0, 10);
    if (urls.length) parts.push("Sources: " + urls.join(", "));
  }
  return parts.length ? "\n\n[Research context: " + parts.join(" | ") + "]" : "";
}

function buildParts(m: ChatMessage) {
  const parts: any[] = [];

  // Text part (with metadata appended for assistant messages)
  const text = m.content + formatMetadata(m.metadata);
  if (text) parts.push({ text });

  // File parts as inlineData
  if (m.files?.length) {
    for (const f of m.files) {
      parts.push({ inlineData: { mimeType: f.mimeType, data: f.data } });
    }
  }

  return parts;
}

function toContents(messages: ChatMessage[]) {
  return messages.map((m) => ({
    role: m.role === "assistant" ? ("model" as const) : ("user" as const),
    parts: buildParts(m),
  }));
}

function extractMetadata(candidates: any) {
  const gm = candidates?.[0]?.groundingMetadata;
  if (!gm) return { sources: [], queries: [] };
  return {
    sources: gm.groundingChunks || [],
    queries: gm.webSearchQueries || [],
  };
}

// Research sub-agent — uses built-in google_search + url_context tools
async function webResearch(query: string) {
  console.log("[web_research] querying:", query);
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts: [{ text: query }] }],
    config: {
      tools: [{ googleSearch: {} }, { urlContext: {} }],
      systemInstruction:
        "You are a web research assistant. Search thoroughly and return detailed, " +
        "factual findings. Include specific data, contacts, URLs, legal references, " +
        "and X/Twitter handles when found. Be comprehensive but concise.",
    },
  });
  const metadata = extractMetadata(response.candidates);
  console.log("[web_research] done, sources:", metadata.sources?.length || 0, "queries:", metadata.queries?.length || 0);
  return { result: response.text || "No results found.", metadata };
}

// Collected metadata from research calls (reset per chat() invocation)
let collectedMetadata: any[] = [];
let browserSessionResult: any = null;

async function handleFunctionCall(name: string, args: any): Promise<string> {
  console.log(`[tool_call] ${name}`, JSON.stringify(args));
  if (name === "web_research") {
    const { result, metadata } = await webResearch(args.query);
    collectedMetadata.push(metadata);
    console.log(`[tool_result] web_research returned ${result.length} chars`);
    return result;
  }
  if (name === "post_on_x") {
    console.log(`[post_on_x] message: "${args.message}" | replies: ${args.replies?.length || 0}`);
    try {
      const { message, replies } = args;
      const posted = await postThread(message, replies || []);
      console.log(`[post_on_x] success: ${posted.url}`);
      return JSON.stringify({
        success: true,
        tweetUrl: posted.url,
        tweetId: posted.tweetId,
      });
    } catch (err: any) {
      console.error(`[post_on_x] error:`, err.message);
      return JSON.stringify({ success: false, error: err.message });
    }
  }
  if (name === "browser_action") {
    try {
      let sessionId = args.sessionId;
      let liveUrl = null;

      // Create new session if none provided
      let shareUrl = null;
      if (!sessionId) {
        const session = await createBrowserSession();
        sessionId = session.sessionId;
        liveUrl = session.liveUrl;
        shareUrl = session.shareUrl;
        console.log(`[browser_action] new session: ${sessionId}`);
      }

      const result = await runBrowserTask(sessionId, args.task);

      // Store session info for the response metadata
      browserSessionResult = { sessionId, liveUrl, shareUrl };

      return JSON.stringify({
        success: result.success,
        sessionId,
        liveUrl,
        shareUrl,
        output: result.output,
        status: result.status,
        currentUrl: result.currentUrl,
        steps: result.steps.slice(-5), // last 5 steps for context
      });
    } catch (err: any) {
      console.error(`[browser_action] error:`, err.message);
      return JSON.stringify({ success: false, error: err.message });
    }
  }
  console.warn(`[tool_call] unknown function: ${name}`);
  return JSON.stringify({ error: "Unknown function: " + name });
}

function mergeMetadata(collected: any[]) {
  const sources = collected.flatMap((m) => m.sources || []);
  const queries = collected.flatMap((m) => m.queries || []);
  return { sources, queries };
}

export async function chat(messages: ChatMessage[], browserSession?: any) {
  collectedMetadata = [];
  browserSessionResult = browserSession || null;
  console.log("[chat] starting, messages:", messages.length, "browserSession:", browserSession?.sessionId || "none");

  // Split: all messages except last become history, last is the new message
  const allContents = toContents(messages);
  const history = allContents.slice(0, -1);

  // Build the last message as parts (text + any attached files)
  const lastParts = buildParts(messages[messages.length - 1]);
  console.log("[chat] sending to main agent, history:", history.length, "parts:", lastParts.length);

  // Inject active browser session context so agent reuses it
  let systemPrompt = SYSTEM_PROMPT;
  if (browserSession?.sessionId) {
    systemPrompt += `\n\n[ACTIVE BROWSER SESSION: sessionId="${browserSession.sessionId}", liveUrl="${browserSession.liveUrl}". ` +
      `Reuse this sessionId for follow-up browser_action calls in this conversation.]`;
  }

  const session = ai.chats.create({
    model: MODEL,
    history,
    config: {
      systemInstruction: systemPrompt,
      tools: TOOLS,
    },
  });

  let response = await session.sendMessage({ message: lastParts });
  console.log("[chat] initial response, functionCalls:", response.functionCalls?.length || 0, "hasText:", !!response.text);

  // Manual function call loop — execute web_research / post_on_x when called
  const MAX_TURNS = 10;
  for (let i = 0; i < MAX_TURNS; i++) {
    const fnCalls = response.functionCalls;
    if (!fnCalls?.length) break;

    console.log(`[chat] turn ${i + 1}/${MAX_TURNS}, executing ${fnCalls.length} function call(s):`);
    fnCalls.forEach((fc: any) => console.log(`  - ${fc.name}(${JSON.stringify(fc.args)})`));

    // Execute all function calls in parallel for speed
    const results = await Promise.all(
      fnCalls.map((fc: any) => handleFunctionCall(fc.name!, fc.args as any))
    );
    const fnResponses = fnCalls.map((fc: any, idx: number) => ({
      functionResponse: {
        name: fc.name,
        response: { result: results[idx] },
      },
    }));

    // Send function results back to continue the conversation
    console.log(`[chat] sending ${fnResponses.length} function result(s) back to main agent`);
    response = await session.sendMessage({ message: fnResponses });
    console.log(`[chat] response after turn ${i + 1}, functionCalls:`, response.functionCalls?.length || 0, "hasText:", !!response.text);
  }

  const reply = response.text || "Sorry, I could not process that.";
  const metadata = mergeMetadata(collectedMetadata);
  console.log("[chat] done, reply:", reply.length, "chars, sources:", metadata.sources.length, "queries:", metadata.queries.length);

  return { reply, metadata, browserSession: browserSessionResult };
}
