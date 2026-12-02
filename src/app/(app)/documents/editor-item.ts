/** แถวรายการในฟอร์มเอกสาร (ใช้ได้ทั้ง server และ client) */
export interface EditorItem {
  key: string;
  name: string;
  quantity: string;
  unit: string;
  unit_price: string;
  save_template: boolean;
}

let keySeq = 0;
export const newItem = (partial: Partial<EditorItem> = {}): EditorItem => ({
  key: `i${Date.now()}-${keySeq++}`,
  name: "",
  quantity: "1",
  unit: "",
  unit_price: "",
  save_template: false,
  ...partial,
});
