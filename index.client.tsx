import type { PluginClientContext } from "@getpaseo/plugin/client";
import { HwpPanel } from "./client/hwp-panel";

export default function contribute(client: PluginClientContext) {
  return client.addFilePanel({
    id: "hwp",
    title: "HWP",
    icon: "FileText",
    files: { extensions: ["hwp", "hwpx"] },
    Component: HwpPanel,
  });
}
