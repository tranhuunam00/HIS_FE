import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Drawer, Form, Input, InputNumber, Select, Button, Space, Typography, Tag, Tabs, Radio, DatePicker, Alert, Modal,
  Popconfirm, Spin, Tooltip, message,
} from 'antd';
import {
  DeleteOutlined, PlusOutlined, SaveOutlined, LockOutlined, WarningOutlined, HistoryOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { clinicalService } from '../../../services/clinicalService';
import { medicalService } from '../../../services/medicalService';
import { StatusTag } from '../../../components/Page/Page';
import { formatDate, GENDER_LABEL, EMPTY_TEXT, getAge, API_DATE_FORMAT, withDoctorTitle } from '../../../utils/format';
import {
  RECORD_STATUS_META, ALLERGEN_TYPE_OPTIONS, ALLERGEN_TYPE_LABEL, ALLERGY_SEVERITY_META, ALLERGY_SEVERITY_OPTIONS,
  findAllergyConflicts,
} from '../constants';
import { finalizeMessage } from '../followUpMessage';
import './MedicalRecordDrawer.css';


/** Xếp gợi ý thuốc: tên bắt đầu bằng từ khóa → hoạt chất bắt đầu bằng từ khóa → một từ bắt đầu bằng từ khóa → chỉ chứa từ khóa.
 *  (vd gõ "Omeprazol" thì Omeprazole lên trước Esomeprazole) */
const medicationRank = (option, searchValue) => {
  const q = (searchValue || '').trim().toLowerCase();
  if (!q) return 0;
  const name = (option.name || '').toLowerCase();
  const ingredient = (option.ingredient || '').toLowerCase();
  if (name.startsWith(q)) return 0;
  if (ingredient.startsWith(q)) return 1;
  if (`${name} ${ingredient}`.split(/[\s,()+/-]+/).some((w) => w.startsWith(q))) return 2;
  return 3;
};
const { Text } = Typography;
const ICD_SEARCH_DEBOUNCE_MS = 300;
const ICD_SEARCH_LIMIT = 20;

let rowKeySeq = 0;
const nextKey = () => `row-${++rowKeySeq}`;

const toDiagnosisRows = (diagnoses = []) =>
  diagnoses.map((d) => ({ key: nextKey(), icd10Id: d.icd10Id, code: d.code, name: d.name, isPrimary: d.isPrimary, note: d.note }));

const toItemRows = (items = []) =>
  items.map((i) => ({
    key: nextKey(),
    medicationId: i.medicationId,
    medicationName: i.medicationName,
    activeIngredient: i.activeIngredient,
    unit: i.unit,
    quantity: i.quantity,
    dosage: i.dosage,
    days: i.days,
    note: i.note,
    allergyOverrideReason: i.allergyOverrideReason,
  }));

const emptyToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value ?? null);

/**
 * Bệnh án điện tử của 1 lượt khám: SOAP, chẩn đoán ICD-10, đơn thuốc (kiểm tra dị ứng), tiền sử và lịch sử khám.
 * `canEdit` là quyền khám theo chi nhánh; BE còn khóa khi lượt khám đã kết thúc hoặc bệnh án đã hoàn tất.
 */
