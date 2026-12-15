/** Nhãn, màu và quy tắc so khớp dị ứng, khớp với backend (src/modules/clinical/domain). */

export const RECORD_STATUS_META = {
  NEW: { label: 'Chưa ghi', color: 'default' },
  DRAFT: { label: 'Nháp', color: 'gold' },
  FINALIZED: { label: 'Đã hoàn tất', color: 'green' },
};

export const ALLERGEN_TYPE_LABEL = {
  DRUG: 'Thuốc',
  FOOD: 'Thực phẩm',
  OTHER: 'Khác',
};

export const ALLERGEN_TYPE_OPTIONS = Object.entries(ALLERGEN_TYPE_LABEL).map(([value, label]) => ({ value, label }));

export const ALLERGY_SEVERITY_META = {
  MILD: { label: 'Nhẹ', color: 'gold' },
  MODERATE: { label: 'Trung bình', color: 'orange' },
  SEVERE: { label: 'Nặng', color: 'red' },
};

export const ALLERGY_SEVERITY_OPTIONS = Object.entries(ALLERGY_SEVERITY_META).map(([value, m]) => ({ value, label: m.label }));

/** Giống MIN_ALLERGEN_MATCH_LENGTH của BE: tác nhân ngắn hơn chỉ khớp khi trùng hoàn toàn. */
const MIN_ALLERGEN_MATCH_LENGTH = 3;

export const normalizeForMatch = (value) =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const matches = (allergen, candidate) => {
  if (!allergen || !candidate) return false;
  if (allergen === candidate) return true;
  if (allergen.length < MIN_ALLERGEN_MATCH_LENGTH) return false;
  return candidate.includes(allergen);
};

/**
 * Cảnh báo trên giao diện: thuốc trùng dị ứng loại thuốc (theo tên hoặc hoạt chất).
 * Khác BE: vẫn trả về dòng đã có lý do vẫn kê, để giao diện tiếp tục hiển thị cảnh báo.
 */
export const findAllergyConflicts = (items, allergies) => {
  const drugAllergies = allergies
    .filter((a) => a.allergenType === 'DRUG')
    .map((a) => ({ ...a, normalized: normalizeForMatch(a.allergen) }))
    .filter((a) => a.normalized.length > 0);

  const conflicts = [];
  items.forEach((item, itemIndex) => {
    const name = normalizeForMatch(item.medicationName);
    const ingredient = normalizeForMatch(item.activeIngredient);
    for (const allergy of drugAllergies) {
      if (matches(allergy.normalized, name) || matches(allergy.normalized, ingredient)) {
        conflicts.push({ itemIndex, medicationName: item.medicationName, allergyId: allergy.id, allergen: allergy.allergen, severity: allergy.severity });
      }
    }
  });
  return conflicts;
};
