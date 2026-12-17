import { useEffect, useState } from 'react';
import { Button, Space, Modal, Form, Select, Input, InputNumber, Typography, message, Tooltip, Progress, Row, Col, Segmented, Alert } from 'antd';
import {
  SyncOutlined, ArrowRightOutlined, HeartOutlined, CheckCircleOutlined, ProfileOutlined,
  ApartmentOutlined, PlusOutlined, UpOutlined,
} from '@ant-design/icons';
import { visitService } from '../../../services/visitService';
import { roomService } from '../../../services/roomService';
import { staffService } from '../../../services/staffService';
import { billingService } from '../../../services/billingService';
import { attendanceService } from '../../../services/attendanceService';
import { medicalService } from '../../../services/medicalService';
import { appointmentService } from '../../../services/appointmentService';
import dayjs from 'dayjs';
import { PageContainer, PageHeader, StatusTag } from '../../../components/Page/Page';
import usePermissions, { getActiveBranchId } from '../../../hooks/usePermissions';
import { PRIORITY_META, ORDER_ITEM_STATUS_META, VISIT_STATUS_META, compareVisitQueue } from '../../../constants/status';
import { formatDate, formatCurrency, GENDER_LABEL, EMPTY_TEXT, getAge, API_DATE_FORMAT, withDoctorTitle } from '../../../utils/format';
import './QueueDashboard.css';

const { Text } = Typography;

const QUEUE_REFRESH_MS = 10000;

/** 5 cột của bảng điều phối, theo đúng thứ tự luồng khám. */
const QUEUE_STAGES = [
  { key: 'ADMITTED', title: 'Tiếp đón & sinh hiệu', color: '#8c8c8c' },
  { key: 'CLINICAL', title: 'Khám lâm sàng', color: '#1677ff' },
  { key: 'PAYMENT', title: 'Chờ thanh toán', color: '#fa8c16' },
  { key: 'SERVICES', title: 'Thực hiện CLS', color: '#722ed1' },
  { key: 'CONCLUSION', title: 'Kết quả & kết luận', color: '#52c41a' },
];

/** Lựa chọn trạng thái khi điều phối; quy đổi sang trạng thái backend theo loại phòng. */
const TRANSFER_STATES = [
  { value: 'WAITING', label: 'Chờ vào phòng' },
  { value: 'CONCLUSION', label: 'Chờ kết luận' },
];

const PAID_META = {
  true: { label: 'Đã thu', color: 'green' },
  false: { label: 'Chưa thu', color: 'orange' },
};

