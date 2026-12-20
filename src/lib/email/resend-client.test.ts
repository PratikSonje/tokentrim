import { describe, expect, it, vi } from "vitest";
import {
  isEmailDeliveryEnabled,
  sendReportEmail,
  type ResendEmailSender,
} from "./resend-client";

const SAMPLE_EMAIL = {
  to: "lead@example.com",
  subject: "Your TokenTrim Audit",
  html: "<p>Audit</p>",
  text: "Audit",
};

describe("Resend email delivery client", () => {
  it("fails closed when EMAIL_DELIVERY_ENABLED is unset, blank, or false", async () => {
    expect(isEmailDeliveryEnabled({})).toBe(false);
    expect(isEmailDeliveryEnabled({ EMAIL_DELIVERY_ENABLED: "" })).toBe(false);
    expect(isEmailDeliveryEnabled({ EMAIL_DELIVERY_ENABLED: "false" })).toBe(false);
    expect(isEmailDeliveryEnabled({ EMAIL_DELIVERY_ENABLED: "1" })).toBe(false);
    expect(isEmailDeliveryEnabled({ EMAIL_DELIVERY_ENABLED: "true" })).toBe(true);

    const clientFactory = vi.fn<() => ResendEmailSender>();
    const skipped = await sendReportEmail(SAMPLE_EMAIL, {
      env: { EMAIL_DELIVERY_ENABLED: "false", RESEND_API_KEY: "re_test_123" },
      clientFactory,
    });

    expect(skipped).toEqual({ sent: false, status: "skipped" });
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it("returns skipped when enabled but RESEND_API_KEY is missing", async () => {
    const clientFactory = vi.fn<() => ResendEmailSender>();
    const skipped = await sendReportEmail(SAMPLE_EMAIL, {
      env: { EMAIL_DELIVERY_ENABLED: "true", RESEND_API_KEY: "" },
      clientFactory,
    });

    expect(skipped).toEqual({ sent: false, status: "skipped" });
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it("returns sent on success and failed without throwing on Resend error responses or network exceptions", async () => {
    const sendMock = vi.fn<ResendEmailSender["emails"]["send"]>();
    const clientFactory = () => ({ emails: { send: sendMock } });

    sendMock.mockResolvedValueOnce({
      data: { id: "email_123" },
      error: null,
    });
    const ok = await sendReportEmail(SAMPLE_EMAIL, {
      env: {
        EMAIL_DELIVERY_ENABLED: "true",
        RESEND_API_KEY: "re_test_123",
        RESEND_FROM_EMAIL: "TokenTrim <onboarding@resend.dev>",
      },
      clientFactory,
    });
    expect(ok).toEqual({ sent: true, status: "sent", providerId: "email_123" });
    expect(sendMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);

    sendMock.mockResolvedValueOnce({
      data: null,
      error: { message: "Domain not verified", name: "validation_error" },
    });
    const apiError = await sendReportEmail(SAMPLE_EMAIL, {
      env: { EMAIL_DELIVERY_ENABLED: "true", RESEND_API_KEY: "re_test_123" },
      clientFactory,
    });
    expect(apiError).toEqual({ sent: false, status: "failed" });

    sendMock.mockRejectedValueOnce(new Error("AbortError: timeout"));
    const thrown = await sendReportEmail(SAMPLE_EMAIL, {
      env: { EMAIL_DELIVERY_ENABLED: "true", RESEND_API_KEY: "re_test_123" },
      clientFactory,
    });
    expect(thrown).toEqual({ sent: false, status: "failed" });
  });
});
