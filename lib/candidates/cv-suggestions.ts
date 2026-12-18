export type CvSignals = {
  cvId: string;
  hasSkills: boolean;
  hasExperience: boolean;
  hasEducation: boolean;
  hasProjects: boolean;
  hasSummary: boolean;
};

export type CvSuggestion = { key: string; label: string; href: string };

// Gợi ý hoàn thiện nội dung CV mặc định từ các dấu hiệu thiếu. Tất định, thứ tự cố định.
export function cvSuggestions(s: CvSignals): CvSuggestion[] {
  const href = `/cv/${s.cvId}`;
  const out: CvSuggestion[] = [];
  if (!s.hasSkills) out.push({ key: "skills", label: "Thêm kỹ năng vào CV", href });
  if (!s.hasExperience) out.push({ key: "experience", label: "Thêm kinh nghiệm làm việc", href });
  if (!s.hasEducation) out.push({ key: "education", label: "Thêm học vấn", href });
  if (!s.hasProjects) out.push({ key: "projects", label: "Thêm dự án", href });
  if (!s.hasSummary) out.push({ key: "summary", label: "Viết tóm tắt bản thân", href });
  return out;
}
