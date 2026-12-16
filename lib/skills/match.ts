import { canonicalizeSkill } from "./taxonomy";

export type SkillMatch = {
  matched: string[];
  missing: string[];
  total: number;
  percent: number;
};

// Tách chuỗi kỹ năng tự do thành danh sách nhãn, dedup theo canonical key (giữ nhãn lần đầu).
// Không tách theo "/" hay "-" để tránh vỡ "CI/CD", "Node-RED".
export function parseSkillList(raw: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,;\n•|]+/)) {
    const label = part.trim().replace(/\s+/g, " ");
    if (!label) continue;
    const { key } = canonicalizeSkill(label);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

// Điểm khớp 1 chiều (phía ứng viên): mẫu số = số kỹ năng canonical tin yêu cầu;
// tử số = số đó ứng viên đáp ứng. Nhãn hiển thị lấy theo cách viết của tin (first occurrence).
export function computeSkillMatch(candidate: string[], jobRequired: string[]): SkillMatch {
  const candKeys = new Set(candidate.map((s) => canonicalizeSkill(s).key));
  const seen = new Set<string>();
  const matched: string[] = [];
  const missing: string[] = [];
  for (const req of jobRequired) {
    const { key, label } = canonicalizeSkill(req);
    if (seen.has(key)) continue;
    seen.add(key);
    if (candKeys.has(key)) matched.push(label);
    else missing.push(label);
  }
  const total = seen.size;
  const percent = total ? Math.round((matched.length / total) * 100) : 0;
  return { matched, missing, total, percent };
}
