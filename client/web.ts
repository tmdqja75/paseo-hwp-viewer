import { Platform } from "react-native";

// This plugin typechecks without the DOM library. Declare only what this module uses.
declare const Blob: new (parts: string[], options: { type: string }) => unknown;
declare const URL: { createObjectURL(blob: unknown): string; revokeObjectURL(url: string): void };

/** Returns a blob: URL for the HTML on web, or null on native. */
export function htmlBlobUrl(html: string): string | null {
  if (Platform.OS !== "web") return null;
  return URL.createObjectURL(new Blob([html], { type: "text/html" }));
}

export function revokeBlobUrl(url: string) {
  if (Platform.OS === "web") URL.revokeObjectURL(url);
}
