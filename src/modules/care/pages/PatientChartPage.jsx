import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { App, Button, Checkbox, Empty, Image, Input, Select, Skeleton, Spin } from 'antd';
import { careService } from '../../../services/careService';
import { clinicalService } from '../../../services/clinicalService';
import { medicalService } from '../../../services/medicalService';
import { patientService } from '../../../services/patientService';
import { CARE_ROUTES, TIER, apiError, assetUrl, ddmm, genderLabel, hhmm, initials, vitalText } from '../careUtils';
import { finalizeMessage } from '../../clinical/followUpMessage';
import '../care.css';

const FOLLOW_UP_DAYS = 14;
const DEFAULT_BP_THRESHOLD = { sys: 140, dia: 90 };
const SOAP_FIELDS = ['subjective', 'objective', 'assessment', 'plan'];
const ADHERENCE_WINDOW_DAYS = 14;

const VITAL_CARDS = [
  { type: 'BLOOD_PRESSURE', label: 'Huyết áp', unit: 'mmHg' },
  { type: 'PULSE', label: 'Mạch', unit: 'lần/phút' },
  { type: 'SPO2', label: 'SpO2', unit: '%' },
  { type: 'WEIGHT', label: 'Cân nặng', unit: 'kg' },
];
const SOURCE_LABEL = { DEVICE: 'từ thiết bị', APP: 'người bệnh nhập', CLINIC: 'tại phòng khám' };
/** Thế hệ theo quan hệ với chủ hộ, để xếp cây phả hệ từ trên xuống. */
const GENERATION = { GRANDPARENT: 0, PARENT: 1, OWNER: 2, SPOUSE: 2, SIBLING: 2, OTHER: 2, CHILD: 3, CHILD_IN_LAW: 3, GRANDCHILD: 4 };
const TIMELINE_KIND = { VISIT: 'Lượt khám', REFERRAL: 'Chuyển tuyến', VACCINATION: 'Tiêm chủng', SCREENING: 'Sàng lọc', ALERT: 'Cảnh báo' };

