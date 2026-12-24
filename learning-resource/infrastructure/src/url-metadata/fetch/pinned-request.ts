import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import {
  UrlFetchRefusalReason,
  UrlFetchRefusedError,
} from "../errors/index.js";
import type { FetchedPage, ResolvedAddress } from "../types/index.js";

const USER_AGENT = "Cauce/1.0 (link preview)";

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

const readBody = (
  response: IncomingMessage,
  onBody: (body: Buffer) => void,
): void => {
  const chunks: Buffer[] = [];
  response.on("data", (chunk: Buffer) => chunks.push(chunk));
  response.on("end", () => onBody(Buffer.concat(chunks)));
};

export const pinnedRequest = (
  target: URL,
  addresses: ResolvedAddress[],
): Promise<FetchedPage | UrlFetchRefusedError> =>
  new Promise((settle) => {
    const failed = () =>
      settle(new UrlFetchRefusedError(UrlFetchRefusalReason.CONNECTION_FAILED));
    const transport = target.protocol === "https:" ? https : http;
    const request = transport.request(
      target,
      {
        method: "GET",
        agent: false,
        lookup: pinnedLookup(addresses),
        headers: {
          "User-Agent": USER_AGENT,
          "Accept-Encoding": "identity",
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status < 200 || status >= 300) {
          response.destroy();
          settle(new UrlFetchRefusedError(UrlFetchRefusalReason.UNEXPECTED_STATUS));
          return;
        }
        response.on("error", failed);
        readBody(response, (body) =>
          settle({ url: target.href, body: body.toString("utf8") }),
        );
      },
    );
    request.on("error", failed);
    request.end();
  });
