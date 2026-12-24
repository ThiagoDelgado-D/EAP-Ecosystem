import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import {
  UrlFetchRefusalReason,
  UrlFetchRefusedError,
} from "../errors/index.js";
import type {
  FetchedPage,
  ResolvedAddress,
  UrlFetchLimits,
} from "../types/index.js";

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const USER_AGENT = "Cauce/1.0 (link preview)";

export type PinnedResponse =
  | { kind: "redirect"; location: string }
  | { kind: "page"; page: FetchedPage };

const pinnedLookup =
  (addresses: ResolvedAddress[]): LookupFunction =>
  (_hostname, options, callback) => {
    if (options.all) {
      callback(null, addresses);
      return;
    }
    const [first] = addresses;
    callback(null, first!.address, first!.family);
  };

const mediaTypeOf = (contentTypeHeader: string | undefined): string =>
  (contentTypeHeader ?? "").split(";")[0]!.trim().toLowerCase();

const readCapped = (
  response: IncomingMessage,
  maxBodyBytes: number,
  onBody: (body: Buffer) => void,
): void => {
  const chunks: Buffer[] = [];
  let received = 0;
  response.on("data", (chunk: Buffer) => {
    const room = maxBodyBytes - received;
    if (chunk.length < room) {
      chunks.push(chunk);
      received += chunk.length;
      return;
    }
    chunks.push(chunk.subarray(0, room));
    response.destroy();
    onBody(Buffer.concat(chunks));
  });
  response.on("end", () => onBody(Buffer.concat(chunks)));
};

export const pinnedRequest = (
  target: URL,
  addresses: ResolvedAddress[],
  limits: UrlFetchLimits,
  signal: AbortSignal,
): Promise<PinnedResponse | UrlFetchRefusedError> =>
  new Promise((settle) => {
    const failed = () =>
      settle(
        new UrlFetchRefusedError(
          signal.aborted
            ? UrlFetchRefusalReason.TIMED_OUT
            : UrlFetchRefusalReason.CONNECTION_FAILED,
        ),
      );
    const transport = target.protocol === "https:" ? https : http;
    const request = transport.request(
      target,
      {
        method: "GET",
        agent: false,
        lookup: pinnedLookup(addresses),
        signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: limits.acceptedContentTypes.join(", "),
          "Accept-Encoding": "identity",
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const location = response.headers.location;
        if (REDIRECT_STATUSES.has(status) && location) {
          response.destroy();
          settle({ kind: "redirect", location });
          return;
        }
        if (status < 200 || status >= 300) {
          response.destroy();
          settle(new UrlFetchRefusedError(UrlFetchRefusalReason.UNEXPECTED_STATUS));
          return;
        }
        const contentType = mediaTypeOf(response.headers["content-type"]);
        if (!limits.acceptedContentTypes.includes(contentType)) {
          response.destroy();
          settle(
            new UrlFetchRefusedError(UrlFetchRefusalReason.UNSUPPORTED_CONTENT_TYPE),
          );
          return;
        }
        response.on("error", failed);
        readCapped(response, limits.maxBodyBytes, (body) =>
          settle({
            kind: "page",
            page: { url: target.href, contentType, body: body.toString("utf8") },
          }),
        );
      },
    );
    request.on("error", failed);
    request.end();
  });
