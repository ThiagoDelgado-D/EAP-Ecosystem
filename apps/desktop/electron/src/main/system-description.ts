const PLATFORM_NAMES: Record<string, string> = {
  win32: "Windows",
  linux: "Linux",
  darwin: "macOS",
};

export interface SystemFacts {
  platform: string;
  release: string;
  arch: string;
}

export const describeSystem = ({
  platform,
  release,
  arch,
}: SystemFacts): string =>
  `${PLATFORM_NAMES[platform] ?? platform} ${release} (${arch})`;
