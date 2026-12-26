import { useOutletContext } from 'react-router-dom';
import { webApi } from '../services/webApi';
import { fullDate } from '../utils';

/* ---------- Định dạng & phong cách dùng chung (đúng style thiết kế W2.x) ---------- */
export const GENDER_LABEL = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' };
export const RELATION_LABEL = {
  OWNER: 'Chủ hộ',
  SPOUSE: 'Vợ/Chồng',
  PARENT: 'Bố/Mẹ',
  CHILD: 'Con',
  GRANDPARENT: 'Ông/Bà',
  GRANDCHILD: 'Cháu',
  SIBLING: 'Anh/Chị/Em',
  CHILD_IN_LAW: 'Con dâu/rể',
  OTHER: 'Người thân',
};

const TONE = {
  danger: { color: 'var(--danger)', background: 'var(--danger-soft)' },
  warn: { color: 'var(--warn)', background: 'var(--warn-soft)' },
  ok: { color: 'var(--ok)', background: 'var(--ok-soft)' },
  muted: { color: 'var(--muted)', background: 'var(--surface-2)' },
};
export const pillStyle = (tone) => ({ fontSize: '12px', fontWeight: '600', padding: '4px 10px', borderRadius: '999px', whiteSpace: 'nowrap', ...(TONE[tone] || TONE.muted) });
export const tabStyle = (on) => ({
  height: '38px', padding: '0 16px', borderRadius: '10px', border: '0', font: 'inherit', fontSize: '14px', fontWeight: '600', cursor: 'pointer',
  ...(on ? { background: 'var(--surface)', color: 'var(--accent-ink)', boxShadow: '0 1px 3px rgba(12,34,64,0.12)' } : { background: 'transparent', color: 'var(--muted)' }),
});
export const CARD = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' };
export const H2 = { margin: '0', fontSize: '18px', fontWeight: '700', letterSpacing: '-0.2px' };
export const LINK = { color: 'inherit', textDecoration: 'underline', textDecorationColor: 'color-mix(in srgb, currentColor 35%, transparent)', textUnderlineOffset: '3px' };

export const hhmm = (t) => String(t || '').slice(0, 5);
const pad = (n) => String(n).padStart(2, '0');
/** dd/mm theo giờ địa phương. */
export const dayMonth = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};
export const dateTime = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${fullDate(d)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const weekday = (value) => WEEKDAY[new Date(value).getDay()] || '';
export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export function ageAt(dob, at = new Date()) {
  const birth = new Date(dob);
  if (!dob || Number.isNaN(birth.getTime())) return null;
  let age = at.getFullYear() - birth.getFullYear();
  const m = at.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && at.getDate() < birth.getDate())) age--;
  return Math.max(age, 0);
}

/* ---------- Tải dữ liệu tài khoản: cùng API, cùng nguồn với app D-CARE ---------- */
const settle = (p, fallback) => p.catch(() => fallback);

/** Hồ sơ của tài khoản + hộ gia đình + lịch hẹn/lượt khám/chỉ số/cảnh báo/chuyển tuyến/tiêm chủng của từng người. */
export async function loadAccountData() {
  const [list, household, branches] = await Promise.all([webApi.getMyPatients(), settle(webApi.getMyHousehold(), null), settle(webApi.getBranches(), [])]);
  const entries = await Promise.all(
    list.map(async (p) => {
      const [appointments, visits, vitals, alerts, referrals, vaccinations, screenings] = await Promise.all([
        settle(webApi.getAppointments(p.id), null),
        settle(webApi.getVisits(p.id), null),
        settle(webApi.getHomeVitals(p.id, 30), []),
        settle(webApi.getAlerts(p.id), []),
        settle(webApi.getReferrals(p.id), []),
        settle(webApi.getVaccinations(p.id), []),
        settle(webApi.getScreenings(p.id), []),
      ]);
      return [p.id, { appointments, visits, vitals: vitals || [], alerts: alerts || [], referrals: referrals || [], vaccinations: vaccinations || [], screenings: screenings || [] }];
    }),
  );
  return { patients: list, household: household || null, byPatient: Object.fromEntries(entries), branches: branches || [] };
}

