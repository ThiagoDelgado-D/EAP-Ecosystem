import type { EmailService } from "domain-lib";

export class EmailUnavailableError extends Error {
  constructor() {
    super("Email isn't available in the desktop app");
    this.name = "EmailUnavailableError";
  }
}

export class UnavailableEmailService implements EmailService {
  sendEmail(): Promise<void> {
    return Promise.reject(new EmailUnavailableError());
  }

  sendTemplateEmail(): Promise<void> {
    return Promise.reject(new EmailUnavailableError());
  }
}
