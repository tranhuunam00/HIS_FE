import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Camera, Check, ChevronLeft, ShieldCheck, UserRound, X } from 'lucide-react';
import { BOOKING_GROUPS, BOOKING_ITEM_NOTES, BOOKING_MODES, BOOKING_STEPS, DAYS_AHEAD, normName, REHAB_ITEM, SLOT_MINUTES, SYMPTOM_CHIPS } from '../data/booking';
import { WEB_ROUTES } from '../data/site';
import { REGIONS, branchRegion } from '../data/regions';
import { doctorArtOf, doctorIllustration, doctorName, doctorTags } from '../doctorUtils';
import { webApi } from '../services/webApi';
import { addDays, fullDate, parseDateKey, shortDay, toDateKey, toHHMM, toMinutes, WEEKDAY_SHORT } from '../utils';
import { A, PhotoImg } from '../design/kit';
import { useSoon } from '../design/hooks';

/** Khung 30 phút theo giờ mở cửa của chi nhánh (ca khám kết thúc trước giờ đóng cửa). Chi nhánh chưa khai giờ thì không có giờ trống. */
function buildSlots(open, close) {
  const o = toMinutes(open);
  const c = toMinutes(close);
  if (o == null || c == null || c - o < SLOT_MINUTES) return [];
  const out = [];
  for (let t = Math.ceil(o / SLOT_MINUTES) * SLOT_MINUTES; t + SLOT_MINUTES <= c; t += SLOT_MINUTES) out.push(toHHMM(t));
  return out;
}

const DOB_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const PHONE_PATTERN = /^0\d{9}$/;
const WHO = ['Cho tôi', 'Cho người thân'];

/** Nhu cầu cũ (?need=) từ các trang khác → nhóm dịch vụ mới. */
function initialChoice(params) {
  const mode = params.get('mode');
  const need = params.get('need') || '';
  const group = params.get('group');
  if (BOOKING_GROUPS.some((g) => g.key === group)) return { group, item: params.get('item') || '' };
  if (mode === 'rehab') return { group: 'home', item: REHAB_ITEM };
  if (mode === 'home') return { group: 'home', item: '' };
  if (mode === 'remote') return { group: 'remote', item: '' };
  if (need === 'Tầm soát' || need === 'Tiêm chủng') return { group: 'general', item: need, extra: need };
  if (need && need !== 'Khám bệnh') return { group: 'specialist', item: need, extra: need };
  return { group: 'specialist', item: '' };
}

