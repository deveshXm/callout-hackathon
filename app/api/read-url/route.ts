import { AwsClient } from "aws4fetch";
import { verifyRequest } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    await verifyRequest(req);
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key } = await req.json();
  if (!key) {
    return Response.json({ error: "Key required" }, { status: 400 });
  }

  const r2 = new AwsClient({
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  });

  const url = new URL(
    `${process.env.R2_ENDPOINT}/${process.env.R2_BUCKET}/${key}`
  );
  url.searchParams.set("X-Amz-Expires", "3600");

  const signed = await r2.sign(new Request(url, { method: "GET" }), {
    aws: { signQuery: true },
  });

  return Response.json({ url: signed.url });
}
