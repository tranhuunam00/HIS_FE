import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Table, Button, DatePicker, TimePicker, Select, Space, Modal, Form, Input, Row, Col, Typography,
  message, Segmented, Dropdown, Tag,
} from 'antd';
import {
  PlusOutlined, EditOutlined, CloseCircleOutlined, LoginOutlined, MoreOutlined,
  CalendarOutlined, LeftOutlined, RightOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { appointmentService } from '../../../services/appointmentService';
import { patientService } from '../../../services/patientService';
import { staffService } from '../../../services/staffService';
import { medicalService } from '../../../services/medicalService';
import CheckInModal from '../components/CheckInModal';
import { PageContainer, PageHeader, SectionCard, EmptyState, StatusTag } from '../../../components/Page/Page';
import usePermissions, { getActiveBranchId } from '../../../hooks/usePermissions';
import { APPOINTMENT_STATUS_META, VISIT_MODE_META } from '../../../constants/status';
import { DEFAULT_PAGE_SIZE } from '../../../constants/app';
import { API_DATE_FORMAT, DATE_FORMAT, getAge, formatTime, EMPTY_TEXT } from '../../../utils/format';

const { Text } = Typography;

const APPOINTMENT_SLOT_MINUTES = 30;
const DEFAULT_START_TIME = '09:00';

/** Hôm nay: khung 30 phút kế tiếp; ngày khác: giờ mở cửa mặc định. */
const suggestStartTime = (date) => {
  const now = dayjs();
  if (!date || !dayjs(date).isSame(now, 'day')) return dayjs(DEFAULT_START_TIME, 'HH:mm');
  const next = now.add(30 - (now.minute() % 30), 'minute').second(0);
  return dayjs(next.format('HH:mm'), 'HH:mm');
};
const TIME_FORMAT = 'HH:mm';
const PHONE_PATTERN = /^[0-9]{10}$/;
const EDITABLE_STATUSES = ['BOOKED', 'CONFIRMED'];
const STATUS_FILTER_ALL = 'ALL';
const MODE_FILTER_ALL = 'ALL';
const DEFAULT_VISIT_MODE = 'CLINIC';
const VISIT_MODE_OPTIONS = Object.entries(VISIT_MODE_META).map(([value, m]) => ({ value, label: m.label }));

const FILTER_MODES = [
  { value: 'day', label: 'Ngày' },
  { value: 'week', label: 'Tuần' },
  { value: 'month', label: 'Tháng' },
  { value: 'range', label: 'Khoảng' },
];

const PATIENT_REG_TAG = {
  registered: { color: 'green', label: 'Đã có tài khoản app' },
  guest: { color: 'gold', label: 'Khách vãng lai' },
  new: { color: 'blue', label: 'Bệnh nhân mới' },
};

// Cả gia đình có thể dùng chung 1 SĐT: chọn đúng người hoặc tạo hồ sơ mới cho người nhà
const NEW_FAMILY_MEMBER = '__new__';

const CANCEL_REASON_PRESETS = [
  'Bệnh nhân báo bận',
  'Bệnh nhân không liên lạc được',
  'Bác sĩ nghỉ đột xuất',
  'Đặt trùng lịch',
];

const buildDateParams = (mode, date, range) => {
  if (mode === 'week') return { startDate: date.startOf('week').format(API_DATE_FORMAT), endDate: date.endOf('week').format(API_DATE_FORMAT) };
  if (mode === 'month') return { startDate: date.startOf('month').format(API_DATE_FORMAT), endDate: date.endOf('month').format(API_DATE_FORMAT) };
  if (mode === 'range' && range?.[0] && range?.[1]) return { startDate: range[0].format(API_DATE_FORMAT), endDate: range[1].format(API_DATE_FORMAT) };
  return { date: date.format(API_DATE_FORMAT) };
};

export default function AppointmentManagementPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);

  const [filterMode, setFilterMode] = useState('day');
  const [filterDate, setFilterDate] = useState(dayjs());
  const [filterRange, setFilterRange] = useState([dayjs(), dayjs()]);
  const [filterStatus, setFilterStatus] = useState(STATUS_FILTER_ALL);
  const [filterVisitMode, setFilterVisitMode] = useState(MODE_FILTER_ALL);

  const [editorVisible, setEditorVisible] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const [checkInVisible, setCheckInVisible] = useState(false);
  const [activeCheckInAppointment, setActiveCheckInAppointment] = useState(null);

  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [services, setServices] = useState([]);
  const [specialties, setSpecialties] = useState([]);

  const [patientRegStatus, setPatientRegStatus] = useState(null);
  const [foundPatientId, setFoundPatientId] = useState(null);
  const [familyMatches, setFamilyMatches] = useState([]);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [formSpecialtyId, setFormSpecialtyId] = useState(undefined);

  const { can } = usePermissions();
  const [activeBranchId, setActiveBranchId] = useState(getActiveBranchId());

  useEffect(() => {
    const onBranchChange = () => {
      setEditorVisible(false);
      setCheckInVisible(false);
      setActiveBranchId(getActiveBranchId());
    };
    window.addEventListener('branchChanged', onBranchChange);
    return () => window.removeEventListener('branchChanged', onBranchChange);
  }, []);

  const fetchAppointments = useCallback(async () => {
    if (!activeBranchId) return;
    try {
      setLoading(true);
      const list = await appointmentService.getAppointments({
        branchId: activeBranchId,
        ...buildDateParams(filterMode, filterDate, filterRange),
      });
      setData(list);
    } catch (err) {
      console.error(err);
      message.error('Không tải được danh sách lịch hẹn');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, filterMode, filterDate, filterRange]);

  const loadMetadata = useCallback(async () => {
    try {
      const [patientList, staffList, serviceList, specialtyList] = await Promise.all([
        patientService.getPatients(),
        staffService.getStaffList({ branchId: activeBranchId, title: 'DOCTOR' }),
        medicalService.getServices(),
        medicalService.getSpecialties(),
      ]);
      setPatients(patientList);
      setDoctors(staffList.filter((s) => s.isActive));
      setServices(serviceList);
      setSpecialties(specialtyList);
    } catch (err) {
      console.error(err);
      message.error('Không tải được dữ liệu đặt lịch');
    }
  }, [activeBranchId]);

  useEffect(() => {
    if (activeBranchId) loadMetadata();
  }, [activeBranchId, loadMetadata]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const statusCounts = useMemo(() => {
    const counts = { [STATUS_FILTER_ALL]: data.length };
    data.forEach((a) => {
      counts[a.status] = (counts[a.status] || 0) + 1;
    });
    return counts;
  }, [data]);

  const visibleData = data.filter(
    (a) =>
      (filterStatus === STATUS_FILTER_ALL || a.status === filterStatus) &&
      (filterVisitMode === MODE_FILTER_ALL || (a.visitMode || DEFAULT_VISIT_MODE) === filterVisitMode),
  );

  const resetPatientLookup = () => {
    setPatientRegStatus(null);
    setFoundPatientId(null);
    setFamilyMatches([]);
  };

  const choosePatient = (patient) => {
    if (!patient) {
      setPatientRegStatus('new');
      setFoundPatientId(null);
      form.setFieldsValue({ patientFullName: '', familyMemberId: NEW_FAMILY_MEMBER });
      return;
    }
    setPatientRegStatus(patient.username ? 'registered' : 'guest');
    setFoundPatientId(patient.id);
    form.setFieldsValue({ patientFullName: patient.fullName, familyMemberId: patient.id });
  };

  const handleAdd = () => {
    setSelectedAppointment(null);
    form.resetFields();
    form.setFieldsValue({ appointmentDate: filterDate, startTime: suggestStartTime(filterDate), visitMode: DEFAULT_VISIT_MODE });
    resetPatientLookup();
    setFormSpecialtyId(undefined);
    setEditorVisible(true);
  };

  const handleEdit = (record) => {
    setSelectedAppointment(record);
    form.resetFields();
    setPatientRegStatus(record.isGuest ? 'guest' : 'registered');
    setFoundPatientId(record.patientId);
    const specId = record.specialtyId || record.service?.specialtyId || undefined;
    setFormSpecialtyId(specId);
    form.setFieldsValue({
      patientPhone: record.phone || record.patient?.phone || '',
      patientFullName: record.patient?.fullName || '',
      doctorId: record.doctorId || undefined,
      specialtyId: specId,
      serviceId: record.serviceId || undefined,
      appointmentDate: dayjs(record.appointmentDate),
      startTime: record.startTime ? dayjs(record.startTime, TIME_FORMAT) : null,
      notes: record.notes || '',
      visitMode: record.visitMode || DEFAULT_VISIT_MODE,
    });
    setEditorVisible(true);
  };

  const handleConfirmAppointment = async (record) => {
    try {
      await appointmentService.updateAppointment(record.id, { status: 'CONFIRMED' });
      message.success('Đã xác nhận lịch hẹn');
      fetchAppointments();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không xác nhận được lịch hẹn');
    }
  };

  const handleCancelAppointment = (record) => {
    setCancelReason('');
    setCancelTarget(record);
  };

  const submitCancel = async () => {
    const reason = cancelReason.trim();
    if (!reason) {
      message.warning('Nhập lý do hủy lịch');
      return;
    }
    try {
      setCancelling(true);
      await appointmentService.cancelAppointment(cancelTarget.id, reason);
      message.success('Đã hủy lịch hẹn');
      setCancelTarget(null);
      fetchAppointments();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không hủy được lịch hẹn');
    } finally {
      setCancelling(false);
    }
  };

  const handleCheckIn = (record) => {
    setActiveCheckInAppointment(record);
    setCheckInVisible(true);
  };

  const handlePhoneChange = (e) => {
    const value = e.target.value.replace(/\D/g, '');
    form.setFieldsValue({ patientPhone: value });
    if (selectedAppointment) return;
    if (value.length !== 10) {
      resetPatientLookup();
      return;
    }
    const matches = patients.filter((p) => p.phone === value);
    setFamilyMatches(matches);
    choosePatient(matches[0] || null);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const values = await form.validateFields();

      let patientId = foundPatientId;
      if (!patientId) {
        const newPatient = await patientService.createPatient({
          fullName: values.patientFullName,
          phone: values.patientPhone,
          dob: null,
          gender: 'OTHER',
        });
        patientId = newPatient.id;
        setFoundPatientId(patientId);
        setPatientRegStatus('guest');
        loadMetadata();
      }

      const start = values.startTime;
      const payload = {
        branchId: activeBranchId,
        patientId,
        doctorId: values.doctorId || undefined,
        specialtyId: values.specialtyId || undefined,
        serviceId: values.serviceId,
        appointmentDate: values.appointmentDate.format(API_DATE_FORMAT),
        startTime: start.format(TIME_FORMAT),
        endTime: start.add(APPOINTMENT_SLOT_MINUTES, 'minute').format(TIME_FORMAT),
        notes: values.notes || undefined,
        visitMode: values.visitMode || DEFAULT_VISIT_MODE,
        phone: values.patientPhone,
      };

      if (selectedAppointment) {
        await appointmentService.updateAppointment(selectedAppointment.id, payload);
        message.success('Đã cập nhật lịch hẹn');
      } else {
        await appointmentService.createAppointment(payload);
        message.success('Đã đặt lịch hẹn');
      }
      setEditorVisible(false);
      fetchAppointments();
    } catch (err) {
      if (err?.errorFields) return;
      console.error(err);
      message.error(err.response?.data?.message || 'Không lưu được lịch hẹn');
    } finally {
      setSaving(false);
    }
  };

  // Lịch hẹn chỉ đặt dịch vụ KHÁM; xét nghiệm/CĐHA do bác sĩ chỉ định trong lượt khám
  const filteredServices = services.filter(
    (s) =>
      s.isActive !== false &&
      (!s.category || s.category === 'EXAMINATION') &&
      (!formSpecialtyId || !s.specialtyId || s.specialtyId === formSpecialtyId),
  );
  const filteredDoctors = doctors.filter(
    (d) => !formSpecialtyId || d.assignments?.some((a) => a.specialtyId === formSpecialtyId),
  );

  const canCheckIn = can('canCheckIn');
  const canManage = can('canManageAppointment');
  const stepUnit = filterMode === 'week' ? 'week' : filterMode === 'month' ? 'month' : 'day';

  const columns = [
    {
      title: 'Giờ hẹn',
      key: 'time',
      width: 96,
      fixed: 'left',
      render: (r) => (
        <div style={{ lineHeight: 1.35 }}>
          <div style={{ fontWeight: 600 }}>{formatTime(r.startTime)}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {filterMode === 'day' ? `đến ${formatTime(r.endTime)}` : dayjs(r.appointmentDate).format('DD/MM')}
          </Text>
        </div>
      ),
    },
    {
      title: 'Bệnh nhân',
      key: 'patient',
      width: 240,
      render: (r) => {
        const age = getAge(r.patient?.dob);
        return (
          <div style={{ lineHeight: 1.35 }}>
            <div style={{ fontWeight: 600 }}>
              {r.patient?.fullName || EMPTY_TEXT}
              {age !== null && <Text type="secondary" style={{ fontWeight: 400 }}> · {age} tuổi</Text>}
            </div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.phone || r.patient?.phone || EMPTY_TEXT}
              {r.isGuest && ' · Vãng lai'}
            </Text>
          </div>
        );
      },
    },
    {
      title: 'Dịch vụ · Bác sĩ',
      key: 'service',
      render: (r) => (
        <div style={{ lineHeight: 1.35 }}>
          <div>
            {r.service?.name || 'Khám tổng quát'}
            {r.visitMode && r.visitMode !== DEFAULT_VISIT_MODE && VISIT_MODE_META[r.visitMode] && (
              <Tag color={VISIT_MODE_META[r.visitMode].color} style={{ marginInlineStart: 6 }}>
                {VISIT_MODE_META[r.visitMode].label}
              </Tag>
            )}
          </div>
          <Text type="secondary" style={{ fontSize: 12 }}>{r.doctor?.fullName || 'Chưa chỉ định bác sĩ'}</Text>
        </div>
      ),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'notes',
      key: 'notes',
      ellipsis: { showTitle: true },
      render: (v, r) =>
        r.status === 'CANCELLED' && (r.cancelReason || r.cancelledByPatient) ? (
          <Text type="danger" title={r.cancelReason || ''}>
            {r.cancelledByPatient ? 'BN tự hủy trên app' : 'Đã hủy'}
            {r.cancelReason ? `: ${r.cancelReason}` : ''}
          </Text>
        ) : (
          v || <Text type="secondary">{EMPTY_TEXT}</Text>
        ),
    },
    {
      title: 'Mã lịch hẹn',
      dataIndex: 'appointmentCode',
      key: 'appointmentCode',
      width: 130,
      render: (v) => <Text type="secondary">{v}</Text>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (s) => <StatusTag status={s} meta={APPOINTMENT_STATUS_META} />,
    },
    {
      title: '',
      key: 'actions',
      width: 140,
      align: 'right',
      fixed: 'right',
      render: (r) => {
        if (!EDITABLE_STATUSES.includes(r.status)) return null;
        const moreItems = canManage
          ? [
              ...(r.status === 'BOOKED'
                ? [{ key: 'confirm', icon: <CheckCircleOutlined />, label: 'Xác nhận lịch hẹn', onClick: () => handleConfirmAppointment(r) }]
                : []),
              { key: 'edit', icon: <EditOutlined />, label: 'Sửa lịch hẹn', onClick: () => handleEdit(r) },
              { type: 'divider' },
              { key: 'cancel', icon: <CloseCircleOutlined />, label: 'Hủy lịch hẹn', danger: true, onClick: () => handleCancelAppointment(r) },
            ]
          : [];
        return (
          <Space size={4}>
            {canCheckIn && (
              <Button type="primary" icon={<LoginOutlined />} onClick={() => handleCheckIn(r)}>
                Tiếp nhận
              </Button>
            )}
            {moreItems.length > 0 && (
              <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                <Button type="text" icon={<MoreOutlined />} aria-label="Thao tác khác" />
              </Dropdown>
            )}
          </Space>
        );
      },
    },
  ];

  const statusOptions = [
    { value: STATUS_FILTER_ALL, label: `Tất cả (${statusCounts[STATUS_FILTER_ALL] || 0})` },
    ...Object.entries(APPOINTMENT_STATUS_META).map(([value, meta]) => ({
      value,
      label: `${meta.label} (${statusCounts[value] || 0})`,
    })),
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={<CalendarOutlined />}
        title="Lịch hẹn khám"
        description="Theo dõi lịch hẹn theo ngày và tiếp nhận bệnh nhân khi đến phòng khám."
        extra={
          canManage && (
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              Đặt lịch hẹn
            </Button>
          )
        }
      />

      <SectionCard
        bodyPadding={false}
        title={
          <Space size={8} wrap>
            <Segmented size="small" options={FILTER_MODES} value={filterMode} onChange={setFilterMode} />
            {filterMode === 'range' ? (
              <DatePicker.RangePicker
                value={filterRange}
                onChange={(dates) => dates && setFilterRange(dates)}
                format={DATE_FORMAT}
                allowClear={false}
              />
            ) : (
              <Space.Compact>
                <Button icon={<LeftOutlined />} aria-label="Trước" onClick={() => setFilterDate((d) => d.subtract(1, stepUnit))} />
                <DatePicker
                  picker={filterMode === 'day' ? 'date' : filterMode}
                  value={filterDate}
                  onChange={(d) => d && setFilterDate(d)}
                  format={filterMode === 'week' ? '[Tuần] w, YYYY' : filterMode === 'month' ? 'MM/YYYY' : DATE_FORMAT}
                  allowClear={false}
                  style={{ width: 130 }}
                />
                <Button icon={<RightOutlined />} aria-label="Sau" onClick={() => setFilterDate((d) => d.add(1, stepUnit))} />
              </Space.Compact>
            )}
            {filterMode === 'day' && !filterDate.isSame(dayjs(), 'day') && (
              <Button type="link" onClick={() => setFilterDate(dayjs())}>
                Hôm nay
              </Button>
            )}
          </Space>
        }
        extra={
          <Space wrap>
            <Select
              size="small"
              style={{ minWidth: 170 }}
              value={filterVisitMode}
              onChange={setFilterVisitMode}
              options={[{ value: MODE_FILTER_ALL, label: 'Mọi hình thức khám' }, ...VISIT_MODE_OPTIONS]}
            />
            <Segmented size="small" options={statusOptions} value={filterStatus} onChange={setFilterStatus} />
          </Space>
        }
      >
        <Table
          dataSource={visibleData}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1000 }}
          locale={{
            emptyText: (
              <EmptyState
                description="Không có lịch hẹn trong khoảng thời gian này"
                action={canManage && <Button icon={<PlusOutlined />} onClick={handleAdd}>Đặt lịch hẹn</Button>}
              />
            ),
          }}
          pagination={{
            pageSize: DEFAULT_PAGE_SIZE,
            showSizeChanger: false,
            hideOnSinglePage: true,
            showTotal: (total) => `${total} lịch hẹn`,
            style: { padding: '0 12px' },
          }}
        />
      </SectionCard>

      <Modal
        title={selectedAppointment ? `Sửa lịch hẹn ${selectedAppointment.appointmentCode}` : 'Đặt lịch hẹn khám'}
        open={editorVisible}
        onCancel={() => setEditorVisible(false)}
        onOk={handleSave}
        confirmLoading={saving}
        width={640}
        okText={selectedAppointment ? 'Lưu thay đổi' : 'Đặt lịch'}
        cancelText="Đóng"
        forceRender
      >
        <Form form={form} layout="vertical">
          <Row gutter={8}>
            <Col xs={24} sm={10}>
              <Form.Item
                name="patientPhone"
                label={
                  <Space size={6}>
                    Số điện thoại
                    {patientRegStatus && (
                      <Tag variant="filled" color={PATIENT_REG_TAG[patientRegStatus].color} style={{ marginInlineEnd: 0 }}>
                        {PATIENT_REG_TAG[patientRegStatus].label}
                      </Tag>
                    )}
                  </Space>
                }
                extra="Nhập đủ 10 số để tự tìm hồ sơ cũ"
                rules={[
                  { required: true, message: 'Nhập số điện thoại' },
                  { pattern: PHONE_PATTERN, message: 'Gồm 10 chữ số' },
                ]}
              >
                <Input placeholder="09xxxxxxxx" onChange={handlePhoneChange} maxLength={10} autoFocus />
              </Form.Item>
            </Col>
            <Col xs={24} sm={14}>
              <Form.Item name="patientFullName" label="Họ và tên bệnh nhân" rules={[{ required: true, message: 'Nhập họ tên' }]}>
                <Input placeholder="Họ và tên" disabled={patientRegStatus === 'registered' || patientRegStatus === 'guest'} />
              </Form.Item>
            </Col>
          </Row>

          {!selectedAppointment && familyMatches.length > 0 && (
            <Form.Item
              name="familyMemberId"
              label={`SĐT này có ${familyMatches.length} hồ sơ — đặt lịch cho ai?`}
              extra="Cả gia đình có thể dùng chung một số điện thoại"
            >
              <Select
                options={[
                  ...familyMatches.map((p) => ({
                    value: p.id,
                    label: `${p.fullName}${p.dob ? ` · ${dayjs(p.dob).format(DATE_FORMAT)}` : ''} · ${p.patientCode}`,
                  })),
                  { value: NEW_FAMILY_MEMBER, label: '+ Người nhà khác (tạo hồ sơ mới)' },
                ]}
                onChange={(val) => choosePatient(familyMatches.find((p) => p.id === val) || null)}
              />
            </Form.Item>
          )}

          <Row gutter={8}>
            <Col xs={24} sm={10}>
              <Form.Item name="specialtyId" label="Chuyên khoa">
                <Select
                  placeholder="Tất cả chuyên khoa"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={specialties.map((s) => ({ value: s.id, label: s.name }))}
                  onChange={(val) => {
                    setFormSpecialtyId(val);
                    form.setFieldsValue({ serviceId: undefined, doctorId: undefined });
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={14}>
              <Form.Item name="serviceId" label="Dịch vụ khám" rules={[{ required: true, message: 'Chọn dịch vụ khám' }]}>
                <Select
                  placeholder="Chọn dịch vụ"
                  showSearch
                  optionFilterProp="label"
                  options={filteredServices.map((s) => ({ value: s.id, label: s.name }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={8}>
            <Col xs={24} sm={10}>
              <Form.Item name="doctorId" label="Bác sĩ (không bắt buộc)">
                <Select
                  placeholder="Để trống: phân bác sĩ khi tiếp nhận"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={filteredDoctors.map((d) => ({
                    value: d.id,
                    label: d.nickname ? `${d.fullName} (${d.nickname})` : d.fullName,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={12} sm={7}>
              <Form.Item name="appointmentDate" label="Ngày hẹn" rules={[{ required: true, message: 'Chọn ngày hẹn' }]}>
                <DatePicker
                  style={{ width: '100%' }}
                  format={DATE_FORMAT}
                  disabledDate={(d) => d && d.isBefore(dayjs(), 'day')}
                />
              </Form.Item>
            </Col>
            <Col xs={12} sm={7}>
              <Form.Item
                name="startTime"
                label={`Giờ hẹn (${APPOINTMENT_SLOT_MINUTES} phút)`}
                rules={[{ required: true, message: 'Chọn giờ hẹn' }]}
              >
                <TimePicker style={{ width: '100%' }} format={TIME_FORMAT} minuteStep={15} needConfirm={false} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="visitMode" label="Hình thức khám">
            <Segmented block options={VISIT_MODE_OPTIONS} />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea placeholder="Triệu chứng hoặc yêu cầu đặc biệt của bệnh nhân" autoSize={{ minRows: 2, maxRows: 4 }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={cancelTarget ? `Hủy lịch hẹn ${cancelTarget.appointmentCode}` : ''}
        open={!!cancelTarget}
        onCancel={() => setCancelTarget(null)}
        onOk={submitCancel}
        confirmLoading={cancelling}
        okText="Hủy lịch hẹn"
        okButtonProps={{ danger: true, disabled: !cancelReason.trim() }}
        cancelText="Giữ lại"
        destroyOnHidden
      >
        {cancelTarget && (
          <Space direction="vertical" size={10} style={{ width: '100%' }}>
            <Text>
              {cancelTarget.patient?.fullName || 'Bệnh nhân'} · {formatTime(cancelTarget.startTime)} ngày{' '}
              {dayjs(cancelTarget.appointmentDate).format(DATE_FORMAT)}
            </Text>
            <Space size={[6, 6]} wrap>
              {CANCEL_REASON_PRESETS.map((r) => (
                <Tag.CheckableTag key={r} checked={cancelReason === r} onChange={() => setCancelReason(r)}>
                  {r}
                </Tag.CheckableTag>
              ))}
            </Space>
            <Input.TextArea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Lý do hủy (bắt buộc)"
              maxLength={500}
              autoSize={{ minRows: 2, maxRows: 4 }}
              aria-label="Lý do hủy lịch hẹn"
            />
          </Space>
        )}
      </Modal>

      <CheckInModal
        visible={checkInVisible}
        onCancel={() => setCheckInVisible(false)}
        onSuccess={() => fetchAppointments()}
        appointment={activeCheckInAppointment}
        branchId={activeBranchId}
      />
    </PageContainer>
  );
}
