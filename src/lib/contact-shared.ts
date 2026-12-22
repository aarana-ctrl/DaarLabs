/**
 * Contact types and pure helpers. Safe to import from client code — this file
 * must never pull in anything Node-only, since the contact route bundles it.
 */

/** Every message from the contact form lands here. */
export const CONTACT_EMAIL = "Labs.daar@gmail.com";

export type ContactPayload = {
  name: string;
  email: string;
  message: string;
  /** Honeypot — real people never fill this in. */
  company?: string;
};

export type ContactResult = { ok: true } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Longest a field may be. The form sets the same limits. */
export const LIMITS = { name: 120, email: 200, message: 5000 } as const;

/** Whatever was posted, as the four strings a message is made of. The server trusts nothing else. */
export function readContact(input: unknown): ContactPayload {
  const o = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const text = (k: string) => (typeof o[k] === "string" ? o[k] : "");
  return {
    name: text("name").replace(/\s+/g, " ").trim(),
    email: text("email").trim(),
    message: text("message").trim(),
    company: text("company"),
  };
}

/** Returns an error message, or null when the payload is good. */
export function validateContact(input: ContactPayload): string | null {
  if (input.company) return "That didn't go through. Please email us instead."; // bot tripped the honeypot
  if (!input.name?.trim()) return "Please add your name.";
  if (input.name.length > LIMITS.name) return "That name is a little too long.";
  if (!EMAIL_RE.test(input.email?.trim() ?? "")) return "That email address doesn't look right.";
  if (input.email.length > LIMITS.email) return "That email address is a little too long.";
  if (!input.message?.trim()) return "Please add a message.";
  if (input.message.length > LIMITS.message) return "That message is a little too long.";
  return null;
}

export function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
