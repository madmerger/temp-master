const DISPLAY_NAMES = {
  'Bedroom Meter': '第1蒸留塔 (T-101)',
  'Living Meter': '第2蒸留塔 (T-102)',
  '2世': '反応器 (R-201)',
  '夢男': '熱交換器 (E-301)',
  '夢': '熱交換器 (E-302)',
  'アワコ': '冷却塔 (CT-401)',
  'ジャガ百万石': '加熱炉 (H-501)',
  'ネズミ': 'コンプレッサー (C-601)',
  'バロン': '遠心分離機 (S-701)',
  'ゴンタ': '混合槽 (M-801)',
  '蛇棚': '貯蔵タンク (TK-901)',
  '中華棚': '貯蔵タンク (TK-902)',
  'へておケージ': '配管ライン (PL-1001)',
  '外': '屋外モニター (EM-1101)',
  'インキュベーター': '乾燥機 (D-1201)',
  'ビアク': '吸収塔 (A-1301)',
  'ブロッチ Hot Spot': 'フレアスタック (FS-1401)',
  'マダラアオジタ': 'ボイラー (B-1501)',
  'Study Hub': '制御盤 (CP-1601)',
  'Livingroom Hub': '制御盤 (CP-1602)',
  'Bedroom Hub': '制御盤 (CP-1603)',
  'ガー子ケージ': '配管ライン (PL-1002)',
  '極道': '粉砕機 (G-1701)',
} as const;

export function getDisplayName(name: string) {
  return Object.hasOwn(DISPLAY_NAMES, name)
    ? DISPLAY_NAMES[name as keyof typeof DISPLAY_NAMES]
    : name;
}

const STALE_METER_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

export function isStaleMeter(lastUpdated: string | null, now = Date.now()) {
  const timestamp = lastUpdated ? Date.parse(lastUpdated) : NaN;
  return !Number.isFinite(timestamp) || now - timestamp >= STALE_METER_THRESHOLD_MS;
}
