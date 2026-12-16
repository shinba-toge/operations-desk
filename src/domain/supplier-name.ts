const displayNames = new Map([
  ["青窯", "青葉陶器"],
  ["琺瑯商店", "白川商店"],
  ["コーヒー用品店", "森野コーヒー"],
  ["台所道具店", "つばき商店"],
  ["ガラス用品店", "はるのガラス"],
  ["リネン工房", "ひよりリネン"],
  ["布小物店", "こまち工房"],
  ["紙もの店", "山吹紙店"],
  ["包材店", "みどり包装"],
]);

export function supplierName(supplier: string): string {
  return displayNames.get(supplier) ?? supplier;
}
