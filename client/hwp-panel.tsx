import { type PluginFilePanelProps, useFileBytes, useRpc } from "@getpaseo/plugin/client";
import { Loading } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { Text, View } from "react-native";
import { renderHwpRpc } from "../shared/hwp";
import { documentQuery } from "./document-query";
import { Reader } from "./reader";
import { previewPage } from "./safe-page";

function Message({ color, text }: { color: string; text: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <Text style={{ color }}>{text}</Text>
    </View>
  );
}

type FileProps = Pick<PluginFilePanelProps, "file" | "theme">;

function RenderedDocument({ bytes, theme }: Pick<FileProps, "theme"> & { bytes: Uint8Array }) {
  const render = useRpc(renderHwpRpc);
  const options = documentQuery(bytes, render, (svg, index) => previewPage(svg, index + 1));
  const pages = useQuery(options);
  if (pages.error) return <Message color={theme.colors.statusDanger} text={pages.error.message} />;
  if (!pages.data) return <Loading />;
  return <Reader key={options.queryKey[1]} pages={pages.data} color={theme.colors.foreground} />;
}

function WebDocument({ file, theme }: FileProps) {
  const bytes = useFileBytes(file);
  if (bytes.status === "error") {
    return <Message color={theme.colors.statusDanger} text={bytes.error.message} />;
  }
  if (bytes.status === "loading") return <Loading />;
  return <RenderedDocument bytes={bytes.bytes} theme={theme} />;
}

export function HwpPanel({ file, theme, layout }: PluginFilePanelProps) {
  if (layout.platform !== "web") {
    return <Message color={theme.colors.foregroundMuted} text="HWP preview is available on desktop and web only." />;
  }
  return <WebDocument key={file.path} file={file} theme={theme} />;
}
