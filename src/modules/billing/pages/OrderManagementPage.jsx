import { useEffect, useState } from 'react';
import {
  Table, Button, Form, Select, InputNumber, Input, Space, Typography, message, Tooltip, Alert, Modal, Segmented,
  DatePicker, Spin, Row, Col, Dropdown,
} from 'antd';
import {
  MedicineBoxOutlined, CheckCircleOutlined, DeleteOutlined, PlusOutlined, PlayCircleOutlined, ArrowRightOutlined,
  FileTextOutlined, EditOutlined, UndoOutlined, SyncOutlined, MoreOutlined, ClockCircleOutlined, SolutionOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { visitService } from '../../../services/visitService';
import { medicalService } from '../../../services/medicalService';
import { billingService } from '../../../services/billingService';
import { attendanceService } from '../../../services/attendanceService';
import { scheduleService } from '../../../services/scheduleService';
import { roomService } from '../../../services/roomService';
import { staffService } from '../../../services/staffService';
import MedicalRecordDrawer from '../../clinical/components/MedicalRecordDrawer';
import { PageContainer, PageHeader, SectionCard, EmptyState, StatusTag } from '../../../components/Page/Page';
import usePermissions, { getActiveBranchId } from '../../../hooks/usePermissions';
import { VISIT_STATUS_META, ORDER_ITEM_STATUS_META, PRIORITY_META, compareVisitQueue } from '../../../constants/status';
import { formatCurrency, formatDate, GENDER_LABEL, EMPTY_TEXT, getAge, API_DATE_FORMAT } from '../../../utils/format';
import { DRADS } from '../../../constants/app';
import useDradsStates from '../components/useDradsStates';
import DradsReadButton from '../components/DradsReadButton';
import DradsResultInfo from '../components/DradsResultInfo';
import './CashierPage.css';
import ResultFilesUploader from '../components/ResultFilesUploader';
import './OrderManagementPage.css';

const { Text } = Typography;

const formatDateStr = (date) => dayjs(date).format(API_DATE_FORMAT);
const getTodayStr = () => formatDateStr(new Date());
const getWeekRange = () => {
  const today = dayjs();
  const monday = today.subtract((today.day() + 6) % 7, 'day');
  return { startDate: formatDateStr(monday), endDate: formatDateStr(monday.add(6, 'day')) };
};
const getMonthRange = () => ({
  startDate: formatDateStr(dayjs().startOf('month')),
  endDate: formatDateStr(dayjs().endOf('month')),
});

/** Giá niêm yết đang hiệu lực tại ngày chỉ định. */
const getActivePriceObjectAtDate = (prices, targetDate) => {
  if (!prices || prices.length === 0) return null;
  const listed = prices.filter((p) => p.priceType === 'LISTED');
  if (listed.length === 0) return prices[0] || null;
  const target = dayjs(targetDate).startOf('day');
  const eligible = listed.filter((p) => !dayjs(p.effectiveDate).startOf('day').isAfter(target));
  const pool = eligible.length ? eligible : listed;
  const sorted = [...pool].sort((a, b) => dayjs(a.effectiveDate).valueOf() - dayjs(b.effectiveDate).valueOf());
  return eligible.length ? sorted[sorted.length - 1] : sorted[0];
};

const DATE_FILTERS = [
  { value: 'TODAY', label: 'Hôm nay' },
  { value: 'WEEK', label: 'Tuần' },
  { value: 'MONTH', label: 'Tháng' },
  { value: 'CUSTOM', label: 'Ngày…' },
];

/** Trạng thái của lượt khám trong phạm vi phòng đang trực. */
const ROOM_STATUS_META = {
  WAITING: { label: 'Chờ thực hiện', color: 'orange' },
  IN_PROGRESS: { label: 'Đang thực hiện', color: 'blue' },
  WAITING_RESULTS: { label: 'Chờ kết quả', color: 'magenta' },
  DONE: { label: 'Hoàn thành', color: 'green' },
};
const ROOM_STATUS_KEYS = Object.keys(ROOM_STATUS_META);

const RESULT_STATUS_META = {
  PENDING: { label: 'Trả sau', color: 'warning' },
  COMPLETED: { label: 'Đã trả KQ', color: 'blue' },
};

const PAID_META = {
  true: { label: 'Đã thu', color: 'green' },
  false: { label: 'Chưa thu', color: 'orange' },
};

const TRANSFER_STATES = [
  { value: 'WAITING', label: 'Chờ vào phòng' },
  { value: 'CONCLUSION', label: 'Chờ kết luận' },
];

function AddOrderItemForm({
  orderCreatedAt,
  specialties,
  services,
  loadingServices,
  addingItem,
  onSpecialtyFilter,
  onAddItem,
  performableServiceIds,
}) {
  const [form] = Form.useForm();
  // Dịch vụ không phòng nào của cơ sở thực hiện được → khóa lại để bệnh nhân không bị kẹt sau khi thu tiền
  const canPerform = (sv) => !performableServiceIds || performableServiceIds.has(sv.id);
  const serviceOptions = [...services]
    .sort((a, b) => Number(canPerform(b)) - Number(canPerform(a)))
    .map((sv) => ({
      value: sv.id,
      label: canPerform(sv) ? sv.name : `${sv.name} · chưa có phòng thực hiện tại cơ sở`,
      disabled: !canPerform(sv),
    }));

  const handleSpecialtyChange = (specialtyId) => {
    form.setFieldsValue({ serviceId: undefined, price: 0 });
    onSpecialtyFilter(specialtyId);
  };

  const handleServiceChange = (serviceId) => {
    const selectedSvc = services.find((s) => s.id === serviceId);
    if (selectedSvc) {
      const targetDate = orderCreatedAt || new Date();
      const activePrice = getActivePriceObjectAtDate(selectedSvc.prices, targetDate);
      const amount = activePrice ? Number(activePrice.amount) : 0;
      form.setFieldsValue({ price: amount });
    }
  };

  const handleFinish = async (values) => {
    const ok = await onAddItem(values);
    if (ok) {
      form.resetFields(['specialtyId', 'serviceId', 'price']);
      form.setFieldsValue({ quantity: 1 });
    }
  };

  return (
    <Form form={form} layout="vertical" onFinish={handleFinish} className="order-add-form" initialValues={{ quantity: 1 }}>
      <Row gutter={8} align="bottom">
        <Col xs={24} md={7}>
          <Form.Item name="specialtyId" label="Chuyên khoa">
            <Select
              placeholder="Tất cả chuyên khoa"
              allowClear
              onChange={handleSpecialtyChange}
              showSearch
              optionFilterProp="label"
              options={specialties.map((sp) => ({ value: sp.id, label: sp.name }))}
            />
          </Form.Item>
        </Col>
        <Col xs={24} md={9}>
          <Form.Item name="serviceId" label="Dịch vụ" rules={[{ required: true, message: 'Chọn dịch vụ' }]}>
            <Select
              placeholder="Chọn dịch vụ"
              onChange={handleServiceChange}
              disabled={loadingServices || services.length === 0}
              loading={loadingServices}
              showSearch
              optionFilterProp="label"
              options={serviceOptions}
            />
          </Form.Item>
        </Col>
        <Col xs={12} md={4}>
          <Form.Item name="price" label="Đơn giá">
            <InputNumber disabled style={{ width: '100%' }} formatter={(v) => `${v ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')} />
          </Form.Item>
        </Col>
        <Col xs={6} md={2}>
          <Form.Item name="quantity" label="SL">
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Col>
        <Col xs={6} md={2}>
          <Form.Item label=" ">
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={addingItem} block aria-label="Thêm chỉ định" />
          </Form.Item>
        </Col>
      </Row>
    </Form>
  );
}

export default function OrderManagementPage() {
  const [visits, setVisits] = useState([]);
  const [statsVisits, setStatsVisits] = useState([]);
  const [loadingVisits, setLoadingVisits] = useState(false);
  const [searchVisitText, setSearchVisitText] = useState('');
  const [dateFilterType, setDateFilterType] = useState('TODAY');
  const [customDate, setCustomDate] = useState(getTodayStr());
  const [serviceFilterId, setServiceFilterId] = useState(undefined);
  // Mặc định 'Tất cả' (đã giới hạn theo ngày): ca chờ kết quả D-RADS/D-SONO không bị ẩn khỏi danh sách
  const [worklistScope, setWorklistScope] = useState('ALL');
  const [selectedVisit, setSelectedVisit] = useState(null);
  
  const [order, setOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);

  const [specialties, setSpecialties] = useState([]);
  const [services, setServices] = useState([]);
  const [allServices, setAllServices] = useState([]);
  const [loadingServices, setLoadingServices] = useState(false);

  const [addingItem, setAddingItem] = useState(false);
  
  const { currentUser, can } = usePermissions();
  const [activeAttendances, setActiveAttendances] = useState([]);
  const [myRoomIds, setMyRoomIds] = useState([]);
  
  const [rooms, setRooms] = useState([]);
  const [roomDoctors, setRoomDoctors] = useState([]);
  const [loadingRoomDoctors, setLoadingRoomDoctors] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState(undefined);
  const [transferVisible, setTransferVisible] = useState(false);
  const [emrOpen, setEmrOpen] = useState(false);
  const [formTransfer] = Form.useForm();
  const [savingTransfer, setSavingTransfer] = useState(false);

  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [selectedOrderItem, setSelectedOrderItem] = useState(null);
  const [resultNotes, setResultNotes] = useState('');
  const [savingResult, setSavingResult] = useState(false);
  
  const [activeBranchId, setActiveBranchId] = useState(getActiveBranchId());

  useEffect(() => {
    loadSpecialties();
    loadServiceFilterOptions();
  }, []);

  useEffect(() => {
    loadMetadata();
    setSelectedVisit(null);
    setOrder(null);
  }, [activeBranchId]);

  useEffect(() => {
    fetchVisits();
  }, [activeBranchId, currentUser?.staff?.id, currentUser?.roleName, dateFilterType, customDate, serviceFilterId]);

  useEffect(() => {
    const handleBranchChange = () => {
      setActiveBranchId(getActiveBranchId());
    };
    window.addEventListener('branchChanged', handleBranchChange);
    return () => window.removeEventListener('branchChanged', handleBranchChange);
  }, []);

  const loadMetadata = async () => {
    if (!activeBranchId) return;
    try {
      const roomList = await roomService.getRooms(activeBranchId);
      setRooms(roomList.filter((r) => r.isActive));
    } catch (err) {
      console.error('Error loading metadata:', err);
    }
  };

  // Bác sĩ/kỹ thuật viên phải điểm danh ca trực mới được tiếp nhận; đồng bộ phòng trực từ lịch/phân công
  useEffect(() => {
    if (!currentUser?.staff) return;
    const staffId = currentUser.staff.id;
    const today = getTodayStr();
    Promise.all([
      attendanceService.getTodayStatus(staffId, today).catch(() => []),
      scheduleService.getSchedules({ staffIds: [staffId], startDate: today, endDate: today }).catch(() => []),
      staffService.getStaff(staffId).catch(() => null),
    ]).then(([attList, schedList, staffDetail]) => {
      const checkedIn = attList.filter((a) => a.status === 'CHECKED_IN' && !a.checkOutTime);
      setActiveAttendances(checkedIn);

      const branchShifts = (schedList[0]?.shifts || []).filter((s) => s.branchId === activeBranchId);
      const shiftRoomIds = checkedIn
        .map((a) => branchShifts.find((s) => s.shiftId === a.shiftId)?.roomId)
        .filter(Boolean);
      const assignedRoomIds = (staffDetail?.assignments || [])
        .filter((a) => a.branchId === activeBranchId && a.roomId)
        .map((a) => a.roomId);
      setMyRoomIds(Array.from(new Set([...shiftRoomIds, ...assignedRoomIds])));
    });
  }, [currentUser, activeBranchId]);

  const fetchStatsVisits = async () => {
    if (!activeBranchId) return;
    try {
      const today = new Date();
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(today.getDate() - 7);

      const params = {
        branchId: activeBranchId,
        startDate: formatDateStr(sevenDaysAgo),
        endDate: formatDateStr(today),
      };

      const list = await visitService.getVisits(params);
      setStatsVisits(list);
    } catch (err) {
      console.error("Error loading queue stats:", err);
    }
  };

  const fetchVisits = async () => {
    if (!activeBranchId || !currentUser) return;
    try {
      setLoadingVisits(true);
      fetchStatsVisits(); // Load total clinic stats concurrently

      const params = {
        branchId: activeBranchId,
      };

      if (dateFilterType === 'TODAY') {
        params.date = getTodayStr();
      } else if (dateFilterType === 'WEEK') {
        const week = getWeekRange();
        params.startDate = week.startDate;
        params.endDate = week.endDate;
      } else if (dateFilterType === 'MONTH') {
        const month = getMonthRange();
        params.startDate = month.startDate;
        params.endDate = month.endDate;
      } else if (dateFilterType === 'CUSTOM') {
        params.date = customDate;
      }

      if (serviceFilterId) {
        params.serviceId = serviceFilterId;
      }

      const list = await visitService.getVisits(params);
      setVisits([...list].sort(compareVisitQueue));
      if (selectedVisit && !list.some((item) => item.id === selectedVisit.id)) {
        setSelectedVisit(null);
        setOrder(null);
      }
    } catch (err) {
      console.error(err);
      message.error('Không thể tải danh sách lượt khám theo bộ lọc');
    } finally {
      setLoadingVisits(false);
    }
  };

  const loadSpecialties = async () => {
    try {
      const list = await medicalService.getSpecialties();
      setSpecialties(list.filter(s => s.isActive));
    } catch (err) {
      console.error(err);
    }
  };

  const loadServiceFilterOptions = async () => {
    try {
      const list = await medicalService.getServices();
      const active = list.filter((s) => s.isActive);
      setAllServices(active);
      setServices((prev) => (prev.length === 0 ? active : prev));
    } catch (err) {
      console.error(err);
    }
  };

  const handleSpecialtyFilter = async (specialtyId) => {
    if (!specialtyId) {
      setServices(allServices);
      return;
    }

    try {
      setLoadingServices(true);
      const svcList = await medicalService.getServices({ specialtyId, isActive: true });
      setServices(svcList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingServices(false);
    }
  };

  const handleSelectVisit = async (visit) => {
    setSelectedVisit(visit);
    fetchOrder(visit.id);
  };

  const fetchOrder = async (visitId) => {
    try {
      setLoadingOrder(true);
      const data = await billingService.getOrderByVisit(visitId);
      setOrder(data);
    } catch (err) {
      console.error(err);
      message.error('Không tải được phiếu chỉ định');
    } finally {
      setLoadingOrder(false);
    }
  };

  const handleAddItem = async (values) => {
    if (!order) return false;
    try {
      setAddingItem(true);
      const updatedOrder = await billingService.addOrderItem(order.id, {
        serviceId: values.serviceId,
        quantity: values.quantity,
        price: values.price,
      });
      setOrder(updatedOrder);
      message.success('Đã thêm chỉ định');
      setServices(allServices);
      return true;
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không thể thêm dịch vụ');
      return false;
    } finally {
      setAddingItem(false);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!order) return;
    try {
      const updatedOrder = await billingService.deleteOrderItem(order.id, itemId);
      setOrder(updatedOrder);
      message.success('Đã xóa chỉ định');
    } catch (err) {
      console.error(err);
      message.error('Không thể xóa dịch vụ');
    }
  };

  const handleAcceptPatient = async () => {
    if (!selectedVisit) return;
    try {
      const doctorId = currentUser?.staff?.id;
      const updatedVisit = await visitService.acceptPatient(selectedVisit.id, doctorId);
      setSelectedVisit(updatedVisit);
      message.success('Đã tiếp nhận bệnh nhân');
      // Bệnh nhân chuyển sang "Đang thực hiện": đổi bộ lọc theo để không "biến mất" khỏi danh sách
      setWorklistScope('IN_PROGRESS');
      fetchVisits();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không tiếp nhận được bệnh nhân');
    }
  };

  const handleCompletePatient = async () => {
    if (!selectedVisit) return;
    try {
      // Khám lâm sàng xong → đóng mục dịch vụ khám của phòng khám (nếu không, bước kết luận bị chặn vì "còn dịch vụ chưa xong")
      const clinicRoom = rooms.find((r) => r.id === selectedVisit.currentRoomId && r.type === 'CLINIC');
      const examItems = (order?.items || []).filter(
        (i) =>
          clinicRoom &&
          (clinicRoom.serviceIds || []).includes(i.serviceId) &&
          // Dịch vụ chưa thu tiền: để backend tự đóng khi hoàn thành khám (API cập nhật dòng chặn dịch vụ chưa thanh toán)
          i.isPaid &&
          !['COMPLETED', 'CANCELLED'].includes(i.status),
      );
      for (const item of examItems) {
        await billingService.updateOrderItem(order.id, item.id, {
          status: 'COMPLETED',
          resultStatus: 'COMPLETED',
          resultNotes: item.resultNotes || 'Đã khám lâm sàng',
          performedById: currentUser?.staff?.id,
        });
      }
      const updatedVisit = await visitService.completePatient(selectedVisit.id);
      setSelectedVisit(updatedVisit);
      message.success(updatedVisit?.status === 'COMPLETED' ? 'Đã kết thúc lượt khám' : 'Đã hoàn thành khám lâm sàng');
      fetchVisits();
      if (examItems.length) fetchOrder(selectedVisit.id);
      const unpaid = (order?.items || []).filter((i) => i.status !== 'CANCELLED' && !i.isPaid);
      if (unpaid.length) {
        // Quy trình phòng khám: còn tiền chưa thu → bệnh nhân ra quầy thu ngân, thu ngân thu rồi điều phối sang CLS.
        // Không bật hộp điều phối ở đây (chưa thu tiền thì chưa vào được phòng CLS).
        const due = unpaid.reduce((sum, i) => sum + Number(i.price || 0) * (i.quantity || 1), 0);
        const clinicServiceIds = clinicRoom?.serviceIds || [];
        const needsServices = unpaid.some((i) => !clinicServiceIds.includes(i.serviceId));
        Modal.info({
          title: 'Mời bệnh nhân ra quầy thu ngân',
          content: needsServices
            ? `Còn ${unpaid.length} dịch vụ chưa thanh toán (${due.toLocaleString('vi-VN')}đ). Sau khi thu tiền, thu ngân điều phối bệnh nhân sang phòng thực hiện dịch vụ; có kết quả thì bệnh nhân quay lại phòng khám để kết luận.`
            : `Bệnh nhân còn ${due.toLocaleString('vi-VN')}đ tiền khám chưa thanh toán. Thanh toán xong, thu ngân kết thúc lượt khám; bệnh án/đơn thuốc đã hoàn tất sẽ hiện trên ứng dụng của bệnh nhân.`,
          okText: 'Đã hiểu',
        });
      } else if (updatedVisit?.status && updatedVisit.status !== 'COMPLETED') {
        handleOpenTransfer(updatedVisit);
      }
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không thể hoàn thành lượt khám');
    }
  };

  const handleCompleteRoomServices = async () => {
    if (!selectedVisit || !order) return;
    const roomId = selectedVisit.currentRoomId;
    const currentRoom = roomId ? rooms.find(r => r.id === roomId) : null;
    if (!currentRoom) return;
    
    const serviceIds = currentRoom.serviceIds || [];
    const roomItems = order.items?.filter(item => serviceIds.includes(item.serviceId) && item.status !== 'COMPLETED') || [];
    
    if (roomItems.length === 0) {
      // Phòng đã xong → chuyển thẳng sang điều phối bước tiếp theo
      handleOpenTransfer(selectedVisit, order.items);
      return;
    }
    
    try {
      setLoadingOrder(true);
      for (const item of roomItems) {
        await billingService.updateOrderItem(order.id, item.id, {
          status: 'COMPLETED',
          resultStatus: 'COMPLETED',
          resultNotes: item.resultNotes || 'Đã thực hiện',
          performedById: currentUser?.staff?.id
        });
      }
      message.success('Đã hoàn tất dịch vụ của phòng');
      fetchOrder(selectedVisit.id);
      fetchVisits();
      const updatedVisit = await visitService.getVisitById(selectedVisit.id);
      setSelectedVisit(updatedVisit);
      const doneIds = new Set(roomItems.map((i) => i.id));
      handleOpenTransfer(
        updatedVisit,
        (order.items || []).map((i) => (doneIds.has(i.id) ? { ...i, status: 'COMPLETED' } : i)),
      );
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không thể hoàn tất các dịch vụ');
    } finally {
      setLoadingOrder(false);
    }
  };

  const fetchDoctorsForRoom = async (roomId) => {
    if (!roomId) {
      setRoomDoctors([]);
      return;
    }
    try {
      setLoadingRoomDoctors(true);
      const today = getTodayStr();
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

  // Gợi ý bước tiếp theo khi rời phòng CLS: phòng CLS còn dịch vụ chưa làm → về phòng khám chờ kết luận
  const suggestNextStep = (visit, items) => {
    const currentRoom = rooms.find((r) => r.id === visit.currentRoomId);
    if (!currentRoom || currentRoom.type === 'CLINIC') return null;
    const activeItems = (items || []).filter((i) => i.status !== 'CANCELLED');
    const pendingIds = activeItems.filter((i) => i.status !== 'COMPLETED').map((i) => i.serviceId);
    const nextServiceRoom = rooms.find(
      (r) => r.id !== currentRoom.id && r.type !== 'CLINIC' && (r.serviceIds || []).some((id) => pendingIds.includes(id)),
    );
    if (nextServiceRoom) return { roomId: nextServiceRoom.id, doctorId: undefined, status: 'WAITING' };
    // Mọi phòng khám có dịch vụ khám của lượt này (nhiều phòng có thể cùng dịch vụ, vd Nội 1 & Nội 2)
    const candidates = rooms.filter(
      (r) => r.type === 'CLINIC' && (r.serviceIds || []).some((id) => activeItems.some((i) => i.serviceId === id)),
    );
    const clinicRoom = candidates[0] || rooms.find((r) => r.type === 'CLINIC');
    if (!clinicRoom) return null;
    const examItem = activeItems.find((i) => (clinicRoom.serviceIds || []).includes(i.serviceId) && i.performedById)
      || activeItems.find((i) => (clinicRoom.serviceIds || []).includes(i.serviceId));
    return {
      roomId: clinicRoom.id,
      candidateRoomIds: candidates.map((r) => r.id),
      doctorId: examItem?.performedById || undefined,
      status: 'CONCLUSION',
    };
  };

  /** Trả về đúng phòng khám của bác sĩ đã khám (theo phân công phòng của bác sĩ đó tại cơ sở). */
  const resolveExamDoctorRoom = async (suggestion) => {
    if (!suggestion?.doctorId || (suggestion.candidateRoomIds || []).length < 2) return suggestion;
    const doctor = await staffService.getStaff(suggestion.doctorId).catch(() => null);
    const roomId = (doctor?.assignments || [])
      .filter((a) => a.branchId === activeBranchId && a.roomId)
      .map((a) => a.roomId)
      .find((id) => suggestion.candidateRoomIds.includes(id));
    return roomId ? { ...suggestion, roomId } : suggestion;
  };

  const handleOpenTransfer = async (visit, items = order?.items) => {
    formTransfer.resetFields();

    const suggestion = await resolveExamDoctorRoom(suggestNextStep(visit, items));
    const initialRoomId = suggestion?.roomId || visit.currentRoomId || undefined;
    setSelectedRoomId(initialRoomId);

    formTransfer.setFieldsValue({
      roomId: initialRoomId,
      doctorId: suggestion ? suggestion.doctorId : visit.currentDoctorId || undefined,
      status: suggestion?.status || 'WAITING',
    });
    
    if (initialRoomId) {
      fetchDoctorsForRoom(initialRoomId);
    } else {
      setRoomDoctors([]);
    }
    
    setTransferVisible(true);
  };

  const handleSaveTransfer = async () => {
    if (!selectedVisit) return;
    try {
      const values = await formTransfer.validateFields();
      setSavingTransfer(true);
      
      const targetRoom = rooms.find((r) => r.id === values.roomId);
      const isClinic = targetRoom?.type === 'CLINIC';
      const statusByChoice = {
        WAITING: isClinic ? 'WAITING_CLINICAL_EXAM' : 'WAITING_SERVICE',
        IN_PROGRESS: isClinic ? 'IN_CLINICAL_EXAM' : 'IN_SERVICE',
        CONCLUSION: 'WAITING_CONCLUSION',
      };
      const status = statusByChoice[values.status] || statusByChoice.WAITING;

      const updatedVisit = await visitService.transferRoom(selectedVisit.id, {
        roomId: values.roomId,
        doctorId: values.doctorId,
        status: status
      });

      message.success(`Đã điều phối tới ${targetRoom?.name || 'phòng mới'}`);
      setSelectedVisit(updatedVisit);
      setTransferVisible(false);
      fetchVisits();
    } catch (err) {
      if (err?.errorFields) return;
      message.error(err.response?.data?.message || 'Điều phối thất bại. Kiểm tra lịch trực và điểm danh của bác sĩ.');
    } finally {
      setSavingTransfer(false);
    }
  };

  const handleSaveResult = async (itemId, newStatus, newResultStatus, newResultNotes, customPerformedById = undefined) => {
    if (!order) return;
    try {
      const performedById = customPerformedById !== undefined ? customPerformedById : currentUser?.staff?.id;
      const updatedOrder = await billingService.updateOrderItem(order.id, itemId, {
        status: newStatus,
        resultStatus: newResultStatus,
        resultNotes: newResultNotes,
        performedById
      });
      setOrder(updatedOrder);
      const performerCleared = customPerformedById === null;
      message.success(
        newStatus === 'COMPLETED'
          ? 'Đã lưu kết quả dịch vụ'
          : newStatus === 'IN_PROGRESS'
            ? 'Đã bắt đầu thực hiện dịch vụ'
            : performerCleared
              ? 'Đã trả chỉ định về hàng chờ'
              : 'Đã nhận việc',
      );
      // Làm mới danh sách/lượt ở nền: không bắt người dùng chờ (modal đóng ngay khi lưu xong)
      fetchVisits();
      if (selectedVisit) {
        visitService
          .getVisitById(selectedVisit.id)
          .then(setSelectedVisit)
          .catch(() => {});
      }
      return true;
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không lưu được kết quả');
      return false;
    }
  };

  // [Làm mới]: tải lại danh sách, lượt + phiếu đang mở và trạng thái D-RADS (trước chỉ tải danh sách)
  const handleRefreshAll = () => {
    fetchVisits();
    if (selectedVisit) {
      fetchOrder(selectedVisit.id);
      visitService
        .getVisitById(selectedVisit.id)
        .then(setSelectedVisit)
        .catch(() => {});
    }
    drads.reload();
  };

  const handleOpenResultModal = (item) => {
    setSelectedOrderItem(item);
    setResultNotes(item.resultNotes || '');
    setResultModalVisible(true);
  };

  const handleSaveResultFromModal = async () => {
    if (!selectedOrderItem) return;
    setSavingResult(true);
    const ok = await handleSaveResult(selectedOrderItem.id, 'COMPLETED', 'COMPLETED', resultNotes);
    setSavingResult(false);
    if (!ok) return; // lỗi: giữ modal để sửa/lưu lại, không mất nội dung đã nhập
    setResultModalVisible(false);
    setSelectedOrderItem(null);
    setResultNotes('');
  };

  const getVisitRoomStatus = (v) => {
    const roomId = v.currentRoomId;
    if (!roomId) return 'WAITING';
    
    const currentRoom = rooms.find(r => r.id === roomId);
    if (!currentRoom) return 'WAITING';
    
    if (currentRoom.type === 'CLINIC') {
      if (['WAITING_CLINICAL_EXAM', 'WAITING_CONCLUSION', 'ALL_SERVICES_DONE'].includes(v.status)) {
        return 'WAITING';
      }
      if (['IN_CLINICAL_EXAM', 'IN_CONCLUSION'].includes(v.status)) {
        return 'IN_PROGRESS';
      }
      if (v.status === 'WAITING_RESULTS') {
        return 'WAITING_RESULTS';
      }
      return 'DONE';
    }
    
    const orderItems = v.order?.items || [];
    const serviceIds = currentRoom.serviceIds || [];
    const roomItems = orderItems.filter(item => serviceIds.includes(item.serviceId));
    
    if (roomItems.length === 0) {
      return 'WAITING';
    }
    
    const allDone = roomItems.every(item => item.status === 'COMPLETED' && item.resultStatus !== 'PENDING');
    if (allDone) {
      return 'DONE';
    }
    
    const hasWaitingResults = roomItems.some(item => item.status === 'COMPLETED' && item.resultStatus === 'PENDING');
    if (hasWaitingResults) {
      return 'WAITING_RESULTS';
    }
    
    const anyActive = roomItems.some(item => item.status === 'IN_PROGRESS' || item.status === 'COMPLETED' || item.performedById);
    // Đã tiếp nhận vào phòng CLS (IN_SERVICE) thì tính là đang thực hiện dù chưa bắt đầu dịch vụ nào
    if (anyActive || v.status === 'IN_SERVICE') {
      return 'IN_PROGRESS';
    }

    return 'WAITING';
  };

  const baseVisits = visits.filter(v => {
    if (currentUser?.staff?.id) {
      const doctorId = currentUser.staff.id;
      const isAssignedToMe = v.currentDoctorId === doctorId || (v.currentRoomId && myRoomIds.includes(v.currentRoomId));
      if (!isAssignedToMe) return false;
    }
    
    const term = searchVisitText.toLowerCase();
    const patientName = v.patient?.fullName?.toLowerCase() || '';
    const visitCode = v.visitCode?.toLowerCase() || '';
    const phone = v.patient?.phone || '';
    return patientName.includes(term) || visitCode.includes(term) || phone.includes(term);
  });

  const filteredVisits = baseVisits.filter(v => {
    if (worklistScope !== 'ALL') {
      return getVisitRoomStatus(v) === worklistScope;
    }
    return true;
  });

  const getRoomScopedOrderItems = () => {
    const items = order?.items || [];
    const roomId = selectedVisit?.currentRoomId;
    const currentRoom = roomId ? rooms.find((room) => room.id === roomId) : null;
    const serviceIds = currentRoom?.serviceIds || [];
    if (!currentRoom || currentRoom.type === 'CLINIC' || serviceIds.length === 0) {
      return items;
    }
    return items.filter((item) => serviceIds.includes(item.serviceId));
  };

  const myStaffId = currentUser?.staff?.id;
  const notOnDuty = !!currentUser?.staff && activeAttendances.length === 0;
  const currentRoom = rooms.find((r) => r.id === selectedVisit?.currentRoomId);
  const isServiceRoom = !!currentRoom && currentRoom.type !== 'CLINIC';
  const roomItems = getRoomScopedOrderItems();
  // Kết nối D-RADS: bác sĩ bấm [Đọc] trên dòng CĐHA đã thu tiền, kết quả đã duyệt tự về đây
  const drads = useDradsStates(roomItems, activeBranchId);
  const canReadOnDrads = (r) =>
    drads.enabled &&
    r.isPaid &&
    r.status !== 'CANCELLED' &&
    r.service?.category === DRADS.SERVICE_CATEGORY &&
    DRADS.READER_TITLES.includes(currentUser?.staff?.title);
  // Chưa tải được phòng thì không khóa gì (tránh khóa nhầm toàn bộ danh mục)
  const performableServiceIds = rooms.length ? new Set(rooms.flatMap((r) => r.serviceIds || [])) : null;
  const roomTotal = roomItems.reduce((s, i) => s + Number(i.price) * i.quantity, 0);

  const renderItemActions = (record) => {
    const isMine = record.performedById === myStaffId;
    const canEdit = !record.performedById || isMine;
    const performer = record.performedBy?.fullName || 'bác sĩ khác';
    const lockedTip = `Chỉ ${performer} (người đã nhận) mới thao tác được`;

    if (record.status === 'PENDING') {
      if (!record.isPaid) {
        return (
          <Space size={4}>
            <Text type="secondary" style={{ fontSize: 12 }}>Chờ thu tiền</Text>
            {can('canOrderServices') && (
              <Tooltip title="Xóa chỉ định chưa thu">
                <Button type="text" danger icon={<DeleteOutlined />} aria-label="Xóa" onClick={() => Modal.confirm({
                  title: `Xóa chỉ định ${record.service?.name}?`,
                  okText: 'Xóa',
                  okButtonProps: { danger: true },
                  cancelText: 'Giữ lại',
                  onOk: () => handleDeleteItem(record.id),
                })} />
              </Tooltip>
            )}
          </Space>
        );
      }
      if (!record.performedById) {
        return <Button icon={<PlayCircleOutlined />} onClick={() => handleSaveResult(record.id, 'PENDING', 'NONE', '')}>Nhận việc</Button>;
      }
      if (!isMine) {
        return <Tooltip title={lockedTip}><Text type="secondary" style={{ fontSize: 12 }}>{performer} đã nhận</Text></Tooltip>;
      }
      return (
        <Space size={4}>
          <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => handleSaveResult(record.id, 'IN_PROGRESS', 'NONE', '')}>Bắt đầu</Button>
          <Tooltip title="Trả chỉ định về hàng chờ">
            <Button type="text" icon={<UndoOutlined />} aria-label="Hủy nhận" onClick={() => handleSaveResult(record.id, 'PENDING', 'NONE', '', null)} />
          </Tooltip>
        </Space>
      );
    }

    if (record.status === 'IN_PROGRESS') {
      return (
        <Space size={4}>
          <Tooltip title={canEdit ? '' : lockedTip}>
            <Button type="primary" icon={<CheckCircleOutlined />} disabled={!canEdit} onClick={() => handleOpenResultModal(record)}>Nhập KQ</Button>
          </Tooltip>
          <Dropdown
            disabled={!canEdit}
            trigger={['click']}
            menu={{
              items: [
                { key: 'later', icon: <ClockCircleOutlined />, label: 'Đã làm, trả kết quả sau' },
                { key: 'undo', icon: <UndoOutlined />, label: 'Quay lại chờ làm' },
              ],
              onClick: ({ key }) =>
                key === 'later'
                  ? handleSaveResult(record.id, 'COMPLETED', 'PENDING', '')
                  : handleSaveResult(record.id, 'PENDING', 'NONE', ''),
            }}
          >
            <Button type="text" icon={<MoreOutlined />} aria-label="Thêm thao tác" />
          </Dropdown>
        </Space>
      );
    }

    if (record.status === 'COMPLETED' && can('canExecuteLaboratory')) {
      const pending = record.resultStatus === 'PENDING';
      return (
        <Tooltip title={canEdit ? '' : lockedTip}>
          <Button
            type={pending ? 'primary' : 'text'}
            ghost={pending}
            icon={pending ? <FileTextOutlined /> : <EditOutlined />}
            disabled={!canEdit}
            onClick={() => handleOpenResultModal(record)}
          >
            {pending ? 'Viết KQ' : 'Sửa KQ'}
          </Button>
        </Tooltip>
      );
    }
    return null;
  };

  const orderItemColumns = [
    {
      title: 'Dịch vụ',
      key: 'serviceName',
      render: (_, r) => (
        <div style={{ minWidth: 0 }}>
          <Text strong>{r.service?.name}</Text>
          <div style={{ fontSize: 11, color: '#8c8c8c' }}>
            {[r.service?.code, r.performedBy?.fullName && `Thực hiện: ${r.performedBy.fullName}`].filter(Boolean).join(' · ')}
          </div>
          {r.resultNotes && <div className="order-result-note">{r.resultNotes}</div>}
          <DradsResultInfo state={drads.byItem[r.id]} />
        </div>
      ),
    },
    { title: 'Thành tiền', key: 'total', align: 'right', width: 110, render: (_, r) => formatCurrency(Number(r.price) * r.quantity) },
    { title: 'Thu', key: 'isPaid', align: 'center', width: 80, render: (_, r) => <StatusTag status={String(!!r.isPaid)} meta={PAID_META} /> },
    {
      title: 'Thực hiện',
      key: 'status',
      width: 130,
      render: (_, r) => (
        <Space size={2} orientation="vertical">
          <StatusTag status={r.status} meta={ORDER_ITEM_STATUS_META} />
          {r.status === 'COMPLETED' && RESULT_STATUS_META[r.resultStatus] && <StatusTag status={r.resultStatus} meta={RESULT_STATUS_META} />}
        </Space>
      ),
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      width: 230,
      fixed: 'right',
      render: (_, r) =>
        canReadOnDrads(r) ? (
          <Space size={4}>
            <DradsReadButton
              orderItemId={r.id}
              label={drads.byItem[r.id]?.externalStatus === 'VERIFIED' ? 'Xem' : 'Đọc'}
              onOpened={drads.reload}
              // Ca đã duyệt chỉ còn xem kết quả: không cần nhắc thiếu CCCD
              missingCccd={!selectedVisit?.patient?.cccd && drads.byItem[r.id]?.externalStatus !== 'VERIFIED'}
            />
            {renderItemActions(r)}
          </Space>
        ) : (
          renderItemActions(r) ?? <Text type="secondary">{EMPTY_TEXT}</Text>
        ),
    },
  ];

  const canAccept = selectedVisit && (
    ['WAITING_CLINICAL_EXAM', 'WAITING_CONCLUSION', 'WAITING_SERVICE'].includes(selectedVisit.status) ||
    (!isServiceRoom && selectedVisit.status === 'ALL_SERVICES_DONE')
  ) && can('canPerformExam');
  const canComplete = selectedVisit && ['IN_CLINICAL_EXAM', 'IN_CONCLUSION'].includes(selectedVisit.status) && can('canConcludeExam');
  // Bệnh án ghi tại phòng khám lâm sàng; phòng CLS chỉ nhập kết quả dịch vụ
  const canViewEmr = !!selectedVisit && !isServiceRoom && (can('canPerformExam') || can('canConcludeExam'));
  const canEditEmr = can('canPerformExam') || can('canConcludeExam');
  const canAddService = order && selectedVisit && !['COMPLETED', 'CANCELLED'].includes(selectedVisit.status) && can('canOrderServices');

  const countBy = (list) => ROOM_STATUS_KEYS.reduce((acc, k) => ({ ...acc, [k]: list.filter((v) => getVisitRoomStatus(v) === k).length }), {});
  const scopeCounts = countBy(baseVisits);
  const weekCounts = countBy(statsVisits);

  const renderVisitList = () => (
    <SectionCard bodyPadding={false} className="cashier-list">
      <div className="cashier-list__tools">
        <Segmented size="small" block value={dateFilterType} onChange={setDateFilterType} options={DATE_FILTERS} />
        {dateFilterType === 'CUSTOM' && (
          <DatePicker
            value={dayjs(customDate)}
            format="DD/MM/YYYY"
            allowClear={false}
            onChange={(d) => setCustomDate(d ? formatDateStr(d) : getTodayStr())}
            style={{ width: '100%' }}
          />
        )}
        <Select
          placeholder="Lọc theo dịch vụ"
          value={serviceFilterId}
          onChange={setServiceFilterId}
          allowClear
          showSearch
          optionFilterProp="label"
          options={allServices.map((sv) => ({ value: sv.id, label: `${sv.code || ''} ${sv.name}`.trim() }))}
        />
        <Input.Search placeholder="Tên, mã lượt, SĐT" allowClear value={searchVisitText} onChange={(e) => setSearchVisitText(e.target.value)} />
        <Select
          value={worklistScope}
          onChange={setWorklistScope}
          options={[
            ...ROOM_STATUS_KEYS.map((k) => ({ value: k, label: `${ROOM_STATUS_META[k].label} (${scopeCounts[k]})` })),
            { value: 'ALL', label: `Tất cả (${baseVisits.length})` },
          ]}
        />
        <Text type="secondary" style={{ fontSize: 11 }}>
          7 ngày qua: {ROOM_STATUS_KEYS.map((k) => `${weekCounts[k]} ${ROOM_STATUS_META[k].label.toLowerCase()}`).join(' · ')}
        </Text>
      </div>
      <div className="cashier-list__items">
        {loadingVisits ? (
          <div style={{ padding: 24, textAlign: 'center' }}><Spin /></div>
        ) : filteredVisits.length === 0 ? (
          <EmptyState description="Không có bệnh nhân trong danh sách này" />
        ) : (
          filteredVisits.map((v) => (
            <button
              type="button"
              key={v.id}
              className={`cashier-order${selectedVisit?.id === v.id ? ' is-active' : ''}`}
              onClick={() => handleSelectVisit(v)}
            >
              <div className="cashier-order__row">
                <span className="cashier-order__name">
                  <span
                    className={`order-queue-no${v.priorityLevel === 'EMERGENCY' ? ' is-emergency' : v.priorityLevel === 'PRIORITY' ? ' is-priority' : ''}`}
                    title={PRIORITY_META[v.priorityLevel]?.label}
                  >
                    {v.queueCode || v.queueNumber}
                  </span>{' '}
                  {v.patient?.fullName}
                </span>
                <StatusTag status={getVisitRoomStatus(v)} meta={ROOM_STATUS_META} />
              </div>
              <div className="cashier-order__meta queue-card__ellipsis">
                {!v.patient?.cccd && (
                  // Đặt đầu dòng phụ để không bị cắt cùng họ tên dài
                  <span className="order-no-cccd" title="Bệnh nhân chưa có CCCD (vẫn đọc D-RADS được)">
                    Chưa có CCCD ·{' '}
                  </span>
                )}
                {v.visitCode} · {v.reason || 'Khám tổng quát'}
              </div>
            </button>
          ))
        )}
      </div>
    </SectionCard>
  );

  const renderDetail = () => {
    if (!selectedVisit) {
      return (
        <SectionCard>
          <EmptyState description="Chọn bệnh nhân trong danh sách để khám và chỉ định dịch vụ" />
        </SectionCard>
      );
    }
    const p = selectedVisit.patient;
    const age = getAge(p?.dob);
    return (
      <SectionCard
        title={
          <Space size={8}>
            <span>{p?.fullName}</span>
            <StatusTag status={selectedVisit.status} meta={VISIT_STATUS_META} />
          </Space>
        }
        extra={
          <Space size={4} wrap>
            {canAccept && (
              <Tooltip title={notOnDuty ? 'Cần điểm danh ca trực hôm nay' : ''}>
                <Button type="primary" icon={<PlayCircleOutlined />} disabled={notOnDuty} onClick={handleAcceptPatient}>Tiếp nhận</Button>
              </Tooltip>
            )}
            {canComplete && (
              <Tooltip title={notOnDuty ? 'Cần điểm danh ca trực hôm nay' : ''}>
                <Button type="primary" icon={<CheckCircleOutlined />} disabled={notOnDuty} onClick={handleCompletePatient}>Hoàn thành khám</Button>
              </Tooltip>
            )}
            {isServiceRoom && (
              <Button icon={<CheckCircleOutlined />} onClick={() => {
                const pendingInRoom = (order?.items || []).some(
                  (i) => (currentRoom.serviceIds || []).includes(i.serviceId) && !['COMPLETED', 'CANCELLED'].includes(i.status),
                );
                if (!pendingInRoom) {
                  handleCompleteRoomServices();
                  return;
                }
                Modal.confirm({
                title: `Hoàn tất mọi dịch vụ của ${currentRoom.name}?`,
                content: 'Các dịch vụ chưa có kết quả sẽ được ghi "Đã thực hiện".',
                okText: 'Hoàn tất',
                cancelText: 'Quay lại',
                onOk: handleCompleteRoomServices,
                });
              }}>
                Hoàn tất phòng
              </Button>
            )}
            {canViewEmr && (
              <Button icon={<SolutionOutlined />} onClick={() => setEmrOpen(true)}>Bệnh án & đơn thuốc</Button>
            )}
            <Button icon={<ArrowRightOutlined />} onClick={() => handleOpenTransfer(selectedVisit)}>Điều phối</Button>
          </Space>
        }
      >
        <Spin spinning={loadingOrder}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="cashier-detail__patient">
              <span>Mã lượt <b>{selectedVisit.visitCode}</b></span>
              <span>Giới tính <b>{GENDER_LABEL[p?.gender] || EMPTY_TEXT}</b></span>
              <span>Ngày sinh <b>{formatDate(p?.dob)}{age !== null ? ` (${age} tuổi)` : ''}</b></span>
              <span>SĐT <b>{p?.phone || EMPTY_TEXT}</b></span>
              <span>Phòng <b>{currentRoom?.name || EMPTY_TEXT}</b></span>
              <span>Lý do <b>{selectedVisit.reason || 'Khám tổng quát'}</b></span>
              {(selectedVisit.pulse || selectedVisit.bloodPressure || selectedVisit.temperature) && (
                <span>
                  Sinh hiệu{' '}
                  <b>
                    {[
                      selectedVisit.pulse && `Mạch ${selectedVisit.pulse}`,
                      selectedVisit.bloodPressure && `HA ${selectedVisit.bloodPressure}`,
                      selectedVisit.temperature && `${selectedVisit.temperature}°C`,
                      selectedVisit.weight && `${selectedVisit.weight}kg`,
                      selectedVisit.height && `${selectedVisit.height}cm`,
                    ].filter(Boolean).join(' · ')}
                  </b>
                </span>
              )}
            </div>

            {notOnDuty && <Alert type="warning" showIcon title="Bạn chưa điểm danh ca trực hôm nay nên chưa tiếp nhận hay kết thúc khám được." />}

            <Table
              dataSource={roomItems}
              columns={orderItemColumns}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ x: 640 }}
              locale={{ emptyText: 'Chưa có dịch vụ nào được chỉ định' }}
              summary={() =>
                roomItems.length > 0 ? (
                  <Table.Summary.Row>
                    <Table.Summary.Cell index={0}><Text strong>Tổng chỉ định</Text></Table.Summary.Cell>
                    <Table.Summary.Cell index={1} align="right"><Text strong>{formatCurrency(roomTotal)}</Text></Table.Summary.Cell>
                    <Table.Summary.Cell index={2} colSpan={3} />
                  </Table.Summary.Row>
                ) : null
              }
            />

            {canAddService ? (
              <AddOrderItemForm
                orderCreatedAt={order?.createdAt}
                specialties={specialties}
                services={services}
                loadingServices={loadingServices}
                addingItem={addingItem}
                onSpecialtyFilter={handleSpecialtyFilter}
                onAddItem={handleAddItem}
                performableServiceIds={performableServiceIds}
              />
            ) : (
              ['COMPLETED', 'CANCELLED'].includes(selectedVisit?.status) && (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Lượt khám đã kết thúc hoặc đã hủy nên không thêm chỉ định được nữa.
                </Text>
              )
            )}
          </div>
        </Spin>
      </SectionCard>
    );
  };

  return (
    <PageContainer>
      <PageHeader
        icon={<MedicineBoxOutlined />}
        title="Khám & chỉ định"
        description="Tiếp nhận bệnh nhân, chỉ định dịch vụ và nhập kết quả trong phòng bạn trực."
        extra={<Button icon={<SyncOutlined spin={loadingVisits} />} onClick={handleRefreshAll}>Làm mới</Button>}
      />

      <div className="cashier">
        {renderVisitList()}
        {renderDetail()}
      </div>

      <MedicalRecordDrawer
        key={selectedVisit?.id || 'none'}
        open={emrOpen && !!selectedVisit}
        visit={selectedVisit}
        canEdit={canEditEmr}
        onClose={() => setEmrOpen(false)}
      />

      <Modal
        title={selectedVisit ? `Điều phối · ${selectedVisit.patient?.fullName}` : 'Điều phối'}
        open={transferVisible}
        onCancel={() => setTransferVisible(false)}
        onOk={handleSaveTransfer}
        confirmLoading={savingTransfer}
        okText="Xác nhận điều phối"
        cancelText="Đóng"
        width={560}
        forceRender
      >
        {order?.status === 'PENDING' && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            title="Còn dịch vụ chưa thanh toán. Hướng dẫn bệnh nhân qua quầy thu ngân trước khi vào phòng cận lâm sàng."
          />
        )}
        <Form form={formTransfer} layout="vertical">
          <Row gutter={8}>
            <Col xs={24} sm={12}>
              <Form.Item name="roomId" label="Phòng đến" rules={[{ required: true, message: 'Chọn phòng' }]}>
                <Select
                  placeholder="Chọn phòng"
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
                extra={selectedRoomId && rooms.find((r) => r.id === selectedRoomId)?.type === 'CLINIC' && !loadingRoomDoctors && roomDoctors.length === 0 ? 'Phòng này chưa có bác sĩ điểm danh trực.' : undefined}
              >
                <Select
                  placeholder={selectedRoomId ? 'Không bắt buộc' : 'Chọn phòng trước'}
                  allowClear
                  disabled={!selectedRoomId}
                  loading={loadingRoomDoctors}
                  options={roomDoctors.map((d) => ({ value: d.id, label: d.nickname ? `${d.fullName} (${d.nickname})` : d.fullName }))}
                  // Bác sĩ gợi ý chưa có trong danh sách (đang tải / chưa điểm danh ở phòng này): không hiện mã UUID
                  labelRender={({ label, value }) =>
                    label ??
                    (loadingRoomDoctors
                      ? 'Đang tải bác sĩ…'
                      : `${(order?.items || []).find((i) => i.performedById === value)?.performedBy?.fullName || 'Bác sĩ đã khám'} · chưa điểm danh tại phòng này`)
                  }
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="status" label="Trạng thái tại phòng đến">
            <Segmented block options={TRANSFER_STATES} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={selectedOrderItem ? `Kết quả · ${selectedOrderItem.service?.name}` : 'Kết quả dịch vụ'}
        open={resultModalVisible}
        onCancel={() => {
          setResultModalVisible(false);
          setSelectedOrderItem(null);
          setResultNotes('');
        }}
        onOk={handleSaveResultFromModal}
        confirmLoading={savingResult}
        okText="Lưu kết quả"
        cancelText="Đóng"
        width={520}
        destroyOnHidden
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 12 }}>
          {selectedVisit?.patient?.fullName} · STT {selectedVisit?.queueNumber}
        </Text>
        <Input.TextArea
          rows={6}
          autoFocus
          value={resultNotes}
          onChange={(e) => setResultNotes(e.target.value)}
          placeholder="Kết quả xét nghiệm, mô tả hình ảnh, kết luận…"
        />
        {order?.id && selectedOrderItem?.id && <ResultFilesUploader key={selectedOrderItem.id} orderId={order.id} itemId={selectedOrderItem.id} />}
      </Modal>
    </PageContainer>
  );
}
