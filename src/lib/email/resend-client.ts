import { Resend } from "resend";
import { sanitizeHeaderText } from "./report-email";

const EMAIL_SEND_TIMEOUT_MS = 8_000;
const DEFAULT_FROM_EMAIL = "TokenTrim <onboarding@resend.dev>";

export type EmailDeliveryStatus = "sent" | "skipped" | "failed";

export interface SendReportEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendReportEmailResult {
  sent: boolean;
  status: EmailDeliveryStatus;
  providerId?: string;
}

export interface ResendEmailSender {
  emails: {
    send(
      payload: {
        from: string;
        to: string[];
        subject: string;
        html: string;
        text: string;
      },
      options?: { signal?: AbortSignal },
    ): Promise<{
      data: { id: string } | null;
      error: { message?: string; name?: string } | null;
    }>;
  };
}

export interface SendReportEmailDeps {
  env?: Record<string, string | undefined>;
  clientFactory?: (apiKey: string) => ResendEmailSender;
}

/**
 * Fail-closed delivery flag: returns `true` ONLY when `EMAIL_DELIVERY_ENABLED === "true"`.
 */
export function isEmailDeliveryEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.EMAIL_DELIVERY_ENABLED?.trim() === "true";
}

export async function sendReportEmail(
  input: SendReportEmailInput,
  deps: SendReportEmailDeps = {},
): Promise<SendReportEmailResult> {
  const env = deps.env ?? process.env;

  if (!isEmailDeliveryEnabled(env)) {
    return { sent: false, status: "skipped" };
  }

  const apiKey = env.RESEND_API_KEY?.trim() ?? "";
  if (apiKey.length === 0) {
    return { sent: false, status: "skipped" };
  }

  const from = sanitizeHeaderText(
    env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL,
  );

  try {
    const client = deps.clientFactory
      ? deps.clientFactory(apiKey)
      : new Resend(apiKey);
    const response = await client.emails.send(
      {
        from,
        to: [sanitizeHeaderText(input.to)],
        subject: sanitizeHeaderText(input.subject),
        html: input.html,
        text: input.text,
      },
      {
        signal: AbortSignal.timeout(EMAIL_SEND_TIMEOUT_MS),
      },
    );

    if (response.error || !response.data?.id) {
      return { sent: false, status: "failed" };
    }

    return {
      sent: true,
      status: "sent",
      providerId: response.data.id,
    };
  } catch {
    return { sent: false, status: "failed" };
  }
}
