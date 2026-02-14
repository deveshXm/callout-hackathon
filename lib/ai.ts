import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const MODEL = "gemini-3-flash-preview";

const TOOLS: any[] = [{ urlContext: {} }, { googleSearch: {} }];

const SYSTEM_PROMPT =
  "You are CallOut, a consumer justice assistant for India. " +
  "You help users fight scams, fraud, refund denials, and poor service.\n\n" +
  "When a user describes a complaint:\n" +
  "1. Search the web for similar complaints and what worked for others\n" +
  "2. Find relevant consumer protection laws, rights, and sections\n" +
  "3. Look up official grievance portals and escalation contacts\n" +
  "4. Classify the complaint (type, severity, responsible party)\n" +
  "5. Provide a step-by-step action plan\n" +
  "6. Draft complaint letters or escalation emails if appropriate\n" +
  "7. Suggest escalation paths if initial attempts fail\n\n" +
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

export async function chat(messages: ChatMessage[]) {
  // Split: all messages except last become history, last is the new message
  const allContents = toContents(messages);
  const history = allContents.slice(0, -1);

  // Build the last message as parts (text + any attached files)
  const lastParts = buildParts(messages[messages.length - 1]);

  const session = ai.chats.create({
    model: MODEL,
    history,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      tools: TOOLS,
    },
  });

  const response = await session.sendMessage({ message: lastParts });

  const reply = response.text || "Sorry, I could not process that.";
  const metadata = extractMetadata(response.candidates);

  return { reply, metadata };
}