/** Thành viên hộ ứng với hồ sơ (quan hệ, ngưỡng cảnh báo). */
export const memberOf = (household, patientId) => household?.members?.find((m) => m.patientId === patientId) || null;
export const relationOf = (household, p, ownerId) => {
  const m = memberOf(household, p.id);
  if (m) return RELATION_LABEL[m.relation] || 'Người thân';
  return p.id === ownerId ? 'Chủ tài khoản' : 'Người thân';
};

/** Bác sĩ phụ trách: BSGĐ của hộ, nếu chưa có thì bác sĩ khám gần nhất. */
export function doctorOf(household, visits) {
  return household?.primaryDoctor || (visits || []).find((v) => v.currentDoctor)?.currentDoctor || null;
}

/* ---------- Chỉ số: gộp đo tại nhà + đo tại phòng khám ---------- */
export const VITAL_KINDS = [
  { key: 'BLOOD_PRESSURE', label: 'Huyết áp', unit: 'mmHg', thr: 140, decimals: 0 },
  { key: 'GLUCOSE', label: 'Đường huyết đói', unit: 'mmol/L', thr: 7, decimals: 1 },
  { key: 'PULSE', label: 'Nhịp tim', unit: 'l/ph', thr: 100, decimals: 0 },
  { key: 'WEIGHT', label: 'Cân nặng', unit: 'kg', thr: null, decimals: 1 },
];
const num = (v) => (v == null || v === '' ? null : Number(String(v).replace(',', '.')));
export const viNum = (v, decimals = 0) => (v == null ? '' : Number(v).toLocaleString('vi-VN', { maximumFractionDigits: decimals }));

/** Chuỗi điểm theo loại chỉ số (cũ → mới): { at, value, label, abnormal }. */
export function vitalSeries(kind, homeVitals, visits) {
  const pts = [];
  (homeVitals || [])
    .filter((v) => v.type === kind)
    .forEach((v) => {
      if (kind === 'BLOOD_PRESSURE') {
        if (v.systolic) pts.push({ at: v.measuredAt, value: v.systolic, label: `${v.systolic}/${v.diastolic}`, abnormal: v.isAbnormal || v.systolic >= 140 || v.diastolic >= 90 });
      } else if (v.value != null) pts.push({ at: v.measuredAt, value: Number(v.value), label: viNum(v.value, 1), abnormal: Boolean(v.isAbnormal) });
    });
  (visits || []).forEach((v) => {
    if (kind === 'BLOOD_PRESSURE' && v.bloodPressure) {
      const [sys, dia] = String(v.bloodPressure).split('/').map(Number);
      if (sys) pts.push({ at: v.createdAt, value: sys, label: v.bloodPressure, abnormal: sys >= 140 || dia >= 90 });
    }
    if (kind === 'PULSE' && num(v.pulse) != null) pts.push({ at: v.createdAt, value: num(v.pulse), label: viNum(num(v.pulse)), abnormal: num(v.pulse) > 100 });
    if (kind === 'WEIGHT' && num(v.weight) != null) pts.push({ at: v.createdAt, value: num(v.weight), label: viNum(num(v.weight), 1), abnormal: false });
  });
  return pts.sort((a, b) => new Date(a.at) - new Date(b.at));
}

/** Tình trạng chung của một thành viên cho thẻ "Sức khỏe cả nhà". */
export function healthFlag(d) {
  const openAlert = (d?.alerts || []).find((a) => a.status === 'OPEN' || a.status === 'CALLED');
  if (openAlert) return { text: 'Vượt ngưỡng', tone: 'danger', alert: openAlert };
  const bp = vitalSeries('BLOOD_PRESSURE', d?.vitals, d?.visits);
  const last = bp[bp.length - 1];
  if (last?.abnormal) return { text: 'Cần theo dõi', tone: 'warn' };
  if (bp.length || (d?.visits || []).length) return { text: 'Ổn định', tone: 'ok' };
  return { text: 'Chưa có dữ liệu', tone: 'muted' };
}

/** Chỉ số nổi bật mới nhất (huyết áp → đường huyết → cân nặng). */
export function headlineMetric(d) {
  for (const k of VITAL_KINDS) {
    const s = vitalSeries(k.key, d?.vitals, d?.visits);
    if (s.length) return `${k.label} ${s[s.length - 1].label} ${k.unit}`;
  }
  return 'Chưa có chỉ số đo';
}

