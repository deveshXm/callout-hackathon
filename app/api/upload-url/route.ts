import { AwsClient } from "aws4fetch";
import { verifyRequest } from "@/lib/auth";

export async function POST(req: Request) {
  let decoded;
  try {
    decoded = await verifyRequest(req);
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { filename } = await req.json();
  if (!filename?.endsWith(".png")) {
    return Response.json({ error: "Only PNG files allowed" }, { status: 400 });
  }

  const uid = decoded.uid;
  const key = `${uid}/${crypto.randomUUID()}.png`;

  const r2 = new AwsClient({
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  });

  const url = new URL(
    `${process.env.R2_ENDPOINT}/${process.env.R2_BUCKET}/${key}`
  );
  url.searchParams.set("X-Amz-Expires", "3600");

  const signed = await r2.sign(
    new Request(url, {
      method: "PUT",
      headers: { "Content-Type": "image/png" },
    }),
    { aws: { signQuery: true } }
  );

  return Response.json({ url: signed.url, key });
}