/** Chọn người bệnh khi mở "Bệnh án điện tử" từ menu. */
function PatientPicker() {
  const navigate = useNavigate();
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [panel, setPanel] = useState([]);

  useEffect(() => {
    careService
      .getPanel()
      .then((d) => setPanel(d.households || []))
      .catch(() => setPanel([]));
  }, []);

  const search = async (q) => {
    if (!q || q.length < 2) return setOptions([]);
    setLoading(true);
    try {
      const res = await patientService.getPatients(q);
      const list = Array.isArray(res) ? res : res?.items || res?.data || [];
      setOptions(list.slice(0, 20).map((p) => ({ value: p.id, label: `${p.fullName} · ${p.patientCode} · ${p.phone || ''}` })));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Bệnh án điện tử theo hộ gia đình</div>
          <h1 className="dcp-head__title">Bệnh án điện tử</h1>
        </div>
      </div>
      <div className="dcp-card">
        <div className="dcp-card__title" style={{ marginBottom: 8 }}>
          Tìm người bệnh
        </div>
        <Select
          showSearch
          size="large"
          style={{ width: '100%', maxWidth: 560 }}
          placeholder="Nhập tên, mã người bệnh hoặc số điện thoại…"
          filterOption={false}
          onSearch={search}
          notFoundContent={loading ? <Spin size="small" /> : null}
          options={options}
          onChange={(id) => navigate(`${CARE_ROUTES.CHART}/${id}`)}
        />
      </div>
      <div className="dcp-card">
        <div className="dcp-card__title" style={{ marginBottom: 8 }}>
          Hộ đang phụ trách
        </div>
        {panel.length === 0 && <Empty description="Chưa có hộ nào được giao" />}
        {panel.map((h) => (
          <div className="dcp-list-row" key={h.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`${CARE_ROUTES.CHART}/${h.ownerPatientId}`)}>
            <div>
              <div className="dcp-list-row__title">{h.name}</div>
              <div className="dcp-list-row__sub">{h.reason}</div>
            </div>
            <span className={`dcp-pill dcp-pill--${TIER[h.tier].pill}`}>{TIER[h.tier].label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Bệnh án SOAP theo hộ gia đình (thiết kế trang 57). */
export default function PatientChartPage() {
  const { patientId } = useParams();
  if (!patientId) return <PatientPicker />;
  return <PatientChart key={patientId} patientId={patientId} />;
}

function PatientChart({ patientId }) {
  const { message, modal } = App.useApp();
  const navigate = useNavigate();
  const [chart, setChart] = useState(null);
  const [record, setRecord] = useState(null);
  const [form, setForm] = useState({});
  const [diagnoses, setDiagnoses] = useState([]);
  const [dxDirty, setDxDirty] = useState(false);
  const [icdOptions, setIcdOptions] = useState([]);
  const [opts, setOpts] = useState({ threshold: true, followUp: false });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const c = await careService.getChart(patientId);
      setChart(c);
      // Lượt khám đang mở: bệnh án nháp mới nhất; không có thì bệnh án gần nhất
      const open = c.records.find((r) => r.status === 'DRAFT') || c.records[0];
      if (open) {
        const full = await clinicalService.getVisitMedicalRecord(open.visitId);
        setRecord(full);
        setForm({ subjective: full.subjective || '', objective: full.objective || '', assessment: full.assessment || '', plan: full.plan || '' });
        setDiagnoses(full.diagnoses || []);
        setDxDirty(false);
        setOpts((o) => ({ ...o, followUp: !!full.followUpDate }));
      } else {
        setRecord(null);
      }
    } catch (err) {
      message.error(apiError(err, 'Không tải được bệnh án'));
    }
  }, [patientId, message]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const latest = useMemo(() => Object.fromEntries((chart?.latestVitals || []).map((v) => [v.type, v])), [chart]);
  const openAlert = chart?.alerts.find((a) => a.status === 'OPEN');
  const visit = chart?.timeline.find((t) => t.kind === 'VISIT' && t.refId === record?.visitId);
  // Không có tự lưu: báo rõ khi còn thay đổi chưa bấm "Lưu nháp"
  const dirty = dxDirty || SOAP_FIELDS.some((k) => (form[k] || '') !== (record?.[k] || ''));
  useEffect(() => {
    if (!dirty || record?.status === 'FINALIZED') return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, record?.status]);

  const searchIcd = async (q) => {
    if (!q) return setIcdOptions([]);
    const res = await medicalService.getIcd10List({ search: q, limit: 10 }).catch(() => null);
    const list = res?.items || res?.data || (Array.isArray(res) ? res : []);
    setIcdOptions(list.map((i) => ({ value: i.id, label: `${i.code} · ${i.name}`, item: i })));
  };

  const addDiagnosis = (_, option) => {
    if (!option?.item || diagnoses.some((d) => d.icd10Id === option.item.id)) return;
    setDiagnoses((list) => [...list, { icd10Id: option.item.id, code: option.item.code, name: option.item.name, isPrimary: list.length === 0 }]);
    setDxDirty(true);
    setIcdOptions([]);
  };
  const removeDiagnosis = (idx) => {
    setDiagnoses((list) => {
      const next = list.filter((_, i) => i !== idx);
      if (next.length && !next.some((d) => d.isPrimary)) next[0] = { ...next[0], isPrimary: true };
      return next;
    });
    setDxDirty(true);
  };

  const payload = () => {
    const body = { ...form };
    if (opts.followUp) {
      const d = new Date();
      d.setDate(d.getDate() + FOLLOW_UP_DAYS);
      body.followUpDate = d.toISOString().slice(0, 10);
    }
    if (dxDirty) body.diagnoses = diagnoses.map((d) => ({ icd10Id: d.icd10Id || null, name: d.icd10Id ? undefined : d.name, isPrimary: d.isPrimary }));
    return body;
  };

  const applyThreshold = async () => {
    if (!opts.threshold || !chart.member) return;
    const { bpThresholdSys, bpThresholdDia } = chart.member;
    if (bpThresholdSys === DEFAULT_BP_THRESHOLD.sys && bpThresholdDia === DEFAULT_BP_THRESHOLD.dia) return;
    await careService.updateMember(chart.member.id, { bpThresholdSys: DEFAULT_BP_THRESHOLD.sys, bpThresholdDia: DEFAULT_BP_THRESHOLD.dia });
  };

  const save = async (finalize) => {
    if (!record) return;
    setSaving(true);
    try {
      await clinicalService.saveMedicalRecord(record.visitId, payload());
      await applyThreshold();
      if (finalize) {
        const done = await clinicalService.finalizeMedicalRecord(record.visitId);
        message.success(finalizeMessage(done, 'Đã ký số & hoàn tất bệnh án'), done?.followUpAppointment ? 6 : 3);
      } else {
        message.success('Đã lưu nháp');
      }
      await load();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được bệnh án'));
    } finally {
      setSaving(false);
    }
  };

  const confirmFinalize = () =>
    modal.confirm({
      title: 'Ký số & hoàn tất bệnh án?',
      content: 'Sau khi hoàn tất, bệnh án không chỉnh sửa được nữa và người bệnh xem được trên ứng dụng.',
      okText: 'Ký số & hoàn tất',
      cancelText: 'Huỷ',
      onOk: () => save(true),
    });

  const markCalled = async () => {
    try {
      await careService.updateAlert(openAlert.id, { status: 'CALLED' });
      message.success('Đã ghi nhận gọi lại');
      load();
    } catch (err) {
      message.error(apiError(err, 'Không cập nhật được cảnh báo'));
    }
  };

  if (!chart) {
    return (
      <div className="dcp">
        <Skeleton active paragraph={{ rows: 12 }} />
      </div>
    );
  }

  const { patient, household, familyTree } = chart;
  const generations = [...new Set(familyTree.map((m) => GENERATION[m.relation] ?? 2))]
    .sort((a, b) => a - b)
    .map((g) => familyTree.filter((m) => (GENERATION[m.relation] ?? 2) === g));
  const hereditary = familyTree.filter((m) => m.isDeceased && m.note);
  const editable = record?.editable;
  const tier = TIER[chart.tier];

  const node = (m) => (
    <button
      type="button"
      key={m.memberId}
      className={`dcp-tree__node${m.patientId === patient.id ? ' is-self' : ''}${m.isDeceased ? ' is-deceased' : ''}`}
      onClick={() => m.patientId && m.patientId !== patient.id && navigate(`${CARE_ROUTES.CHART}/${m.patientId}`)}
      title={m.patientId && m.patientId !== patient.id ? 'Mở bệnh án' : undefined}
    >
      <b>
        {m.isDeceased ? `${m.relationLabel} (đã mất)` : m.fullName}
      </b>
      <span className={m.isDeceased ? 'tier-RED' : `tier-${m.tier}`}>
        {m.isDeceased
          ? m.note || 'Đã mất'
          : [m.relationLabel === 'Chủ hộ' && m.patientId !== patient.id ? 'Chủ hộ' : m.patientId === patient.id ? null : m.relationLabel, m.mainCondition, TIER[m.tier]?.label]
              .filter(Boolean)
              .join(' · ') || `${m.age ?? '?'} tuổi`}
      </span>
    </button>
  );

  return (
    <div className="dcp">
      <div className="dcp-card">
        <div className="dcp-patient">
          <div className="dcp-avatar">{initials(patient.fullName)}</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="dcp-patient__name">{patient.fullName}</span>
              <span className={`dcp-pill dcp-pill--${tier.pill}`}>Nguy cơ: {tier.label}</span>
            </div>
            <div className="dcp-patient__meta">
              {genderLabel(patient.gender)} · {patient.age} tuổi · MPI {patient.patientCode}
              {household ? ` · ${household.name}` : ''}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {chart.allergies.map((a) => (
              <span key={a} className="dcp-pill dcp-pill--outline-red">
                Dị ứng: {a}
              </span>
            ))}
            {(record?.diagnoses || []).map((d) => (
              <span key={d.id || d.name} className="dcp-pill dcp-pill--outline">
                {d.name}
              </span>
            ))}
          </div>
          {household && (
            <div className="dcp-patient__care">
              Nhóm chăm sóc
              <b>{[household.primaryDoctor?.fullName, household.primaryNurse?.fullName].filter(Boolean).join(' · ') || '—'}</b>
            </div>
          )}
        </div>
      </div>

      {openAlert && (
        <div className="dcp-alert">
          <span className="dcp-alert__dot" />
          <div>
            <div className="dcp-alert__name">Cảnh báo đỏ · {hhmm(openAlert.createdAt)}</div>
            <div className="dcp-alert__msg">{openAlert.message}</div>
          </div>
          <Button type="primary" onClick={markCalled}>
            Đã gọi lại
          </Button>
        </div>
      )}

      <div className="dcp-grid dcp-grid--chart">
        <div className="dcp-card">
          <div className="dcp-card__title" style={{ marginBottom: 12 }}>
            Cây phả hệ hộ gia đình
          </div>
          {household ? (
            <>
              <div className="dcp-tree">
                {generations.map((row, i) => (
                  <div className="dcp-tree__row" key={i}>
                    {row.map(node)}
                  </div>
                ))}
              </div>
              {hereditary.length > 0 && (
                <div className="dcp-note dcp-note--red">
                  <b className="tier-RED">Yếu tố di truyền:</b>{' '}
                  {hereditary.map((m) => `${m.relationLabel} – ${m.note}`).join('; ')} – gợi ý tầm soát cho các thành viên cùng huyết thống.
                </div>
              )}
              <div className={`dcp-note ${chart.infectiousConditions?.length ? 'dcp-note--red' : 'dcp-note--soft'}`}>
                <b>Bệnh truyền nhiễm trong hộ:</b>{' '}
                {chart.infectiousConditions?.length ? chart.infectiousConditions.join(', ') : 'không ghi nhận trong 30 ngày.'}
              </div>
              {household.environmentNote && (
                <div style={{ marginTop: 12 }}>
                  <div className="dcp-strong" style={{ fontSize: 12 }}>
                    Môi trường sống
                  </div>
                  <div className="dcp-muted" style={{ fontSize: 12 }}>
                    {household.environmentNote}
                  </div>
                </div>
              )}
            </>
          ) : (
            <Empty description="Người bệnh chưa thuộc hộ gia đình nào" />
          )}
        </div>

        <div className="dcp-card">
          {!record ? (
            <Empty description="Chưa có lượt khám nào. Tiếp nhận người bệnh để bắt đầu bệnh án." />
          ) : (
            <>
              <div className="dcp-card__head">
                <span className="dcp-card__title">
                  Lượt khám {ddmm(visit?.at || record.updatedAt)} · {visit?.title || 'Khám bệnh'}
                </span>
                <span className="dcp-card__hint" style={editable && dirty ? { color: '#b45309' } : undefined}>
                  {!editable ? 'Đã hoàn tất · chỉ xem' : dirty ? 'Có thay đổi chưa lưu' : `Đã lưu ${hhmm(record.updatedAt)}`}
                </span>
              </div>
              <div className="dcp-soap">
                <div>
                  <div className="dcp-soap__label">
                    <span className="dcp-soap__letter">S</span>Subjective · Triệu chứng cơ năng
                  </div>
                  <Input.TextArea rows={3} disabled={!editable} value={form.subjective} onChange={(e) => setForm({ ...form, subjective: e.target.value })} />
                </div>
                <div>
                  <div className="dcp-soap__label">
                    <span className="dcp-soap__letter">O</span>Objective · Chỉ số khách quan
                  </div>
                  <div className="dcp-vitals">
                    {VITAL_CARDS.map((c) => {
                      const v = latest[c.type];
                      return (
                        <div key={c.type} className={`dcp-vital${v?.isAbnormal ? ' is-abnormal' : ''}`}>
                          <small>{c.label}</small>
                          <b>{vitalText(v)}</b>
                          <small>
                            {c.unit}
                            {v ? ` · ${SOURCE_LABEL[v.source] || ''}` : ''}
                          </small>
                        </div>
                      );
                    })}
                  </div>
                  <Input.TextArea style={{ marginTop: 8 }} rows={2} disabled={!editable} value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} placeholder="Khám thực thể…" />
                  {chart.symptomAttachments?.length > 0 && (
                    <div style={{ marginTop: 10 }}>
                      <div className="dcp-strong" style={{ fontSize: 12, marginBottom: 6 }}>
                        Ảnh triệu chứng / chỉ số người bệnh gửi kèm lịch hẹn
                      </div>
                      <Image.PreviewGroup>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {chart.symptomAttachments.map((att) => (
                            <div key={att.appointmentId} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 8 }}>
                              <div className="dcp-muted" style={{ fontSize: 11.5, marginBottom: 6 }}>
                                Lịch hẹn {ddmm(att.appointmentDate)}{att.notes ? ` · ${att.notes}` : ''}
                              </div>
                              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                {att.images.map((imgUrl, idx) => (
                                  <Image
                                    key={`${att.appointmentId}-${idx}`}
                                    src={assetUrl(imgUrl)}
                                    width={68}
                                    height={68}
                                    style={{ objectFit: 'cover', borderRadius: 6 }}
                                  />
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </Image.PreviewGroup>
                    </div>
                  )}
                </div>
                <div>
                  <div className="dcp-soap__label">
                    <span className="dcp-soap__letter">A</span>Assessment · Chẩn đoán
                  </div>
                  <div className="dcp-dx">
                    {diagnoses.map((d, i) => (
                      <span key={d.icd10Id || d.name} className={`dcp-dx__chip${d.isPrimary ? ' is-primary' : ''}`}>
                        {d.code ? (
                          <>
                            <b>ICD-10 {d.code}</b> · {d.name}
                          </>
                        ) : (
                          <b>{d.name}</b>
                        )}
                        {editable && (
                          <button type="button" className="dcp-link" style={{ marginLeft: 6, textDecoration: 'none' }} onClick={() => removeDiagnosis(i)} aria-label="Xoá chẩn đoán">
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                    {editable && (
                      <Select
                        showSearch
                        value={null}
                        style={{ minWidth: 260, flex: 1 }}
                        placeholder="+ Thêm mã ICD-10"
                        filterOption={false}
                        onSearch={searchIcd}
                        onChange={addDiagnosis}
                        options={icdOptions}
                        notFoundContent={null}
                      />
                    )}
                  </div>
                  <Input.TextArea style={{ marginTop: 8 }} rows={2} disabled={!editable} value={form.assessment} onChange={(e) => setForm({ ...form, assessment: e.target.value })} placeholder="Nhận định, biện luận…" />
                </div>
                <div>
                  <div className="dcp-soap__label">
                    <span className="dcp-soap__letter">P</span>Plan · Kế hoạch
                  </div>
                  <Input.TextArea rows={3} disabled={!editable} value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })} />
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8 }}>
                    <Checkbox disabled={!editable} checked={opts.threshold} onChange={(e) => setOpts({ ...opts, threshold: e.target.checked })}>
                      Ngưỡng cảnh báo HA ≥ {DEFAULT_BP_THRESHOLD.sys}/{DEFAULT_BP_THRESHOLD.dia}
                    </Checkbox>
                    <Checkbox disabled={!editable} checked={opts.followUp} onChange={(e) => setOpts({ ...opts, followUp: e.target.checked })}>
                      Hẹn tái khám sau {FOLLOW_UP_DAYS} ngày
                    </Checkbox>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                  {editable && (
                    <Button loading={saving} onClick={() => save(false)}>
                      Lưu nháp
                    </Button>
                  )}
                  <Button
                    style={{ borderColor: '#057f71', color: '#057f71' }}
                    onClick={() => navigate(`${CARE_ROUTES.REFERRALS}?patientId=${patient.id}&visitId=${record.visitId}`)}
                  >
                    Tạo phiếu chuyển tuyến
                  </Button>
                  {editable && (
                    <Button type="primary" loading={saving} onClick={confirmFinalize}>
                      Ký số &amp; hoàn tất
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="dcp-card">
        <div className="dcp-card__title" style={{ marginBottom: 8 }}>
          Thuốc đang dùng
        </div>
        {chart.medications.length === 0 && <div className="dcp-muted">Chưa có đơn thuốc.</div>}
        {chart.medications.map((m) => (
          <div className="dcp-list-row" key={m.name}>
            <div>
              <div className="dcp-strong">{m.name}</div>
              <div className="dcp-list-row__sub">
                {m.instruction || '—'}
                {m.adherence != null ? ` · tuân thủ ${m.adherence}%` : ' · chưa có dữ liệu uống thuốc'}
              </div>
            </div>
            <span className="dcp-muted" style={{ fontSize: 11 }}>
              {ADHERENCE_WINDOW_DAYS} ngày gần nhất
            </span>
          </div>
        ))}
      </div>

      <div className="dcp-card">
        <div className="dcp-card__title" style={{ marginBottom: 8 }}>
          Dòng thời gian
        </div>
        {chart.timeline.length === 0 && <div className="dcp-muted">Chưa có sự kiện.</div>}
        {chart.timeline.slice(0, 12).map((t, i) => (
          <div className="dcp-timeline__item" key={`${t.kind}-${t.refId}-${i}`}>
            <span className={`dcp-timeline__dot${t.kind === 'REFERRAL' ? ' is-muted' : ''}`} />
            <div>
              <div className="dcp-strong" style={{ fontSize: 12.5 }}>
                {t.title}
              </div>
              <div className="dcp-muted" style={{ fontSize: 11 }}>
                {ddmm(t.at)} · {TIMELINE_KIND[t.kind] || t.kind}
                {t.detail ? ` · ${t.detail}` : ''}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="dcp-muted" style={{ fontSize: 11 }}>
        Mọi thao tác xem / sửa bệnh án được ghi nhật ký truy cập (audit log).
      </div>
    </div>
  );
}
