import { verifyRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";

export async function GET(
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
  const db = await getDb();
  const convo = await db.collection("conversations").findOne({
    _id: new ObjectId(id),
    userId: decoded.uid,
  });

  if (!convo) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json(convo);
}
