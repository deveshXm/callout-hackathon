import { verifyRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { chat } from "@/lib/ai";
import { ObjectId } from "mongodb";
import { AwsClient } from "aws4fetch";

function mimeFromKey(key: string) {
  if (key.endsWith(".pdf")) return "application/pdf";
  return "image/png";
}

async function fetchR2Files(keys: string[]) {
  if (!keys.length) return [];

  const r2 = new AwsClient({
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  });

  return Promise.all(
    keys.map(async (key) => {
      const url = `${process.env.R2_ENDPOINT}/${process.env.R2_BUCKET}/${key}`;
      const signed = await r2.sign(new Request(url, { method: "GET" }));
      const res = await fetch(signed);
      const buf = await res.arrayBuffer();
      return {
        mimeType: mimeFromKey(key),
        data: Buffer.from(buf).toString("base64"),
      };
    })
  );
}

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

  // Collect all R2 keys to fetch (from history + new message)
  const allMessages = [...convo.messages, { role: "user", content, attachments, metadata: null }];
  const allKeys = allMessages.flatMap((m: any) => m.attachments || []);

  // Fetch all files from R2 in parallel
  const allFiles = await fetchR2Files(allKeys);

  // Map files back to each message
  let fileIdx = 0;
  const history = allMessages.map((m: any) => {
    const count = (m.attachments || []).length;
    const files = allFiles.slice(fileIdx, fileIdx + count);
    fileIdx += count;
    return {
      role: m.role,
      content: m.content,
      metadata: m.metadata || null,
      files: files.length ? files : undefined,
    };
  });

  // Pass existing browser session for reuse
  const existingBrowserSession = convo.browserSession || null;
  const { reply, metadata, browserSession } = await chat(history, existingBrowserSession);

  const assistantMsg = {
    role: "assistant",
    content: reply,
    attachments: [],
    metadata,
    createdAt: new Date(),
  };

  const updateSet: any = { title };
  // Persist browser session on conversation if one was created/used
  if (browserSession?.sessionId) {
    updateSet.browserSession = browserSession;
  }

  await col.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: updateSet,
      $push: { messages: { $each: [userMsg, assistantMsg] } } as any,
    }
  );

  return Response.json({ userMsg, assistantMsg, browserSession });
}
