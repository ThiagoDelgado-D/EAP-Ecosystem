import { EmailUnavailableError, UnavailableEmailService } from "./unavailable-email.service.js";

describe("UnavailableEmailService", () => {
  const emailService = new UnavailableEmailService();

  it("should refuse to send an email instead of reaching a mail server", async () => {
    await expect(emailService.sendEmail()).rejects.toThrow(new EmailUnavailableError().message);
  });

  it("should refuse to send a templated email too", async () => {
    await expect(emailService.sendTemplateEmail()).rejects.toThrow(
      new EmailUnavailableError().message,
    );
  });
});
