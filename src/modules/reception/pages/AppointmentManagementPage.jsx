import React, { useEffect, useState } from 'react';
import { Table, Button, Card, DatePicker, Select, Tag, Space, Modal, Form, Input, Row, Col, Typography, message, Tooltip } from 'antd';
import { PlusOutlined, EditOutlined, MedicineBoxOutlined, CloseCircleOutlined, UserOutlined } from '@ant-design/icons';
import { appointmentService } from '../../../services/appointmentService';
import { patientService } from '../../../services/patientService';
import { roomService } from '../../../services/roomService';
import { staffService } from '../../../services/staffService';
import { medicalService } from '../../../services/medicalService';
import { authAdminService } from '../../../services/authAdminService';
import CheckInModal from '../components/CheckInModal';
import dayjs from 'dayjs';
import './AppointmentManagement.css';

const { Title, Paragraph } = Typography;
const { Option } = Select;

const STATUS_MAP = {
  BOOKED: { color: 'blue', label: 'Chờ xác nhận (Booked)' },
  CONFIRMED: { color: 'orange', label: 'Đã xác nhận (Confirmed)' },
  CHECKED_IN: { color: 'green', label: 'Đã đón tiếp (Checked-in)' },
  CANCELLED: { color: 'red', label: 'Đã hủy lịch (Cancelled)' },
};