export default function MedicalRecordDrawer({ open, visit, canEdit, onClose, onChanged }) {
  const [form] = Form.useForm();
  // Có nội dung chưa lưu → không cho đóng ngang (Esc / bấm ra ngoài) để bác sĩ khỏi mất bệnh án đang gõ
  const [dirty, setDirty] = useState(false);
  // Drawer gắn key theo lượt khám: mở lần đầu là đang tải
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState(null);
  const [profile, setProfile] = useState(null);
  const [history, setHistory] = useState([]);
  const [diagnoses, setDiagnoses] = useState([]);
  const [items, setItems] = useState([]);
  const [prescriptionNote, setPrescriptionNote] = useState('');
  const [medications, setMedications] = useState([]);
  const [medError, setMedError] = useState('');
  const [icdOptions, setIcdOptions] = useState([]);
  const [icdLoading, setIcdLoading] = useState(false);
  const [icdError, setIcdError] = useState('');
  const [freeDiagnosis, setFreeDiagnosis] = useState('');
  const [freeMedication, setFreeMedication] = useState('');
  const [conflicts, setConflicts] = useState(null);
  const [overrideReasons, setOverrideReasons] = useState({});
  const [activeTab, setActiveTab] = useState('exam');
  const icdTimer = useRef(null);
  const icdSeq = useRef(0);

  const patientId = visit?.patientId || visit?.patient?.id;
  const editable = !!canEdit && !!record?.editable;
  const allergies = useMemo(() => profile?.allergies || [], [profile]);

  const applyRecord = (data) => {
    setRecord(data);
    form.setFieldsValue({
      subjective: data.subjective,
      objective: data.objective,
      assessment: data.assessment,
      plan: data.plan,
      advice: data.advice,
      followUpDate: data.followUpDate ? dayjs(data.followUpDate) : null,
      followUpNote: data.followUpNote,
    });
    setDiagnoses(toDiagnosisRows(data.diagnoses));
    setItems(toItemRows(data.prescription?.items));
    setPrescriptionNote(data.prescription?.note || '');
  };

  const loadAll = async () => {
    try {
      const [recordData, profileData, historyData] = await Promise.all([
        clinicalService.getVisitMedicalRecord(visit.id),
        clinicalService.getClinicalProfile(patientId),
        clinicalService.getPatientMedicalRecords(patientId).catch(() => []),
      ]);
      applyRecord(recordData);
      setProfile(profileData);
      setHistory(historyData.filter((r) => r.visitId !== visit.id));
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không tải được bệnh án');
    } finally {
      setLoading(false);
    }
  };

  // ───────── Chẩn đoán ─────────
  const searchIcd = (keyword) => {
    clearTimeout(icdTimer.current);
    // Xóa ngay gợi ý của từ khóa cũ: đang tải thì chỉ hiện vòng quay, tránh bác sĩ bấm nhầm mã chưa lọc
    setIcdOptions([]);
    setIcdLoading(true);
    icdTimer.current = setTimeout(async () => {
      // Chỉ nhận kết quả của lần tìm mới nhất (request cũ về muộn không được ghi đè danh sách đã lọc)
      const seq = ++icdSeq.current;
      try {
        setIcdLoading(true);
        const res = await medicalService.getIcd10List({ search: keyword || undefined, page: 1, limit: ICD_SEARCH_LIMIT });
        if (seq !== icdSeq.current) return;
        setIcdOptions((res.data || []).filter((i) => i.isActive !== false));
        setIcdError('');
      } catch (err) {
        if (seq !== icdSeq.current) return;
        console.error(err);
        setIcdOptions([]);
        // Không nuốt lỗi thành "không tìm thấy": 403 nghĩa là tài khoản chưa có quyền xem danh mục ICD-10
        setIcdError(
          err.response?.status === 403
            ? 'Tài khoản chưa có quyền tra danh mục ICD-10 — nhập "Chẩn đoán không có mã" hoặc báo quản trị.'
            : 'Không tải được danh mục ICD-10, thử lại sau.',
        );
      } finally {
        if (seq === icdSeq.current) setIcdLoading(false);
      }
    }, ICD_SEARCH_DEBOUNCE_MS);
  };

  // Component được gắn key theo lượt khám nên mỗi lần mở là trạng thái mới
  useEffect(() => {
    if (!open || !visit?.id) return;
    loadAll();
    medicalService.getMedications()
      .then((list) => {
        setMedications(list.filter((m) => m.isActive));
        setMedError('');
      })
      .catch((err) => {
        console.error(err);
        setMedError(
          err.response?.status === 403
            ? 'Tài khoản chưa có quyền xem danh mục thuốc — dùng ô "Thuốc ngoài danh mục" hoặc báo quản trị.'
            : 'Không tải được danh mục thuốc, thử lại sau.',
        );
      });
    searchIcd('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, visit?.id]);

  const addDiagnosis = (row) => {
    setDiagnoses((prev) => {
      if (row.icd10Id && prev.some((d) => d.icd10Id === row.icd10Id)) {
        message.info('Chẩn đoán này đã có trong danh sách');
        return prev;
      }
      return [...prev, { key: nextKey(), note: null, ...row, isPrimary: prev.length === 0 }];
    });
  };

  const handleSelectIcd = (icdId) => {
    const icd = icdOptions.find((i) => i.id === icdId);
    if (icd) addDiagnosis({ icd10Id: icd.id, code: icd.code, name: icd.name });
  };

  const handleAddFreeDiagnosis = () => {
    const name = freeDiagnosis.trim();
    if (!name) return;
    addDiagnosis({ icd10Id: null, code: null, name });
    setFreeDiagnosis('');
  };

  const setPrimary = (key) => setDiagnoses((prev) => prev.map((d) => ({ ...d, isPrimary: d.key === key })));

  const removeDiagnosis = (key) =>
    setDiagnoses((prev) => {
      const next = prev.filter((d) => d.key !== key);
      if (next.length > 0 && !next.some((d) => d.isPrimary)) next[0] = { ...next[0], isPrimary: true };
      return next;
    });

  // ───────── Đơn thuốc ─────────
  const addMedication = (medicationId) => {
    const med = medications.find((m) => m.id === medicationId);
    if (!med) return;
    // Cùng một thuốc kê 2 dòng dễ gây quá liều → không thêm trùng, sửa số lượng/cách dùng ở dòng đã có
    if (items.some((i) => i.medicationId === med.id)) {
      message.warning(`${med.name} đã có trong đơn — sửa số lượng hoặc cách dùng ở dòng hiện có`);
      return;
    }
    // Trùng hoạt chất (khác biệt dược/hàm lượng) → vẫn cho kê nhưng nhắc bác sĩ
    const sameIngredient = med.activeIngredient && items.find(
      (i) => i.activeIngredient && i.activeIngredient.toLowerCase() === med.activeIngredient.toLowerCase(),
    );
    if (sameIngredient) message.warning(`Đơn đã có ${sameIngredient.medicationName} cùng hoạt chất ${med.activeIngredient}`);
    setItems((prev) => [
      ...prev,
      {
        key: nextKey(),
        medicationId: med.id,
        medicationName: med.name,
        activeIngredient: med.activeIngredient,
        // Đơn vị cấp phát (viên, ống…), giống bản chụp BE lưu
        unit: med.unit,
        quantity: 1,
        dosage: '',
        days: null,
        note: null,
        allergyOverrideReason: null,
      },
    ]);
  };

  const handleAddFreeMedication = () => {
    const name = freeMedication.trim();
    if (!name) return;
    setItems((prev) => [
      ...prev,
      { key: nextKey(), medicationId: null, medicationName: name, activeIngredient: null, unit: null, quantity: 1, dosage: '', days: null, note: null, allergyOverrideReason: null },
    ]);
    setFreeMedication('');
  };

  const updateItem = (key, patch) => setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const removeItem = (key) => setItems((prev) => prev.filter((i) => i.key !== key));

  /** Cảnh báo sớm trên giao diện; BE vẫn là nơi chặn cuối cùng (409). */
  const clientConflicts = useMemo(() => findAllergyConflicts(items, allergies), [items, allergies]);
  const conflictByKey = useMemo(
    () => Object.fromEntries(clientConflicts.map((c) => [items[c.itemIndex]?.key, c])),
    [clientConflicts, items],
  );

  // ───────── Lưu / hoàn tất ─────────
  const buildRecordPayload = (values) => ({
    subjective: emptyToNull(values.subjective),
    objective: emptyToNull(values.objective),
    assessment: emptyToNull(values.assessment),
    plan: emptyToNull(values.plan),
    advice: emptyToNull(values.advice),
    followUpDate: values.followUpDate ? values.followUpDate.format(API_DATE_FORMAT) : null,
    followUpNote: emptyToNull(values.followUpNote),
    diagnoses: diagnoses.map((d) => ({
      icd10Id: d.icd10Id || undefined,
      name: d.icd10Id ? undefined : d.name,
      isPrimary: d.isPrimary,
      note: emptyToNull(d.note),
    })),
  });

  const buildPrescriptionPayload = (reasons = {}) => ({
    note: emptyToNull(prescriptionNote),
    items: items.map((i, index) => ({
      medicationId: i.medicationId || undefined,
      medicationName: i.medicationId ? undefined : i.medicationName,
      unit: i.medicationId ? undefined : emptyToNull(i.unit),
      quantity: Number(i.quantity) || 0,
      dosage: emptyToNull(i.dosage),
      days: i.days ?? null,
      note: emptyToNull(i.note),
      allergyOverrideReason: emptyToNull(reasons[index] ?? i.allergyOverrideReason),
    })),
  });

  /** Lưu SOAP + chẩn đoán, rồi đơn thuốc. Trả về false nếu đơn bị chặn vì dị ứng (mở hộp ghi lý do). */
  const saveAll = async (reasons) => {
    const values = await form.validateFields();
    const saved = await clinicalService.saveMedicalRecord(visit.id, buildRecordPayload(values));
    // Cập nhật trạng thái (NEW → DRAFT) ngay cả khi đơn thuốc bị chặn ở bước sau
    setRecord((prev) => ({ ...prev, ...saved }));
    const hasPrescription = items.length > 0 || !!record?.prescription;
    if (hasPrescription) {
      try {
        await clinicalService.savePrescription(visit.id, buildPrescriptionPayload(reasons));
      } catch (err) {
        if (err.response?.status === 409 && err.response.data?.conflicts) {
          setConflicts(err.response.data.conflicts);
          setOverrideReasons({});
          setActiveTab('prescription');
          return false;
        }
        throw err;
      }
    }
    return true;
  };

  const reloadRecord = async () => {
    const data = await clinicalService.getVisitMedicalRecord(visit.id);
    applyRecord(data);
    onChanged?.(data);
    return data;
  };

  const runSave = async ({ finalize = false, reasons } = {}) => {
    try {
      setSaving(true);
      const ok = await saveAll(reasons);
      if (!ok) {
        // Nhớ ý định hoàn tất để làm tiếp sau khi bác sĩ ghi lý do vẫn kê
        pendingFinalize.current = finalize;
        return;
      }
      if (reasons) {
        // Ghi lý do vào dòng thuốc để lần lưu sau không bị chặn lại
        setItems((prev) => prev.map((i, idx) => (reasons[idx] ? { ...i, allergyOverrideReason: reasons[idx] } : i)));
      }
      if (finalize) {
        const done = await clinicalService.finalizeMedicalRecord(visit.id);
        message.success(finalizeMessage(done), done?.followUpAppointment ? 6 : 3);
      } else {
        message.success('Đã lưu bệnh án');
      }
      setDirty(false);
      await reloadRecord();
    } catch (err) {
      if (err?.errorFields) return;
      console.error(err);
      const msg = err.response?.data?.message;
      message.error(Array.isArray(msg) ? msg.join('; ') : msg || 'Không lưu được bệnh án');
    } finally {
      setSaving(false);
    }
  };

  const pendingFinalize = useRef(false);

  const requestClose = () => {
    if (!dirty) {
      onClose();
      return;
    }
    Modal.confirm({
      title: 'Bệnh án chưa được lưu',
      content: 'Đóng lúc này sẽ mất nội dung vừa nhập. Bạn muốn lưu nháp trước không?',
      okText: 'Lưu nháp rồi đóng',
      cancelText: 'Bỏ thay đổi',
      // Chỉ 2 lựa chọn rõ ràng; Esc / bấm ra ngoài không được tính là "bỏ thay đổi"
      closable: false,
      keyboard: false,
      maskClosable: false,
      onOk: async () => {
        await runSave();
        onClose();
      },
      onCancel: () => {
        setDirty(false);
        onClose();
      },
    });
  };

  const handleFinalize = () => {
    if (!diagnoses.some((d) => d.isPrimary)) {
      message.warning('Cần có một chẩn đoán chính trước khi hoàn tất');
      setActiveTab('exam');
      return;
    }
    Modal.confirm({
      title: 'Hoàn tất bệnh án?',
      content: 'Sau khi hoàn tất, bệnh án và đơn thuốc sẽ bị khóa, bệnh nhân xem được trên ứng dụng.',
      okText: 'Hoàn tất',
      cancelText: 'Quay lại',
      onOk: () => runSave({ finalize: true }),
    });
  };

  /** Gom xung đột theo dòng thuốc: mỗi dòng chỉ cần 1 lý do. */
  const conflictLines = useMemo(() => {
    const byIndex = new Map();
    (conflicts || []).forEach((c) => {
      const line = byIndex.get(c.itemIndex) || { itemIndex: c.itemIndex, medicationName: c.medicationName, allergies: [] };
      line.allergies.push(c);
      byIndex.set(c.itemIndex, line);
    });
    return [...byIndex.values()];
  }, [conflicts]);

  const handleConfirmOverride = async () => {
    const missing = conflictLines.some((c) => !overrideReasons[c.itemIndex]?.trim());
    if (missing) {
      message.warning('Ghi lý do cho từng thuốc trùng dị ứng');
      return;
    }
    const reasons = Object.fromEntries(Object.entries(overrideReasons).map(([k, v]) => [k, v.trim()]));
    const finalize = pendingFinalize.current;
    pendingFinalize.current = false;
    setConflicts(null);
    await runSave({ finalize, reasons });
  };

  // ───────── Tiền sử & dị ứng ─────────
  const [allergyForm] = Form.useForm();
  const [historyForm] = Form.useForm();
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) historyForm.setFieldsValue({ medicalHistory: profile.medicalHistory, familyHistory: profile.familyHistory });
  }, [profile, historyForm]);

  const handleAddAllergy = async () => {
    try {
      const values = await allergyForm.validateFields();
      setSavingProfile(true);
      await clinicalService.addAllergy(patientId, {
        allergen: values.allergen.trim(),
        allergenType: values.allergenType,
        severity: values.severity || null,
        reaction: emptyToNull(values.reaction),
      });
      allergyForm.resetFields();
      setProfile(await clinicalService.getClinicalProfile(patientId));
      message.success('Đã thêm dị ứng');
    } catch (err) {
      if (err?.errorFields) return;
      message.error(err.response?.data?.message || 'Không thêm được dị ứng');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteAllergy = async (allergyId) => {
    try {
      await clinicalService.deleteAllergy(patientId, allergyId);
      setProfile(await clinicalService.getClinicalProfile(patientId));
      message.success('Đã xóa dị ứng');
    } catch (err) {
      message.error(err.response?.data?.message || 'Không xóa được dị ứng');
    }
  };

  const handleSaveHistory = async () => {
    try {
      setSavingProfile(true);
      const values = historyForm.getFieldsValue();
      const data = await clinicalService.updateClinicalProfile(patientId, {
        medicalHistory: emptyToNull(values.medicalHistory),
        familyHistory: emptyToNull(values.familyHistory),
      });
      setProfile(data);
      message.success('Đã lưu tiền sử');
    } catch (err) {
      message.error(err.response?.data?.message || 'Không lưu được tiền sử');
    } finally {
      setSavingProfile(false);
    }
  };

  // ───────── Giao diện ─────────
  const p = visit?.patient;
  const age = getAge(p?.dob);
  const vitals = [
    visit?.pulse && `Mạch ${visit.pulse}`,
    visit?.bloodPressure && `HA ${visit.bloodPressure}`,
    visit?.temperature && `${visit.temperature}°C`,
    visit?.spo2 && `SpO₂ ${visit.spo2}%`,
    visit?.weight && `${visit.weight} kg`,
    visit?.height && `${visit.height} cm`,
  ].filter(Boolean);

  const lockReason = !record
    ? null
    : record.status === 'FINALIZED'
      ? `Bệnh án đã hoàn tất lúc ${dayjs(record.finalizedAt).format('HH:mm DD/MM/YYYY')}, chỉ xem.`
      : !record.editable
        ? 'Lượt khám đã kết thúc hoặc đã hủy, bệnh án chỉ xem.'
        : !canEdit
          ? 'Bạn không có quyền khám tại chi nhánh này, bệnh án chỉ xem.'
          : null;

  const examTab = (
    <Form form={form} layout="vertical" disabled={!editable} className="emr-form" onValuesChange={() => setDirty(true)}>
      <div className="emr-grid">
        <Form.Item name="subjective" label="Bệnh sử / triệu chứng (S)">
          <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} placeholder="Lý do khám, triệu chứng, diễn biến…" />
        </Form.Item>
        <Form.Item name="objective" label="Khám lâm sàng (O)">
          <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} placeholder="Toàn thân, các cơ quan…" />
        </Form.Item>
        <Form.Item name="assessment" label="Đánh giá (A)">
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} placeholder="Nhận định, chẩn đoán phân biệt…" />
        </Form.Item>
        <Form.Item name="plan" label="Hướng xử trí (P)">
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} placeholder="Điều trị, chỉ định thêm…" />
        </Form.Item>
      </div>

      <div className="emr-section-title">Chẩn đoán</div>
      {editable && (
        <div className="emr-add-row">
          <Select
            showSearch
            value={null}
            placeholder="Tìm mã hoặc tên bệnh ICD-10"
            filterOption={false}
            onSearch={searchIcd}
            onChange={handleSelectIcd}
            loading={icdLoading}
            notFoundContent={icdLoading ? <Spin size="small" /> : icdError || 'Không tìm thấy mã ICD-10'}
            options={icdOptions.map((i) => ({ value: i.id, label: `${i.code} – ${i.name}` }))}
            style={{ flex: 2, minWidth: 240 }}
            data-testid="icd-search"
          />
          <Space.Compact style={{ flex: 1, minWidth: 220 }}>
            <Input
              placeholder="Chẩn đoán không có mã"
              value={freeDiagnosis}
              onChange={(e) => setFreeDiagnosis(e.target.value)}
              onPressEnter={handleAddFreeDiagnosis}
            />
            <Button icon={<PlusOutlined />} onClick={handleAddFreeDiagnosis} aria-label="Thêm chẩn đoán" />
          </Space.Compact>
        </div>
      )}
      {diagnoses.length === 0 ? (
        <Text type="secondary" className="emr-empty">Chưa có chẩn đoán.</Text>
      ) : (
        <div className="emr-rows">
          {diagnoses.map((d) => (
            <div key={d.key} className="emr-row">
              <Radio checked={d.isPrimary} disabled={!editable} onChange={() => setPrimary(d.key)}>
                {d.isPrimary ? <Tag color="blue">Chính</Tag> : <Tag>Phụ</Tag>}
              </Radio>
              <span className="emr-row__main">
                {d.code && <b>{d.code}</b>} {d.name}
              </span>
              <Input
                size="small"
                placeholder="Ghi chú"
                value={d.note || ''}
                disabled={!editable}
                onChange={(e) => setDiagnoses((prev) => prev.map((x) => (x.key === d.key ? { ...x, note: e.target.value } : x)))}
                style={{ width: 180 }}
              />
              {editable && <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeDiagnosis(d.key)} aria-label="Xóa chẩn đoán" />}
            </div>
          ))}
        </div>
      )}

      <div className="emr-grid" style={{ marginTop: 12 }}>
        <Form.Item name="advice" label="Lời dặn">
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} placeholder="Chế độ ăn, nghỉ ngơi, dấu hiệu cần quay lại…" />
        </Form.Item>
        <div style={{ display: 'flex', gap: 8 }}>
          <Form.Item name="followUpDate" label="Hẹn tái khám" style={{ width: 160 }}>
            <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} disabledDate={(d) => d && d.isBefore(dayjs(), 'day')} />
          </Form.Item>
          <Form.Item name="followUpNote" label="Ghi chú tái khám" style={{ flex: 1 }}>
            <Input placeholder="Mang kết quả xét nghiệm…" />
          </Form.Item>
        </div>
      </div>
    </Form>
  );

  const prescriptionTab = (
    <div className="emr-form">
      {allergies.some((a) => a.allergenType === 'DRUG') && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 10 }}
          title={`Dị ứng thuốc: ${allergies.filter((a) => a.allergenType === 'DRUG').map((a) => a.allergen).join(', ')}`}
        />
      )}
      {editable && (
        <div className="emr-add-row">
          <Select
            showSearch
            value={null}
            placeholder="Thêm thuốc trong danh mục (tên hoặc hoạt chất)"
            optionFilterProp="label"
            filterSort={(a, b, { searchValue }) => medicationRank(a, searchValue) - medicationRank(b, searchValue) || a.label.localeCompare(b.label, 'vi')}
            onChange={addMedication}
            options={medications.map((m) => ({
              value: m.id,
              label: `${m.name}${m.concentration ? ` ${m.concentration}` : ''} · ${m.activeIngredient || ''}`,
              name: m.name,
              ingredient: m.activeIngredient || '',
            }))}
            notFoundContent={medError || 'Không có thuốc phù hợp trong danh mục'}
            status={medError ? 'warning' : undefined}
            style={{ flex: 2, minWidth: 260 }}
            data-testid="medication-search"
          />
          <Space.Compact style={{ flex: 1, minWidth: 220 }}>
            <Input
              placeholder="Thuốc ngoài danh mục"
              value={freeMedication}
              onChange={(e) => setFreeMedication(e.target.value)}
              onPressEnter={handleAddFreeMedication}
            />
            <Button icon={<PlusOutlined />} onClick={handleAddFreeMedication} aria-label="Thêm thuốc ngoài danh mục" />
          </Space.Compact>
        </div>
      )}
      {items.length === 0 ? (
        <Text type="secondary" className="emr-empty">Chưa kê thuốc.</Text>
      ) : (
        <div className="emr-rows">
          <div className="emr-rx emr-rx--head">
            <span>Thuốc</span><span>SL</span><span>Đơn vị</span><span>Cách dùng</span><span>Ngày</span><span />
          </div>
          {items.map((i) => {
            const conflict = conflictByKey[i.key];
            return (
              <div key={i.key} className={`emr-rx${conflict ? ' is-conflict' : ''}`}>
                <span className="emr-row__main">
                  <b>{i.medicationName}</b>
                  {i.activeIngredient && <Text type="secondary"> · {i.activeIngredient}</Text>}
                  {!i.medicationId && <Tag style={{ marginLeft: 6 }}>Ngoài DM</Tag>}
                  {conflict && (
                    <Tooltip title={i.allergyOverrideReason ? `Lý do vẫn kê: ${i.allergyOverrideReason}` : 'Sẽ bị chặn khi lưu nếu không ghi lý do'}>
                      <Tag color="red" icon={<WarningOutlined />} style={{ marginLeft: 6 }}>Dị ứng {conflict.allergen}</Tag>
                    </Tooltip>
                  )}
                </span>
                <InputNumber size="small" min={0} value={i.quantity} disabled={!editable} onChange={(v) => updateItem(i.key, { quantity: v })} />
                <Input size="small" value={i.unit || ''} disabled={!editable || !!i.medicationId} onChange={(e) => updateItem(i.key, { unit: e.target.value })} />
                <Input size="small" placeholder="Sáng 1 viên, tối 1 viên sau ăn" value={i.dosage || ''} disabled={!editable} onChange={(e) => updateItem(i.key, { dosage: e.target.value })} />
                <InputNumber size="small" min={1} value={i.days} disabled={!editable} onChange={(v) => updateItem(i.key, { days: v })} />
                {editable ? <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeItem(i.key)} aria-label="Xóa thuốc" /> : <span />}
              </div>
            );
          })}
        </div>
      )}
      <Input.TextArea
        style={{ marginTop: 10 }}
        autoSize={{ minRows: 1, maxRows: 4 }}
        placeholder="Ghi chú đơn thuốc"
        value={prescriptionNote}
        disabled={!editable}
        onChange={(e) => setPrescriptionNote(e.target.value)}
      />
    </div>
  );

  const historyTab = (
    <div className="emr-history">
      {history.length === 0 ? (
        <Text type="secondary">Chưa có bệnh án ở lượt khám trước.</Text>
      ) : (
        history.map((h) => (
          <div key={h.id} className="emr-history__item">
            <div>
              <b>{formatDate(h.createdAt)}</b> · {h.visitCode || EMPTY_TEXT}
              {h.doctorName && <Text type="secondary"> · {withDoctorTitle(h.doctorName)}</Text>}{' '}
              <StatusTag status={h.status} meta={RECORD_STATUS_META} />
            </div>
            <div>{h.diagnoses.map((d) => `${d.code ? `${d.code} – ` : ''}${d.name}${d.isPrimary ? ' (chính)' : ''}`).join('; ') || EMPTY_TEXT}</div>
            {h.advice && <Text type="secondary">Lời dặn: {h.advice}</Text>}
          </div>
        ))
      )}
    </div>
  );

  return (
    <Drawer
      open={open}
      onClose={requestClose}
      keyboard={!dirty}
      maskClosable={!dirty}
      size={980}
      destroyOnHidden
      title={
        <Space size={8} wrap>
          <span>Bệnh án · {p?.fullName}</span>
          {record && <StatusTag status={record.status} meta={RECORD_STATUS_META} />}
        </Space>
      }
      footer={
        <div className="emr-footer">
          <Button onClick={requestClose}>Đóng</Button>
          {editable && (
            <>
              <Button icon={<SaveOutlined />} loading={saving} onClick={() => runSave()}>Lưu nháp</Button>
              <Button type="primary" icon={<LockOutlined />} loading={saving} onClick={handleFinalize}>Hoàn tất bệnh án</Button>
            </>
          )}
        </div>
      }
    >
      <Spin spinning={loading}>
        <div className="emr-layout">
          <aside className="emr-side">
            <div className="emr-card">
              <div className="emr-side__name">{p?.fullName}</div>
              <div className="emr-side__meta">
                {GENDER_LABEL[p?.gender] || EMPTY_TEXT} · {age !== null ? `${age} tuổi` : EMPTY_TEXT}
                <br />
                Mã lượt {visit?.visitCode}
                <br />
                Lý do: {visit?.reason || 'Khám tổng quát'}
              </div>
              <div className="emr-side__vitals">{vitals.length ? vitals.join(' · ') : 'Chưa có sinh hiệu'}</div>
            </div>

            <div className="emr-card">
              <div className="emr-section-title">Dị ứng</div>
              {allergies.length === 0 ? (
                <Text type="secondary" style={{ fontSize: 12 }}>Chưa ghi nhận dị ứng.</Text>
              ) : (
                <div className="emr-allergies">
                  {allergies.map((a) => (
                    <div key={a.id} className="emr-allergy">
                      <Tag color={ALLERGY_SEVERITY_META[a.severity]?.color || 'red'}>
                        {a.allergen}
                      </Tag>
                      <Text type="secondary" style={{ fontSize: 12, flex: 1 }}>
                        {ALLERGEN_TYPE_LABEL[a.allergenType]}
                        {a.severity ? ` · ${ALLERGY_SEVERITY_META[a.severity]?.label}` : ''}
                        {a.reaction ? ` · ${a.reaction}` : ''}
                      </Text>
                      {canEdit && (
                        <Popconfirm title={`Xóa dị ứng ${a.allergen}?`} okText="Xóa" cancelText="Không" onConfirm={() => handleDeleteAllergy(a.id)}>
                          <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label={`Xóa dị ứng ${a.allergen}`} />
                        </Popconfirm>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {canEdit && (
                <Form form={allergyForm} layout="vertical" size="small" className="emr-allergy-form" initialValues={{ allergenType: 'DRUG' }}>
                  <Form.Item name="allergen" rules={[{ required: true, whitespace: true, message: 'Nhập tác nhân' }]} style={{ marginBottom: 6 }}>
                    <Input placeholder="Tác nhân (vd. Penicillin)" />
                  </Form.Item>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Form.Item name="allergenType" style={{ flex: 1, marginBottom: 6 }}>
                      <Select options={ALLERGEN_TYPE_OPTIONS} />
                    </Form.Item>
                    <Form.Item name="severity" style={{ flex: 1, marginBottom: 6 }}>
                      <Select placeholder="Mức độ" allowClear options={ALLERGY_SEVERITY_OPTIONS} />
                    </Form.Item>
                  </div>
                  <Form.Item name="reaction" style={{ marginBottom: 6 }}>
                    <Input placeholder="Biểu hiện (nổi mề đay…)" />
                  </Form.Item>
                  <Button block size="small" icon={<PlusOutlined />} loading={savingProfile} onClick={handleAddAllergy}>Thêm dị ứng</Button>
                </Form>
              )}
            </div>

            <div className="emr-card">
              <div className="emr-section-title">Tiền sử</div>
              <Form form={historyForm} layout="vertical" size="small" disabled={!canEdit}>
                <Form.Item name="medicalHistory" label="Bản thân" style={{ marginBottom: 6 }}>
                  <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} placeholder="Bệnh mạn tính, phẫu thuật…" />
                </Form.Item>
                <Form.Item name="familyHistory" label="Gia đình" style={{ marginBottom: 6 }}>
                  <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} />
                </Form.Item>
                {canEdit && <Button block size="small" loading={savingProfile} onClick={handleSaveHistory}>Lưu tiền sử</Button>}
              </Form>
            </div>
          </aside>

          <section className="emr-main">
            {lockReason && <Alert type="info" showIcon icon={<LockOutlined />} title={lockReason} style={{ marginBottom: 10 }} />}
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              items={[
                { key: 'exam', label: 'Khám & chẩn đoán', children: examTab, forceRender: true },
                {
                  key: 'prescription',
                  label: (
                    <span>
                      Đơn thuốc ({items.length})
                      {clientConflicts.length > 0 && <WarningOutlined style={{ color: '#ff4d4f', marginLeft: 6 }} />}
                    </span>
                  ),
                  children: prescriptionTab,
                },
                { key: 'history', label: <span><HistoryOutlined /> Lần khám trước ({history.length})</span>, children: historyTab },
              ]}
            />
          </section>
        </div>
      </Spin>

      <Modal
        open={!!conflicts}
        title="Thuốc trùng dị ứng của bệnh nhân"
        okText="Vẫn kê, lưu lý do"
        okButtonProps={{ danger: true }}
        cancelText="Sửa đơn"
        onOk={handleConfirmOverride}
        onCancel={() => {
          setConflicts(null);
          pendingFinalize.current = false;
        }}
        destroyOnHidden
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: 10 }}>
          Đơn thuốc chưa được lưu. Bỏ thuốc khỏi đơn, hoặc ghi lý do lâm sàng nếu vẫn kê.
        </Text>
        {conflictLines.map((c) => (
          <div key={c.itemIndex} style={{ marginBottom: 10 }}>
            <div>
              <b>{c.medicationName}</b> trùng dị ứng{' '}
              {c.allergies.map((a) => (
                <Tag key={a.allergyId} color={ALLERGY_SEVERITY_META[a.severity]?.color || 'red'}>
                  {a.allergen}{a.drugClass ? ` (cùng nhóm ${a.drugClass})` : ''}{a.severity ? ` · ${ALLERGY_SEVERITY_META[a.severity]?.label}` : ''}
                </Tag>
              ))}
            </div>
            <Input
              placeholder="Lý do vẫn kê"
              value={overrideReasons[c.itemIndex] || ''}
              onChange={(e) => setOverrideReasons((prev) => ({ ...prev, [c.itemIndex]: e.target.value }))}
            />
          </div>
        ))}
      </Modal>
    </Drawer>
  );
}
