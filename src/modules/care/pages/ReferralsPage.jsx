import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { App, AutoComplete, Button, Checkbox, Input, Modal, QRCode, Select, Spin, Table } from 'antd';
import { careService } from '../../../services/careService';
import { medicalService } from '../../../services/medicalService';
import { patientService } from '../../../services/patientService';
import {
  CARE_ROUTES,
  PRIORITY_LABEL,
  PRIORITY_OPTIONS,
  SPECIALTIES,
  apiError,
  ddmm,
  ddmmyyyy,
  referralStatusView,
} from '../careUtils';
import '../care.css';

const STEPS = ['Chuyên khoa & nơi nhận', 'Dữ liệu đính kèm', 'Xác nhận & phát hành'];
const HOME_BP_DAYS = 30;
const portalUrl = (token) => `${window.location.origin}${CARE_ROUTES.PARTNER_PORTAL}/${token}`;

/** Chuyển tuyến & hồi chuyển (thiết kế trang 58). */
export default function ReferralsPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState(null);
  const [partners, setPartners] = useState([]);
  const [dbSpecialties, setDbSpecialties] = useState([]);
  const [patient, setPatient] = useState(null);
  const [chart, setChart] = useState(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ specialty: SPECIALTIES[0], partnerName: '', partnerFacilityId: null, priority: 'PRIORITY', reason: '' });
  const [attach, setAttach] = useState({});
  const [created, setCreated] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [patientOptions, setPatientOptions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [detail, setDetail] = useState(null);
  const [reviewNote, setReviewNote] = useState('');

  const patientId = params.get('patientId');
  const visitId = params.get('visitId');

  const loadList = useCallback(async () => {
    try {
      setList(await careService.listReferrals());
    } catch (err) {
      message.error(apiError(err, 'Không tải được danh sách chuyển tuyến'));
    }
  }, [message]);

  useEffect(() => {
    Promise.resolve().then(loadList);
    careService.listPartners().then(setPartners);
    medicalService
      .getSpecialties()
      .then((res) => {
        const items = Array.isArray(res) ? res : res?.items || res?.data || [];
        setDbSpecialties(items.filter((x) => x.isActive !== false && x.name).map((x) => x.name));
      })
      .catch(() => {});
  }, [loadList]);

  const specialtyChoices = useMemo(() => {
    const merged = [
      ...dbSpecialties,
      ...partners.map((p) => p.specialty).filter(Boolean),
    ];
    const unique = [...new Set(merged.map((s) => String(s).trim()).filter(Boolean))];
    return unique.length ? unique : SPECIALTIES;
  }, [dbSpecialties, partners]);

  useEffect(() => {
    if (!patientId) {
      Promise.resolve().then(() => {
        setPatient(null);
        setChart(null);
      });
      return;
    }
    careService
      .getChart(patientId)
      .then((c) => {
        setChart(c);
        setPatient(c.patient);
        const dx = c.records[0]?.diagnoses || [];
        setForm((f) => ({ ...f, reason: f.reason || c.records[0]?.assessment || '' }));
        setAttach({ meds: c.medications.length > 0, dx: dx.length > 0, bp: c.vitals.some((v) => v.type === 'BLOOD_PRESSURE'), record: c.records.length > 0 });
      })
      .catch((err) => message.error(apiError(err, 'Không tải được hồ sơ người bệnh')));
  }, [patientId, message]);

  // Mở sẵn hộp rà soát khi đi từ Bảng điều khiển hộ
  useEffect(() => {
    const reviewId = params.get('review');
    if (reviewId && list) {
      const r = list.items.find((x) => x.id === reviewId);
      if (r) Promise.resolve().then(() => setDetail(r));
    }
  }, [params, list]);

  const partnerOptions = useMemo(
    () =>
      partners
        .filter((p) => !form.specialty || !p.specialty || p.specialty.includes(form.specialty.split(' ')[0]))
        .map((p) => ({ value: p.name, label: p.specialty ? `${p.name} – Khoa ${p.specialty}` : p.name, id: p.id })),
    [partners, form.specialty],
  );

  const searchPatient = async (q) => {
    if (!q || q.length < 2) return setPatientOptions([]);
    setSearching(true);
    try {
      const res = await patientService.getPatients(q);
      const items = Array.isArray(res) ? res : res?.items || res?.data || [];
      setPatientOptions(items.slice(0, 20).map((p) => ({ value: p.id, label: `${p.fullName} · ${p.patientCode}` })));
    } finally {
      setSearching(false);
    }
  };

  const choosePatient = (id) => {
    const next = new URLSearchParams(params);
    next.set('patientId', id);
    next.delete('visitId');
    setParams(next);
    setStep(0);
    setCreated(null);
  };

  const diagnosisCodes = (chart?.records[0]?.diagnoses || []).map((d) => d.code).filter(Boolean);
  const meds = (chart?.medications || []).map((m) => `${m.name} ${m.instruction || ''}`.trim()).join(' · ');
  const attachments = useMemo(() => {
    const out = [];
    const rec = chart?.records[0];
    if (attach.record && rec) out.push({ label: 'Bệnh án lượt khám gần nhất', date: rec.updatedAt?.slice(0, 10), kind: 'EMR' });
    if (attach.bp) out.push({ label: `Huyết áp tại nhà ${HOME_BP_DAYS} ngày`, kind: 'CHART' });
    (chart?.screenings || []).slice(0, 2).forEach((s) => attach[`s-${s.id}`] && out.push({ label: s.toolName, date: s.createdAt.slice(0, 10), kind: 'SCREENING' }));
    return out;
  }, [attach, chart]);

  const canNext =
    step === 0 ? patient && form.specialty && form.partnerName.trim() && form.reason.trim() : true;

  const issue = async () => {
    setSubmitting(true);
    try {
      const r = await careService.createReferral({
        patientId: patient.id,
        visitId: visitId || undefined,
        specialty: form.specialty,
        partnerFacilityId: form.partnerFacilityId || undefined,
        partnerName: form.partnerName.trim(),
        priority: form.priority,
        reason: form.reason.trim(),
        diagnosisCodes: attach.dx ? diagnosisCodes : [],
        currentMedications: attach.meds && meds ? meds : undefined,
        attachments,
      });
      setCreated(r);
      message.success(`Đã phát hành phiếu ${r.code}. Người bệnh nhận mã OTP trên ứng dụng D-CARE.`);
      loadList();
    } catch (err) {
      message.error(apiError(err, 'Không phát hành được phiếu chuyển tuyến'));
    } finally {
      setSubmitting(false);
    }
  };

  const review = async () => {
    try {
      await careService.reviewReferral(detail.id, reviewNote || undefined);
      message.success(`Đã rà soát ${detail.code} · khép vòng chuyển tuyến`);
      setDetail(null);
      setReviewNote('');
      if (params.get('review')) {
        const next = new URLSearchParams(params);
        next.delete('review');
        setParams(next);
      }
      loadList();
    } catch (err) {
      message.error(apiError(err, 'Không rà soát được'));
    }
  };

  const remind = async (r) => {
    try {
      await careService.remindReferral(r.id);
      message.success(`Đã nhắc ${r.patient?.fullName} đi khám theo phiếu ${r.code}`);
      loadList();
    } catch (err) {
      message.error(apiError(err, 'Không gửi được nhắc nhở'));
    }
  };

  const reset = () => {
    setCreated(null);
    setStep(0);
    setForm({ specialty: specialtyChoices[0] || SPECIALTIES[0], partnerName: '', partnerFacilityId: null, priority: 'PRIORITY', reason: '' });
  };

  const columns = [
    { title: 'Mã phiếu', dataIndex: 'code', render: (v) => <span className="dcp-strong">{v}</span> },
    { title: 'Người bệnh', render: (_, r) => (r.patient?.fullName || '').toUpperCase() },
    { title: 'Chuyên khoa · nơi nhận', render: (_, r) => `${r.specialty} · [${r.partnerName}]` },
    { title: 'Ngày gửi', dataIndex: 'createdAt', width: 90, render: ddmm },
    {
      title: 'Trạng thái',
      render: (_, r) => {
        const v = referralStatusView(r);
        return <span className={`dcp-pill dcp-pill--${v.pill}`}>{v.label}</span>;
      },
    },
    {
      title: '',
      width: 130,
      render: (_, r) =>
        r.status === 'COUNTER_REFERRED' ? (
          <Button type="primary" onClick={() => setDetail(r)}>
            Rà soát
          </Button>
        ) : r.status === 'SENT' || r.status === 'VIEWED' ? (
          <Button onClick={() => remind(r)}>Nhắc người bệnh</Button>
        ) : (
          <button type="button" className="dcp-link" onClick={() => setDetail(r)}>
            Xem
          </button>
        ),
    },
  ];

  const lastVisit = chart?.timeline.find((t) => t.kind === 'VISIT');

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">
            {patient
              ? `${lastVisit ? `Từ lượt khám ${ddmm(lastVisit.at)} · ` : ''}${patient.fullName.toUpperCase()} · MPI ${patient.patientCode}`
              : 'Chọn người bệnh để tạo phiếu'}
          </div>
          <h1 className="dcp-head__title">Chuyển tuyến &amp; hồi chuyển</h1>
        </div>
        {list && (
          <div className="dcp-rate">
            Tỷ lệ hoàn tất vòng chuyển tuyến <b>{list.completionRate}%</b> mục tiêu ≥ 85%
          </div>
        )}
      </div>

      <div className="dcp-grid dcp-grid--ref">
        <div className="dcp-card">
          <div className="dcp-card__head">
            <span className="dcp-card__title" style={{ fontSize: 17 }}>
              Tạo phiếu chuyển tuyến · 3 cú nhấp
            </span>
            <span className="dcp-card__hint">Dữ liệu điền sẵn từ bệnh án điện tử</span>
          </div>
          <div className="dcp-steps">
            {STEPS.map((s, i) => (
              <div key={s} className={`dcp-step${i === step ? ' is-active' : i < step ? ' is-done' : ''}`}>
                {i + 1} · {s}
              </div>
            ))}
          </div>

          {created ? (
            <div>
              <div className="dcp-note dcp-note--soft" style={{ marginTop: 0 }}>
                Đã phát hành <b>{created.code}</b>. Người bệnh xem mã OTP trong mục <b>Kết nối</b> của ứng dụng D-CARE và đưa cho bác sĩ chuyên khoa.
                Liên kết hết hạn sau 72 giờ.
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <Button type="primary" onClick={reset}>
                  Tạo phiếu khác
                </Button>
                <Button onClick={() => navigate(`${CARE_ROUTES.CHART}/${patient.id}`)}>Về bệnh án</Button>
              </div>
            </div>
          ) : (
            <>
              {step === 0 && (
                <>
                  {!patientId && (
                    <>
                      <div className="dcp-field-label">Người bệnh</div>
                      <Select
                        showSearch
                        style={{ width: '100%' }}
                        placeholder="Tìm theo tên, mã, số điện thoại…"
                        filterOption={false}
                        onSearch={searchPatient}
                        onChange={choosePatient}
                        notFoundContent={searching ? <Spin size="small" /> : null}
                        options={patientOptions}
                      />
                    </>
                  )}
                  <div className="dcp-field-label">Chuyên khoa cần chuyển</div>
                  <div className="dcp-choice">
                    {specialtyChoices.map((s) => (
                      <button key={s} type="button" className={form.specialty === s ? 'is-active' : ''} onClick={() => setForm({ ...form, specialty: s, partnerName: '', partnerFacilityId: null })}>
                        {s}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <div className="dcp-field-label">Bệnh viện / phòng khám đối tác</div>
                      <AutoComplete
                        style={{ width: '100%' }}
                        value={form.partnerName}
                        options={partnerOptions}
                        placeholder="Chọn hoặc nhập tên cơ sở nhận"
                        onChange={(v, opt) => setForm({ ...form, partnerName: v, partnerFacilityId: opt?.id || null })}
                        filterOption={(input, opt) => opt.label.toLowerCase().includes(input.toLowerCase())}
                      />
                    </div>
                    <div>
                      <div className="dcp-field-label">Mức độ</div>
                      <Select style={{ width: '100%' }} value={form.priority} options={PRIORITY_OPTIONS} onChange={(v) => setForm({ ...form, priority: v })} />
                    </div>
                  </div>
                  <div className="dcp-field-label">Lý do chuyển tuyến</div>
                  <Input.TextArea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} maxLength={2000} />
                </>
              )}

              {step === 1 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <Checkbox checked={attach.dx} disabled={!diagnosisCodes.length} onChange={(e) => setAttach({ ...attach, dx: e.target.checked })}>
                    Mã chẩn đoán: <b>{diagnosisCodes.join(' · ') || 'chưa có'}</b>
                  </Checkbox>
                  <Checkbox checked={attach.meds} disabled={!meds} onChange={(e) => setAttach({ ...attach, meds: e.target.checked })}>
                    Thuốc đang dùng: <b>{meds || 'chưa có đơn thuốc'}</b>
                  </Checkbox>
                  <Checkbox checked={attach.record} disabled={!chart?.records.length} onChange={(e) => setAttach({ ...attach, record: e.target.checked })}>
                    Bệnh án lượt khám gần nhất (SOAP)
                  </Checkbox>
                  <Checkbox checked={attach.bp} onChange={(e) => setAttach({ ...attach, bp: e.target.checked })}>
                    Biểu đồ huyết áp tại nhà {HOME_BP_DAYS} ngày
                  </Checkbox>
                  {(chart?.screenings || []).slice(0, 2).map((s) => (
                    <Checkbox key={s.id} checked={!!attach[`s-${s.id}`]} onChange={(e) => setAttach({ ...attach, [`s-${s.id}`]: e.target.checked })}>
                      Kết quả sàng lọc: {s.toolName} ({ddmm(s.createdAt)})
                    </Checkbox>
                  ))}
                  <div className="dcp-muted" style={{ fontSize: 11.5 }}>
                    Xét nghiệm đã làm được gửi kèm để bác sĩ chuyên khoa tránh chỉ định lặp lại.
                  </div>
                </div>
              )}

              {step === 2 && (
                <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '8px 12px' }}>
                  <span className="dcp-muted">Người bệnh</span>
                  <b>{patient?.fullName}</b>
                  <span className="dcp-muted">Chuyển đến</span>
                  <span>
                    {form.specialty} · {form.partnerName}
                  </span>
                  <span className="dcp-muted">Mức độ</span>
                  <span>{PRIORITY_LABEL[form.priority]}</span>
                  <span className="dcp-muted">Lý do</span>
                  <span>{form.reason}</span>
                  <span className="dcp-muted">Đính kèm</span>
                  <span>{[attach.dx && diagnosisCodes.join(' · '), attach.meds && 'Thuốc đang dùng', ...attachments.map((a) => a.label)].filter(Boolean).join(' · ') || '—'}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e1e7eb', marginTop: 16, paddingTop: 14 }}>
                <Button disabled={step === 0} onClick={() => setStep(step - 1)}>
                  Quay lại
                </Button>
                {step < 2 ? (
                  <Button type="primary" disabled={!canNext} onClick={() => setStep(step + 1)}>
                    Tiếp tục
                  </Button>
                ) : (
                  <Button type="primary" loading={submitting} onClick={issue}>
                    Ký số &amp; phát hành
                  </Button>
                )}
              </div>
            </>
          )}
        </div>

        <div className="dcp-preview">
          <div className="dcp-preview__eyebrow">
            <span>XEM TRƯỚC PHIẾU</span>
            <span style={{ color: '#fff', fontWeight: 500 }}>{created?.code || 'CT-…'}</span>
          </div>
          <div className="dcp-preview__qr">
            {created ? (
              <QRCode value={portalUrl(created.accessToken)} size={124} bordered={false} color="#0c3060" />
            ) : (
              <QRCode value="D-CARE" size={124} bordered={false} color="#0c3060" status="loading" statusRender={() => <span className="dcp-muted">Chưa phát hành</span>} />
            )}
          </div>
          <div className="dcp-preview__name">
            {patient ? `${patient.fullName} · ${patient.age} tuổi` : 'Chưa chọn người bệnh'}
          </div>
          <div className="dcp-preview__sub">
            {form.specialty} → {form.partnerName || '[Bệnh viện đối tác]'}
          </div>
          <hr />
          <div className="dcp-preview__note">
            Bác sĩ chuyên khoa quét QR → nhập OTP gửi về SĐT người bệnh → xem hồ sơ, không chỉ định lặp lại xét nghiệm.
          </div>
          <div className="dcp-preview__sign">
            {(created?.fromDoctor?.fullName || chart?.household?.primaryDoctor?.fullName || 'Bác sĩ gia đình').toUpperCase()} · ký số khi phát hành
          </div>
          {created && (
            <a className="dcp-preview__sign" style={{ display: 'block', color: '#fff' }} href={portalUrl(created.accessToken)} target="_blank" rel="noreferrer">
              Mở cổng đối tác ↗
            </a>
          )}
        </div>
      </div>

      <div className="dcp-card">
        <div className="dcp-card__title" style={{ fontSize: 17, marginBottom: 8 }}>
          Theo dõi vòng chuyển tuyến khép kín
        </div>
        <Table className="dcp-table" rowKey="id" size="small" columns={columns} dataSource={list?.items || []} loading={!list} pagination={list?.items.length > 20 ? { pageSize: 20 } : false} />
      </div>

      <Modal
        open={!!detail}
        title={detail ? `${detail.code} · ${detail.patient?.fullName}` : ''}
        onCancel={() => setDetail(null)}
        width={640}
        footer={
          detail?.status === 'COUNTER_REFERRED'
            ? [
                <Button key="chart" onClick={() => navigate(`${CARE_ROUTES.CHART}/${detail.patientId}`)}>
                  Mở bệnh án
                </Button>,
                <Button key="ok" type="primary" onClick={review}>
                  Xác nhận rà soát · khép vòng
                </Button>,
              ]
            : [
                <Button key="close" onClick={() => setDetail(null)}>
                  Đóng
                </Button>,
              ]
        }
      >
        {detail && (
          <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '8px 12px', fontSize: 13 }}>
            <span className="dcp-muted">Chuyển đến</span>
            <span>
              {detail.specialty} · {detail.partnerName}
            </span>
            <span className="dcp-muted">Lý do</span>
            <span>{detail.reason}</span>
            <span className="dcp-muted">Trạng thái</span>
            <span>
              <span className={`dcp-pill dcp-pill--${referralStatusView(detail).pill}`}>{referralStatusView(detail).label}</span>
            </span>
            {detail.counterAt && (
              <>
                <span className="dcp-muted">Hồi chuyển lúc</span>
                <span>
                  {ddmmyyyy(detail.counterAt)} · {detail.counterSource === 'PATIENT' ? 'người bệnh tự tải lên' : 'bác sĩ chuyên khoa gửi'}
                </span>
                <span className="dcp-muted">Chẩn đoán chuyên khoa</span>
                <b>{detail.counterDiagnosis || '—'}</b>
                <span className="dcp-muted">Phác đồ điều trị</span>
                <span>{detail.counterTreatment || '—'}</span>
                <span className="dcp-muted">Khuyến nghị theo dõi</span>
                <span>{detail.counterRecommendation || '—'}</span>
                {detail.counterAttachmentUrl && (
                  <>
                    <span className="dcp-muted">Tệp kết quả</span>
                    <a href={detail.counterAttachmentUrl} target="_blank" rel="noreferrer">
                      Mở tệp đính kèm
                    </a>
                  </>
                )}
              </>
            )}
            {detail.reviewedAt && (
              <>
                <span className="dcp-muted">Rà soát</span>
                <span>
                  {detail.reviewedByName} · {ddmmyyyy(detail.reviewedAt)}
                  {detail.reviewNote ? ` · ${detail.reviewNote}` : ''}
                </span>
              </>
            )}
            {(detail.accessLog || []).length > 0 && (
              <>
                <span className="dcp-muted">Nhật ký truy cập</span>
                <span className="dcp-muted" style={{ fontSize: 11.5 }}>
                  {detail.accessLog.map((l) => `${ddmmyyyy(l.at)} ${l.action}`).join(' · ')}
                </span>
              </>
            )}
            {detail.status === 'COUNTER_REFERRED' && (
              <>
                <span className="dcp-muted">Ghi chú rà soát</span>
                <Input.TextArea rows={2} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="vd: Đã cập nhật đơn thuốc theo khuyến nghị" />
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
