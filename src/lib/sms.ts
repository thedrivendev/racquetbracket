import "server-only";
import twilio from "twilio";

export type SmsResult = { status: "sent" | "failed" | "skipped"; providerId?: string; error?: string };

let client: ReturnType<typeof twilio> | null = null;

function getClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return null;
  client ??= twilio(sid, token);
  return client;
}

/**
 * Send one SMS through Twilio. Uses TWILIO_MESSAGING_SERVICE_SID when set
 * (recommended for A2P 10DLC), otherwise TWILIO_FROM_NUMBER.
 * Without Twilio credentials the message is logged and reported as "skipped".
 */
export async function sendSms(to: string, body: string): Promise<SmsResult> {
  const c = getClient();
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!c || (!messagingServiceSid && !from)) {
    console.info(`[sms skipped: Twilio not configured] to=${to} body=${body}`);
    return { status: "skipped", error: "Twilio is not configured" };
  }
  try {
    const msg = await c.messages.create({
      to,
      body,
      ...(messagingServiceSid ? { messagingServiceSid } : { from }),
    });
    return { status: "sent", providerId: msg.sid };
  } catch (err) {
    return { status: "failed", error: err instanceof Error ? err.message : String(err) };
  }
}

export function appUrl(path = "") {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  return `${base.replace(/\/$/, "")}${path}`;
}
