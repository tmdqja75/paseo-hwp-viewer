import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const renderHwpRpc = defineRpc({
  name: "hwp.render",
  input: z.instanceof(Uint8Array),
  output: z.object({ pages: z.array(z.string()) }),
});
