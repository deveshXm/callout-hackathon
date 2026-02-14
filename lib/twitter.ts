const API_URL = "https://getlate.dev/api/v1/posts";

async function post(content: string) {
  console.log("[twitter] posting:", content.slice(0, 80) + (content.length > 80 ? "..." : ""));

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.LATE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      content,
      platforms: [
        { platform: "twitter", accountId: process.env.LATE_ACCOUNT_ID },
      ],
      publishNow: true,
    }),
  });

  const data = await res.json();
  console.log("[twitter] response:", res.status, JSON.stringify(data).slice(0, 500));

  if (!res.ok) {
    throw new Error(`Late API error ${res.status}: ${JSON.stringify(data)}`);
  }

  const twitterPlatform = data.post?.platforms?.find(
    (p: any) => p.platform === "twitter"
  );
  const tweetUrl = twitterPlatform?.platformPostUrl || null;
  const tweetId = twitterPlatform?.platformPostId || null;

  console.log("[twitter] posted:", tweetUrl);
  return { tweetId, url: tweetUrl };
}

export async function postThread(message: string, replies: string[] = []) {
  // Post main tweet
  const main = await post(message);

  // Post replies as separate tweets (Late API doesn't support threading)
  // Combine into a single follow-up if there are replies
  if (replies.length > 0) {
    const replyText = replies.join("\n\n");
    if (replyText.length <= 280) {
      await post(replyText);
    } else {
      for (const reply of replies) {
        await post(reply);
      }
    }
  }

  return { tweetId: main.tweetId, url: main.url };
}