/* ---------- Lịch hẹn ---------- */
export const APPT_STATUS = {
  BOOKED: { label: 'Chờ xác nhận', tone: 'warn' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'ok' },
  CHECKED_IN: { label: 'Đã đến khám', tone: 'ok' },
  CANCELLED: { label: 'Đã hủy', tone: 'muted' },
};
export const apptAt = (a) => new Date(`${a.appointmentDate}T${hhmm(a.startTime) || '00:00'}:00`);
export const apptSort = (a, b) => `${b.appointmentDate} ${b.startTime}`.localeCompare(`${a.appointmentDate} ${a.startTime}`);
export const visitSort = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

/** Lịch hẹn sắp tới gần nhất của cả nhà. */
export function nextAppointment(patients, byPatient) {
  const now = Date.now();
  return patients
    .flatMap((p) => (byPatient[p.id]?.appointments || []).map((a) => ({ ...a, patient: a.patient || p })))
    .filter((a) => ['BOOKED', 'CONFIRMED'].includes(a.status) && apptAt(a).getTime() >= now - 3600000)
    .sort((a, b) => apptAt(a) - apptAt(b))[0];
}

/* ---------- Chuyển tuyến ---------- */
export const REFERRAL_STATUS = {
  SENT: { label: 'Đã gửi tuyến trên', tone: 'warn', stage: 1 },
  VIEWED: { label: 'Tuyến trên đã nhận', tone: 'warn', stage: 1 },
  COUNTER_REFERRED: { label: 'Chờ BSGĐ rà soát', tone: 'warn', stage: 3 },
  REVIEWED: { label: 'Hoàn tất', tone: 'ok', stage: 4 },
  CANCELLED: { label: 'Đã hủy', tone: 'muted', stage: 0 },
};
export const isOpenReferral = (r) => ['SENT', 'VIEWED', 'COUNTER_REFERRED'].includes(r.status);

/* ---------- Dự phòng: lịch tiêm & tầm soát (cùng bảng với app D-CARE) ---------- */
/**
 * Trẻ em: Chương trình Tiêm chủng mở rộng (Bộ Y tế). Người lớn và tầm soát: khuyến nghị phổ biến (WHO, USPSTF).
 * ageMonths: tháng tuổi nên tiêm; repeatYears: nhắc lại định kỳ; minAge/maxAge tính theo năm.
 */
export const VACCINES = [
  { id: 'bcg', name: 'Lao (BCG)', dose: 'sơ sinh', ageMonths: 0, child: true },
  { id: 'hepb0', name: 'Viêm gan B', dose: 'mũi sơ sinh', ageMonths: 0, child: true },
  { id: '5in1-1', name: 'Vắc xin 5 trong 1', dose: 'mũi 1', ageMonths: 2, child: true },
  { id: 'opv-1', name: 'Bại liệt uống', dose: 'lần 1', ageMonths: 2, child: true },
  { id: '5in1-2', name: 'Vắc xin 5 trong 1', dose: 'mũi 2', ageMonths: 3, child: true },
  { id: 'opv-2', name: 'Bại liệt uống', dose: 'lần 2', ageMonths: 3, child: true },
  { id: '5in1-3', name: 'Vắc xin 5 trong 1', dose: 'mũi 3', ageMonths: 4, child: true },
  { id: 'opv-3', name: 'Bại liệt uống', dose: 'lần 3', ageMonths: 4, child: true },
  { id: 'ipv-1', name: 'Bại liệt tiêm (IPV)', dose: 'mũi 1', ageMonths: 5, child: true },
  { id: 'measles-1', name: 'Sởi', dose: 'mũi 1', ageMonths: 9, child: true },
  { id: 'ipv-2', name: 'Bại liệt tiêm (IPV)', dose: 'mũi 2', ageMonths: 9, child: true },
  { id: 'je-1', name: 'Viêm não Nhật Bản', dose: 'mũi 1', ageMonths: 12, child: true },
  { id: 'je-2', name: 'Viêm não Nhật Bản', dose: 'mũi 2', ageMonths: 12.5, child: true },
  { id: 'mr', name: 'Sởi – Rubella', dose: 'mũi nhắc', ageMonths: 18, child: true },
  { id: 'dpt-b', name: 'Bạch hầu – Ho gà – Uốn ván', dose: 'mũi nhắc', ageMonths: 18, child: true },
  { id: 'je-3', name: 'Viêm não Nhật Bản', dose: 'mũi 3', ageMonths: 24, child: true },
  { id: 'flu', name: 'Cúm mùa', dose: 'hằng năm', repeatYears: 1, minAgeMonths: 6 },
  { id: 'hpv', name: 'HPV (phòng ung thư cổ tử cung)', dose: '2–3 mũi', minAge: 9, maxAge: 45 },
  { id: 'covid', name: 'COVID-19', dose: 'nhắc định kỳ', repeatYears: 1, minAge: 6 },
  { id: 'td', name: 'Uốn ván – Bạch hầu (Td)', dose: 'nhắc 10 năm/lần', repeatYears: 10, minAge: 18 },
  { id: 'zoster', name: 'Zona thần kinh', dose: '2 mũi', minAge: 50 },
  { id: 'pneumo', name: 'Phế cầu', dose: 'người cao tuổi', minAge: 65 },
];

