import { verifyRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { chat } from "@/lib/ai";
import { ObjectId } from "mongodb";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let decoded;
  try {
    decoded = await verifyRequest(req);
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { content, attachments = [] } = await req.json();

  if (!content?.trim()) {
    return Response.json({ error: "Content required" }, { status: 400 });
  }

  const db = await getDb();
  const col = db.collection("conversations");

  const convo = await col.findOne({
    _id: new ObjectId(id),
    userId: decoded.uid,
  });

  if (!convo) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const userMsg = {
    role: "user",
    content,
    attachments,
    createdAt: new Date(),
  };

  // Auto-set title from first message
  const isFirst = convo.messages.length === 0;
  const title = isFirst ? content.slice(0, 30) : convo.title;

  // Build history for AI
  const history = [
    ...convo.messages.map((m: any) => ({ role: m.role, content: m.content })),
    { role: "user", content },
  ];

  const aiReply = await chat(history);

  const assistantMsg = {
    role: "assistant",
    content: aiReply,
    attachments: [],
    createdAt: new Date(),
  };

  await col.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: { title },
      $push: { messages: { $each: [userMsg, assistantMsg] } } as any,
    }
  );

  return Response.json({ userMsg, assistantMsg });
}