export default function AppointmentManagementPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  
  // Date filter mode & values
  const [filterMode, setFilterMode] = useState('day'); // 'day' | 'week' | 'month' | 'range'
  const [filterDate, setFilterDate] = useState(dayjs());
  const [filterRange, setFilterRange] = useState([dayjs(), dayjs()]);
  const [filterStatus, setFilterStatus] = useState(undefined);

  // Modal form states
  const [editorVisible, setEditorVisible] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  // Reception check-in modal
  const [checkInVisible, setCheckInVisible] = useState(false);
  const [activeCheckInAppointment, setActiveCheckInAppointment] = useState(null);

  // Metadata arrays
  const [patients, setPatients] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [services, setServices] = useState([]);
  const [specialties, setSpecialties] = useState([]);

  // Form selections for dynamic filtering
  const [patientRegStatus, setPatientRegStatus] = useState(null); // 'registered' | 'guest' | 'new' | null
  const [foundPatientId, setFoundPatientId] = useState(null);
  const [formSpecialtyId, setFormSpecialtyId] = useState(undefined);

  const [currentUser, setCurrentUser] = useState(null);
  const activeBranchId = localStorage.getItem('activeBranchId');

  // Load static configurations once or on branch change
  useEffect(() => {
    fetchUser();
  }, []);

  useEffect(() => {
    if (activeBranchId) {
      loadMetadata();
    }
  }, [activeBranchId]);

  // Reload appointments when date query parameters or status change
  useEffect(() => {
    if (activeBranchId) {
      fetchAppointments();
    }
  }, [filterDate, filterRange, filterMode, filterStatus, activeBranchId]);

  const fetchUser = async () => {
    try {
      const user = await authAdminService.getCurrentUser();
      setCurrentUser(user);
    } catch (err) {
      console.error(err);
    }
  };

  const hasBranchPermission = (permissionField) => {
    if (!currentUser) return false;
    if (currentUser.roleName === 'SUPER_ADMIN' || currentUser.username === 'admin' || currentUser.email === 'admin@hisdaocare.com') return true;
    if (!activeBranchId) return false;
    const branchPerm = currentUser.scopedPermissions?.find(p => p.branchId === activeBranchId);
    return branchPerm ? !!branchPerm[permissionField] : false;
  };

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const params = {
        branchId: activeBranchId,
      };
      if (filterStatus) {
        params.status = filterStatus;
      }

      // Format date ranges based on filtering mode
      if (filterMode === 'day') {
        params.date = filterDate.format('YYYY-MM-DD');
      } else if (filterMode === 'week') {
        params.startDate = filterDate.startOf('week').format('YYYY-MM-DD');
        params.endDate = filterDate.endOf('week').format('YYYY-MM-DD');
      } else if (filterMode === 'month') {
        params.startDate = filterDate.startOf('month').format('YYYY-MM-DD');
        params.endDate = filterDate.endOf('month').format('YYYY-MM-DD');
      } else if (filterMode === 'range') {
        if (filterRange && filterRange[0] && filterRange[1]) {
          params.startDate = filterRange[0].format('YYYY-MM-DD');
          params.endDate = filterRange[1].format('YYYY-MM-DD');
        } else {
          params.date = dayjs().format('YYYY-MM-DD');
        }
      }

      const list = await appointmentService.getAppointments(params);
      setData(list);
    } catch (err) {
      console.error(err);
      message.error('Không thể tải danh sách lịch hẹn');
    } finally {
      setLoading(false);
    }
  };

  const loadMetadata = async () => {
    try {
      const [patientList, roomList, staffList, serviceList, specialtyList] = await Promise.all([
        patientService.getPatients(),
        roomService.getRooms(activeBranchId),
        staffService.getStaffList({ branchId: activeBranchId, title: 'DOCTOR' }),
        medicalService.getServices(),
        medicalService.getSpecialties(),
      ]);

      setPatients(patientList);
      setRooms(roomList.filter((r) => r.type === 'CLINIC' && r.isActive));
      setDoctors(staffList.filter((s) => s.isActive));
      setServices(serviceList);
      setSpecialties(specialtyList);
    } catch (err) {
      console.error(err);
      message.error('Không thể tải dữ liệu cấu hình đặt lịch');
    }
  };

  const handleAdd = () => {
    setSelectedAppointment(null);
    form.resetFields();
    form.setFieldsValue({
      appointmentDate: dayjs(),
      startTime: '09:00',
    });
    setPatientRegStatus(null);
    setFoundPatientId(null);
    setFormSpecialtyId(undefined);
    setEditorVisible(true);
  };

  const handleEdit = (record) => {
    if (record.status !== 'BOOKED' && record.status !== 'CONFIRMED') {
      message.error('Chỉ được chỉnh sửa lịch hẹn ở trạng thái Chờ xác nhận hoặc Đã xác nhận');
      return;
    }

    setSelectedAppointment(record);
    form.resetFields();

    const phoneVal = record.phone || record.patient?.phone || '';
    const isGuest = record.isGuest;
    setPatientRegStatus(isGuest ? 'guest' : 'registered');
    setFoundPatientId(record.patientId);

    const specId = record.service?.specialtyId || undefined;
    setFormSpecialtyId(specId);

    form.setFieldsValue({
      patientPhone: phoneVal,
      patientFullName: record.patient?.fullName || '',
      doctorId: record.doctorId || undefined,
      specialtyId: specId,
      serviceId: record.serviceId || undefined,
      appointmentDate: dayjs(record.appointmentDate),
      startTime: record.startTime,
      notes: record.notes || '',
    });
    setEditorVisible(true);
  };

  const handleCancelAppointment = async (record) => {
    try {
      if (record.status === 'CHECKED_IN') {
        message.error('Không thể hủy lịch hẹn đã được tiếp đón');
        return;
      }
      Modal.confirm({
        title: 'Hủy lịch hẹn',
        content: `Bạn có chắc chắn muốn hủy lịch hẹn mã ${record.appointmentCode} không?`,
        okText: 'Đồng ý hủy',
        okType: 'danger',
        cancelText: 'Bỏ qua',
        onOk: async () => {
          await appointmentService.updateAppointment(record.id, {
            status: 'CANCELLED',
          });
          message.success('Đã hủy lịch hẹn thành công');
          fetchAppointments();
        },
      });
    } catch (err) {
      console.error(err);
      message.error('Không thể hủy lịch hẹn');
    }
  };

  const handleCheckIn = (record) => {
    setActiveCheckInAppointment(record);
    setCheckInVisible(true);
  };

  const handlePhoneChange = async (e) => {
    const value = e.target.value.replace(/\D/g, '');
    form.setFieldsValue({ patientPhone: value });

    if (value.length === 10) {
      const existing = patients.find((p) => p.phone === value);
      if (existing) {
        setPatientRegStatus(existing.username ? 'registered' : 'guest');
        setFoundPatientId(existing.id);
        form.setFieldsValue({ patientFullName: existing.fullName });
      } else {
        setPatientRegStatus('new');
        setFoundPatientId(null);
      }
    } else {
      setPatientRegStatus(null);
      setFoundPatientId(null);
    }
  };

  const calculateEndTime = (startTime) => {
    if (!startTime) return '09:30';
    const [hours, minutes] = startTime.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) return '09:30';
    let endMinutes = minutes + 30;
    let endHours = hours;
    if (endMinutes >= 60) {
      endMinutes -= 60;
      endHours += 1;
    }
    if (endHours >= 24) {
      endHours -= 24;
    }
    const pad = (num) => String(num).padStart(2, '0');
    return `${pad(endHours)}:${pad(endMinutes)}`;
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
        await loadMetadata();
      }

      const calculatedEndTime = calculateEndTime(values.startTime);

      const payload = {
        branchId: activeBranchId,
        patientId,
        doctorId: values.doctorId || undefined,
        serviceId: values.serviceId,
        appointmentDate: values.appointmentDate.format('YYYY-MM-DD'),
        startTime: values.startTime,
        endTime: calculatedEndTime,
        notes: values.notes || undefined,
        phone: values.patientPhone,
      };

      if (selectedAppointment) {
        await appointmentService.updateAppointment(selectedAppointment.id, payload);
        message.success('Cập nhật lịch hẹn khám thành công');
      } else {
        await appointmentService.createAppointment(payload);
        message.success('Đặt lịch hẹn khám thành công');
      }

      setEditorVisible(false);
      fetchAppointments();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không thể lưu lịch hẹn khám');
    } finally {
      setSaving(false);
    }
  };

  // Filter services dynamically by selected specialty in the form
  const filteredServices = services.filter(
    (s) => !formSpecialtyId || s.specialtyId === formSpecialtyId
  );

  // Filter doctors dynamically by selected specialty in the form
  const filteredDoctors = doctors.filter(
    (d) => !formSpecialtyId || d.assignments?.some(a => a.specialtyId === formSpecialtyId)
  );

  const columns = [
    {
      title: 'Giờ hẹn',
      key: 'time',
      render: (record) => `${record.startTime} - ${record.endTime}`,
    },
    {
      title: 'Mã lịch hẹn',
      dataIndex: 'appointmentCode',
      key: 'appointmentCode',
      render: (code) => <Tag color="cyan" className="status-tag-custom">{code}</Tag>,
    },
    {
      title: 'Bệnh nhân',
      dataIndex: ['patient', 'fullName'],
      key: 'patientName',
      render: (text, record) => {
        const fullName = text || record.patient?.fullName || 'N/A';
        const phone = record.phone || record.patient?.phone || 'N/A';
        const dob = record.patient?.dob;
        let ageText = '';
        if (dob && dob !== '1900-01-01') {
          const birthYear = new Date(dob).getFullYear();
          const currentYear = new Date().getFullYear();
          const age = currentYear - birthYear;
          ageText = ` (${age} tuổi)`;
        }
        const isGuest = record.isGuest;
        return (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600, textTransform: 'uppercase' }}>
                {fullName}{ageText}
              </span>
              <Tag color={isGuest ? 'warning' : 'success'} className="status-tag-custom" style={{ margin: 0 }}>
                {isGuest ? 'Chưa đăng nhập' : 'Đã đăng ký'}
              </Tag>
            </div>
            <small style={{ color: '#8c8c8c' }}>SĐT: {phone}</small>
          </div>
        );
      },
    },
    {
      title: 'Dịch vụ khám',
      dataIndex: ['service', 'name'],
      key: 'serviceName',
      render: (text) => text || <span style={{ color: '#bfbfbf' }}>Khám tổng quát</span>,
    },
    {
      title: 'Bác sĩ chỉ định',
      dataIndex: ['doctor', 'fullName'],
      key: 'doctorName',
      render: (text) => text || <span style={{ color: '#bfbfbf' }}>Chờ tiếp nhận</span>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const map = STATUS_MAP[status] || { color: 'default', label: status };
        return <Tag color={map.color} className="status-tag-custom">{map.label}</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (record) => {
        const isEditable = record.status === 'BOOKED' || record.status === 'CONFIRMED';
        return (
          <Space size="small">
            {isEditable && (
              <>
                {hasBranchPermission('canCheckIn') && (
                  <Tooltip title="Đón tiếp bệnh nhân">
                    <Button
                      type="primary"
                      icon={<MedicineBoxOutlined />}
                      onClick={() => handleCheckIn(record)}
                      size="small"
                      style={{ backgroundColor: '#059669', borderColor: '#059669', display: 'inline-flex', alignItems: 'center' }}
                    >
                      Tiếp nhận
                    </Button>
                  </Tooltip>
                )}
                {hasBranchPermission('canManageAppointment') && (
                  <>
                    <Tooltip title="Chỉnh sửa lịch hẹn">
                      <Button
                        type="text"
                        icon={<EditOutlined />}
                        onClick={() => handleEdit(record)}
                        size="small"
                      />
                    </Tooltip>
                    <Tooltip title="Hủy cuộc hẹn">
                      <Button
                        type="text"
                        danger
                        icon={<CloseCircleOutlined />}
                        onClick={() => handleCancelAppointment(record)}
                        size="small"
                      />
                    </Tooltip>
                  </>
                )}
              </>
            )}
            {!isEditable && <span style={{ fontSize: '11px', color: '#8c8c8c' }}>Không thể chỉnh sửa</span>}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="appointment-page-container">
      <div className="appointment-page-header">
        <div>
          <Title level={4} className="appointment-page-title">Quản lý Lịch hẹn Khám</Title>
          <Paragraph className="appointment-page-subtitle">
            Đặt lịch hẹn khám trước cho khách hàng, theo dõi danh sách lịch hẹn trong ngày và thực hiện tiếp đón.
          </Paragraph>
        </div>
        {hasBranchPermission('canManageAppointment') && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAdd}
            size="small"
            className="btn-brand-primary"
          >
            Đặt lịch hẹn
          </Button>
        )}
      </div>

      <Card size="small" className="appointment-main-card">
        <div className="filter-bar">
          <span className="filter-label">Xem theo:</span>
          <Select
            value={filterMode}
            onChange={(mode) => setFilterMode(mode)}
            size="small"
            style={{ width: 120 }}
          >
            <Option value="day">Ngày</Option>
            <Option value="week">Tuần</Option>
            <Option value="month">Tháng</Option>
            <Option value="range">Khoảng ngày</Option>
          </Select>

          <span className="filter-label">Chọn thời gian:</span>
          {filterMode === 'day' && (
            <DatePicker
              value={filterDate}
              onChange={(date) => date && setFilterDate(date)}
              format="DD/MM/YYYY"
              size="small"
              allowClear={false}
            />
          )}
          {filterMode === 'week' && (
            <DatePicker
              picker="week"
              value={filterDate}
              onChange={(date) => date && setFilterDate(date)}
              format="[Tuần] w - YYYY"
              size="small"
              allowClear={false}
            />
          )}
          {filterMode === 'month' && (
            <DatePicker
              picker="month"
              value={filterDate}
              onChange={(date) => date && setFilterDate(date)}
              format="MM/YYYY"
              size="small"
              allowClear={false}
            />
          )}
          {filterMode === 'range' && (
            <DatePicker.RangePicker
              value={filterRange}
              onChange={(dates) => dates && setFilterRange(dates)}
              format="DD/MM/YYYY"
              size="small"
              allowClear={false}
            />
          )}

          <span className="filter-label" style={{ marginLeft: 'auto' }}>Trạng thái:</span>
          <Select
            placeholder="Tất cả trạng thái"
            style={{ width: 180 }}
            allowClear
            value={filterStatus}
            onChange={setFilterStatus}
            size="small"
          >
            <Option value="BOOKED">Chờ xác nhận (Booked)</Option>
            <Option value="CONFIRMED">Đã xác nhận (Confirmed)</Option>
            <Option value="CHECKED_IN">Đã đón tiếp (Checked-in)</Option>
            <Option value="CANCELLED">Đã hủy lịch (Cancelled)</Option>
          </Select>
        </div>

        <Table
          dataSource={data}
          columns={columns}
          rowKey="id"
          loading={loading}
          size="small"
          pagination={{ pageSize: 10, size: 'small' }}
        />
      </Card>

      {/* Appointment Form Modal */}
      <Modal
        title={selectedAppointment ? 'Chỉnh sửa lịch hẹn khám' : 'Đặt lịch hẹn khám mới'}
        open={editorVisible}
        onCancel={() => setEditorVisible(false)}
        onOk={handleSave}
        confirmLoading={saving}
        width={680}
        okText="Lưu lịch hẹn"
        cancelText="Đóng"
        size="small"
        className="appointment-form-modal"
      >
        <Form form={form} layout="vertical" size="small">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="patientPhone"
                label={
                  <Space>
                    <span>Số điện thoại</span>
                    {patientRegStatus === 'registered' && <Tag color="success" className="status-tag-custom">Đã đăng ký tài khoản</Tag>}
                    {patientRegStatus === 'guest' && <Tag color="warning" className="status-tag-custom">Chưa đăng ký (Vãng lai)</Tag>}
                    {patientRegStatus === 'new' && <Tag color="processing" className="status-tag-custom">Bệnh nhân mới</Tag>}
                  </Space>
                }
                rules={[
                  { required: true, message: 'Vui lòng nhập số điện thoại' },
                  { pattern: /^[0-9]{10}$/, message: 'SĐT phải có 10 chữ số' }
                ]}
              >
                <Input placeholder="Ví dụ: 0912345678" onChange={handlePhoneChange} maxLength={10} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="patientFullName"
                label="Họ và tên bệnh nhân"
                rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}
              >
                <Input 
                  placeholder="Nhập họ và tên bệnh nhân..." 
                  disabled={patientRegStatus === 'registered' || patientRegStatus === 'guest'} 
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="specialtyId"
                label="Chuyên khoa khám"
              >
                <Select 
                  placeholder="Tất cả chuyên khoa" 
                  allowClear
                  onChange={(val) => {
                    setFormSpecialtyId(val);
                    form.setFieldsValue({ serviceId: undefined });
                  }}
                >
                  {specialties.map((s) => (
                    <Option key={s.id} value={s.id}>{s.name}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="serviceId"
                label="Dịch vụ quan tâm"
                rules={[{ required: true, message: 'Vui lòng chọn dịch vụ khám' }]}
              >
                <Select placeholder="Chọn dịch vụ khám">
                  {filteredServices.map((s) => (
                    <Option key={s.id} value={s.id}>{s.name}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="doctorId"
            label="Bác sĩ khám chỉ định"
          >
            <Select placeholder="Bác sĩ điều trị (Không bắt buộc)" allowClear>
              {filteredDoctors.map((d) => (
                <Option key={d.id} value={d.id}>{d.fullName} ({d.nickname || 'Không có biệt danh'})</Option>
              ))}
            </Select>
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="appointmentDate"
                label="Ngày hẹn"
                rules={[{ required: true, message: 'Vui lòng chọn ngày hẹn' }]}
              >
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="startTime"
                label="Giờ bắt đầu"
                rules={[
                  { required: true, message: 'Nhập giờ bắt đầu' },
                  { pattern: /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, message: 'Định dạng HH:MM' }
                ]}
              >
                <Input placeholder="09:00" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="notes" label="Ghi chú lịch hẹn">
            <Input.TextArea placeholder="Mô tả triệu chứng bệnh nhân hoặc yêu cầu đặc biệt..." rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Check In Modal */}
      <CheckInModal
        visible={checkInVisible}
        onCancel={() => setCheckInVisible(false)}
        onSuccess={() => fetchAppointments()}
        appointment={activeCheckInAppointment}
        branchId={activeBranchId}
      />
    </div>
  );
}
