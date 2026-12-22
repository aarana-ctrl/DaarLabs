import { createServerFn } from "@tanstack/react-start";
import { getRequestIP } from "@tanstack/react-start/server";
import { deliverMessage } from "./contact";
import { readContact, type ContactResult } from "./contact-shared";
import { allow } from "./rate-limit";

/**
 * Server-side handler for the contact form. Runs only on the server, so the
 * Resend API key never reaches the browser.
 */
export const sendMessage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => readContact(data))
  .handler(async ({ data }): Promise<ContactResult> => {
    if (!allow(getRequestIP({ xForwardedFor: true }) ?? "unknown"))
      return {
        ok: false,
        error: "That's a few messages in a row. Give it ten minutes, or email us instead.",
      };
    return deliverMessage(data);
  });