const sel = (on) =>
  on
    ? { background: 'var(--accent-soft)', color: 'var(--accent-ink)', border: '1.5px solid var(--accent)', fontWeight: '600' }
    : { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', fontWeight: '500' };
const big = (on) => ({ minHeight: '92px', padding: '16px 18px', borderRadius: '16px', font: 'inherit', cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px', ...sel(on) });
const pill = (on) => ({ height: '42px', padding: '0 16px', borderRadius: '999px', font: 'inherit', fontSize: '14px', cursor: 'pointer', ...sel(on) });
const chip = (on) => ({ height: '36px', padding: '0 12px', borderRadius: '999px', font: 'inherit', fontSize: '13px', cursor: 'pointer', ...sel(on) });
const H1 = { margin: '0', fontSize: '28px', letterSpacing: '-0.6px', fontWeight: '700' };
const LEAD = { margin: '0', fontSize: '15px', color: 'var(--muted)', textAlign: 'justify' };
const LABEL = { fontSize: '13px', fontWeight: '600', color: 'var(--muted)' };
const INPUT = { height: '48px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface-2)', color: 'var(--text)', font: 'inherit', fontSize: '15px', padding: '0 14px', width: '100%', boxSizing: 'border-box' };
const SELECT = { height: '44px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', font: 'inherit', fontSize: '14px', padding: '0 12px' };
const TILE = { background: 'var(--surface-2)', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '4px' };
const BTN_GHOST = { height: '48px', padding: '0 18px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', font: 'inherit', fontSize: '15px', fontWeight: '600', cursor: 'pointer', textDecoration: 'none', display: 'flex', alignItems: 'center' };
const BTN = { height: '48px', padding: '0 24px', borderRadius: '12px', border: '0', background: 'var(--accent)', color: 'var(--on-accent)', font: 'inherit', fontSize: '15px', fontWeight: '600', cursor: 'pointer' };

/** Link "Thêm vào Google Calendar" cho lịch vừa đặt (giờ địa phương). */
function calendarLink({ title, date, time, location, details }) {
  const [h, m] = time.split(':').map(Number);
  const d = date.replace(/-/g, '');
  const end = toHHMM(h * 60 + m + SLOT_MINUTES).replace(':', '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${d}T${time.replace(':', '')}00/${d}T${end}00`, details, location });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** W4.3 Đặt lịch khám (4 bước). */
const PROFILES_LOADING = 'Đang tải hồ sơ của bạn, vui lòng chờ giây lát.';

export default function BookingPage() {
  const { session } = useOutletContext();
  const soon = useSoon();
  const [params] = useSearchParams();
  const initialStep = Math.min(Math.max(Number(params.get('step') || 1) - 1, 0), 1);
  const init = useRef(initialChoice(params)).current;

  const [step, setStep] = useState(initialStep);
  const [groupKey, setGroupKey] = useState(init.group);
  const [itemPick, setItemPick] = useState(init.item);
  const [branches, setBranches] = useState([]);
  const [branchPick, setBranchPick] = useState(params.get('branchId') || '');
  const [region, setRegion] = useState('ALL');
  const [doctors, setDoctors] = useState([]);
  const [publicDoctors, setPublicDoctors] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [specFilter, setSpecFilter] = useState(true);
  const [doctorId, setDoctorId] = useState(params.get('doctorId') || 'any');
  const [pickedDate, setDate] = useState(params.get('date') || toDateKey());
  const [pickedTime, setTime] = useState('');
  const [busy, setBusy] = useState({});
  const [fullSlots, setFullSlots] = useState(() => new Set());
  const timeWindow = useRef({ after: params.get('after'), before: params.get('before') });

  // null = đang tải hồ sơ của tài khoản (chưa biết có hồ sơ hay không)
  const [profiles, setProfiles] = useState(null);
  const [profileId, setProfileId] = useState('');
  const [who, setWho] = useState(0);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [symptoms, setSymptoms] = useState(params.get('note') || '');
  const [agree, setAgree] = useState(false);
  const [services, setServices] = useState([]);
  const [serviceId, setServiceId] = useState(params.get('serviceId') || '');
  const [symptomImages, setSymptomImages] = useState([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const imgRef = useRef(null);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);

  useEffect(() => {
    webApi
      .getBranches()
      .then(setBranches)
      .catch(() => setError('Không tải được danh sách chi nhánh. Vui lòng thử lại.'));
    webApi
      .getServices()
      .then((list) => setServices(list.filter((s) => s.isActive !== false)))
      .catch(() => setServices([]));
    webApi.getPublicDoctors().then(setPublicDoctors).catch(() => setPublicDoctors([]));
    webApi.getSpecialties().then(setSpecialties).catch(() => setSpecialties([]));
  }, []);

  // Sang bước mới thì về đầu khung đặt lịch
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step, created]);

  // Người bệnh đã đăng nhập: chọn hồ sơ trong tài khoản thay vì nhập tay
  useEffect(() => {
    if (!session) return undefined;
    let alive = true;
    webApi
      .getMyPatients()
      .then((list) => {
        if (!alive) return;
        setProfiles(list);
        if (list[0]) pickProfile(list[0]);
        setError((e) => (e === PROFILES_LOADING ? '' : e));
      })
      .catch(() => alive && setProfiles([]));
    return () => {
      alive = false;
    };
  }, [session]);

  const profilesLoading = !!session && profiles === null;
  const myProfiles = session ? profiles || [] : [];
  const profile = myProfiles.find((p) => p.id === profileId);
  function pickProfile(p) {
    setProfileId(p.id);
    if (p.phone && !String(p.phone).startsWith('GOOGLE-')) setPhone(p.phone);
  }

  // ── Bước 1: nhóm dịch vụ → dịch vụ cụ thể
  const group = BOOKING_GROUPS.find((g) => g.key === groupKey) || BOOKING_GROUPS[1];
  // Khám chuyên khoa: chuyên khoa đang có bác sĩ công khai (danh mục thật)
  const staffedSpecs = useMemo(() => {
    const ids = new Set(publicDoctors.flatMap((d) => d.assignments.map((a) => a.specialtyId)).filter(Boolean));
    return specialties.filter((x) => ids.has(x.id)).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [publicDoctors, specialties]);
  const itemsOf = (g) => {
    const base = g.key === 'specialist' ? [...g.items, ...staffedSpecs.map((x) => x.name)] : g.items;
    return init.extra && init.group === g.key && !base.includes(init.extra) ? [init.extra, ...base] : base;
  };
  const items = itemsOf(group);
  const serviceObj = services.find((s) => s.id === serviceId);
  const serviceSpec = staffedSpecs.find((x) => x.id === serviceObj?.specialtyId);
  const itemNorm = items.find((t) => normName(t) === normName(itemPick));
  const item = itemNorm ? itemNorm : group.key === 'specialist' && serviceSpec ? serviceSpec.name : items[0];
  const pickGroup = (g) => {
    setGroupKey(g.key);
    setItemPick('');
    setServiceId('');
    setSpecFilter(true);
  };
  const pickItem = (t) => {
    setItemPick(t);
    setSpecFilter(true);
    // Đổi chuyên khoa thì bỏ dịch vụ không thuộc chuyên khoa đó
    if (group.key === 'specialist' && serviceObj && staffedSpecs.find((x) => x.name === t)?.id !== serviceObj.specialtyId) setServiceId('');
  };
  const mode = item === REHAB_ITEM ? 'rehab' : group.mode;
  const modeInfo = BOOKING_MODES.find((m) => m.key === mode);
  const pickedSpec = group.key === 'specialist' ? staffedSpecs.find((x) => x.name === item) : null;
  const specialtyId = pickedSpec?.id || serviceObj?.specialtyId || null;
  const specialtyName = specialties.find((s) => s.id === specialtyId)?.name || publicDoctors.flatMap((d) => d.assignments).find((a) => a.specialtyId === specialtyId)?.specialtyName || '';
  const specialistCount = staffedSpecs.length;
  const specServices = specialtyId ? services.filter((x) => x.specialtyId === specialtyId) : services;

  // ── Bước 2: chi nhánh có dịch vụ → bác sĩ → ngày, giờ
  const eligibleIds = specialtyId ? new Set(publicDoctors.flatMap((d) => d.assignments.filter((a) => a.specialtyId === specialtyId).map((a) => a.branchId))) : null;
  const eligible = eligibleIds && eligibleIds.size && specFilter ? branches.filter((b) => eligibleIds.has(b.id)) : branches;
  const regionOf = (b) => branchRegion(b) || 'OTHER';
  const inRegion = region === 'ALL' ? eligible : eligible.filter((b) => regionOf(b) === region);
  const branchList = inRegion.length ? inRegion : eligible;
  const branch = branchList.find((b) => b.id === branchPick) || branchList[0];
  const branchId = branch?.id || '';

  useEffect(() => {
    if (!branchId) return undefined;
    let alive = true;
    webApi
      .getDoctors({ branchId })
      .then((list) => alive && setDoctors(list))
      .catch(() => alive && setDoctors([]));
    return () => {
      alive = false;
    };
  }, [branchId]);

  const specDoctors = specialtyId ? doctors.filter((d) => (d.assignments || []).some((a) => a.specialtyId === specialtyId && (!a.branchId || a.branchId === branchId))) : doctors;
  const shownDoctors = specialtyId && specFilter ? specDoctors : doctors;
  const doctorSel = group.assigned ? 'any' : shownDoctors.some((d) => d.id === doctorId) ? doctorId : 'any';
  const doctor = shownDoctors.find((d) => d.id === doctorSel);
  const publicOf = (d) => publicDoctors.find((p) => p.id === d.id);

  const slots = useMemo(() => buildSlots(branch?.openTime, branch?.closeTime), [branch?.openTime, branch?.closeTime]);
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(new Date(), i)), []);

  const today = toDateKey();
  const isTaken = (dateKey, slot) => {
    const list = busy[`${doctorSel}|${dateKey}`] || [];
    return fullSlots.has(`${doctorSel}|${dateKey}|${slot}`) || list.some((b) => slot >= String(b.startTime).slice(0, 5) && slot < String(b.endTime).slice(0, 5));
  };
  const freeSlots = (dateKey) => slots.filter((s) => new Date(`${dateKey}T${s}:00`) >= new Date() && !isTaken(dateKey, s));
  // Hôm nay đã hết giờ trống thì chuyển sang ngày mai
  const date = pickedDate === today && freeSlots(today).length === 0 ? toDateKey(addDays(new Date(), 1)) : pickedDate;
  const free = freeSlots(date);
  const { after, before } = timeWindow.current;
  const preferred = free.filter((s) => (!after || s >= after) && (!before || s < before));
  // Giữ giờ đã chọn nếu còn trống; không thì giờ trống đầu tiên (ưu tiên khoảng giờ chọn ở Đặt lịch nhanh)
  const time = free.includes(pickedTime) ? pickedTime : preferred[0] || free[0] || '';

  useEffect(() => {
    if (doctorSel === 'any' || !date) return undefined;
    let alive = true;
    webApi
      .getDoctorBusySlots(doctorSel, date, branchId)
      .then((list) => alive && setBusy((b) => ({ ...b, [`${doctorSel}|${date}`]: list })))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [doctorSel, date, branchId]);

  const slotState = (slot) => {
    if (new Date(`${date}T${slot}:00`) < new Date()) return 'past';
    return isTaken(date, slot) ? 'full' : 'free';
  };

  const dateObj = parseDateKey(date);
  const online = group.key === 'remote';
  const branchName = branch ? `${branch.name}${group.key === 'home' ? ' (đến tận nhà)' : ''}` : '—';
  const docName = group.assigned ? 'Bác sĩ do chi nhánh phân công' : doctor ? doctorName(doctor).toUpperCase() : 'Bác sĩ bất kỳ';
  const when = time ? `${shortDay(dateObj)} · ${time}` : '—';
  const unit = /điều dưỡng|Lấy máu|Thay băng|vết thương/i.test(item) ? 'điều dưỡng' : item === REHAB_ITEM ? 'kỹ thuật viên' : 'bác sĩ';
  const resultLine = !branch
    ? 'Chưa có chi nhánh phù hợp trong vùng đã chọn.'
    : group.assigned
      ? `Nhận khám tại ${branch.name}.`
      : `${shownDoctors.length} ${unit === 'bác sĩ' ? 'bác sĩ' : 'nhân viên y tế'} ${online ? 'nhận tư vấn trực tuyến' : 'phù hợp'} tại ${branch.name}${specialtyName && specFilter ? ` · ${specialtyName}` : ''}.`;
  const regionCount = (key) => (key === 'ALL' ? eligible.length : eligible.filter((b) => regionOf(b) === key).length);
  const regionTabs = [{ key: 'ALL', label: 'Tất cả' }, ...REGIONS, ...(regionCount('OTHER') ? [{ key: 'OTHER', label: 'Chưa xác định tỉnh' }] : [])];

  const validate = () => {
    if (step === 1) {
      if (!branchId) return 'Vui lòng chọn chi nhánh.';
      if (!time) return 'Ngày này đã hết giờ trống, vui lòng chọn ngày khác.';
    }
    if (step === 2) {
      if (profilesLoading) return PROFILES_LOADING;
      if (myProfiles.length && !profile) return 'Vui lòng chọn hồ sơ người khám.';
      if (!myProfiles.length && !fullName.trim()) return 'Vui lòng nhập họ tên người khám.';
      if (!PHONE_PATTERN.test(phone.replace(/\D/g, ''))) return 'Số điện thoại liên hệ gồm 10 chữ số, bắt đầu bằng 0.';
      if (dob && !DOB_PATTERN.test(dob)) return 'Ngày sinh theo dạng dd/mm/yyyy.';
      if (!symptoms.trim()) return 'Vui lòng mô tả triệu chứng hoặc lý do khám.';
      if (!agree) return 'Vui lòng đồng ý để D-CARE xử lý dữ liệu cá nhân cho việc khám chữa bệnh.';
    }
    return '';
  };

  const next = () => {
    const msg = validate();
    setError(msg);
    if (!msg) setStep((s) => s + 1);
  };
  const back = () => {
    setError('');
    setStep((s) => Math.max(0, s - 1));
  };

  const submit = async () => {
    setSubmitting(true);
    setError('');
    const [h, m] = time.split(':').map(Number);
    const usesProfile = !!profile;
    let patientDob;
    const dm = DOB_PATTERN.exec(dob);
    if (!usesProfile && dm) patientDob = `${dm[3]}-${dm[2]}-${dm[1]}`;
    // Hình thức khám có trường riêng (visitMode); nhóm & dịch vụ vẫn ghi vào ghi chú cho lễ tân
    const tag = [group.title, item, !usesProfile && who === 1 ? 'Đặt hộ người thân' : ''].filter(Boolean).join(' · ');
    const dto = {
      patientId: usesProfile ? profile.id : undefined,
      branchId,
      doctorId: doctorSel !== 'any' ? doctorSel : undefined,
      serviceId: serviceId || undefined,
      appointmentDate: date,
      startTime: time,
      endTime: toHHMM(h * 60 + m + SLOT_MINUTES),
      notes: `[${tag}] ${symptoms.trim()}`,
      visitMode: modeInfo.code,
      symptomImages: symptomImages.length ? symptomImages : undefined,
      phone: phone.replace(/\D/g, ''),
      patientFullName: usesProfile ? undefined : fullName.trim(),
      patientDob,
      patientGender: usesProfile ? undefined : gender || undefined,
    };
    try {
      setCreated(await webApi.createAppointment(dto));
    } catch (err) {
      if (err.status === 409 && dto.doctorId) {
        setFullSlots((s) => new Set(s).add(`${dto.doctorId}|${date}|${time}`));
        setStep(1);
      }
      setError(err.message || 'Không đặt được lịch. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setCreated(null);
    setStep(0);
    setSymptoms('');
    setSymptomImages([]);
    setServiceId('');
  };

  const pickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (symptomImages.length >= 6) return setError('Tối đa 6 ảnh triệu chứng cho mỗi lịch hẹn.');
    setUploadingImg(true);
    setError('');
    try {
      const { url } = await webApi.uploadSymptomImage(file);
      if (url) setSymptomImages((prev) => [...prev, url]);
    } catch (err) {
      setError(err.message || 'Không tải được ảnh lên.');
    } finally {
      setUploadingImg(false);
    }
  };

  const extraService = serviceObj && serviceObj.name !== item ? serviceObj.name : '';
  const summary = [
    ['Nhóm dịch vụ', group.title],
    ['Dịch vụ', [item, extraService].filter(Boolean).join(' · ')],
    ['Chuyên khoa', specialtyName || (group.assigned ? 'Đội khám sức khỏe' : 'Theo chỉ định')],
    ['Chi nhánh', online ? `Trực tuyến · ${branch?.name || '—'}` : branchName],
    ['Bác sĩ', docName],
    ['Thời gian', when],
  ];
  const personName = profile ? profile.fullName : fullName.trim();
  const steps = BOOKING_STEPS.map((t, i) => {
    const on = created ? true : i <= step;
    const cur = !created && i === step;
    return { t, cur, bar: { height: '4px', borderRadius: '2px', background: on ? 'var(--accent)' : 'var(--line)' }, lab: { fontSize: '13px', ...(cur ? { fontWeight: '700', color: 'var(--text)' } : on ? { fontWeight: '600', color: 'var(--accent-ink)' } : { fontWeight: '500', color: 'var(--muted)' }) } };
  });
  const familyDoctor = doctor && publicOf(doctor)?.acceptingFamilies;

  return (
    <div style={{ maxWidth: '1180px', margin: '0 auto', padding: '32px 24px 80px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <A href={WEB_ROUTES.HOME} style={{ alignSelf: 'flex-start', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px', textDecoration: 'none', color: 'var(--accent-ink)' }}>
        <ChevronLeft size={16} /> Trang chủ
      </A>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px', alignItems: 'start' }}>
        {/* Người dùng sửa/chọn lại thì ẩn lỗi cũ; bấm Tiếp tục sẽ kiểm tra lại */}
        <div className="w-bk-main" onChangeCapture={() => setError('')} onClickCapture={() => setError('')} style={{ gridColumn: 'span 8', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '32px', display: 'flex', flexDirection: 'column', gap: '28px', minWidth: '0' }}>
          <ol aria-label="Tiến trình đặt lịch" className="w-bk-steps" style={{ margin: '0', padding: '0', listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '8px' }}>
            {steps.map((s, i) => (
              <li key={s.t} aria-current={s.cur ? 'step' : undefined} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span style={s.bar} />
                <span style={s.lab}>
                  {i + 1}. {s.t}
                </span>
              </li>
            ))}
          </ol>

          {created ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <span style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'var(--ok-soft)', color: 'var(--ok)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
                  <Check size={28} />
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <h1 style={H1}>Đặt lịch thành công</h1>
                  <span className="num" style={{ fontSize: '15px', color: 'var(--muted)' }}>
                    {group.title} · {when} · {docName}
                  </span>
                </div>
              </div>
              <div style={{ ...TILE, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={LABEL}>Mã lịch hẹn</span>
                  <strong className="num" style={{ fontSize: '24px', letterSpacing: '1px' }}>
                    {created.appointmentCode}
                  </strong>
                </span>
                <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)', maxWidth: '420px', textAlign: 'justify' }}>
                  {branch?.name}. Chi nhánh sẽ gọi xác nhận qua số {phone}
                  {mode !== 'clinic' ? ` và hẹn cụ thể hình thức ${modeInfo.title.toLowerCase()}` : ''}. Đưa mã này cho lễ tân để tiếp đón nhanh.
                </span>
              </div>
              <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '12px' }}>
                <div style={{ gridColumn: 'span 6', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '20px', padding: '24px', display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxWidth: '420px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.2px', color: 'var(--feature-accent)' }}>BƯỚC TIẾP THEO ĐƯỢC ĐỀ XUẤT</span>
                    <strong style={{ fontSize: '20px', letterSpacing: '-0.3px', lineHeight: '1.3' }}>{familyDoctor ? `Chọn ${docName} làm bác sĩ gia đình cho cả nhà` : 'Chọn bác sĩ gia đình cho cả nhà'}</strong>
                    <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--feature-muted)', textAlign: 'justify' }}>Bác sĩ nắm bệnh sử của từng thành viên, ưu tiên lịch cho gia đình bạn.</span>
                  </div>
                  <A href={familyDoctor ? `/kham-tai-nha?doctorId=${doctor.id}&branchId=${branchId}#goi` : '/kham-tai-nha#goi'} style={{ height: '50px', padding: '0 20px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', textDecoration: 'none', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
                    Chọn gói gia đình
                  </A>
                </div>
                <a href="#" onClick={soon} style={{ gridColumn: 'span 3', background: 'var(--surface-2)', borderRadius: '20px', padding: '20px', textDecoration: 'none', color: 'var(--text)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <strong style={{ fontSize: '16px' }}>Tải app D-CARE</strong>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Nhận nhắc lịch, xem kết quả, khám từ xa.</span>
                </a>
                <a
                  href={calendarLink({ title: `Khám ${item} · D-CARE`, date, time, location: branch?.name || 'D-CARE', details: `Mã lịch hẹn ${created.appointmentCode}. ${docName}.` })}
                  target="_blank"
                  rel="noreferrer"
                  style={{ gridColumn: 'span 3', background: 'var(--surface-2)', borderRadius: '20px', padding: '20px', textDecoration: 'none', color: 'var(--text)', display: 'flex', flexDirection: 'column', gap: '6px' }}
                >
                  <strong style={{ fontSize: '16px' }}>Thêm vào lịch</strong>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Google Calendar.</span>
                </a>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', borderTop: '1px solid var(--line)', paddingTop: '20px' }}>
                <A href={WEB_ROUTES.HOME} style={BTN_GHOST}>
                  Về trang chủ
                </A>
                <button type="button" onClick={reset} style={BTN}>
                  Đặt thêm lịch khác
                </button>
              </div>
            </div>
          ) : (
            <>
              {step === 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <h1 style={H1}>Bạn cần dịch vụ nào?</h1>
                    <p style={LEAD}>Cả 4 nhóm dịch vụ dùng chung một hồ sơ sức khỏe.</p>
                  </div>
                  <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                    {BOOKING_GROUPS.map((g) => (
                      <button key={g.key} type="button" aria-pressed={g.key === group.key} onClick={() => pickGroup(g)} style={big(g.key === group.key)}>
                        <strong style={{ fontSize: '16px' }}>{g.title}</strong>
                        <span style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--muted)', textAlign: 'left', fontWeight: '400' }}>{g.key === 'specialist' && specialistCount ? `${specialistCount} chuyên khoa tại phòng khám D-CARE.` : g.sub}</span>
                      </button>
                    ))}
                  </div>
                  <fieldset style={{ border: '0', margin: '0', padding: '0', display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0' }}>
                    <legend style={{ ...LABEL, padding: '0', marginBottom: '10px' }}>Dịch vụ cụ thể</legend>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {items.map((t) => (
                        <button key={t} type="button" aria-pressed={t === item} onClick={() => pickItem(t)} style={pill(t === item)}>
                          {t}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  {specServices.length > 0 && (
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '8px', ...LABEL }}>
                      <span>Dịch vụ dự kiến (không bắt buộc)</span>
                      <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} style={SELECT}>
                        <option value="">Tư vấn khi khám</option>
                        {specServices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}

              {step === 1 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <h1 style={H1}>Chọn nơi khám, bác sĩ & giờ</h1>
                    <p style={{ ...LEAD, fontSize: '14px' }}>
                      Chỉ hiện chi nhánh và bác sĩ thực hiện được <strong style={{ color: 'var(--text)' }}>{item}</strong>.
                    </p>
                  </div>
                  <div style={{ background: 'var(--surface-2)', borderRadius: '18px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div role="group" aria-label="Vùng" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <span style={LABEL}>Vùng</span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {regionTabs.map((r) => {
                          const n = regionCount(r.key);
                          return (
                            <button key={r.key} type="button" aria-pressed={region === r.key} onClick={() => n && setRegion(r.key)} style={{ ...chip(region === r.key), ...(n ? {} : { opacity: '0.45', cursor: 'not-allowed' }) }}>
                              {r.label} · {n}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '8px', ...LABEL }}>
                      <span>{online ? 'Chi nhánh phụ trách tư vấn' : 'Chi nhánh'} · {eligibleIds && specFilter && eligibleIds.size ? `${eligible.length} chi nhánh có dịch vụ này` : `${branches.length} chi nhánh`}</span>
                      <select value={branchId} onChange={(e) => setBranchPick(e.target.value)} style={SELECT}>
                        {branchList.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                            {b.openTime ? ` · ${b.openTime.slice(0, 5)}–${b.closeTime?.slice(0, 5)}` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <span role="status" style={{ fontSize: '13px', color: 'var(--muted)' }}>
                      {resultLine}
                    </span>
                    {BOOKING_ITEM_NOTES[item] && <span style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--warn)' }}>{BOOKING_ITEM_NOTES[item]}</span>}
                  </div>

                  {group.assigned ? (
                    <div style={{ border: '1px solid var(--line)', borderRadius: '16px', padding: '16px 18px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                      <ShieldCheck size={20} style={{ color: 'var(--accent-ink)', flex: '0 0 auto' }} />
                      <span style={{ fontSize: '14px', lineHeight: '1.55' }}>
                        <strong>Bác sĩ khám sức khỏe do chi nhánh phân công</strong>
                        <br />
                        <span style={{ color: 'var(--muted)' }}>Khám sức khỏe theo mẫu đi qua nhiều chuyên khoa; chi nhánh xếp bác sĩ theo lịch trong ngày.</span>
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="bento w-bk-docs" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                        <button type="button" aria-pressed={doctorSel === 'any'} onClick={() => setDoctorId('any')} style={{ padding: '12px', borderRadius: '14px', font: 'inherit', cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '6px', ...sel(doctorSel === 'any') }}>
                          <span style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--surface-2)', color: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <UserRound size={22} />
                          </span>
                          <strong style={{ fontSize: '13px', lineHeight: '1.35' }}>Bác sĩ bất kỳ</strong>
                          <span style={{ fontSize: '12px', lineHeight: '1.4', color: 'var(--muted)', fontWeight: '400' }}>Lễ tân xếp bác sĩ phù hợp khi bạn đến</span>
                        </button>
                        {shownDoctors.map((d, i) => {
                          const pub = publicOf(d);
                          const line = (pub && (doctorTags(pub).join(', ') || pub.specialtyGroup)) || specialties.find((s) => (d.assignments || []).some((a) => a.specialtyId === s.id && a.branchId === branchId))?.name || 'Bác sĩ gia đình';
                          return (
                            <button key={d.id} type="button" aria-pressed={d.id === doctorSel} onClick={() => setDoctorId(d.id)} style={{ padding: '12px', borderRadius: '14px', font: 'inherit', cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '6px', ...sel(d.id === doctorSel) }}>
                              <PhotoImg src={doctorArtOf(d, i)} fallback={doctorIllustration(d, i)} alt="" width="44" height="44" style={{ width: '44px', height: '44px', borderRadius: '12px', objectFit: 'cover', display: 'block' }} />
                              <strong style={{ fontSize: '13px', lineHeight: '1.35' }}>{doctorName(pub || d).toUpperCase()}</strong>
                              <span style={{ fontSize: '12px', lineHeight: '1.4', color: 'var(--muted)', fontWeight: '400' }}>{line}</span>
                            </button>
                          );
                        })}
                      </div>
                      {doctor && (
                        <A href={`/bac-si/${doctor.id}`} style={{ alignSelf: 'flex-start', fontSize: '14px', fontWeight: '600', color: 'var(--accent-ink)', textDecoration: 'none' }}>
                          Xem hồ sơ {docName} →
                        </A>
                      )}
                      {specialtyId && specFilter && specDoctors.length === 0 && doctors.length > 0 && (
                        <div style={{ border: '1px dashed var(--line)', borderRadius: '16px', padding: '16px 18px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '14px', lineHeight: '1.5' }}>Chi nhánh này chưa có bác sĩ {specialtyName.toLowerCase()} có lịch. Bỏ lọc để xem mọi bác sĩ tại chi nhánh.</span>
                          <button type="button" onClick={() => setSpecFilter(false)} style={{ height: '40px', padding: '0 14px', borderRadius: '10px', border: '1px solid var(--accent)', background: 'var(--surface)', color: 'var(--accent-ink)', font: 'inherit', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
                            Bỏ lọc
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <span style={LABEL}>Ngày</span>
                    <div className="w-bk-days" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '8px' }}>
                      {days.map((d) => {
                        const key = toDateKey(d);
                        return (
                          <button key={key} type="button" aria-pressed={key === date} onClick={() => setDate(key)} style={{ height: '64px', borderRadius: '14px', font: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', ...sel(key === date) }}>
                            <span style={{ fontSize: '12px' }}>{WEEKDAY_SHORT[d.getDay()]}</span>
                            <strong className="num" style={{ fontSize: '20px' }}>
                              {String(d.getDate()).padStart(2, '0')}
                            </strong>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <span style={LABEL}>Khung giờ trống</span>
                    {slots.length === 0 && <span style={{ fontSize: '14px', color: 'var(--muted)' }}>Chi nhánh này chưa khai báo giờ làm việc. Vui lòng chọn chi nhánh khác hoặc gọi tổng đài.</span>}
                    <div className="w-dd-slots" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '8px' }}>
                      {slots.map((s) => {
                        const st = slotState(s);
                        const off = st !== 'free';
                        return (
                          <button
                            key={s}
                            type="button"
                            aria-pressed={s === time}
                            disabled={off}
                            onClick={() => setTime(s)}
                            title={st === 'full' ? 'Đã có lịch' : st === 'past' ? 'Đã qua' : ''}
                            style={{ height: '42px', borderRadius: '10px', font: 'inherit', fontSize: '14px', ...(off ? { background: 'var(--surface-2)', color: 'var(--muted)', border: '1px solid var(--line)', textDecoration: 'line-through', opacity: '0.6', cursor: 'not-allowed' } : { cursor: 'pointer', ...sel(s === time) }) }}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <h1 style={H1}>Thông tin người đi khám</h1>
                    <p style={{ ...LEAD, fontSize: '14px' }}>{session ? 'Chọn hồ sơ trong tài khoản của bạn.' : 'Không cần tạo tài khoản. Hồ sơ được tạo tự động bằng số điện thoại và đồng bộ vào app.'}</p>
                  </div>
                  {profilesLoading ? (
                    <p style={{ ...LEAD, fontSize: '14px' }} role="status">
                      Đang tải hồ sơ của bạn…
                    </p>
                  ) : myProfiles.length > 0 ? (
                    <>
                      <div role="group" aria-label="Hồ sơ" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {myProfiles.map((p) => (
                          <button key={p.id} type="button" aria-pressed={p.id === profileId} onClick={() => pickProfile(p)} style={{ ...pill(p.id === profileId), height: 'auto', minHeight: '42px', padding: '8px 16px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', borderRadius: '14px' }}>
                            <span>{p.fullName}</span>
                            <span style={{ fontSize: '12px', fontWeight: '400', color: 'var(--muted)' }}>{[fullDate(p.dob || p.dateOfBirth), p.patientCode].filter(Boolean).join(' · ') || 'Hồ sơ của tôi'}</span>
                          </button>
                        ))}
                      </div>
                      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label htmlFor="bk-phone" style={LABEL}>
                            Số điện thoại liên hệ
                          </label>
                          <input id="bk-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" style={INPUT} />
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div role="group" aria-label="Khám cho ai" style={{ display: 'flex', gap: '8px' }}>
                        {WHO.map((t, i) => (
                          <button key={t} type="button" aria-pressed={who === i} onClick={() => setWho(i)} style={pill(who === i)}>
                            {t}
                          </button>
                        ))}
                      </div>
                      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label htmlFor="bk-name" style={LABEL}>
                            {who === 1 ? 'Họ và tên người thân' : 'Họ và tên'}
                          </label>
                          <input id="bk-name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nguyễn Văn A" autoComplete={who === 1 ? 'off' : 'name'} style={INPUT} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label htmlFor="bk-dob" style={LABEL}>
                            Ngày sinh (dd/mm/yyyy)
                          </label>
                          <input id="bk-dob" inputMode="numeric" value={dob} onChange={(e) => setDob(e.target.value)} placeholder="15/08/1985" style={INPUT} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label htmlFor="bk-phone" style={LABEL}>
                            {who === 1 ? 'Số điện thoại liên hệ (của bạn)' : 'Số điện thoại'}
                          </label>
                          <input id="bk-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" autoComplete="tel" style={INPUT} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label htmlFor="bk-gender" style={LABEL}>
                            Giới tính
                          </label>
                          <select id="bk-gender" value={gender} onChange={(e) => setGender(e.target.value)} style={{ ...INPUT, padding: '0 12px' }}>
                            <option value="">Chọn giới tính</option>
                            <option value="MALE">Nam</option>
                            <option value="FEMALE">Nữ</option>
                            <option value="OTHER">Khác</option>
                          </select>
                        </div>
                      </div>
                    </>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <label htmlFor="bk-symptom" style={LABEL}>
                      Triệu chứng / lý do khám
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {SYMPTOM_CHIPS.map((c) => (
                        <button key={c} type="button" onClick={() => setSymptoms((s) => (s.includes(c) ? s : s ? `${s}, ${c.toLowerCase()}` : c))} style={chip(false)}>
                          + {c}
                        </button>
                      ))}
                    </div>
                    <textarea id="bk-symptom" rows="3" value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="Ví dụ: ho, sốt nhẹ 2 ngày…" style={{ borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface-2)', color: 'var(--text)', font: 'inherit', fontSize: '15px', padding: '12px 14px', resize: 'vertical' }} />
                    <div className="w-symptom-upload">
                      <input ref={imgRef} type="file" accept="image/*" hidden onChange={pickImage} />
                      <button type="button" onClick={() => imgRef.current?.click()} disabled={uploadingImg || symptomImages.length >= 6} style={{ height: '40px', padding: '0 14px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', font: 'inherit', fontSize: '14px', fontWeight: '600', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <Camera size={15} /> {uploadingImg ? 'Đang tải ảnh…' : 'Gửi ảnh triệu chứng, chỉ số máy đo'}
                      </button>
                      {symptomImages.length > 0 && (
                        <div className="w-symptom-thumbs">
                          {symptomImages.map((url, idx) => (
                            <div key={url} className="w-symptom-thumb">
                              <img src={url} alt={`Ảnh triệu chứng ${idx + 1}`} />
                              <button type="button" aria-label="Xóa ảnh" onClick={() => setSymptomImages((prev) => prev.filter((_, i) => i !== idx))}>
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '14px', lineHeight: '1.5', color: 'var(--muted)' }}>
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: 'var(--accent)', marginTop: '2px', flex: '0 0 auto' }} />
                    <span>
                      Tôi đồng ý D-CARE xử lý dữ liệu cá nhân theo Luật Bảo vệ dữ liệu cá nhân 2025 và{' '}
                      <A href={`${WEB_ROUTES.POLICY}#bao-mat`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>
                        Chính sách bảo mật
                      </A>
                      .
                    </span>
                  </label>
                </div>
              )}

              {step === 3 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <h1 style={H1}>Kiểm tra & xác nhận</h1>
                  <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                    {[
                      ['Nhóm dịch vụ', `${group.title} · ${[item, extraService].filter(Boolean).join(' · ')}`],
                      ['Thời gian', when],
                      ['Nơi khám · bác sĩ', `${online ? 'Trực tuyến' : branchName} · ${docName}`],
                      ['Người đi khám', [personName, phone].filter(Boolean).join(' · ')],
                    ].map(([k, v]) => (
                      <div key={k} style={TILE}>
                        <span style={LABEL}>{k}</span>
                        <strong className="num" style={{ fontSize: '16px', lineHeight: '1.4' }}>
                          {v}
                        </strong>
                      </div>
                    ))}
                    <div style={{ ...TILE, gridColumn: 'span 2' }}>
                      <span style={LABEL}>Lý do khám</span>
                      <span style={{ fontSize: '15px', lineHeight: '1.5' }}>{symptoms}</span>
                      {symptomImages.length > 0 && <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Kèm {symptomImages.length} ảnh triệu chứng / chỉ số</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', background: 'var(--accent-soft)', color: 'var(--accent-ink)', borderRadius: '16px', padding: '16px 18px', fontSize: '14px', lineHeight: '1.55' }}>
                    <ShieldCheck size={20} style={{ flex: '0 0 auto' }} />
                    <span>Thanh toán tại quầy hoặc qua VNPay / MoMo / thẻ quốc tế sau khi khám. Bạn có thể hủy lịch miễn phí trước giờ hẹn ít nhất 60 phút.</span>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', borderTop: '1px solid var(--line)', paddingTop: '20px' }}>
                {step > 0 ? (
                  <button type="button" onClick={back} style={BTN_GHOST}>
                    Quay lại
                  </button>
                ) : (
                  <A href={WEB_ROUTES.HOME} style={BTN_GHOST}>
                    Quay lại
                  </A>
                )}
                {error && (
                  <span role="alert" style={{ flex: '1 1 200px', fontSize: '14px', color: 'var(--danger)', textAlign: 'center' }}>
                    {error}
                  </span>
                )}
                {step < 3 ? (
                  <button type="button" onClick={next} style={BTN}>
                    Tiếp tục
                  </button>
                ) : (
                  <button type="button" onClick={submit} disabled={submitting} style={{ ...BTN, opacity: submitting ? '0.7' : '1' }}>
                    {submitting ? 'Đang đặt lịch…' : 'Xác nhận đặt lịch'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <aside aria-label="Tóm tắt lịch hẹn" style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column', gap: '16px', alignSelf: 'start', position: 'sticky', top: '128px' }}>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h2 style={{ margin: '0', fontSize: '18px', fontWeight: '700' }}>Lịch hẹn của bạn</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
              {summary.map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: 'var(--muted)', flex: '0 0 auto' }}>{k}</span>
                  <strong className={k === 'Thời gian' ? 'num' : undefined} style={{ textAlign: 'right' }}>
                    {v}
                  </strong>
                </div>
              ))}
            </div>
          </div>
          <div style={{ background: 'var(--accent-soft)', borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '8px', color: 'var(--accent-ink)' }}>
            <strong style={{ fontSize: '15px' }}>Đặt lịch tối đa 4 bước</strong>
            <span style={{ fontSize: '13px', lineHeight: '1.55', color: 'var(--text)' }}>Không cần tạo tài khoản. Hồ sơ được tạo tự động bằng số điện thoại và đồng bộ vào app.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
