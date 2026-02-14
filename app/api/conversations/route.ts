import { verifyRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(req: Request) {
  let decoded;
  try {
    decoded = await verifyRequest(req);
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const convos = await db
    .collection("conversations")
    .find({ userId: decoded.uid }, { projection: { messages: 0 } })
    .sort({ createdAt: -1 })
    .toArray();

  return Response.json(convos);
}

export async function POST(req: Request) {
  let decoded;
  try {
    decoded = await verifyRequest(req);
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getDb();
  const doc = {
    userId: decoded.uid,
    title: "New conversation",
    messages: [],
    createdAt: new Date(),
  };

  const result = await db.collection("conversations").insertOne(doc);
  return Response.json({ ...doc, _id: result.insertedId });
}
