import { type PluginFilePanelProps, useFileBytes, useRpc } from "@getpaseo/plugin/client";
import { DocumentFrame, Loading } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { renderHwpRpc } from "../shared/hwp";
import { htmlBlobUrl, revokeBlobUrl } from "./web";

const messageStyle = { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 } as const;

function pagesHtml(pages: string[]) {
  const body = pages.map((svg) => `<div class="page">${svg}</div>`).join("");
  return `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:16px;background:#525659;display:flex;flex-direction:column;align-items:center;gap:16px}
.page{background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.4);max-width:100%}
.page svg{display:block;max-width:100%;height:auto}
</style>${body}`;
}

export function HwpPanel({ file, theme }: PluginFilePanelProps) {
  const bytes = useFileBytes(file);
  const render = useRpc(renderHwpRpc);
  const ready = bytes.status === "ready" ? bytes.bytes : null;
  const pages = useQuery({
    queryKey: ["hwp-viewer", file.path, ready],
    queryFn: () => render(ready!),
    enabled: ready !== null,
    staleTime: Infinity,
  });

  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!pages.data) return;
    const next = htmlBlobUrl(pagesHtml(pages.data.pages));
    setUrl(next);
    return () => {
      if (next) revokeBlobUrl(next);
    };
  }, [pages.data]);

  const error =
    bytes.status === "error" ? bytes.error : pages.error;
  if (error) {
    return (
      <View style={messageStyle}>
        <Text style={{ color: theme.colors.statusDanger }}>{error.message}</Text>
      </View>
    );
  }
  if (pages.data && !url) {
    return (
      <View style={messageStyle}>
        <Text style={{ color: theme.colors.foregroundMuted }}>
          HWP preview is available on desktop and web only.
        </Text>
      </View>
    );
  }
  if (!url) return <Loading />;
  return <DocumentFrame url={url} testID="hwp-panel" />;
}
