import "server-only";
import twilio from "twilio";

export type SmsResult = { status: "sent" | "failed" | "skipped"; providerId?: string; error?: string };

let client: ReturnType<typeof twilio> | null = null;

/**
 * Auth with an API key (TWILIO_API_KEY_SID + TWILIO_API_KEY_SECRET, recommended)
 * or the account Auth Token. Both need TWILIO_ACCOUNT_SID (starts with "AC").
 */
function getClient() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const keySid = process.env.TWILIO_API_KEY_SID;
  const keySecret = process.env.TWILIO_API_KEY_SECRET;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!accountSid?.startsWith("AC")) return null;
  if (keySid && keySecret) client ??= twilio(keySid, keySecret, { accountSid });
  else if (authToken) client ??= twilio(accountSid, authToken);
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
