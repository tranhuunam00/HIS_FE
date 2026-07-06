import React, { useEffect, useState } from 'react';
import { Card, Row, Col, Button, Tag, Space, Modal, Form, Select, Input, InputNumber, Typography, message, Tooltip, Progress, Badge, Divider } from 'antd';
import { SyncOutlined, ArrowRightOutlined, HeartOutlined, HomeOutlined, CheckCircleOutlined, DollarOutlined, ExperimentOutlined, FileTextOutlined, WarningOutlined, CompassOutlined, ClockCircleOutlined, UserOutlined, PlusOutlined } from '@ant-design/icons';
import { visitService } from '../../../services/visitService';
import { roomService } from '../../../services/roomService';
import { staffService } from '../../../services/staffService';
import { billingService } from '../../../services/billingService';
import { attendanceService } from '../../../services/attendanceService';
import { authAdminService } from '../../../services/authAdminService';
import { medicalService } from '../../../services/medicalService';
import dayjs from 'dayjs';
import './QueueDashboard.css';

const { Title, Paragraph, Text } = Typography;
const { Option } = Select;

const getPaymentStatusTag = (item) => (
  item.isPaid
    ? <Tag color="green" style={{ margin: 0, fontSize: 10 }}>Đã thu</Tag>
    : <Tag color="orange" style={{ margin: 0, fontSize: 10 }}>Chưa thu</Tag>
);

const getExecutionStatusTag = (item) => {
  if (item.status === 'COMPLETED') {
    return <Tag color="green" style={{ margin: 0, fontSize: 10 }}>Đã thực hiện</Tag>;
  }
  if (item.status === 'IN_PROGRESS') {
    return <Tag color="blue" style={{ margin: 0, fontSize: 10 }}>Đang thực hiện</Tag>;
  }
  if (item.status === 'CANCELLED') {
    return <Tag color="red" style={{ margin: 0, fontSize: 10 }}>Đã hủy</Tag>;
  }
  return <Tag color="gold" style={{ margin: 0, fontSize: 10 }}>Chờ thực hiện</Tag>;
};

