const SYSTEM_PROMPT =
  "You are CallOut, a consumer justice assistant for India. " +
  "Help users with complaints about scams, fraud, refunds, and poor service. " +
  "Be clear, actionable, and supportive. " +
  "When appropriate, suggest specific steps like filing complaints, escalation paths, and legal options.";

export async function chat(messages: { role: string; content: string }[]) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
    }),
  });

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "Sorry, I could not process that.";
}
