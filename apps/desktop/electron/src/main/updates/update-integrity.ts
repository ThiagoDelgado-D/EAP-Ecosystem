import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";

export interface AnnouncedFile {
  url: string;
  sha512: string;
}

const fileNameOf = (url: string): string =>
  decodeURIComponent(url.split("/").pop() ?? "");

export const announcedSha512 = (
  files: readonly AnnouncedFile[],
  downloadedFile: string,
): string => {
  const sameName = files.find(
    (file) => fileNameOf(file.url) === basename(downloadedFile),
  );
  if (sameName) return sameName.sha512;
  return files.length === 1 ? files[0].sha512 : "";
};

export const fileMatchesSha512 = (file: string, sha512: string): boolean => {
  if (!sha512 || !existsSync(file)) return false;
  const digest = createHash("sha512")
    .update(readFileSync(file))
    .digest("base64");
  return digest === sha512;
};
