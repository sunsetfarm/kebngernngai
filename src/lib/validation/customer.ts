import { z } from "zod";
import { optionalEmail, optionalPhone, optionalTaxId, optionalText } from "./common";

export const customerSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อลูกค้า").max(200, "ชื่อยาวเกินไป"),
  phone: optionalPhone,
  line_id: optionalText(100, "LINE ID "),
  email: optionalEmail,
  address: optionalText(500, "ที่อยู่"),
  tax_id: optionalTaxId,
  note: optionalText(2000, "โน้ต"),
});

export type CustomerInput = z.output<typeof customerSchema>;