export default function QueueDashboardPage() {
  const [loading, setLoading] = useState(false);
  const [visits, setVisits] = useState([]);

  // Modals
  const [transferVisible, setTransferVisible] = useState(false);
  const [vitalsVisible, setVitalsVisible] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [expandedVisitId, setExpandedVisitId] = useState(null);
  const [modalDetailsVisible, setModalDetailsVisible] = useState(false);

  // Metadata
  const [rooms, setRooms] = useState([]);
  const [doctors, setDoctors] = useState([]);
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

  const [currentUser, setCurrentUser] = useState(null);
  const activeBranchId = localStorage.getItem('activeBranchId');

  useEffect(() => {
    fetchVisits();
    loadMetadata();
    fetchUser();

    // Setup interval for simulated real-time updates (every 10 seconds)
    const interval = setInterval(() => {
      fetchVisits();
    }, 10000);

    return () => clearInterval(interval);
  }, [activeBranchId]);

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

  const fetchVisits = async () => {
    if (!activeBranchId) return;
    try {
      setLoading(true);
      const today = new Date().toISOString().split('T')[0];
      const visitList = await visitService.getVisits({ branchId: activeBranchId, date: today });

      // Fetch orders to enrich clinical states and calculate service progress
      let orderList = [];
      try {
        orderList = await billingService.getOrders();
      } catch (err) {
        console.warn('Could not load orders for queue dashboard:', err);
      }

      const enrichedVisits = visitList.map(v => {
        const order = orderList.find(o => o.visitId === v.id);
        return { ...v, order };
      });

      setVisits(enrichedVisits);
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
    setFilteredServices(allServices.filter(s => s.specialtyId === val && s.isActive));
  };

  const handleQuickAddService = async () => {
    if (!selectedVisit?.order) {
      message.error("Lượt khám chưa có thông tin hóa đơn khởi tạo!");
      return;
    }
    if (!quickServiceId) {
      message.error("Vui lòng chọn dịch vụ!");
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

      message.success("Thêm chỉ định dịch vụ thành công!");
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
      const today = new Date().toISOString().split('T')[0];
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
    setModalDetailsVisible(false);

    const initialRoomId = visit.currentRoomId || undefined;
    setSelectedRoomId(initialRoomId);

    formTransfer.setFieldsValue({
      roomId: initialRoomId,
      doctorId: visit.currentDoctorId || undefined,
      status: visit.status === 'ADMITTED' ? 'WAITING' : (visit.status === 'WAITING' ? 'WAITING' : visit.status),
    });

    if (initialRoomId) {
      fetchDoctorsForRoom(initialRoomId);
    } else {
      setRoomDoctors([]);
    }

    setTransferVisible(true);

    // Fetch or create order if missing
    if (!visit.order) {
      try {
        const order = await billingService.getOrderByVisit(visit.id);
        const updatedVisit = { ...visit, order };
        setSelectedVisit(updatedVisit);
        // Sync with the visits list state
        setVisits(prev => prev.map(v => v.id === visit.id ? updatedVisit : v));
      } catch (err) {
        console.error("Error loading or creating order for transfer modal:", err);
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
      weight: visit.weight || undefined,
      height: visit.height || undefined,
    });
    setVitalsVisible(true);
  };

  const handleSaveTransfer = async () => {
    try {
      setSaving(true);
      const values = await formTransfer.validateFields();

      // Determine backend status to send based on room type
      const targetRoom = rooms.find(r => r.id === values.roomId);
      let status = values.status;

      // If moving to a CLINIC and status was WAITING, set status to WAITING_CLINICAL_EXAM
      if (targetRoom && targetRoom.type === 'CLINIC') {
        if (values.status === 'WAITING') {
          status = 'WAITING_CLINICAL_EXAM';
        }
      } else if (targetRoom && targetRoom.type !== 'CLINIC') {
        // If moving to CLS room, typically WAITING_SERVICE is set
        if (values.status === 'WAITING') {
          status = 'WAITING_SERVICE';
        }
      }

      await visitService.transferRoom(selectedVisit.id, {
        roomId: values.roomId,
        doctorId: values.doctorId,
        status: status
      });

      message.success('Điều phối phòng khám thành công!');
      setTransferVisible(false);
      fetchVisits();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Điều phối thất bại. Vui lòng kiểm tra lịch trực/điểm danh của bác sĩ phòng khám.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVitals = async () => {
    try {
      setSaving(true);
      const values = await formVitals.validateFields();
      await visitService.updateVitals(selectedVisit.id, values);
      message.success('Cập nhật chỉ số sinh hiệu thành công!');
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
      message.success('Xác nhận bệnh nhân chờ kết quả thành công!');
      fetchVisits();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không thể xác nhận trạng thái chờ kết quả');
    } finally {
      setLoading(false);
    }
  };

  // Detailed stage resolution mapping to 5 columns
  const getDetailedStatus = (visit) => {
    // 1. Column ADMITTED: status ADMITTED or WAITING and no vitals
    if (visit.status === 'ADMITTED' || (visit.status === 'WAITING' && !visit.pulse && !visit.bloodPressure)) {
      return {
        label: 'Đã Tiếp Nhận',
        color: 'blue',
        stage: 'ADMITTED',
        description: 'Chờ đo sinh hiệu & khai thác lý do'
      };
    }

    // 2. Column CLINICAL: waiting, in exam or clinical exam done
    if (['WAITING_CLINICAL_EXAM', 'IN_CLINICAL_EXAM', 'CLINICAL_EXAM_DONE'].includes(visit.status)) {
      let label = 'Chờ Khám LS';
      let color = 'cyan';
      if (visit.status === 'IN_CLINICAL_EXAM') {
        label = 'Đang Khám LS';
        color = 'purple';
      } else if (visit.status === 'CLINICAL_EXAM_DONE') {
        label = 'Đã Khám LS';
        color = 'geekblue';
      }
      return {
        label,
        color,
        stage: 'CLINICAL',
        description: visit.status === 'IN_CLINICAL_EXAM' ? 'Đang khám cùng bác sĩ' : 'Chờ vào khám / Đã khám xong LS'
      };
    }

    // Fallback for old WAITING/IN_ROOM status if they appear
    if (visit.status === 'WAITING') {
      return {
        label: 'Chờ Khám LS',
        color: 'cyan',
        stage: 'CLINICAL',
        description: 'Chờ vào khám phòng lâm sàng'
      };
    }
    if (visit.status === 'IN_ROOM') {
      return {
        label: 'Đang Khám LS',
        color: 'purple',
        stage: 'CLINICAL',
        description: 'Đang khám cùng bác sĩ'
      };
    }

    // 3. Column PAYMENT: pending payment status
    if (visit.status === 'PENDING_PAYMENT') {
      return {
        label: 'Chờ Thanh Toán',
        color: 'orange',
        stage: 'PAYMENT',
        description: `Chờ đóng tiền dịch vụ: ${Number(visit.order?.totalAmount || 0).toLocaleString('vi-VN')}đ`
      };
    }

    // 4. Column SERVICES: waiting, in service, or service done (some tests done, but not all)
    if (['WAITING_SERVICE', 'IN_SERVICE', 'SERVICE_DONE'].includes(visit.status)) {
      let label = 'Chờ Làm CLS';
      let color = 'gold';
      if (visit.status === 'IN_SERVICE') {
        label = 'Đang Làm CLS';
        color = 'magenta';
      } else if (visit.status === 'SERVICE_DONE') {
        label = 'Xong CLS Cục Bộ';
        color = 'cyan';
      }
      return {
        label,
        color,
        stage: 'SERVICES',
        description: 'Đang thực hiện xét nghiệm/siêu âm/chụp chiếu...'
      };
    }

    // 5. Column CONCLUSION: all services done, waiting results, waiting conclusion, in conclusion, completed, cancelled
    if (['ALL_SERVICES_DONE', 'WAITING_RESULTS', 'WAITING_CONCLUSION', 'IN_CONCLUSION', 'COMPLETED', 'CANCELLED'].includes(visit.status)) {
      let label = 'Chờ Kết Quả';
      let color = 'blue';
      if (visit.status === 'ALL_SERVICES_DONE') {
        label = 'Hoàn Thành CLS';
        color = 'green';
      } else if (visit.status === 'WAITING_CONCLUSION') {
        label = 'Chờ Kết Luận';
        color = 'orange';
      } else if (visit.status === 'IN_CONCLUSION') {
        label = 'Đang Đọc Kết Luận';
        color = 'purple';
      } else if (visit.status === 'COMPLETED') {
        label = 'Hoàn Thành';
        color = 'success';
      } else if (visit.status === 'CANCELLED') {
        label = 'Đã Hủy';
        color = 'red';
      }
      return {
        label,
        color,
        stage: 'CONCLUSION',
        description: visit.status === 'COMPLETED' ? 'Lượt khám hoàn thành' : 'Đang xử lý kết luận và trả hồ sơ'
      };
    }

    // Generic fallback
    return {
      label: visit.status,
      color: 'default',
      stage: 'CLINICAL',
      description: 'Lượt khám đang hoạt động'
    };
  };

  // Group visits into 5 Kanban columns
  const admittedVisits = visits.filter(v => getDetailedStatus(v).stage === 'ADMITTED');
  const clinicalVisits = visits.filter(v => getDetailedStatus(v).stage === 'CLINICAL');
  const paymentVisits = visits.filter(v => getDetailedStatus(v).stage === 'PAYMENT');
  const serviceVisits = visits.filter(v => getDetailedStatus(v).stage === 'SERVICES');
  const conclusionVisits = visits.filter(v => getDetailedStatus(v).stage === 'CONCLUSION');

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

  const renderVisitCard = (visit) => {
    const detailed = getDetailedStatus(visit);
    const orderItems = visit.order?.items || [];
    const totalCount = orderItems.length;
    const completedCount = orderItems.filter(i => i.status === 'COMPLETED').length;
    const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const getPriorityStyle = (level) => {
      if (level === 'EMERGENCY') {
        return { color: '#ef4444', label: 'Cap cuu', bg: '#fef2f2', border: '#fca5a5' };
      } else if (level === 'PRIORITY') {
        return { color: '#f59e0b', label: 'Uu tien', bg: '#fffbeb', border: '#fcd34d' };
      }
      return { color: '#10b981', label: 'Thuong', bg: '#f0fdf4', border: '#bbf7d0' };
    };
    const prio = getPriorityStyle(visit.priorityLevel);
    const isExpanded = expandedVisitId === visit.id;
    const specialtyName = getSpecialtyName(visit);

    const getFormattedTime = (dateStr) => {
      if (!dateStr) return '';
      let date = dayjs(dateStr);
      if (typeof dateStr === 'string' && !dateStr.endsWith('Z') && !dateStr.includes('+')) {
        date = dayjs(dateStr + 'Z');
      }
      return date.format('HH:mm');
    };
    const checkInTime = getFormattedTime(visit.createdAt);

    const borderColors = {
      blue: '#3b82f6',
      green: '#10b981',
      success: '#10b981',
      orange: '#f59e0b',
      purple: '#8b5cf6',
      cyan: '#06b6d4',
      geekblue: '#2f54eb',
      magenta: '#eb2f96',
      gold: '#d97706',
    };
    const cardBorderColor = borderColors[detailed.color] || '#9ca3af';

    return (
      <Card
        key={visit.id}
        size="small"
        style={{
          marginBottom: '10px',
          borderRadius: '10px',
          borderLeft: `4px solid ${cardBorderColor}`,
          boxShadow: isExpanded ? '0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.02)' : '0 2px 4px rgba(0,0,0,0.02)',
          background: '#fff',
          border: isExpanded ? '1px solid #0284c7' : '1px solid #edf2f7',
          width: '100%',
          transition: 'all 0.2s ease-in-out'
        }}
        styles={{ body: { padding: '10px' } }}
        className="queue-card-hover"
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {/* Patient Name, STT and Detail Button */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flex: 1, minWidth: 0 }}>
              <span style={{
                fontSize: '9px',
                fontWeight: '700',
                color: prio.color,
                backgroundColor: prio.bg,
                padding: '1px 4px',
                borderRadius: '3px',
                border: `1px solid ${prio.border}`,
                whiteSpace: 'nowrap'
              }}>
                STT {visit.queueNumber}
              </span>
              <Text strong style={{ fontSize: '13px', color: '#0f172a', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                {visit.patient?.fullName}
              </Text>
            </div>
            <Tooltip title={isExpanded ? "Thu gọn" : "Xem chi tiết"}>
              <Button
                type="text"
                size="small"
                icon={<FileTextOutlined />}
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedVisitId(isExpanded ? null : visit.id);
                }}
                style={{
                  color: isExpanded ? '#0284c7' : '#64748b',
                  padding: '0 4px',
                  height: '20px',
                  display: 'flex',
                  alignItems: 'center'
                }}
              />
            </Tooltip>
          </div>

          {/* Tag, visit code, and reception time */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'nowrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Tag color={detailed.color} style={{ fontWeight: '600', fontSize: '9px', borderRadius: '3px', textTransform: 'uppercase', border: 'none', padding: '0 4px', margin: 0 }}>
                {detailed.label}
              </Tag>
              <span style={{ fontSize: '9px', color: '#94a3b8', fontStyle: 'italic' }}>
                #{visit.visitCode?.slice(-4) || ''}
              </span>
            </div>
            <span style={{ fontSize: '10px', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}>
              <ClockCircleOutlined style={{ fontSize: '9px' }} /> {checkInTime}
            </span>
          </div>

          {/* Reason, Specialty, Room and Doctor */}
          <div style={{ fontSize: '11px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '2px', marginBottom: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                <span style={{ color: '#94a3b8' }}>Ly do:</span> {visit.reason || 'Kham tong quan'}
              </span>
              {specialtyName && (
                <span style={{ fontSize: '9px', color: '#0369a1', fontWeight: 600, background: '#e0f2fe', padding: '0px 4px', borderRadius: '3px', border: '1px solid #bae6fd', whiteSpace: 'nowrap' }}>
                  {specialtyName}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}>
                <HomeOutlined style={{ color: '#94a3b8', fontSize: '11px' }} />
                <strong style={{ color: '#334155' }}>{visit.currentRoom?.name || 'Chua dieu phoi'}</strong>
              </span>
              {visit.currentDoctor?.fullName && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}>
                  <UserOutlined style={{ color: '#94a3b8', fontSize: '11px' }} />
                  BS. <strong style={{ color: '#334155' }}>{visit.currentDoctor.nickname || visit.currentDoctor.fullName}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Service progress */}
          {totalCount > 0 && (
            <div style={{ marginBottom: '6px', background: '#f0f9ff', padding: '4px 6px', borderRadius: '4px', border: '1px solid #e0f2fe' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontWeight: '600', color: '#0284c7', marginBottom: '2px' }}>
                <span>Tien do CLS: {completedCount}/{totalCount} DV</span>
                <span>{progressPercent}%</span>
              </div>
              <Progress percent={progressPercent} size="small" showInfo={false} strokeColor="#0284c7" trailColor="#e0f2fe" strokeWidth={4} style={{ margin: 0 }} />
            </div>
          )}

          {/* Vital signs */}
          {(visit.pulse || visit.bloodPressure || visit.temperature) ? (
            <div style={{ marginBottom: '6px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {visit.pulse && (
                <span style={{ fontSize: '9px', fontWeight: '500', background: '#fef2f2', color: '#dc2626', padding: '1px 4px', borderRadius: '3px', border: '1px solid #fee2e2' }}>
                  ❤️ {visit.pulse}
                </span>
              )}
              {visit.bloodPressure && (
                <span style={{ fontSize: '9px', fontWeight: '500', background: '#f0f9ff', color: '#0284c7', padding: '1px 4px', borderRadius: '3px', border: '1px solid #e0f2fe' }}>
                  🩸 {visit.bloodPressure}
                </span>
              )}
              {visit.temperature && (
                <span style={{ fontSize: '9px', fontWeight: '500', background: '#fffbeb', color: '#d97706', padding: '1px 4px', borderRadius: '3px', border: '1px solid #fef3c7' }}>
                  🌡️ {visit.temperature}°
                </span>
              )}
            </div>
          ) : null}

          {/* Action buttons */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px', paddingTop: '6px', borderTop: '1px solid #f1f5f9' }}>
            {visit.status === 'ALL_SERVICES_DONE' ? (
              <Button
                type="primary"
                size="small"
                icon={<CheckCircleOutlined />}
                onClick={() => handleConfirmResultsWait(visit.id)}
                style={{ backgroundColor: '#10b981', borderColor: '#10b981', fontSize: '10px', borderRadius: '4px', padding: '0 6px', height: '22px' }}
              >
                Cho KQ
              </Button>
            ) : <div />}
            <div style={{ display: 'flex', gap: '4px' }}>
              {hasBranchPermission('canCheckIn') && (
                <>
                  <Button
                    size="small"
                    icon={<HeartOutlined />}
                    onClick={(e) => { e.stopPropagation(); handleOpenVitals(visit); }}
                    style={{ color: '#ef4444', borderColor: '#fca5a5', fontSize: '10px', borderRadius: '4px', padding: '0 6px', height: '22px' }}
                  >
                    Sinh hiệu
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    icon={<ArrowRightOutlined />}
                    onClick={(e) => { e.stopPropagation(); handleOpenTransfer(visit); }}
                    style={{ color: '#059669', borderColor: '#a7f3d0', fontSize: '10px', borderRadius: '4px', padding: '0 6px', height: '22px' }}
                  >
                    Điều phối
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Expanded details below */}
          {isExpanded && (
            <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #e2e8f0', display: 'flex', flexDirection: 'column', fontSize: '11px', color: '#334155', gap: '4px' }}>
              {visit.appointment ? (
                <>
                  <div style={{ fontWeight: 700, fontSize: '11px', color: '#0284c7', marginBottom: '2px', textTransform: 'uppercase' }}>
                    Thông tin đặt lịch gốc
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Thời gian:</span> <strong>{visit.appointment.startTime}</strong> ngày <strong>{dayjs(visit.appointment.appointmentDate).format('DD/MM/YYYY')}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Dịch vụ:</span> <strong>{visit.appointment.service?.name || 'Khám tổng quát'}</strong>
                  </div>
                  {specialtyName && (
                    <div>
                      <span style={{ color: '#94a3b8' }}>Chuyên khoa:</span> <strong style={{ color: '#0369a1' }}>{specialtyName}</strong>
                    </div>
                  )}
                  <div>
                    <span style={{ color: '#94a3b8' }}>Bác sĩ:</span> <strong>{visit.appointment.doctor?.fullName || 'Bác sĩ bất kỳ'}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Liên hệ:</span> <strong>{visit.appointment.phone || visit.patient?.phone || 'N/A'}</strong>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '4px 6px', borderRadius: '4px', border: '1px solid #f1f5f9', marginTop: '2px' }}>
                    <div style={{ fontWeight: 600, color: '#64748b', fontSize: '9px' }}>GHI CHÚ / TRIỆU CHỨNG:</div>
                    <div style={{ fontStyle: 'italic', color: '#475569' }}>{visit.appointment.notes || 'Không có ghi chú.'}</div>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontWeight: 700, fontSize: '11px', color: '#0284c7', marginBottom: '2px', textTransform: 'uppercase' }}>
                    Thông tin hành chính
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Ngày sinh:</span> <strong>{visit.patient?.dob && visit.patient.dob !== '1900-01-01' ? dayjs(visit.patient.dob).format('DD/MM/YYYY') : 'Chưa cập nhật'}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Giới tính:</span> <strong>{visit.patient?.gender === 'MALE' ? 'Nam' : visit.patient?.gender === 'FEMALE' ? 'Nữ' : 'Khác'}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Điện thoại:</span> <strong>{visit.patient?.phone || 'N/A'}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#94a3b8' }}>Địa chỉ:</span> <strong>{visit.patient?.address || 'N/A'}</strong>
                  </div>
                  {specialtyName && (
                    <div>
                      <span style={{ color: '#94a3b8' }}>Chuyên khoa khám:</span> <strong style={{ color: '#0369a1' }}>{specialtyName}</strong>
                    </div>
                  )}
                  {visit.patient?.cccd && (
                    <div>
                      <span style={{ color: '#94a3b8' }}>CCCD/HC:</span> <strong>{visit.patient.cccd}</strong>
                    </div>
                  )}
                  <div style={{ background: '#f8fafc', padding: '4px 6px', borderRadius: '4px', border: '1px solid #f1f5f9', marginTop: '2px' }}>
                    <div style={{ fontWeight: 600, color: '#64748b', fontSize: '9px' }}>LÝ DO ĐÓN TIẾP:</div>
                    <div style={{ fontStyle: 'italic', color: '#475569' }}>{visit.reason || 'Khám sức khỏe tổng quát.'}</div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div style={{ padding: '12px 16px', background: '#f8fafc', minHeight: 'calc(100vh - 48px)' }}>
      <style>{`
        .queue-card-hover {
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
        }
        .queue-card-hover:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 10px rgba(0,0,0,0.05) !important;
          border-color: #cbd5e1 !important;
        }
      `}</style>

      {/* Page Header */}
      <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto 16px auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <Title level={3} style={{ margin: 0, fontWeight: 'bold', color: '#0f172a' }}>
            <CompassOutlined style={{ marginRight: 8, color: '#059669' }} />
            Bang dieu phoi hang doi kham benh (Queue Dashboard)
          </Title>
          <Paragraph type="secondary" style={{ margin: '4px 0 0 0', color: '#64748b' }}>
            Bieu do kanban 5 cot dieu phoi luot kham: Don tiep &rarr; Kham lam sang &rarr; Thanh toan &rarr; Lam CLS &rarr; Ket luan.
          </Paragraph>
        </div>
        <Button
          type="primary"
          icon={<SyncOutlined spin={loading} />}
          onClick={fetchVisits}
          style={{ backgroundColor: '#059669', borderColor: '#059669', borderRadius: 8, fontWeight: 'bold', height: '36px', boxShadow: '0 4px 6px -1px rgba(5, 150, 105, 0.2)' }}
        >
          Lam moi bang
        </Button>
      </div>

      {/* Kanban Layout - 5 Columns */}
      <div style={{ display: 'flex', gap: '10px', width: '100%', maxWidth: '100%', margin: '0 auto', alignItems: 'stretch' }}>
        {/* Column 1: Reception & Vitals */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 0px', minWidth: 0 }}>
          <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '10px', display: 'flex', flexDirection: 'column', flex: 1, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', border: '1px solid #e2e8f0', borderTop: '4px solid #64748b', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px' }}>
              <Text strong style={{ fontSize: '11px', color: '#475569', letterSpacing: '0.3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>1. DON TIEP & SINH HIEU</Text>
              <Badge count={admittedVisits.length} style={{ backgroundColor: '#64748b', fontWeight: 'bold', fontSize: '10px' }} />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: '720px', paddingRight: '2px' }}>
              {admittedVisits.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '30px 0', fontSize: '11px', background: 'rgba(241, 245, 249, 0.5)', borderRadius: '6px', border: '1px dashed #cbd5e1' }}>Trong</div>
              ) : (
                admittedVisits.map(renderVisitCard)
              )}
            </div>
          </div>
        </div>

        {/* Column 2: Clinical Consultation */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 0px', minWidth: 0 }}>
          <div style={{ background: '#f0f9ff', borderRadius: '12px', padding: '10px', display: 'flex', flexDirection: 'column', flex: 1, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', border: '1px solid #e0f2fe', borderTop: '4px solid #0284c7', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid #e0f2fe', paddingBottom: '6px' }}>
              <Text strong style={{ fontSize: '11px', color: '#0369a1', letterSpacing: '0.3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>2. KHAM LAM SANG</Text>
              <Badge count={clinicalVisits.length} style={{ backgroundColor: '#0284c7', fontWeight: 'bold', fontSize: '10px' }} />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: '720px', paddingRight: '2px' }}>
              {clinicalVisits.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '30px 0', fontSize: '11px', background: 'rgba(224, 242, 254, 0.5)', borderRadius: '6px', border: '1px dashed #bae6fd' }}>Trong</div>
              ) : (
                clinicalVisits.map(renderVisitCard)
              )}
            </div>
          </div>
        </div>

        {/* Column 3: Billing & Payment */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 0px', minWidth: 0 }}>
          <div style={{ background: '#fffbeb', borderRadius: '12px', padding: '10px', display: 'flex', flexDirection: 'column', flex: 1, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', border: '1px solid #fef3c7', borderTop: '4px solid #d97706', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid #fef3c7', paddingBottom: '6px' }}>
              <Text strong style={{ fontSize: '11px', color: '#b45309', letterSpacing: '0.3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>3. THU NGAN & THANH TOAN</Text>
              <Badge count={paymentVisits.length} style={{ backgroundColor: '#d97706', fontWeight: 'bold', fontSize: '10px' }} />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: '720px', paddingRight: '2px' }}>
              {paymentVisits.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '30px 0', fontSize: '11px', background: 'rgba(254, 243, 199, 0.5)', borderRadius: '6px', border: '1px dashed #fde68a' }}>Trong</div>
              ) : (
                paymentVisits.map(renderVisitCard)
              )}
            </div>
          </div>
        </div>

        {/* Column 4: Lab Services */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 0px', minWidth: 0 }}>
          <div style={{ background: '#fdf2f8', borderRadius: '12px', padding: '10px', display: 'flex', flexDirection: 'column', flex: 1, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', border: '1px solid #fbcfe8', borderTop: '4px solid #db2777', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid #fbcfe8', paddingBottom: '6px' }}>
              <Text strong style={{ fontSize: '11px', color: '#be185d', letterSpacing: '0.3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>4. THUC HIEN CAN LAM SANG</Text>
              <Badge count={serviceVisits.length} style={{ backgroundColor: '#db2777', fontWeight: 'bold', fontSize: '10px' }} />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: '720px', paddingRight: '2px' }}>
              {serviceVisits.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '30px 0', fontSize: '11px', background: 'rgba(253, 242, 248, 0.5)', borderRadius: '6px', border: '1px dashed #fbcfe8' }}>Trong</div>
              ) : (
                serviceVisits.map(renderVisitCard)
              )}
            </div>
          </div>
        </div>

        {/* Column 5: Results Wait & Conclusion */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 0px', minWidth: 0 }}>
          <div style={{ background: '#f0fdf4', borderRadius: '12px', padding: '10px', display: 'flex', flexDirection: 'column', flex: 1, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', border: '1px solid #bbf7d0', borderTop: '4px solid #16a34a', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid #bbf7d0', paddingBottom: '6px' }}>
              <Text strong style={{ fontSize: '11px', color: '#15803d', letterSpacing: '0.3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>5. KET QUA & KET LUAN</Text>
              <Badge count={conclusionVisits.length} style={{ backgroundColor: '#16a34a', fontWeight: 'bold', fontSize: '10px' }} />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: '720px', paddingRight: '2px' }}>
              {conclusionVisits.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '30px 0', fontSize: '11px', background: 'rgba(240, 253, 244, 0.5)', borderRadius: '6px', border: '1px dashed #bbf7d0' }}>Trong</div>
              ) : (
                conclusionVisits.map(renderVisitCard)
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Transfer Room Modal */}
      <Modal
        title="Điều phối Phân phòng & Bác sĩ thực hiện"
        open={transferVisible}
        onCancel={() => setTransferVisible(false)}
        onOk={handleSaveTransfer}
        confirmLoading={saving}
        okText="Xác nhận điều phối"
        cancelText="Đóng"
        width={640}
        className="queue-modal"
      >
        {selectedVisit && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
            <div className="transfer-patient-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Bệnh nhân: <strong>{selectedVisit.patient?.fullName?.toUpperCase()}</strong> (Mã LK: {selectedVisit.visitCode})</span>
              <Button 
                size="small" 
                type="primary" 
                ghost
                icon={<FileTextOutlined />} 
                onClick={() => setModalDetailsVisible(!modalDetailsVisible)}
                style={{ fontSize: '11px', height: '24px', padding: '0 8px', borderRadius: '4px', borderColor: '#059669', color: '#059669' }}
              >
                {modalDetailsVisible ? "Ẩn chi tiết" : "Xem chi tiết"}
              </Button>
            </div>

            {/* Collapsible Details Panel */}
            {modalDetailsVisible && (() => {
              const modalSpecialtyName = getSpecialtyName(selectedVisit);
              return (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px 16px', fontSize: '12px', color: '#334155' }}>
                  {selectedVisit.appointment ? (
                    <Row gutter={16}>
                      <Col span={12}>
                        <div style={{ fontWeight: 700, color: '#0284c7', marginBottom: '6px', textTransform: 'uppercase', fontSize: '11px' }}>Thông tin đặt lịch gốc</div>
                        <div style={{ marginBottom: '4px' }}>• <strong>Thời gian đặt:</strong> {selectedVisit.appointment.startTime} ngày {dayjs(selectedVisit.appointment.appointmentDate).format('DD/MM/YYYY')}</div>
                        <div style={{ marginBottom: '4px' }}>• <strong>Dịch vụ khám:</strong> {selectedVisit.appointment.service?.name || 'Khám tổng quát'}</div>
                        {modalSpecialtyName && <div style={{ marginBottom: '4px' }}>• <strong>Chuyên khoa:</strong> <span style={{ color: '#0369a1', fontWeight: 600 }}>{modalSpecialtyName}</span></div>}
                      </Col>
                      <Col span={12}>
                        <div style={{ fontWeight: 700, color: '#64748b', marginBottom: '6px', textTransform: 'uppercase', fontSize: '11px' }}>Liên hệ & Chỉ định</div>
                        <div style={{ marginBottom: '4px' }}>• <strong>Bác sĩ yêu cầu:</strong> {selectedVisit.appointment.doctor?.fullName || 'Bác sĩ bất kỳ'}</div>
                        <div style={{ marginBottom: '4px' }}>• <strong>Điện thoại:</strong> {selectedVisit.appointment.phone || selectedVisit.patient?.phone || 'N/A'}</div>
                      </Col>
                      {selectedVisit.appointment.notes && (
                        <Col span={24} style={{ marginTop: '8px' }}>
                          <div style={{ background: '#fff', padding: '6px 10px', borderRadius: '4px', border: '1px solid #f1f5f9', fontStyle: 'italic' }}>
                            <strong>Triệu chứng/Ghi chú:</strong> {selectedVisit.appointment.notes}
                          </div>
                        </Col>
                      )}
                    </Row>
                  ) : (
                    <Row gutter={16}>
                      <Col span={12}>
                        <div style={{ fontWeight: 700, color: '#0284c7', marginBottom: '6px', textTransform: 'uppercase', fontSize: '11px' }}>Thông tin hành chính</div>
                        <div style={{ marginBottom: '4px' }}>• <strong>Ngày sinh:</strong> {selectedVisit.patient?.dob && selectedVisit.patient.dob !== '1900-01-01' ? dayjs(selectedVisit.patient.dob).format('DD/MM/YYYY') : 'Chưa cập nhật'}</div>
                        <div style={{ marginBottom: '4px' }}>• <strong>Giới tính:</strong> {selectedVisit.patient?.gender === 'MALE' ? 'Nam' : selectedVisit.patient?.gender === 'FEMALE' ? 'Nữ' : 'Khác'}</div>
                        {modalSpecialtyName && <div style={{ marginBottom: '4px' }}>• <strong>Chuyên khoa khám:</strong> <span style={{ color: '#0369a1', fontWeight: 600 }}>{modalSpecialtyName}</span></div>}
                      </Col>
                      <Col span={12}>
                        <div style={{ fontWeight: 700, color: '#64748b', marginBottom: '6px', textTransform: 'uppercase', fontSize: '11px' }}>Thông tin tiếp nhận</div>
                        <div style={{ marginBottom: '4px' }}>• <strong>Điện thoại:</strong> {selectedVisit.patient?.phone || 'N/A'}</div>
                        <div style={{ marginBottom: '4px' }}>• <strong>Địa chỉ:</strong> {selectedVisit.patient?.address || 'N/A'}</div>
                      </Col>
                      {selectedVisit.reason && (
                        <Col span={24} style={{ marginTop: '8px' }}>
                          <div style={{ background: '#fff', padding: '6px 10px', borderRadius: '4px', border: '1px solid #f1f5f9', fontStyle: 'italic' }}>
                            <strong>Lý lý tiếp nhận:</strong> {selectedVisit.reason}
                          </div>
                        </Col>
                      )}
                    </Row>
                  )}
                </div>
              );
            })()}

            <div style={{ background: '#fff', border: '1px solid #edf2f7', padding: '16px', borderRadius: '8px', fontSize: '13px', marginBottom: '4px' }}>
              <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px' }}>
                <span>Dịch vụ chỉ định & Trạng thái</span>
                {selectedVisit.order ? (() => {
                  const items = selectedVisit.order.items || [];
                  const paidCount = items.filter(i => i.isPaid).length;
                  const totalCount = items.length;
                  const allPaid = totalCount > 0 && paidCount === totalCount;
                  const partialPaid = paidCount > 0 && paidCount < totalCount;

                  const completedCount = items.filter(i => i.status === 'COMPLETED').length;
                  const allCompleted = totalCount > 0 && completedCount === totalCount;
                  const partialCompleted = completedCount > 0 && completedCount < totalCount;
                  return (
                    <Space size={4}>
                      <Tag
                        color={allPaid ? 'green' : paidCount > 0 ? 'blue' : 'orange'}
                        style={{ margin: 0, fontSize: '10px' }}
                      >
                        {allPaid ? 'ĐÃ THANH TOÁN' : `ĐÃ TT ${paidCount}/${totalCount}`}
                      </Tag>
                      <Tag
                        color={allCompleted ? 'green' : partialCompleted ? 'blue' : 'orange'}
                        style={{ margin: 0, fontSize: '10px' }}
                      >
                        {allCompleted ? 'ĐÃ XONG TOÀN BỘ' : `ĐÃ XONG ${completedCount}/${totalCount}`}
                      </Tag>
                    </Space>
                  );
                })() : (
                  <Tag color="red" style={{ margin: 0, fontSize: '10px' }}>CHƯA CÓ HÓA ĐƠN</Tag>
                )}
              </div>

              {selectedVisit.order && selectedVisit.order.items?.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 110px', gap: 10, padding: '0 8px', color: '#64748b', fontWeight: 600, fontSize: 12 }}>
                    <span>Dịch vụ chỉ định</span>
                    <span>Thanh toán</span>
                    <span>Thực hiện</span>
                  </div>
                  {selectedVisit.order.items.map((item, idx) => (
                    <div key={item.id || idx} style={{ display: 'grid', gridTemplateColumns: '1fr 90px 110px', gap: 10, alignItems: 'center', background: '#f8fafc', padding: '8px 12px', borderRadius: 6 }}>
                      <span style={{ fontWeight: 600, color: '#0f172a', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }} title={item.service?.name}>{item.service?.name}</span>
                      <span>{getPaymentStatusTag(item)}</span>
                      <span>{getExecutionStatusTag(item)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: '#8c8c8c', fontStyle: 'italic', textAlign: 'center', padding: '12px 0' }}>
                  Chưa có dịch vụ chỉ định nào.
                </div>
              )}

              {selectedVisit.order && selectedVisit.order.items?.some(i => !i.isPaid) && (
                <div style={{ marginTop: 12, padding: '10px 12px', background: '#fff2e6', border: '1px solid #ffd8bf', borderRadius: 6, color: '#d46b08', fontSize: '11px', lineHeight: '1.4' }}>
                  ⚠️ <strong>Cảnh báo:</strong> Có dịch vụ chưa thanh toán. Vui lòng hướng dẫn bệnh nhân qua quầy thu ngân thanh toán trước khi điều phối vào phòng thực hiện CLS!
                </div>
              )}

              {/* Quick Add Service Form */}
              {selectedVisit.order && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #e2e8f0' }}>
                  {!showAddServiceForm ? (
                    <Button
                      type="dashed"
                      size="small"
                      icon={<PlusOutlined />}
                      onClick={() => setShowAddServiceForm(true)}
                      style={{ width: '100%', fontSize: '11px' }}
                    >
                      Thêm chỉ định dịch vụ khám/CLS nhanh
                    </Button>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: '11px', fontWeight: 600, color: '#4a5568' }}>Thêm dịch vụ chỉ định nhanh:</div>
                      <Row gutter={8}>
                        <Col span={12}>
                          <Select
                            placeholder="Chọn chuyên khoa"
                            size="small"
                            value={quickSpecialtyId}
                            onChange={handleQuickSpecialtyChange}
                            style={{ width: '100%', fontSize: '11px' }}
                          >
                            {specialties.map(spec => (
                              <Option key={spec.id} value={spec.id}>{spec.name}</Option>
                            ))}
                          </Select>
                        </Col>
                        <Col span={12}>
                          <Select
                            placeholder="Chọn dịch vụ"
                            size="small"
                            value={quickServiceId}
                            onChange={setQuickServiceId}
                            disabled={!quickSpecialtyId}
                            style={{ width: '100%', fontSize: '11px' }}
                          >
                            {filteredServices.map(svc => (
                              <Option key={svc.id} value={svc.id}>{svc.name}</Option>
                            ))}
                          </Select>
                        </Col>
                      </Row>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <Button size="small" style={{ fontSize: '11px' }} onClick={() => {
                          setShowAddServiceForm(false);
                          setQuickServiceId(undefined);
                          setQuickSpecialtyId(undefined);
                        }}>
                          Hủy
                        </Button>
                        <Button
                          type="primary"
                          size="small"
                          loading={addingService}
                          onClick={handleQuickAddService}
                          style={{ backgroundColor: '#059669', borderColor: '#059669', fontSize: '11px' }}
                        >
                          Thêm chỉ định
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        <Form form={formTransfer} layout="vertical" size="small">
          <Form.Item
            name="roomId"
            label="Phòng khám / Bộ phận cận lâm sàng đích:"
            rules={[{ required: true, message: 'Vui lòng chọn phòng điều phối đến' }]}
          >
            <Select
              placeholder="Chọn phòng khám"
              onChange={(val) => {
                setSelectedRoomId(val);
                formTransfer.setFieldsValue({ doctorId: undefined });
                fetchDoctorsForRoom(val);
              }}
            >
              {rooms.map((r) => (
                <Option key={r.id} value={r.id}>{r.name} ({r.type === 'CLINIC' ? 'Phòng khám' : 'Cận lâm sàng'})</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="doctorId"
            label="Bác sĩ nhận điều phối:"
          >
            <Select
              placeholder={
                !selectedRoomId
                  ? "Vui lòng chọn phòng khám trước"
                  : (roomDoctors.length === 0 && !loadingRoomDoctors
                    ? "Không có bác sĩ trực tại phòng này"
                    : "Bác sĩ nhận bệnh (Không bắt buộc)")
              }
              allowClear
              disabled={!selectedRoomId}
              loading={loadingRoomDoctors}
            >
              {roomDoctors.map((d) => (
                <Option key={d.id} value={d.id}>{d.fullName} ({d.nickname || 'Không có biệt danh'})</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="status"
            label="Trạng thái hàng đợi:"
            rules={[{ required: true, message: 'Vui lòng chọn trạng thái hàng đợi' }]}
          >
            <Select>
              <Option value="WAITING">Chờ khám / Chờ dịch vụ (Waiting)</Option>
              <Option value="IN_ROOM">Đang khám / Đang thực hiện (In Room)</Option>
              <Option value="COMPLETED">Đã xong ca (Completed)</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* Vital Signs Modal */}
      <Modal
        title="Cập nhật chỉ số sinh hiệu"
        open={vitalsVisible}
        onCancel={() => setVitalsVisible(false)}
        onOk={handleSaveVitals}
        confirmLoading={saving}
        okButtonProps={{ className: 'btn-save-vitals' }}
        okText="Lưu sinh hiệu"
        cancelText="Đóng"
        width={580}
        className="queue-modal"
      >
        {selectedVisit && (
          <div className="vitals-patient-banner">
            Bệnh nhân: <strong>{selectedVisit.patient?.fullName?.toUpperCase()}</strong> (Mã LK: {selectedVisit.visitCode})
          </div>
        )}
        <Form form={formVitals} layout="vertical" size="small">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="pulse" label="Mạch (nhịp/phút):">
                <InputNumber style={{ width: '100%' }} placeholder="bpm" min={30} max={250} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="bloodPressure" label="Huyết áp (mmHg):">
                <Input placeholder="Ví dụ: 120/80" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="temperature" label="Nhiệt độ (°C):">
                <InputNumber style={{ width: '100%' }} placeholder="°C" min={34} max={43} step={0.1} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="weight" label="Cân nặng (kg):">
                <InputNumber style={{ width: '100%' }} placeholder="kg" min={1} max={300} step={0.1} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="height" label="Chiều cao (cm):">
                <InputNumber style={{ width: '100%' }} placeholder="cm" min={30} max={250} step={0.5} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