export default function QueueDashboardPage() {
  const [loading, setLoading] = useState(false);
  const [visits, setVisits] = useState([]);

  // Modals
  const [transferVisible, setTransferVisible] = useState(false);
  const [vitalsVisible, setVitalsVisible] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [expandedVisitId, setExpandedVisitId] = useState(null);

  // Metadata
  const [rooms, setRooms] = useState([]);
  const [, setDoctors] = useState([]);
  const [roomDoctors, setRoomDoctors] = useState([]);
  const [loadingRoomDoctors, setLoadingRoomDoctors] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState(undefined);

  const [formTransfer] = Form.useForm();
  const [formVitals] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const [specialties, setSpecialties] = useState([]);
  const [allServices, setAllServices] = useState([]);
  const [filteredServices, setFilteredServices] = useState([]);
  const [quickSpecialtyId, setQuickSpecialtyId] = useState(undefined);
  const [quickServiceId, setQuickServiceId] = useState(undefined);
  const [showAddServiceForm, setShowAddServiceForm] = useState(false);
  const [addingService, setAddingService] = useState(false);

  const [lastUpdated, setLastUpdated] = useState(null);
  const { can } = usePermissions();
  const [activeBranchId, setActiveBranchId] = useState(getActiveBranchId());

  useEffect(() => {
    const onBranchChange = () => {
      setSelectedVisit(null);
      setTransferVisible(false);
      setVitalsVisible(false);
      setActiveBranchId(getActiveBranchId());
    };
    window.addEventListener('branchChanged', onBranchChange);
    return () => window.removeEventListener('branchChanged', onBranchChange);
  }, []);

  useEffect(() => {
    fetchVisits();
    loadMetadata();

    // Tự làm mới hàng đợi định kỳ
    const interval = setInterval(() => {
      fetchVisits();
    }, QUEUE_REFRESH_MS);

    return () => clearInterval(interval);
  }, [activeBranchId]);

  const fetchVisits = async () => {
    if (!activeBranchId) return;
    try {
      setLoading(true);
      const today = dayjs().format(API_DATE_FORMAT);
      // API lượt khám đã kèm sẵn đơn dịch vụ (order.items + service) → không cần tải toàn bộ /orders
      const visitList = await visitService.getVisits({ branchId: activeBranchId, date: today });

      setVisits([...visitList].sort(compareVisitQueue));
      setLastUpdated(dayjs());
    } catch (err) {
      console.error(err);
      message.error('Không thể tải dữ liệu hàng đợi');
    } finally {
      setLoading(false);
    }
  };

  const loadMetadata = async () => {
    if (!activeBranchId) return;
    try {
      const [roomList, staffList, specialtyList, serviceList] = await Promise.all([
        roomService.getRooms(activeBranchId),
        staffService.getStaffList({ branchId: activeBranchId, title: 'DOCTOR' }),
        medicalService.getSpecialties(),
        medicalService.getServices({ isActive: true }),
      ]);
      setRooms(roomList.filter((r) => r.isActive));
      setDoctors(staffList.filter((s) => s.isActive));
      setSpecialties(specialtyList);
      setAllServices(serviceList);
    } catch (err) {
      console.error(err);
    }
  };

  const getActivePriceObjectAtDate = (prices = [], date = new Date()) => {
    if (!prices || prices.length === 0) return null;
    const target = dayjs(date);
    const sorted = [...prices]
      .filter((p) => dayjs(p.effectiveDate).isBefore(target) || dayjs(p.effectiveDate).isSame(target, 'day'))
      .sort((a, b) => dayjs(b.effectiveDate).diff(dayjs(a.effectiveDate)));
    return sorted[0] || null;
  };

  const handleQuickSpecialtyChange = (val) => {
    setQuickSpecialtyId(val);
    setQuickServiceId(undefined);
    setFilteredServices(
      allServices.filter((s) => s.isActive && (!val || s.specialtyId === val)),
    );
  };

  const handleQuickAddService = async () => {
    if (!selectedVisit?.order) {
      message.error("Lượt khám chưa có phiếu chỉ định");
      return;
    }
    if (!quickServiceId) {
      message.error("Chọn dịch vụ cần thêm");
      return;
    }

    try {
      setAddingService(true);
      const svc = allServices.find(s => s.id === quickServiceId);
      const activePriceObj = getActivePriceObjectAtDate(svc?.prices, new Date());
      const amount = activePriceObj ? Number(activePriceObj.amount) : 0;

      const updatedOrder = await billingService.addOrderItem(selectedVisit.order.id, {
        serviceId: quickServiceId,
        quantity: 1,
        price: amount,
      });

      // Update selectedVisit order items locally
      const updatedVisit = {
        ...selectedVisit,
        order: updatedOrder
      };
      setSelectedVisit(updatedVisit);

      // Update visits list state so it stays updated
      setVisits(prev => prev.map(v => v.id === selectedVisit.id ? updatedVisit : v));

      message.success("Đã thêm chỉ định");
      setShowAddServiceForm(false);
      setQuickServiceId(undefined);
      setQuickSpecialtyId(undefined);
    } catch (err) {
      console.error(err);
      message.error("Không thể thêm chỉ định dịch vụ");
    } finally {
      setAddingService(false);
    }
  };

  const fetchDoctorsForRoom = async (roomId) => {
    if (!roomId) {
      setRoomDoctors([]);
      return;
    }
    try {
      setLoadingRoomDoctors(true);
      const today = dayjs().format(API_DATE_FORMAT);
      // 1. Fetch doctors assigned to this room
      const roomStaffList = await staffService.getDoctorsByRoom(activeBranchId, roomId);

      // 2. Fetch today's attendance for each assigned doctor in parallel and filter
      const checkedInDoctors = [];
      await Promise.all(
        roomStaffList.map(async (doc) => {
          try {
            const statusList = await attendanceService.getTodayStatus(doc.id, today);
            const isDocCheckedIn = statusList.some(
              (a) => a.status === 'CHECKED_IN' && !a.checkOutTime && a.isAcceptingPatients !== false
            );
            if (isDocCheckedIn) {
              checkedInDoctors.push(doc);
            }
          } catch (err) {
            console.warn(`Lỗi khi lấy trạng thái trực của bác sĩ ${doc.fullName}:`, err);
          }
        })
      );
      setRoomDoctors(checkedInDoctors);
      // Bác sĩ đang gán (theo lịch hẹn/lượt trước) không trực ở phòng này → bỏ chọn, tránh ô hiện mã UUID
      const currentDoctorId = formTransfer.getFieldValue('doctorId');
      if (currentDoctorId && !checkedInDoctors.some((d) => d.id === currentDoctorId)) {
        formTransfer.setFieldsValue({ doctorId: undefined });
      }
      // Chỉ có 1 bác sĩ đang trực ở phòng đến → chọn sẵn
      if (checkedInDoctors.length === 1 && !formTransfer.getFieldValue('doctorId')) {
        formTransfer.setFieldsValue({ doctorId: checkedInDoctors[0].id });
      }
    } catch (err) {
      console.error(err);
      message.error('Không thể tải trạng thái điểm danh bác sĩ tại phòng này');
    } finally {
      setLoadingRoomDoctors(false);
    }
  };

  const handleOpenTransfer = async (visit) => {
    setSelectedVisit(visit);
    formTransfer.resetFields();

    const initialRoomId = visit.currentRoomId || undefined;
    setSelectedRoomId(initialRoomId);

    formTransfer.setFieldsValue({
      roomId: initialRoomId,
      doctorId: visit.currentDoctorId || undefined,
      status: 'WAITING',
    });

    if (initialRoomId) {
      fetchDoctorsForRoom(initialRoomId);
    } else {
      setRoomDoctors([]);
    }

    setTransferVisible(true);

    // Lượt khám đến từ lịch hẹn: gợi ý đúng bác sĩ BN đã đặt và phòng bác sĩ đó trực tại chi nhánh
    if (!initialRoomId && visit.appointmentId) {
      try {
        const appt = await appointmentService.getAppointmentById(visit.appointmentId);
        if (appt?.doctorId) {
          const doctor = await staffService.getStaff(appt.doctorId);
          const assign = (doctor?.assignments || []).find((a) => a.branchId === activeBranchId && a.roomId);
          if (assign) {
            setSelectedRoomId(assign.roomId);
            formTransfer.setFieldsValue({ roomId: assign.roomId, doctorId: appt.doctorId });
            fetchDoctorsForRoom(assign.roomId);
          }
        }
      } catch (err) {
        console.warn('Không gợi ý được phòng theo lịch hẹn:', err);
      }
    }

    // Fetch or create order if missing
    let order = visit.order;
    if (!order) {
      try {
        order = await billingService.getOrderByVisit(visit.id);
        const updatedVisit = { ...visit, order };
        setSelectedVisit(updatedVisit);
        // Sync with the visits list state
        setVisits(prev => prev.map(v => v.id === visit.id ? updatedVisit : v));
      } catch (err) {
        console.error("Error loading or creating order for transfer modal:", err);
      }
    }

    const pendingIds = (order?.items || [])
      .filter((i) => !['COMPLETED', 'CANCELLED'].includes(i.status))
      .map((i) => i.serviceId);

    // Đang ở phòng khám nhưng còn dịch vụ đã thu tiền mà phòng hiện tại không làm được (CLS) → gợi ý phòng thực hiện
    const currentRoom = rooms.find((r) => r.id === formTransfer.getFieldValue('roomId'));
    if (currentRoom) {
      const paidPending = (order?.items || [])
        .filter((i) => !['COMPLETED', 'CANCELLED'].includes(i.status) && i.isPaid)
        .map((i) => i.serviceId)
        .filter((id) => !(currentRoom.serviceIds || []).includes(id));
      const performRoom = paidPending.length
        ? rooms.find((r) => r.isActive !== false && r.id !== currentRoom.id && (r.serviceIds || []).some((id) => paidPending.includes(id)))
        : null;
      if (performRoom) {
        setSelectedRoomId(performRoom.id);
        formTransfer.setFieldsValue({ roomId: performRoom.id, doctorId: undefined });
        fetchDoctorsForRoom(performRoom.id);
      }
    }

    // Chưa gợi ý được phòng (lịch hẹn không chọn bác sĩ): lấy phòng khám làm được dịch vụ khám trong phiếu
    if (!formTransfer.getFieldValue('roomId')) {
      const clinic = rooms.find(
        (r) => r.isActive !== false && r.type === 'CLINIC' && (r.serviceIds || []).some((id) => pendingIds.includes(id)),
      );
      if (clinic) {
        setSelectedRoomId(clinic.id);
        formTransfer.setFieldsValue({ roomId: clinic.id });
        fetchDoctorsForRoom(clinic.id);
      }
    }
  };

  const handleOpenVitals = (visit) => {
    setSelectedVisit(visit);
    formVitals.resetFields();
    formVitals.setFieldsValue({
      pulse: visit.pulse || undefined,
      bloodPressure: visit.bloodPressure || '',
      temperature: visit.temperature || undefined,
      spo2: visit.spo2 || undefined,
      weight: visit.weight || undefined,
      height: visit.height || undefined,
    });
    setVitalsVisible(true);
  };

  const handleSaveTransfer = async () => {
    try {
      setSaving(true);
      const values = await formTransfer.validateFields();

      // Quy đổi lựa chọn trên UI sang trạng thái backend theo loại phòng đích
      const targetRoom = rooms.find((r) => r.id === values.roomId);
      const isClinic = targetRoom?.type === 'CLINIC';
      const statusByChoice = {
        WAITING: isClinic ? 'WAITING_CLINICAL_EXAM' : 'WAITING_SERVICE',
        CONCLUSION: 'WAITING_CONCLUSION',
      };
      const status = statusByChoice[values.status];

      await visitService.transferRoom(selectedVisit.id, {
        roomId: values.roomId,
        doctorId: values.doctorId,
        status: status
      });

      message.success(`Đã điều phối tới ${targetRoom?.name || 'phòng mới'}`);
      setTransferVisible(false);
      fetchVisits();
    } catch (err) {
      console.error(err);
      if (err?.errorFields) return;
      message.error(err.response?.data?.message || 'Điều phối thất bại. Kiểm tra lịch trực và điểm danh của bác sĩ.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVitals = async () => {
    try {
      setSaving(true);
      const values = await formVitals.validateFields();
      await visitService.updateVitals(selectedVisit.id, values);
      message.success('Đã lưu sinh hiệu');
      setVitalsVisible(false);
      fetchVisits();
    } catch (err) {
      console.error(err);
      message.error('Cập nhật sinh hiệu thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmResultsWait = async (visitId) => {
    try {
      setLoading(true);
      await visitService.confirmResultsWait(visitId);
      message.success('Đã chuyển sang chờ kết quả');
      fetchVisits();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không thể xác nhận trạng thái chờ kết quả');
    } finally {
      setLoading(false);
    }
  };

  // Xếp lượt khám vào 1 trong 5 cột theo trạng thái
  const getStage = (visit) => {
    const s = visit.status;
    if (s === 'ADMITTED' || (s === 'WAITING' && !visit.pulse && !visit.bloodPressure)) return 'ADMITTED';
    if (['WAITING', 'IN_ROOM', 'WAITING_CLINICAL_EXAM', 'IN_CLINICAL_EXAM', 'CLINICAL_EXAM_DONE'].includes(s)) return 'CLINICAL';
    if (s === 'PENDING_PAYMENT') return 'PAYMENT';
    if (['WAITING_SERVICE', 'IN_SERVICE', 'SERVICE_DONE'].includes(s)) return 'SERVICES';
    if (['ALL_SERVICES_DONE', 'WAITING_RESULTS', 'WAITING_CONCLUSION', 'IN_CONCLUSION', 'COMPLETED', 'CANCELLED'].includes(s)) return 'CONCLUSION';
    return 'CLINICAL';
  };

  const visitsByStage = QUEUE_STAGES.reduce((acc, st) => ({ ...acc, [st.key]: [] }), {});
  visits.forEach((v) => visitsByStage[getStage(v)].push(v));

  const getSpecialtyName = (v) => {
    if (!v) return null;
    if (v.currentRoomId) {
      const room = rooms.find(r => r.id === v.currentRoomId);
      if (room && room.specialtyId) {
        const specialty = specialties.find(s => s.id === room.specialtyId);
        if (specialty) return specialty.name;
      }
    }
    if (v.appointment?.specialtyId) {
      const specialty = specialties.find(s => s.id === v.appointment.specialtyId);
      if (specialty) return specialty.name;
    }
    if (v.appointment?.serviceId) {
      const svc = allServices.find(s => s.id === v.appointment.serviceId);
      if (svc && svc.specialtyId) {
        const specialty = specialties.find(s => s.id === svc.specialtyId);
        if (specialty) return specialty.name;
      }
    }
    if (v.appointment?.service?.specialtyId) {
      const specialty = specialties.find(s => s.id === v.appointment.service.specialtyId);
      if (specialty) return specialty.name;
    }
    if (v.order?.items?.length > 0) {
      for (const item of v.order.items) {
        if (item.service?.specialtyId) {
          const specialty = specialties.find(s => s.id === item.service.specialtyId);
          if (specialty) return specialty.name;
        }
      }
    }
    return null;
  };

  const canCoordinate = can('canCheckIn');

  const toLocalTime = (dateStr) => {
    if (!dateStr) return '';
    const needsZ = typeof dateStr === 'string' && !dateStr.endsWith('Z') && !dateStr.includes('+');
    return dayjs(needsZ ? `${dateStr}Z` : dateStr).format('HH:mm');
  };

  const renderVisitCard = (visit) => {
    const prio = PRIORITY_META[visit.priorityLevel] || PRIORITY_META.REGULAR;
    const items = visit.order?.items || [];
    const doneCount = items.filter((i) => i.status === 'COMPLETED').length;
    const isExpanded = expandedVisitId === visit.id;
    const specialtyName = getSpecialtyName(visit);
    const vitals = [
      visit.pulse && `Mạch ${visit.pulse}`,
      visit.bloodPressure && `HA ${visit.bloodPressure}`,
      visit.temperature && `${visit.temperature}°C`,
      visit.spo2 && `SpO₂ ${visit.spo2}%`,
    ].filter(Boolean);
    const age = getAge(visit.patient?.dob);

    return (
      <div key={visit.id} className={`queue-card${isExpanded ? ' is-expanded' : ''}`}>
        <div className="queue-card__top">
          <Tooltip title={prio.label}>
            <span className="queue-card__num" style={{ background: prio.hex }}>{visit.queueCode || visit.queueNumber}</span>
          </Tooltip>
          <span className="queue-card__name" title={visit.patient?.fullName}>{visit.patient?.fullName}</span>
          <span className="queue-card__time">{toLocalTime(visit.createdAt)}</span>
        </div>

        <div className="queue-card__line">
          <StatusTag status={visit.status} meta={VISIT_STATUS_META} />
          {specialtyName && <Text type="secondary" className="queue-card__ellipsis">{specialtyName}</Text>}
        </div>

        <div className="queue-card__ellipsis" title={visit.reason}>{visit.reason || 'Khám tổng quát'}</div>

        <div className="queue-card__ellipsis">
          <ApartmentOutlined style={{ color: '#8c8c8c' }} />{' '}
          <Text strong={!!visit.currentRoom}>{visit.currentRoom?.name || 'Chưa điều phối phòng'}</Text>
          {visit.currentDoctor && <Text type="secondary"> · {withDoctorTitle(visit.currentDoctor.nickname || visit.currentDoctor.fullName)}</Text>}
        </div>

        {items.length > 0 && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <Text type="secondary">Dịch vụ đã làm</Text>
              <Text type="secondary">{doneCount}/{items.length}</Text>
            </div>
            <Progress percent={Math.round((doneCount / items.length) * 100)} size="small" showInfo={false} style={{ margin: 0 }} />
          </div>
        )}

        {vitals.length > 0 && <div className="queue-card__vitals">{vitals.join(' · ')}</div>}

        {isExpanded && (
          <dl className="queue-card__details">
            <dt>Ngày sinh</dt>
            <dd>{age !== null ? `${formatDate(visit.patient?.dob)} (${age} tuổi)` : EMPTY_TEXT}</dd>
            <dt>Giới tính</dt>
            <dd>{GENDER_LABEL[visit.patient?.gender] || EMPTY_TEXT}</dd>
            <dt>Điện thoại</dt>
            <dd>{visit.appointment?.phone || visit.patient?.phone || EMPTY_TEXT}</dd>
            <dt>Mã lượt</dt>
            <dd>{visit.visitCode}</dd>
            {visit.appointment && (
              <>
                <dt>Lịch hẹn</dt>
                <dd>
                  {visit.appointment.startTime?.slice(0, 5)} · {formatDate(visit.appointment.appointmentDate)}
                  {visit.appointment.service?.name ? ` · ${visit.appointment.service.name}` : ''}
                </dd>
                {visit.appointment.notes && (
                  <>
                    <dt>Ghi chú</dt>
                    <dd>{visit.appointment.notes}</dd>
                  </>
                )}
              </>
            )}
          </dl>
        )}

        <div className="queue-card__actions">
          <Tooltip title={isExpanded ? 'Thu gọn' : 'Xem chi tiết'}>
            <Button
              type="text"
              icon={isExpanded ? <UpOutlined /> : <ProfileOutlined />}
              onClick={() => setExpandedVisitId(isExpanded ? null : visit.id)}
              aria-label="Chi tiết"
            />
          </Tooltip>
          <span style={{ flex: 1 }} />
          {visit.status === 'ALL_SERVICES_DONE' && (
            <Button icon={<CheckCircleOutlined />} onClick={() => handleConfirmResultsWait(visit.id)}>
              Chờ kết quả
            </Button>
          )}
          {canCoordinate && !['COMPLETED', 'CANCELLED'].includes(visit.status) && (
            <>
              <Tooltip title="Cập nhật sinh hiệu">
                <Button icon={<HeartOutlined />} onClick={() => handleOpenVitals(visit)} aria-label="Sinh hiệu" />
              </Tooltip>
              <Button type="primary" icon={<ArrowRightOutlined />} onClick={() => handleOpenTransfer(visit)}>
                Điều phối
              </Button>
            </>
          )}
        </div>
      </div>
    );
  };

  const orderItems = selectedVisit?.order?.items || [];
  const unpaidCount = orderItems.filter((i) => i.status !== 'CANCELLED' && !i.isPaid).length;
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId);

  return (
    <PageContainer>
      <PageHeader
        icon={<ApartmentOutlined />}
        title="Điều phối & hàng đợi"
        description={`Hôm nay có ${visits.length} lượt khám. Bảng tự làm mới mỗi ${QUEUE_REFRESH_MS / 1000} giây.`}
        extra={
          <Space size={8}>
            {lastUpdated && <Text type="secondary" style={{ fontSize: 12 }}>Cập nhật {lastUpdated.format('HH:mm:ss')}</Text>}
            <Button icon={<SyncOutlined spin={loading} />} onClick={fetchVisits}>
              Làm mới
            </Button>
          </Space>
        }
      />

      <div className="queue-board">
        {QUEUE_STAGES.map((stage) => {
          const list = visitsByStage[stage.key];
          return (
            <section key={stage.key} className="queue-col">
              <header className="queue-col__head">
                <span className="queue-col__dot" style={{ background: stage.color }} />
                <span className="queue-col__title">{stage.title}</span>
                <span className="queue-col__count">{list.length}</span>
              </header>
              <div className="queue-col__body">
                {list.length === 0 ? <div className="queue-col__empty">Không có bệnh nhân</div> : list.map(renderVisitCard)}
              </div>
            </section>
          );
        })}
      </div>

      <Modal
        title={selectedVisit ? `Điều phối · ${selectedVisit.patient?.fullName}` : 'Điều phối'}
        open={transferVisible}
        onCancel={() => setTransferVisible(false)}
        onOk={handleSaveTransfer}
        confirmLoading={saving}
        okText="Xác nhận điều phối"
        cancelText="Đóng"
        width={620}
        forceRender
      >
        {selectedVisit && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Mã lượt {selectedVisit.visitCode} · {selectedVisit.reason || 'Khám tổng quát'}
              {getSpecialtyName(selectedVisit) ? ` · ${getSpecialtyName(selectedVisit)}` : ''}
            </Text>

            <div className="queue-services">
              <div className="queue-services__row">
                <span>Dịch vụ chỉ định ({orderItems.length})</span>
                <span>Thanh toán</span>
                <span>Thực hiện</span>
              </div>
              {orderItems.length === 0 ? (
                <div className="queue-services__row" style={{ display: 'block', color: '#8c8c8c' }}>Chưa có dịch vụ nào được chỉ định.</div>
              ) : (
                orderItems.map((item, idx) => (
                  <div key={item.id || idx} className="queue-services__row">
                    <span className="queue-card__ellipsis" title={item.service?.name}>{item.service?.name}</span>
                    <span><StatusTag status={String(!!item.isPaid)} meta={PAID_META} /></span>
                    <span><StatusTag status={item.status} meta={ORDER_ITEM_STATUS_META} /></span>
                  </div>
                ))
              )}
            </div>

            {unpaidCount > 0 && (
              <Alert
                type="warning"
                showIcon
                title={`Còn ${unpaidCount} dịch vụ chưa thanh toán (${formatCurrency(selectedVisit.order?.totalAmount)} tổng phiếu). Hướng dẫn bệnh nhân qua quầy thu ngân trước khi vào phòng cận lâm sàng.`}
              />
            )}

            {selectedVisit.order && (
              showAddServiceForm ? (
                <Space.Compact style={{ width: '100%' }}>
                  <Select
                    placeholder="Tất cả chuyên khoa"
                    allowClear
                    value={quickSpecialtyId}
                    onChange={handleQuickSpecialtyChange}
                    style={{ width: '38%' }}
                    showSearch
                    optionFilterProp="label"
                    options={specialties.map((sp) => ({ value: sp.id, label: sp.name }))}
                  />
                  <Select
                    placeholder="Dịch vụ"
                    value={quickServiceId}
                    onChange={setQuickServiceId}
                    style={{ flex: 1 }}
                    showSearch
                    optionFilterProp="label"
                    options={(quickSpecialtyId ? filteredServices : allServices.filter((s) => s.isActive)).map((sv) => ({ value: sv.id, label: sv.name }))}
                  />
                  <Button type="primary" loading={addingService} onClick={handleQuickAddService}>Thêm</Button>
                  <Button
                    onClick={() => {
                      setShowAddServiceForm(false);
                      setQuickServiceId(undefined);
                      setQuickSpecialtyId(undefined);
                    }}
                  >
                    Hủy
                  </Button>
                </Space.Compact>
              ) : (
                <Button type="dashed" icon={<PlusOutlined />} onClick={() => setShowAddServiceForm(true)} block>
                  Thêm chỉ định dịch vụ
                </Button>
              )
            )}
          </div>
        )}

        <Form form={formTransfer} layout="vertical">
          <Row gutter={8}>
            <Col xs={24} sm={12}>
              <Form.Item name="roomId" label="Phòng đến" rules={[{ required: true, message: 'Chọn phòng' }]}>
                <Select
                  placeholder="Chọn phòng khám hoặc phòng CLS"
                  showSearch
                  optionFilterProp="label"
                  onChange={(val) => {
                    setSelectedRoomId(val);
                    formTransfer.setFieldsValue({ doctorId: undefined });
                    fetchDoctorsForRoom(val);
                  }}
                  options={[
                    { label: 'Phòng khám', options: rooms.filter((r) => r.type === 'CLINIC').map((r) => ({ value: r.id, label: r.name })) },
                    { label: 'Cận lâm sàng', options: rooms.filter((r) => r.type !== 'CLINIC').map((r) => ({ value: r.id, label: r.name })) },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="doctorId"
                label="Bác sĩ nhận"
                extra={selectedRoom?.type === 'CLINIC' && !loadingRoomDoctors && roomDoctors.length === 0 ? 'Phòng này chưa có bác sĩ điểm danh trực.' : undefined}
              >
                <Select
                  placeholder={selectedRoomId ? 'Không bắt buộc' : 'Chọn phòng trước'}
                  allowClear
                  disabled={!selectedRoomId}
                  loading={loadingRoomDoctors}
                  options={roomDoctors.map((d) => ({ value: d.id, label: d.nickname ? `${d.fullName} (${d.nickname})` : d.fullName }))}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="status"
            label={selectedRoom ? `Trạng thái tại ${selectedRoom.name}` : 'Trạng thái'}
            rules={[{ required: true, message: 'Chọn trạng thái' }]}
          >
            <Segmented block options={TRANSFER_STATES} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={selectedVisit ? `Sinh hiệu · ${selectedVisit.patient?.fullName}` : 'Sinh hiệu'}
        open={vitalsVisible}
        onCancel={() => setVitalsVisible(false)}
        onOk={handleSaveVitals}
        confirmLoading={saving}
        okText="Lưu sinh hiệu"
        cancelText="Đóng"
        width={480}
        forceRender
      >
        <Form form={formVitals} layout="vertical">
          <Row gutter={8}>
            <Col span={8}>
              <Form.Item name="pulse" label="Mạch (lần/phút)">
                <InputNumber style={{ width: '100%' }} placeholder="80" min={30} max={250} autoFocus />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="bloodPressure" label="Huyết áp (mmHg)">
                <Input placeholder="120/80" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="temperature" label="Nhiệt độ (°C)">
                <InputNumber style={{ width: '100%' }} placeholder="36.5" min={34} max={43} step={0.1} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="spo2" label="SpO₂ (%)">
                <InputNumber style={{ width: '100%' }} placeholder="98" min={0} max={100} precision={0} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="weight" label="Cân nặng (kg)">
                <InputNumber style={{ width: '100%' }} placeholder="62.5" min={1} max={300} step={0.1} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="height" label="Chiều cao (cm)">
                <InputNumber style={{ width: '100%' }} placeholder="165" min={30} max={250} step={0.5} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </PageContainer>
  );
}