export const SCREENINGS = [
  { id: 'bp', name: 'Đo huyết áp', note: 'Ít nhất mỗi năm một lần', minAge: 18, tool: '04', everyMonths: 12 },
  { id: 'bmi', name: 'BMI & vòng eo', note: 'Mỗi lần khám định kỳ', minAge: 18, tool: '01', everyMonths: 12 },
  { id: 'dm', name: 'Đường huyết (đái tháo đường típ 2)', note: '3 năm/lần nếu thừa cân', minAge: 35, maxAge: 70, tool: '02', everyMonths: 36 },
  { id: 'lipid', name: 'Mỡ máu', note: '5 năm/lần, sớm hơn nếu có nguy cơ', minAge: 40, tool: '05', everyMonths: 60 },
  { id: 'cervix', name: 'Ung thư cổ tử cung', note: 'Tế bào học 3 năm/lần hoặc HPV 5 năm/lần', minAge: 21, maxAge: 65, sex: 'FEMALE', everyMonths: 36 },
  { id: 'breast', name: 'Ung thư vú', note: 'Chụp nhũ ảnh 2 năm/lần', minAge: 40, maxAge: 74, sex: 'FEMALE', tool: '06', everyMonths: 24 },
  { id: 'colon', name: 'Ung thư đại trực tràng', note: 'Xét nghiệm phân hằng năm hoặc nội soi 10 năm/lần', minAge: 45, maxAge: 75, tool: '08', everyMonths: 12 },
  { id: 'lung', name: 'Ung thư phổi', note: 'Chụp CT liều thấp hằng năm nếu hút thuốc nhiều', minAge: 50, maxAge: 80, tool: '07', everyMonths: 12 },
  { id: 'child-growth', name: 'Theo dõi tăng trưởng', note: 'Cân, đo chiều cao mỗi 3–6 tháng', maxAge: 15, everyMonths: 6 },
];

/** Mã vắc xin của máy chủ (do phòng khám nhập) → mã mũi trong lịch tiêm. */
const SERVER_VACCINE_ALIAS = {
  BCG: () => 'bcg',
  HEPB: () => 'hepb0',
  '5IN1': (dose) => `5in1-${dose}`,
  OPV: (dose) => `opv-${dose}`,
  IPV: (dose) => `ipv-${dose}`,
  JE: (dose) => `je-${dose}`,
  MR: () => 'mr',
  MEASLES: () => 'measles-1',
  FLU: () => 'flu',
  TD: () => 'td',
  PCV: () => 'pneumo',
  ZOSTER: () => 'zoster',
  HPV: () => 'hpv',
  COVID: () => 'covid',
};
const vaccineKey = (v) => SERVER_VACCINE_ALIAS[String(v.vaccineCode).toUpperCase()]?.(v.doseNo) || v.vaccineCode;

