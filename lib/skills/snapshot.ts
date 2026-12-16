// Trích tên kỹ năng từ JSON cvSnapshot (CvInput.skills: {name, level}[]) một cách an toàn.
// Mọi shape lỗi/thiếu -> [] (cvSnapshot là Json tự do, đơn cũ có thể khác shape).
export function skillNamesFromSnapshot(snapshot: unknown): string[] {
  if (!snapshot || typeof snapshot !== "object") return [];
  const skills = (snapshot as { skills?: unknown }).skills;
  if (!Array.isArray(skills)) return [];
  const out: string[] = [];
  for (const s of skills) {
    if (s && typeof s === "object" && typeof (s as { name?: unknown }).name === "string") {
      const name = (s as { name: string }).name.trim();
      if (name) out.push(name);
    }
  }
  return out;
}
