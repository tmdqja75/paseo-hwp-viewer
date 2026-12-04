import type { PluginServerContext } from "@getpaseo/plugin/server";
import { renderHwp } from "./server/render";
import { renderHwpRpc } from "./shared/hwp";

export default function contribute(server: PluginServerContext) {
  server.handle(renderHwpRpc, renderHwp);
  return () => {};
}
