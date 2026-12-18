import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { Camera, Check, ChevronLeft, MapPin, UserRound, X } from 'lucide-react';
import { BOOKING_MODES, BOOKING_NEEDS, BOOKING_STEPS, DAYS_AHEAD, SLOT_MINUTES, SYMPTOM_CHIPS } from '../data/booking';
import { DOCTOR_ART, WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import { addDays, branchAddress, fullDate, parseDateKey, shortDay, toDateKey, toHHMM, toMinutes, WEEKDAY_SHORT } from '../utils';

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

const doctorArt = (d) => (d.gender === 'MALE' ? DOCTOR_ART.MALE[0] : DOCTOR_ART.FEMALE[0]);

export default function BookingPage() {
  const { session, toast } = useOutletContext();
  const [params] = useSearchParams();
  const initialStep = Math.min(Math.max(Number(params.get('step') || 1) - 1, 0), 1);

  const [step, setStep] = useState(initialStep);
  const [mode, setMode] = useState(BOOKING_MODES.some((m) => m.key === params.get('mode')) ? params.get('mode') : 'clinic');
  const [need, setNeed] = useState(BOOKING_NEEDS.includes(params.get('need')) ? params.get('need') : 'Khám bệnh');
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState(params.get('branchId') || '');
  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState(params.get('doctorId') || 'any');
  const [pickedDate, setDate] = useState(params.get('date') || toDateKey());
  const [pickedTime, setTime] = useState('');
  const [busy, setBusy] = useState({});
  const [fullSlots, setFullSlots] = useState(() => new Set());
  const timeWindow = useRef({ after: params.get('after'), before: params.get('before') });

  const [profiles, setProfiles] = useState([]);
  const [profileId, setProfileId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [symptoms, setSymptoms] = useState(params.get('note') || '');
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
      .then((list) => {
        setBranches(list);
        setBranchId((prev) => (list.some((b) => b.id === prev) ? prev : list[0]?.id || ''));
      })
      .catch(() => setError('Không tải được danh sách chi nhánh. Vui lòng thử lại.'));
    webApi
      .getServices()
      .then((list) => setServices(list.filter((s) => s.isActive !== false)))
      .catch(() => setServices([]));
  }, []);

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
      })
      .catch(() => alive && setProfiles([]));
    return () => {
      alive = false;
    };
  }, [session]);

  const myProfiles = session ? profiles : [];
  const profile = myProfiles.find((p) => p.id === profileId);
  function pickProfile(p) {
    setProfileId(p.id);
    if (p.phone && !String(p.phone).startsWith('GOOGLE-')) setPhone(p.phone);
  }

  useEffect(() => {
    if (!branchId) return;
    let alive = true;
    webApi
      .getDoctors({ branchId })
      .then((list) => {
        if (!alive) return;
        setDoctors(list);
        setDoctorId((id) => (id === 'any' || list.some((d) => d.id === id) ? id : 'any'));
      })
      .catch(() => alive && setDoctors([]));
    return () => {
      alive = false;
    };
  }, [branchId]);

  const branch = branches.find((b) => b.id === branchId);
  const doctor = doctors.find((d) => d.id === doctorId);
  const slots = useMemo(() => buildSlots(branch?.openTime, branch?.closeTime), [branch?.openTime, branch?.closeTime]);
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(new Date(), i)), []);

  const today = toDateKey();
  const isTaken = (dateKey, slot) => {
    const list = busy[`${doctorId}|${dateKey}`] || [];
    return fullSlots.has(`${doctorId}|${dateKey}|${slot}`) || list.some((b) => slot >= String(b.startTime).slice(0, 5) && slot < String(b.endTime).slice(0, 5));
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
    if (doctorId === 'any' || !date) return undefined;
    let alive = true;
    webApi
      .getDoctorBusySlots(doctorId, date, branchId)
      .then((list) => alive && setBusy((b) => ({ ...b, [`${doctorId}|${date}`]: list })))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [doctorId, date, branchId]);

  const slotState = (slot) => {
    if (new Date(`${date}T${slot}:00`) < new Date()) return 'past';
    return isTaken(date, slot) ? 'full' : 'free';
  };

  const modeInfo = BOOKING_MODES.find((m) => m.key === mode);
  const dateObj = parseDateKey(date);

  const validate = () => {
    if (step === 1) {
      if (!branchId) return 'Vui lòng chọn chi nhánh.';
      if (!time) return 'Ngày này đã hết giờ trống, vui lòng chọn ngày khác.';
    }
    if (step === 2) {
      if (myProfiles.length && !profile) return 'Vui lòng chọn hồ sơ người khám.';
      if (!myProfiles.length && !fullName.trim()) return 'Vui lòng nhập họ tên người khám.';
      if (!PHONE_PATTERN.test(phone.replace(/\D/g, ''))) return 'Số điện thoại liên hệ gồm 10 chữ số, bắt đầu bằng 0.';
      if (dob && !DOB_PATTERN.test(dob)) return 'Ngày sinh theo dạng dd/mm/yyyy.';
      if (!symptoms.trim()) return 'Vui lòng mô tả triệu chứng hoặc lý do khám.';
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
    // Backend chưa có trường hình thức/nhu cầu: ghi vào ghi chú để lễ tân, điều phối thấy (như app bệnh nhân)
    const dto = {
      patientId: usesProfile ? profile.id : undefined,
      branchId,
      doctorId: doctorId !== 'any' ? doctorId : undefined,
      serviceId: serviceId || undefined,
      appointmentDate: date,
      startTime: time,
      endTime: toHHMM(h * 60 + m + SLOT_MINUTES),
      notes: `[${modeInfo.title}] [${need}] ${symptoms.trim()}`,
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

  const serviceObj = services.find((s) => s.id === serviceId);
  const summary = [
    ['Hình thức', modeInfo.title],
    ['Nhu cầu', serviceObj ? `${need} · ${serviceObj.name}` : need],
    ['Chi nhánh', branch?.name || '—'],
    ['Bác sĩ', doctor?.fullName || 'Bác sĩ bất kỳ'],
    ['Thời gian', time ? `${shortDay(dateObj)} · ${time}` : '—'],
  ];

  return (
    <div className="w-container">
      <Link to={WEB_ROUTES.HOME} className="w-crumb">
        <ChevronLeft size={17} /> Trang chủ
      </Link>
      <div className="w-booking">
        {/* Người dùng sửa/chọn lại thì ẩn lỗi cũ; bấm Tiếp tục sẽ kiểm tra lại */}
        <div className="w-card w-booking__main" onChangeCapture={() => setError('')} onClickCapture={() => setError('')}>
          <div className="w-stepper">
            {BOOKING_STEPS.map((s, i) => (
              <div key={s} className={`w-stepper__item${i < step || created ? ' is-done' : ''}${i === step && !created ? ' is-active' : ''}`}>
                {i + 1}. {s}
              </div>
            ))}
          </div>

          {created ? (
            <div className="w-success">
              <div className="w-success__icon">
                <Check size={32} />
              </div>
              <h1 className="w-booking__title" style={{ marginTop: 18 }}>
                Đặt lịch thành công
              </h1>
              <div className="w-success__code">{created.appointmentCode}</div>
              <p>
                {shortDay(dateObj)} · {time} · {branch?.name}. Chi nhánh sẽ gọi xác nhận qua số {phone}
                {mode !== 'clinic' ? ` và hẹn cụ thể hình thức ${modeInfo.title.toLowerCase()}` : ''}.
              </p>
              <p>Đưa mã này cho lễ tân khi đến chi nhánh để tiếp đón nhanh.</p>
              <div className="w-success__actions">
                <Link to={WEB_ROUTES.HOME} className="w-btn w-btn--outline">
                  Về trang chủ
                </Link>
                <button type="button" className="w-btn w-btn--primary" onClick={reset}>
                  Đặt thêm lịch khác
                </button>
              </div>
            </div>
          ) : (
            <>
              {step === 0 && (
                <>
                  <h1 className="w-booking__title">Bạn cần chăm sóc theo hình thức nào?</h1>
                  <p className="w-booking__lead">Cả 4 hình thức dùng chung một hồ sơ sức khỏe.</p>
                  <div className="w-modes">
                    {BOOKING_MODES.map((m) => (
                      <button key={m.key} type="button" className={`w-mode${mode === m.key ? ' is-active' : ''}`} onClick={() => setMode(m.key)}>
                        <b>{m.title}</b>
                        <span>{m.sub}</span>
                      </button>
                    ))}
                  </div>
                  <div className="w-booking__label">Nhu cầu</div>
                  <div className="w-chips">
                    {BOOKING_NEEDS.map((n) => (
                      <button key={n} type="button" className={`w-chip w-chip--soft${need === n ? ' is-soft-active' : ''}`} onClick={() => setNeed(n)}>
                        {n}
                      </button>
                    ))}
                  </div>
                  {services.length > 0 && (
                    <label className="w-field" style={{ marginTop: 16 }}>
                      <span>Dịch vụ dự kiến (không bắt buộc)</span>
                      <select className="w-select" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                        <option value="">Tư vấn khi khám</option>
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}

              {step === 1 && (
                <>
                  <h1 className="w-booking__title">Chọn bác sĩ và giờ khám</h1>
                  <p className="w-booking__lead">Giờ trống cập nhật theo lịch của bác sĩ tại chi nhánh.</p>
                  <div className="w-booking__label">Chi nhánh</div>
                  <div className="w-pick-grid">
                    {branches.map((b) => (
                      <button key={b.id} type="button" className={`w-pick${b.id === branchId ? ' is-active' : ''}`} onClick={() => setBranchId(b.id)}>
                        <span className="w-near__icon">
                          <MapPin size={17} />
                        </span>
                        <span style={{ minWidth: 0 }}>
                          <b>{b.name}</b>
                          <small>
                            {branchAddress(b)} · {b.openTime?.slice(0, 5)}–{b.closeTime?.slice(0, 5)}
                          </small>
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="w-booking__label">Bác sĩ</div>
                  <div className="w-pick-grid">
                    <button type="button" className={`w-pick${doctorId === 'any' ? ' is-active' : ''}`} onClick={() => setDoctorId('any')}>
                      <span className="w-pick__any">
                        <UserRound size={20} />
                      </span>
                      <span>
                        <b>Bác sĩ bất kỳ</b>
                        <small>Lễ tân xếp bác sĩ phù hợp khi bạn đến</small>
                      </span>
                    </button>
                    {doctors.map((d) => (
                      <button key={d.id} type="button" className={`w-pick${d.id === doctorId ? ' is-active' : ''}`} onClick={() => setDoctorId(d.id)}>
                        <img src={doctorArt(d)} alt="" />
                        <span style={{ minWidth: 0 }}>
                          <b>{d.fullName}</b>
                          <small>{[d.academicTitle, d.degree].filter(Boolean).join(' · ') || 'Bác sĩ gia đình'}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="w-booking__label">Ngày</div>
                  <div className="w-days">
                    {days.map((d) => {
                      const key = toDateKey(d);
                      return (
                        <button key={key} type="button" className={`w-day${key === date ? ' is-active' : ''}`} onClick={() => setDate(key)}>
                          <small>{WEEKDAY_SHORT[d.getDay()]}</small>
                          <b>{String(d.getDate()).padStart(2, '0')}</b>
                        </button>
                      );
                    })}
                  </div>
                  <div className="w-booking__label">Giờ trống</div>
                  {slots.length === 0 && <p className="w-booking__lead">Chi nhánh này chưa khai báo giờ làm việc. Vui lòng chọn chi nhánh khác hoặc gọi tổng đài.</p>}
                  <div className="w-slots">
                    {slots.map((s) => {
                      const st = slotState(s);
                      return (
                        <button key={s} type="button" className={`w-slot${s === time ? ' is-active' : ''}`} disabled={st !== 'free'} onClick={() => setTime(s)} title={st === 'full' ? 'Đã có lịch' : st === 'past' ? 'Đã qua' : ''}>
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <h1 className="w-booking__title">Thông tin người khám</h1>
                  <p className="w-booking__lead">
                    {session ? 'Chọn hồ sơ trong tài khoản của bạn.' : 'Không cần tạo tài khoản. Hồ sơ được tạo tự động bằng số điện thoại và đồng bộ vào app.'}
                  </p>
                  {myProfiles.length > 0 ? (
                    <>
                      <div className="w-booking__label">Hồ sơ</div>
                      <div className="w-pick-grid">
                        {myProfiles.map((p) => (
                          <button key={p.id} type="button" className={`w-pick${p.id === profileId ? ' is-active' : ''}`} onClick={() => pickProfile(p)}>
                            <span className="w-pick__any">
                              <UserRound size={20} />
                            </span>
                            <span style={{ minWidth: 0 }}>
                              <b>{p.fullName}</b>
                              <small>
                                {[fullDate(p.dob || p.dateOfBirth), p.patientCode].filter(Boolean).join(' · ') || 'Hồ sơ của tôi'}
                              </small>
                            </span>
                          </button>
                        ))}
                      </div>
                      <div className="w-form-grid" style={{ marginTop: 16 }}>
                        <label className="w-field">
                          <span>Số điện thoại liên hệ</span>
                          <input className="w-input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" />
                        </label>
                      </div>
                    </>
                  ) : (
                    <div className="w-form-grid" style={{ marginTop: 22 }}>
                      <label className="w-field is-wide">
                        <span>Họ và tên</span>
                        <input className="w-input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nguyễn Văn A" autoComplete="name" />
                      </label>
                      <label className="w-field">
                        <span>Số điện thoại</span>
                        <input className="w-input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" autoComplete="tel" />
                      </label>
                      <label className="w-field">
                        <span>Ngày sinh (dd/mm/yyyy)</span>
                        <input className="w-input" inputMode="numeric" value={dob} onChange={(e) => setDob(e.target.value)} placeholder="15/08/1985" />
                      </label>
                      <label className="w-field">
                        <span>Giới tính</span>
                        <select className="w-select" value={gender} onChange={(e) => setGender(e.target.value)}>
                          <option value="">Chọn giới tính</option>
                          <option value="MALE">Nam</option>
                          <option value="FEMALE">Nữ</option>
                          <option value="OTHER">Khác</option>
                        </select>
                      </label>
                    </div>
                  )}
                  <div className="w-booking__label">Triệu chứng hoặc lý do khám</div>
                  <div className="w-chips" style={{ marginBottom: 10 }}>
                    {SYMPTOM_CHIPS.map((c) => (
                      <button key={c} type="button" className="w-chip" onClick={() => setSymptoms((s) => (s.includes(c) ? s : s ? `${s}, ${c.toLowerCase()}` : c))}>
                        + {c}
                      </button>
                    ))}
                  </div>
                  <textarea className="w-textarea" value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="Ví dụ: sốt 2 ngày, ho về đêm…" />
                  <div className="w-symptom-upload">
                    <input ref={imgRef} type="file" accept="image/*" hidden onChange={pickImage} />
                    <button type="button" className="w-btn w-btn--outline w-btn--sm" onClick={() => imgRef.current?.click()} disabled={uploadingImg || symptomImages.length >= 6}>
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
                </>
              )}

              {step === 3 && (
                <>
                  <h1 className="w-booking__title">Xác nhận lịch hẹn</h1>
                  <p className="w-booking__lead">Kiểm tra lại thông tin trước khi đặt.</p>
                  <div className="w-card" style={{ marginTop: 22, padding: '10px 22px', boxShadow: 'none' }}>
                    {[
                      ...summary,
                      ['Người khám', profile ? profile.fullName : fullName],
                      ['Số điện thoại', phone],
                      ['Lý do khám', symptoms],
                      ...(symptomImages.length ? [['Ảnh đính kèm', `${symptomImages.length} ảnh triệu chứng / chỉ số`]] : []),
                    ].map(([k, v]) => (
                      <div key={k} className="w-summary__row">
                        <span>{k}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                  <p className="w-booking__lead" style={{ fontSize: 14, marginTop: 14 }}>
                    Bằng việc đặt lịch, bạn đồng ý để D-CARE dùng thông tin trên cho việc khám chữa bệnh theo{' '}
                    <Link to={`${WEB_ROUTES.POLICY}#bao-mat`} className="w-link" onClick={() => toast('Chính sách bảo mật sẽ mở ở trang Chính sách.')}>
                      Chính sách bảo mật
                    </Link>
                    .
                  </p>
                </>
              )}

              <div className="w-booking__nav">
                {step > 0 ? (
                  <button type="button" className="w-btn w-btn--outline" onClick={back}>
                    Quay lại
                  </button>
                ) : (
                  <Link to={WEB_ROUTES.HOME} className="w-btn w-btn--outline">
                    Quay lại
                  </Link>
                )}
                {error && <span className="w-error">{error}</span>}
                {step < 3 ? (
                  <button type="button" className="w-btn w-btn--primary" onClick={next}>
                    Tiếp tục
                  </button>
                ) : (
                  <button type="button" className="w-btn w-btn--primary" onClick={submit} disabled={submitting}>
                    {submitting ? 'Đang đặt lịch…' : 'Xác nhận đặt lịch'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <aside>
          <div className="w-card w-summary">
            <h3>Lịch hẹn của bạn</h3>
            {summary.map(([k, v]) => (
              <div key={k} className="w-summary__row">
                <span>{k}</span>
                <b>{k === 'Bác sĩ' && doctor ? String(v).toUpperCase() : v}</b>
              </div>
            ))}
          </div>
          <div className="w-note">
            <b>Đặt lịch tối đa 4 bước</b>
            <p>Không cần tạo tài khoản. Hồ sơ được tạo tự động bằng số điện thoại và đồng bộ vào app.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
