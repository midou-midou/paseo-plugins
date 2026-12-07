import type { PluginClientContext } from "@getpaseo/plugin/client";
import { installEnterToApprove } from "./client/web";

export default function contribute(_client: PluginClientContext) {
  return installEnterToApprove();
}
