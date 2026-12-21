import { useCallback, useEffect, useMemo, useState } from 'react';
import { Table, Button, Space, Typography, message, Input, Modal, Form, Alert, Select, Segmented, Spin, Row, Col } from 'antd';
import {
  WalletOutlined, PrinterOutlined, QrcodeOutlined, CreditCardOutlined, DollarOutlined, ArrowRightOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { billingService } from '../../../services/billingService';
import { attendanceService } from '../../../services/attendanceService';
import { roomService } from '../../../services/roomService';
import { staffService } from '../../../services/staffService';
import { visitService } from '../../../services/visitService';
import { orgService } from '../../../services/orgService';
import { PageContainer, PageHeader, SectionCard, EmptyState, StatusTag } from '../../../components/Page/Page';
import usePermissions, { getActiveBranchId } from '../../../hooks/usePermissions';
import { ORDER_STATUS_META, ORDER_ITEM_STATUS, ORDER_ITEM_STATUS_META } from '../../../constants/status';
import { PAYMENT_METHOD_META, VIETQR_BANK_BIN } from '../../../constants/app';
import { BRAND } from '../../../constants/brand';
import { formatCurrency, formatDate, formatDateTime, API_DATE_FORMAT, EMPTY_TEXT } from '../../../utils/format';
import './CashierPage.css';

const { Text } = Typography;

const LIST_FILTERS = [
  { value: 'PENDING', label: 'Chờ thu' },
  { value: 'PAID', label: 'Đã thu' },
];

const PAYMENT_OPTIONS = [
  { value: 'CASH', label: <span><DollarOutlined /> Tiền mặt</span> },
  { value: 'TRANSFER', label: <span><QrcodeOutlined /> Chuyển khoản</span> },
  { value: 'CARD', label: <span><CreditCardOutlined /> Thẻ</span> },
];

const PAID_META = {
  true: { label: 'Đã thu', color: 'green' },
  false: { label: 'Chưa thu', color: 'orange' },
};

const TRANSFER_STATES = [
  { value: 'WAITING', label: 'Chờ vào phòng' },
];

const lineTotal = (item) => Number(item.price) * item.quantity;

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export default function CashierPage() {
  const { currentUser, can } = usePermissions();
  const [branchId, setBranchId] = useState(getActiveBranchId());

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [searchText, setSearchText] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [payments, setPayments] = useState([]);

  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paying, setPaying] = useState(false);
  const [onDuty, setOnDuty] = useState(null);
  const [bankAccount, setBankAccount] = useState(null);

  const [rooms, setRooms] = useState([]);
  const [roomDoctors, setRoomDoctors] = useState([]);
  const [loadingRoomDoctors, setLoadingRoomDoctors] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState(undefined);
  const [transferVisit, setTransferVisit] = useState(null);
  const [savingTransfer, setSavingTransfer] = useState(false);
  const [formTransfer] = Form.useForm();

  const fetchOrders = useCallback(async (status) => {
    setLoadingOrders(true);
    try {
      // API lọc theo branchId; lọc lại ở FE để phòng backend cũ chưa hỗ trợ
      const activeBranch = getActiveBranchId();
      const inBranch = (o) => !activeBranch || !o.visit?.branchId || o.visit.branchId === activeBranch;
      if (status === 'PENDING') {
        const list = await billingService.getOrders({ status: 'PENDING', ...(activeBranch ? { branchId: activeBranch } : {}) });
        setOrders(
          (list || []).filter(
            (o) =>
              inBranch(o) &&
              (Number(o.totalAmount) > 0 || (o.items || []).some((i) => i.status !== 'CANCELLED' && !i.isPaid)),
          ),
        );
      } else {
        const data = await billingService.getOrders(activeBranch ? { branchId: activeBranch } : undefined);
        setOrders(data.filter((o) => inBranch(o) && (o.status === 'PAID' || o.status === 'CANCELLED')));
      }
    } catch {
      message.error('Không tải được danh sách phiếu thu');
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders(statusFilter);
  }, [statusFilter, branchId, fetchOrders]);

  // Đổi chi nhánh: bỏ chọn và tải lại
  useEffect(() => {
    const onBranchChange = () => {
      setSelectedOrder(null);
      setBranchId(getActiveBranchId());
    };
    window.addEventListener('branchChanged', onBranchChange);
    return () => window.removeEventListener('branchChanged', onBranchChange);
  }, []);

  // Phòng + tài khoản nhận chuyển khoản của chi nhánh
  useEffect(() => {
    if (!branchId) return;
    roomService.getRooms(branchId).then((list) => setRooms(list.filter((r) => r.isActive))).catch(() => setRooms([]));
    orgService
      .getBranch(branchId)
      .then((b) => setBankAccount(b?.bankName && b?.bankAccountNo ? b : null))
      .catch(() => setBankAccount(null));
  }, [branchId]);

  // Thu ngân phải điểm danh ca trực mới được thu
  useEffect(() => {
    if (!currentUser) return;
    if (!currentUser.staff) {
      setOnDuty(false);
      return;
    }
    attendanceService
      .getTodayStatus(currentUser.staff.id, dayjs().format(API_DATE_FORMAT))
      .then((list) => setOnDuty(list.some((a) => a.status === 'CHECKED_IN')))
      .catch(() => setOnDuty(false));
  }, [currentUser]);

  const filteredOrders = useMemo(() => {
    const term = searchText.trim().toLowerCase();
    if (!term) return orders;
    return orders.filter((o) =>
      [o.patient?.fullName, o.orderCode, o.visit?.visitCode, o.patient?.phone].some((v) => v?.toLowerCase().includes(term)),
    );
  }, [orders, searchText]);

  const items = selectedOrder?.items || [];
  const activeItems = items.filter((i) => i.status !== 'CANCELLED');
  const paidItems = activeItems.filter((i) => i.isPaid);
  const unpaidItems = activeItems.filter((i) => !i.isPaid);
  const paidAmount = paidItems.reduce((s, i) => s + lineTotal(i), 0);
  const unpaidAmount = unpaidItems.reduce((s, i) => s + lineTotal(i), 0);

  const canCollect = can('canCollectPayment');
  const payBlockedReason = !canCollect
    ? 'Tài khoản chưa có quyền thu tiền tại chi nhánh này.'
    : onDuty === false
      ? 'Bạn cần điểm danh ca trực hôm nay trước khi thu tiền.'
      : null;

  const bankBin = bankAccount ? VIETQR_BANK_BIN[bankAccount.bankName] || bankAccount.bankName : '';
  const transferNote = selectedOrder ? `Thanh toan vien phi ${selectedOrder.orderCode}` : '';
  const qrImageUrl =
    selectedOrder && bankAccount?.bankAccountNo
      ? `https://img.vietqr.io/image/${bankBin}-${bankAccount.bankAccountNo}-compact2.png?amount=${unpaidAmount}&addInfo=${encodeURIComponent(transferNote)}&accountName=${encodeURIComponent(bankAccount.bankAccountName || '')}`
      : '';

  const handleSelectOrder = async (order) => {
    setSelectedOrder(order);
    setPaymentMethod('CASH');
    setPayments([]);
    try {
      setPayments((await billingService.getPaymentsByOrder(order.id)) || []);
    } catch {
      /* lịch sử thu không bắt buộc */
    }
  };

  const printInvoice = (orderData, paymentList = []) => {
    const win = window.open('', '_blank');
    if (!win) {
      message.warning('Trình duyệt đang chặn cửa sổ in. Hãy cho phép popup.');
      return;
    }
    const isPaid = paymentList.length > 0 || orderData.items?.every((i) => i.isPaid);
    const methodLabel = PAYMENT_METHOD_META[paymentList[0]?.paymentMethod]?.label || PAYMENT_METHOD_META.CASH.label;
    const rows = (orderData.items || [])
      .map(
        (it, idx) => `<tr><td>${idx + 1}. ${escapeHtml(it.service?.name)}</td><td class="c">${it.quantity}</td><td class="r">${formatCurrency(it.price)}</td><td class="r">${formatCurrency(lineTotal(it))}</td></tr>`,
      )
      .join('');
    win.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Hóa đơn ${escapeHtml(orderData.orderCode)}</title>
<style>
body{font-family:Inter,Arial,sans-serif;width:300px;margin:0 auto;padding:16px;color:#1f1f1f;font-size:11px}
h2{margin:0;text-align:center;color:#237804;font-size:15px}.t{text-align:center;font-weight:700;margin:8px 0;font-size:12px}
.info div,.tot div{display:flex;justify-content:space-between;line-height:1.5}.info{border-bottom:1px dashed #ccc;padding-bottom:6px}
table{width:100%;border-collapse:collapse;margin:6px 0}th{text-align:left;border-bottom:1px dashed #ccc;padding:3px 0}td{padding:4px 0;border-bottom:1px dashed #eee}
.c{text-align:center}.r{text-align:right}.tot{border-top:1px dashed #ccc;padding-top:6px}.f{text-align:center;color:#8c8c8c;margin-top:16px;font-size:10px}
</style></head><body>
<h2>${escapeHtml(BRAND.NAME)}</h2><div class="t">HÓA ĐƠN THANH TOÁN</div>
<div class="info"><div><span>Số hóa đơn</span><b>${escapeHtml(orderData.orderCode)}</b></div>
<div><span>Bệnh nhân</span><b>${escapeHtml(orderData.patient?.fullName)}</b></div>
<div><span>Mã lượt khám</span><span>${escapeHtml(orderData.visit?.visitCode)}</span></div>
<div><span>Thời gian</span><span>${formatDateTime(new Date())}</span></div></div>
<table><thead><tr><th>Dịch vụ</th><th class="c">SL</th><th class="r">Đơn giá</th><th class="r">Thành tiền</th></tr></thead><tbody>${rows}</tbody></table>
<div class="tot"><div><b>Tổng cộng</b><b>${formatCurrency(orderData.totalAmount)}</b></div>
<div><span>Hình thức</span><span>${escapeHtml(methodLabel)}</span></div>
<div><span>Trạng thái</span><b>${isPaid ? 'Đã thanh toán' : 'Phiếu nháp – chưa thu'}</b></div></div>
<div class="f">Cảm ơn Quý khách đã tin tưởng ${escapeHtml(BRAND.NAME)}.</div>
<script>window.onload=function(){window.print();setTimeout(function(){window.close()},300)}</script></body></html>`);
    win.document.close();
  };

  const fetchDoctorsForRoom = async (roomId) => {
    if (!roomId) {
      setRoomDoctors([]);
      return;
    }
    setLoadingRoomDoctors(true);
    try {
      const today = dayjs().format(API_DATE_FORMAT);
      const staffList = await staffService.getDoctorsByRoom(branchId, roomId);
      const onDutyDoctors = await Promise.all(
        staffList.map(async (doc) => {
          try {
            const status = await attendanceService.getTodayStatus(doc.id, today);
            return status.some((a) => a.status === 'CHECKED_IN' && !a.checkOutTime && a.isAcceptingPatients !== false) ? doc : null;
          } catch {
            return null;
          }
        }),
      );
      setRoomDoctors(onDutyDoctors.filter(Boolean));
    } catch {
      message.error('Không tải được bác sĩ trực của phòng');
    } finally {
      setLoadingRoomDoctors(false);
    }
  };

  // Danh sách phòng tải song song khi vào trang; nếu thu tiền trước khi tải xong thì tải lại ngay,
  // tránh gợi ý nhầm về phòng khám (bỏ qua phòng xét nghiệm/CĐHA đã thu tiền).
  const ensureRooms = async () => {
    if (rooms.length || !branchId) return rooms;
    try {
      const list = (await roomService.getRooms(branchId)).filter((r) => r.isActive);
      setRooms(list);
      return list;
    } catch {
      return rooms;
    }
  };

  const openTransfer = async (visit, orderItems = items) => {
    if (!visit) return;
    const roomList = await ensureRooms();
    formTransfer.resetFields();
    // Gợi ý phòng thực hiện dịch vụ đã thu nhưng chưa làm (vd: xét nghiệm) thay vì phòng khám hiện tại
    const pendingServiceIds = (orderItems || [])
      .filter((i) => i.status !== 'CANCELLED' && i.status !== 'COMPLETED')
      .map((i) => i.serviceId);
    const serviceRoom = roomList.find(
      (r) => r.type !== 'CLINIC' && (r.serviceIds || []).some((id) => pendingServiceIds.includes(id)),
    );
    const roomId = serviceRoom?.id || visit.currentRoomId || undefined;
    setSelectedRoomId(roomId);
    formTransfer.setFieldsValue({
      roomId,
      doctorId: roomId === visit.currentRoomId ? visit.currentDoctorId || undefined : undefined,
      status: 'WAITING',
    });
    fetchDoctorsForRoom(roomId);
    setTransferVisit(visit);
  };

  const handleSaveTransfer = async () => {
    try {
      const values = await formTransfer.validateFields();
      setSavingTransfer(true);
      const targetRoom = rooms.find((r) => r.id === values.roomId);
      const isClinic = targetRoom?.type === 'CLINIC';
      const status = isClinic ? 'WAITING_CLINICAL_EXAM' : 'WAITING_SERVICE';
      await visitService.transferRoom(transferVisit.id, { roomId: values.roomId, doctorId: values.doctorId, status });
      message.success(`Đã điều phối tới ${targetRoom?.name || 'phòng mới'}`);
      setTransferVisit(null);
    } catch (err) {
      if (err?.errorFields) return;
      message.error(err.response?.data?.message || 'Điều phối thất bại. Kiểm tra lịch trực và điểm danh của bác sĩ.');
    } finally {
      setSavingTransfer(false);
    }
  };

  const handlePayment = async () => {
    if (!selectedOrder || unpaidAmount <= 0) return;
    setPaying(true);
    try {
      const payment = await billingService.createPayment({
        orderId: selectedOrder.id,
        amount: unpaidAmount,
        paymentMethod,
      });
      message.success(`Đã thu ${formatCurrency(unpaidAmount)}`);
      const paidSnapshot = {
        ...selectedOrder,
        status: 'PAID',
        items: items.map((i) => (i.status !== 'CANCELLED' ? { ...i, isPaid: true } : i)),
      };
      printInvoice(paidSnapshot, [payment]);

      const visit = selectedOrder.visit;
      setStatusFilter('PAID');
      setSelectedOrder(paidSnapshot);
      setPayments((prev) => [...prev, payment]);

      // Thu xong thì mở điều phối luôn để bệnh nhân đi làm dịch vụ.
      // Nếu mọi dịch vụ đã làm xong (vd chỉ có tiền khám, bác sĩ đã khám + kê đơn) thì không gửi quay lại phòng khám.
      const allDone = (paidSnapshot.items || [])
        .filter((i) => i.status !== 'CANCELLED')
        .every((i) => i.status === 'COMPLETED' && i.resultStatus !== 'PENDING');
      const freshVisit = visit ? await visitService.getVisitById(visit.id).catch(() => visit) : null;
      if (freshVisit && allDone && ['CLINICAL_EXAM_DONE', 'COMPLETED'].includes(freshVisit.status)) {
        Modal.info({
          title: 'Bệnh nhân đã khám xong',
          content: 'Đã thu đủ và mọi dịch vụ đã thực hiện. Hướng dẫn bệnh nhân nhận đơn thuốc / ra về; không cần điều phối thêm.',
          okText: 'Đã hiểu',
        });
      } else if (freshVisit) {
        openTransfer(freshVisit);
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Thanh toán thất bại');
    } finally {
      setPaying(false);
    }
  };

  const confirmPayment = () => {
    const method = PAYMENT_METHOD_META[paymentMethod].label.toLowerCase();
    Modal.confirm({
      title: `Thu ${formatCurrency(unpaidAmount)} bằng ${method}?`,
      content: `${selectedOrder.patient?.fullName} · ${unpaidItems.length} dịch vụ. Hóa đơn sẽ được in ngay sau khi thu.`,
      okText: 'Xác nhận đã thu',
      cancelText: 'Quay lại',
      onOk: handlePayment,
    });
  };

  const itemColumns = [
    {
      title: 'Dịch vụ',
      key: 'name',
      render: (_, r) => (
        <div>
          <Text strong>{r.service?.name}</Text>
          {r.service?.code && <div style={{ fontSize: 11, color: '#8c8c8c' }}>{r.service.code}</div>}
        </div>
      ),
    },
    { title: 'Đơn giá', dataIndex: 'price', key: 'price', align: 'right', width: 96, render: formatCurrency },
    { title: 'SL', dataIndex: 'quantity', key: 'quantity', align: 'center', width: 40 },
    { title: 'Thành tiền', key: 'total', align: 'right', width: 104, render: (_, r) => <Text strong>{formatCurrency(lineTotal(r))}</Text> },
    {
      // Gộp "Thu" và "Thực hiện" vào một cột để bảng không phải cuộn ngang trên laptop
      title: 'Trạng thái',
      key: 'status',
      align: 'center',
      width: 110,
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          <StatusTag status={String(!!r.isPaid)} meta={PAID_META} />
          <StatusTag status={r.status} meta={ORDER_ITEM_STATUS_META} />
        </Space>
      ),
    },
  ];

  const renderDetail = () => {
    if (!selectedOrder) {
      return (
        <SectionCard>
          <EmptyState
            description={statusFilter === 'PENDING' ? 'Chọn một phiếu ở danh sách bên trái để thu tiền' : 'Chọn một phiếu để xem lại hoặc in hóa đơn'}
          />
        </SectionCard>
      );
    }
    const p = selectedOrder.patient;
    const isPending = unpaidAmount > 0;
    return (
      <SectionCard
        title={`Phiếu ${selectedOrder.orderCode}`}
        extra={<StatusTag status={isPending ? 'PENDING' : selectedOrder.status} meta={ORDER_STATUS_META} />}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="cashier-detail__patient">
            <span><b>{p?.fullName}</b></span>
            <span>Ngày sinh <b>{formatDate(p?.dob)}</b></span>
            <span>SĐT <b>{p?.phone || EMPTY_TEXT}</b></span>
            <span>Lượt khám <b>{selectedOrder.visit?.visitCode || EMPTY_TEXT}</b></span>
            <span>Lý do <b>{selectedOrder.visit?.reason || 'Khám tổng quát'}</b></span>
          </div>

          <Table dataSource={items} columns={itemColumns} rowKey="id" pagination={false} size="small" rowClassName={(r) => (r.status === ORDER_ITEM_STATUS.CANCELLED ? 'cashier-item--cancelled' : '')} locale={{ emptyText: "Phiếu chưa có dịch vụ nào" }} />

          <div className="cashier-pay">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {isPending ? (
                <>
                  <Segmented block value={paymentMethod} onChange={setPaymentMethod} options={PAYMENT_OPTIONS} />
                  {paymentMethod === 'TRANSFER' &&
                    (bankAccount && qrImageUrl ? (
                      <div className="cashier-qr">
                        <img src={qrImageUrl} alt="Mã VietQR" />
                        <div>
                          <div>Ngân hàng <b>{bankAccount.bankName}</b></div>
                          <div>Số TK <b>{bankAccount.bankAccountNo}</b></div>
                          <div>Chủ TK <b>{bankAccount.bankAccountName || '—'}</b></div>
                          <div>Nội dung <b>{transferNote}</b></div>
                          <Text type="secondary">Đợi bệnh nhân chuyển xong rồi mới bấm xác nhận.</Text>
                        </div>
                      </div>
                    ) : (
                      <Alert
                        type="warning"
                        showIcon
                        title="Chi nhánh hiện tại chưa cấu hình tài khoản ngân hàng nhận VietQR. Vui lòng cập nhật trong Quản lý Tổ chức & Chi nhánh."
                      />
                    ))}
                  {payBlockedReason && <Alert type="warning" showIcon title={payBlockedReason} />}
                </>
              ) : (
                payments.length > 0 && (
                  <div style={{ fontSize: 12, color: '#595959' }}>
                    {payments.map((pm) => (
                      <div key={pm.id || pm.paymentCode}>
                        {formatDateTime(pm.createdAt || pm.paidAt)} · {PAYMENT_METHOD_META[pm.paymentMethod]?.label || pm.paymentMethod} ·{' '}
                        <b>{formatCurrency(pm.amount)}</b>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="cashier-summary">
                <div className="cashier-summary__row">
                  <span>Tổng phiếu</span>
                  <span>{formatCurrency(selectedOrder.totalAmount)}</span>
                </div>
                {paidAmount > 0 && (
                  <div className="cashier-summary__row">
                    <span>Đã thu ({paidItems.length} dịch vụ)</span>
                    <span>{formatCurrency(paidAmount)}</span>
                  </div>
                )}
                <div className="cashier-summary__due">
                  <span>Cần thu</span>
                  <span className="cashier-summary__due-value">{formatCurrency(unpaidAmount)}</span>
                </div>
              </div>
              {isPending ? (
                <Button type="primary" size="large" block icon={<WalletOutlined />} loading={paying} disabled={!!payBlockedReason} onClick={confirmPayment}>
                  {paymentMethod === 'TRANSFER' ? 'Xác nhận đã nhận chuyển khoản' : `Thu ${formatCurrency(unpaidAmount)}`}
                </Button>
              ) : null}
              <Space.Compact block>
                <Button block icon={<PrinterOutlined />} onClick={() => printInvoice(selectedOrder, payments)}>
                  {isPending ? 'In phiếu nháp' : 'In lại hóa đơn'}
                </Button>
                {!isPending && selectedOrder.visit && (
                  <Button block icon={<ArrowRightOutlined />} onClick={() => openTransfer(selectedOrder.visit)}>
                    Điều phối
                  </Button>
                )}
              </Space.Compact>
            </div>
          </div>
        </div>
      </SectionCard>
    );
  };

  return (
    <PageContainer>
      <PageHeader icon={<WalletOutlined />} title="Thu ngân" description="Thu tiền dịch vụ đã chỉ định và in hóa đơn cho bệnh nhân." />

      <div className="cashier">
        <SectionCard bodyPadding={false} className="cashier-list">
          <div className="cashier-list__tools">
            <Segmented
              block
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setSelectedOrder(null);
              }}
              options={LIST_FILTERS}
            />
            <Input.Search placeholder="Tên, mã phiếu, mã lượt, SĐT" allowClear value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          </div>
          <div className="cashier-list__items">
            {loadingOrders ? (
              <div style={{ padding: 24, textAlign: 'center' }}><Spin /></div>
            ) : filteredOrders.length === 0 ? (
              <EmptyState description={statusFilter === 'PENDING' ? 'Không có phiếu chờ thu' : 'Chưa có phiếu đã thu'} />
            ) : (
              filteredOrders.map((o) => (
                <button
                  type="button"
                  key={o.id}
                  className={`cashier-order${selectedOrder?.id === o.id ? ' is-active' : ''}`}
                  onClick={() => handleSelectOrder(o)}
                >
                  <div className="cashier-order__row">
                    <span className="cashier-order__name">{o.patient?.fullName}</span>
                    <span className="cashier-order__amount">{formatCurrency(o.totalAmount)}</span>
                  </div>
                  <div className="cashier-order__row cashier-order__meta">
                    <span>{o.orderCode} · {o.visit?.visitCode || EMPTY_TEXT}</span>
                    {o.status === 'CANCELLED' && <StatusTag status={o.status} meta={ORDER_STATUS_META} />}
                  </div>
                </button>
              ))
            )}
          </div>
        </SectionCard>

        {renderDetail()}
      </div>

      <Modal
        title={transferVisit ? `Điều phối · ${transferVisit.patient?.fullName || selectedOrder?.patient?.fullName || ''}` : 'Điều phối'}
        open={!!transferVisit}
        onCancel={() => setTransferVisit(null)}
        onOk={handleSaveTransfer}
        confirmLoading={savingTransfer}
        okText="Xác nhận điều phối"
        cancelText="Để sau"
        width={520}
        forceRender
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 12 }}>
          Chuyển bệnh nhân tới phòng thực hiện dịch vụ vừa thanh toán.
        </Text>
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
                  labelRender={({ label }) => label ?? (loadingRoomDoctors ? 'Đang tải bác sĩ…' : 'Bác sĩ chưa điểm danh tại phòng này')}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="status" label="Trạng thái">
            <Segmented block options={TRANSFER_STATES} />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
}
