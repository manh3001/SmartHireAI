// Chọn CV theo tham số URL: hợp lệ (thuộc danh sách CV của ứng viên) -> trả id; ngược lại null (fallback mặc định).
export function pickCvId(
  cvParam: string | undefined | null,
  cvIds: string[],
): string | null {
  if (!cvParam) return null;
  return cvIds.includes(cvParam) ? cvParam : null;
}
