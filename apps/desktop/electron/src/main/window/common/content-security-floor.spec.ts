import { describe, expect, it } from "vitest";
import {
  CONTENT_SECURITY_FLOOR,
  withContentSecurityFloor,
} from "./content-security-floor.js";

describe("withContentSecurityFloor", () => {
  const apiPolicy = "default-src 'self'; img-src 'self' https:";

  it("should keep the API's policy and add the floor beside it", () => {
    const headers = withContentSecurityFloor({
      "Content-Security-Policy": [apiPolicy],
      "Content-Type": ["text/html"],
    });

    expect(headers["Content-Security-Policy"]).toEqual([apiPolicy, CONTENT_SECURITY_FLOOR]);
    expect(headers["Content-Type"]).toEqual(["text/html"]);
  });

  it("should find the API's policy whatever the header's case", () => {
    const headers = withContentSecurityFloor({ "content-security-policy": [apiPolicy] });

    expect(Object.keys(headers)).toEqual(["content-security-policy"]);
    expect(headers["content-security-policy"]).toEqual([apiPolicy, CONTENT_SECURITY_FLOOR]);
  });

  it("should still apply the floor to a response without a policy", () => {
    const headers = withContentSecurityFloor({ "Content-Type": ["application/json"] });

    expect(headers["content-security-policy"]).toEqual([CONTENT_SECURITY_FLOOR]);
  });

  it("should name no origin, so it holds for any version of the web client", () => {
    const sources = CONTENT_SECURITY_FLOOR.split(";").flatMap((directive) =>
      directive.trim().split(/\s+/).slice(1),
    );

    expect(sources.every((source) => source === "'self'" || source === "'none'")).toBe(true);
  });
});
