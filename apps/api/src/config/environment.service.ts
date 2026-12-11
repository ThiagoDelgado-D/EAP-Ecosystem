import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DESKTOP_DEPLOYMENT, isDesktopDeployment, shellSecrets } from "../shell-secrets.js";

export class MissingShellSecretsError extends Error {
  constructor() {
    super("The desktop deployment needs the token secrets from the desktop shell");
    this.name = "MissingShellSecretsError";
  }
}

@Injectable()
export class EnvironmentService {
  private readonly logger = new Logger(EnvironmentService.name);

  private readonly _isDesktop: boolean;
  private readonly _jwtSecret: string;
  private readonly _jwtExpiresInSeconds: number;
  private readonly _refreshTokenSecret: string;
  private readonly _refreshTokenGraceSeconds: number;
  private readonly _corsOrigin: string;
  private readonly _webHost: string;
  private readonly _nodeEnv: string;
  private readonly _smtpHost: string;
  private readonly _smtpPort: number;
  private readonly _smtpSecure: boolean;
  private readonly _smtpUser: string;
  private readonly _smtpPass: string;
  private readonly _smtpFrom: string;
  private readonly _smtpSkipCertVerify: boolean;
  private readonly _googleClientId: string;
  private readonly _googleClientSecret: string;
  private readonly _googleRedirectUrl: string;

  constructor(private readonly configService: ConfigService) {
    this._isDesktop = isDesktopDeployment(this.configService.get<string>("DEPLOYMENT"));
    const tokenSecrets = this.readTokenSecrets();
    this._jwtSecret = tokenSecrets.access;
    this._jwtExpiresInSeconds = this.parseDuration(
      this.readVar("JWT_EXPIRES_IN", "15m"),
    );
    this._refreshTokenSecret = tokenSecrets.refresh;
    this._refreshTokenGraceSeconds = Number.parseInt(
      this.readVar("REFRESH_TOKEN_GRACE_SECONDS", "30"),
      10,
    );
    this._corsOrigin = this.readVar("CORS_ORIGIN", "http://localhost:4200");
    this._webHost = this.readVar("WEB_HOST", "http://localhost:4200");
    this._nodeEnv = this._isDesktop
      ? DESKTOP_DEPLOYMENT
      : this.readVar("NODE_ENV", "development");
    this._smtpHost = this.readVar("SMTP_HOST");
    this._smtpPort = parseInt(this.readVar("SMTP_PORT", "587"), 10);
    this._smtpSecure = this.parseBoolean(this.readVar("SMTP_SECURE", "false"));
    this._smtpUser = this.readVar("SMTP_USER");
    this._smtpPass = this.readVar("SMTP_PASS");
    this._smtpFrom = this.readVar("SMTP_FROM");
    this._smtpSkipCertVerify = this.parseBoolean(
      this.readVar("SMTP_SKIP_CERT_VERIFY", "false"),
    );
    this._googleClientId = this.readVar("GOOGLE_CLIENT_ID");
    this._googleClientSecret = this.readVar("GOOGLE_CLIENT_SECRET");
    this._googleRedirectUrl = this.readVar(
      "GOOGLE_REDIRECT_URI",
      "http://localhost:3000/api/v1/auth/google/callback",
    );
    this.validateGoogleOAuthConfig();
  }

  get isDesktop(): boolean {
    return this._isDesktop;
  }

  get jwtSecret(): string {
    return this._jwtSecret;
  }

  get jwtExpiresInSeconds(): number {
    return this._jwtExpiresInSeconds;
  }

  get refreshTokenSecret(): string {
    return this._refreshTokenSecret;
  }

  get refreshTokenGraceSeconds(): number {
    return this._refreshTokenGraceSeconds;
  }

  get corsOrigin(): string {
    return this._corsOrigin;
  }

  get webHost(): string {
    return this._webHost;
  }

  get nodeEnv(): string {
    return this._nodeEnv;
  }

  get isProduction(): boolean {
    return this._nodeEnv === "production";
  }

  get isDevelopment(): boolean {
    return this._nodeEnv === "development";
  }

  get smtpHost(): string {
    return this._smtpHost;
  }

  get smtpPort(): number {
    return this._smtpPort;
  }

  get smtpSecure(): boolean {
    return this._smtpSecure;
  }

  get smtpUser(): string {
    return this._smtpUser;
  }

  get smtpPass(): string {
    return this._smtpPass;
  }

  get smtpFrom(): string {
    return this._smtpFrom;
  }

  get smtpSkipCertVerify(): boolean {
    return this._smtpSkipCertVerify;
  }

  get googleClientId(): string {
    return this._googleClientId;
  }

  get googleClientSecret(): string {
    return this._googleClientSecret;
  }

  get googleRedirectUri(): string {
    return this._googleRedirectUrl;
  }

  private readTokenSecrets(): { access: string; refresh: string } {
    if (this._isDesktop) {
      const secrets = shellSecrets();
      if (!secrets) throw new MissingShellSecretsError();
      return { access: secrets.accessTokenSecret, refresh: secrets.refreshTokenSecret };
    }

    const access = this.readVar("JWT_SECRET");
    if (!access) {
      throw new Error("Missing required environment variable: JWT_SECRET");
    }
    const refresh = this.readVar("REFRESH_TOKEN_SECRET");
    if (!refresh) {
      throw new Error(
        "Missing required environment variable: REFRESH_TOKEN_SECRET",
      );
    }
    return { access, refresh };
  }

  private readVar(key: string, fallback?: string): string {
    const value = this.configService.get<string>(key);
    if (!value) {
      if (fallback !== undefined) return fallback;
      if (!this._isDesktop) this.logger.warn("Missing environment variable: " + key);
      return "";
    }
    return value;
  }

  /**
   * Parses duration strings like "15m", "1h", "7d", "900s" into seconds.
   * Falls back to 900 (15 minutes) for unrecognised formats.
   */
  private parseDuration(value: string): number {
    const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    const match = value.match(/^(\d+)([smhd])$/);
    if (match) {
      return parseInt(match[1], 10) * (units[match[2]] ?? 1);
    }
    if (!/^\d+$/.test(value)) {
      return 900;
    }
    const numeric = parseInt(value, 10);
    return isNaN(numeric) ? 900 : numeric;
  }

  private parseBoolean(value: string): boolean {
    return value.toLowerCase() === "true";
  }

  private validateGoogleOAuthConfig(): void {
    if (this.isDevelopment || this._isDesktop) return;

    const missing = [
      !this._googleClientId && "GOOGLE_CLIENT_ID",
      !this._googleClientSecret && "GOOGLE_CLIENT_SECRET",
      !this._googleRedirectUrl && "GOOGLE_REDIRECT_URI",
    ].filter(Boolean);

    if (missing.length > 0) {
      throw new Error(
        `Missing required Google OAuth environment variables: ${missing.join(", ")}`,
      );
    }
  }
}