const SOON_DAYS = 30;
const addMonths = (date, months) => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + Math.floor(months));
  d.setDate(d.getDate() + Math.round((months % 1) * 30));
  return d;
};
export const VAX_STATUS = {
  missing: { label: 'Quá hạn', tone: 'danger' },
  soon: { label: 'Sắp tới', tone: 'warn' },
  later: { label: 'Chưa đến', tone: 'muted' },
  done: { label: 'Đã tiêm', tone: 'ok' },
};

/** Lịch mũi tiêm áp dụng cho thành viên + trạng thái theo sổ tiêm trên máy chủ (giống app). */
export function vaccinePlan(patient, vaccinations) {
  if (!patient?.dob) return [];
  const records = {};
  (vaccinations || []).forEach((v) => {
    const k = vaccineKey(v);
    records[k] = [...(records[k] || []), v].sort((a, b) => String(a.administeredAt).localeCompare(String(b.administeredAt)));
  });
  const dob = new Date(patient.dob);
  const age = ageAt(patient.dob) ?? 0;
  const ageMonths = (Date.now() - dob.getTime()) / (30.44 * 86400000);
  const today = new Date();
  return VACCINES.filter((v) => {
    if (v.child) return age < 6;
    if (v.minAgeMonths != null) return ageMonths >= v.minAgeMonths;
    return age >= (v.minAge ?? 0) && (v.maxAge == null || age <= v.maxAge);
  })
    .map((v) => {
      const recs = records[v.id] || [];
      const lastRec = recs[recs.length - 1];
      const last = lastRec?.administeredAt;
      let due;
      if (v.child) due = addMonths(dob, v.ageMonths);
      else if (v.repeatYears && last) due = addMonths(new Date(last), v.repeatYears * 12);
      else due = today;
      const done = v.child || !v.repeatYears ? Boolean(last) : Boolean(last) && due > today;
      const days = Math.round((due - today) / 86400000);
      const status = done ? 'done' : days < 0 ? 'missing' : days <= SOON_DAYS ? 'soon' : 'later';
      return { ...v, due, days, status, last, place: lastRec?.place || null, scheduled: v.child || v.repeatYears };
    })
    .sort((a, b) => ({ missing: 0, soon: 1, later: 2, done: 3 })[a.status] - ({ missing: 0, soon: 1, later: 2, done: 3 })[b.status] || a.due - b.due);
}

/** Khuyến nghị tầm soát theo tuổi/giới + lần tự sàng lọc gần nhất (nếu có). */
export function screeningPlan(patient, screenings) {
  const age = ageAt(patient?.dob);
  const latest = {};
  (screenings || []).forEach((r) => {
    if (!latest[r.toolId] || new Date(r.createdAt) > new Date(latest[r.toolId].createdAt)) latest[r.toolId] = r;
  });
  return SCREENINGS.filter((s) => (s.sex ? s.sex === patient?.gender : true) && (age == null || ((s.minAge == null || age >= s.minAge) && (s.maxAge == null || age <= s.maxAge)))).map((s) => {
    const r = s.tool ? latest[s.tool] : null;
    if (!r) return { ...s, last: null, next: null, status: { label: 'Chưa thực hiện', tone: 'warn' } };
    const next = addMonths(new Date(r.createdAt), s.everyMonths);
    const overdue = next < new Date();
    const high = r.level === 'HIGH';
    return {
      ...s,
      last: r.createdAt,
      next,
      result: r.summary,
      status: high ? { label: 'Nguy cơ cao', tone: 'danger' } : overdue ? { label: 'Đến hạn', tone: 'danger' } : { label: 'Đúng hạn', tone: 'ok' },
    };
  });
}

/** Mở tệp kết quả qua link tạm (mở tab trước để trình duyệt không chặn popup). */
export async function openResultFile(visitId, itemId, fileId) {
  const tab = window.open('', '_blank');
  try {
    const link = await webApi.getResultFileLink(visitId, itemId, fileId);
    if (tab) tab.location.href = link.url;
    else window.open(link.url, '_blank', 'noopener');
  } catch {
    tab?.close();
    window.alert('Chưa mở được tệp kết quả, vui lòng thử lại.');
  }
}


/** Dữ liệu tài khoản do AccountShell nạp sẵn (patients, household, byPatient, branches, member, reload…). */
export const useAccount = () => useOutletContext();
