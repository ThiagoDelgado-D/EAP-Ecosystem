import { createServer, type RequestListener } from "node:http";
import { isIP, type AddressInfo } from "node:net";
import { vi } from "vitest";
import { isBlockedAddress } from "../url-metadata/fetch/blocked-address.js";
import type {
  ResolvedAddress,
  UrlFetchNetwork,
} from "../url-metadata/types/index.js";

export interface TestPageServer {
  address: string;
  port: number;
  close: () => Promise<void>;
}

export const startTestPageServer = async (
  handler: RequestListener,
): Promise<TestPageServer> => {
  const server = createServer(handler);
  await new Promise<void>((listening) =>
    server.listen(0, "127.0.0.1", listening),
  );
  const { address, port } = server.address() as AddressInfo;
  return {
    address,
    port,
    close: () =>
      new Promise<void>((closed) => {
        server.closeAllConnections();
        server.close(() => closed());
      }),
  };
};

export const networkReaching = (
  server: TestPageServer,
  extraHosts: Record<string, string> = {},
) => {
  const resolveHost = vi.fn((hostname: string): Promise<ResolvedAddress[]> => {
    const address = extraHosts[hostname] ?? server.address;
    return Promise.resolve([{ address, family: isIP(address) }]);
  });
  const network: UrlFetchNetwork = {
    resolveHost,
    isBlockedAddress: (address) =>
      address !== server.address && isBlockedAddress(address),
  };
  return { network, resolveHost };
};
