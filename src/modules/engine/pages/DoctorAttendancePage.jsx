import { useState, useEffect, useRef } from 'react';
import { Typography, Button, Modal, Radio, Input, Form, Tag, Alert, Spin, message, Switch } from 'antd';
import { PageContainer, PageHeader, SectionCard, EmptyState } from '../../../components/Page/Page';
import './DoctorAttendancePage.css';
import { CheckCircleOutlined, LogoutOutlined, CalendarOutlined, SolutionOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { scheduleService } from '../../../services/scheduleService';
import { attendanceService } from '../../../services/attendanceService';
import { authAdminService } from '../../../services/authAdminService';

/** Ngày trong tuần từ lịch trực (tiếng Anh) → nhãn tiếng Việt. */
const WEEKDAY_LABEL = {
  Monday: 'Thứ Hai',
  Tuesday: 'Thứ Ba',
  Wednesday: 'Thứ Tư',
  Thursday: 'Thứ Năm',
  Friday: 'Thứ Sáu',
  Saturday: 'Thứ Bảy',
  Sunday: 'Chủ nhật',
};

const { Text, Paragraph } = Typography;

export default function DoctorAttendancePage() {
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [attendances, setAttendances] = useState([]);
  const [time, setTime] = useState(new Date());

  // Shifts state
  const [lastShift, setLastShift] = useState(null);
  const [currentShift, setCurrentShift] = useState(null);
  const [upcomingShift, setUpcomingShift] = useState(null);

  // Modal checkout state
  const [checkoutModalVisible, setCheckoutModalVisible] = useState(false);
  const [checkoutTarget, setCheckoutTarget] = useState(null);
  const [checkoutReason, setCheckoutReason] = useState('Hết ca trực');
  const [customReason, setCustomReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [activeBranchId, setActiveBranchId] = useState(() => localStorage.getItem('activeBranchId') || '');

  // Clock effect
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Lượt tải mới nhất: bỏ kết quả của lượt cũ (vd lượt chạy trước khi app chọn xong chi nhánh mặc định)
  const fetchSeq = useRef(0);

  const fetchData = async () => {
    const seq = ++fetchSeq.current;
    const isStale = () => seq !== fetchSeq.current;
    try {
      setLoading(true);
      const user = await authAdminService.getCurrentUser();
      if (isStale()) return;
      setCurrentUser(user);

      if (!user.staff) {
        setLoading(false);
        return;
      }
      // Chi nhánh đã đổi trong lúc trang chưa nghe sự kiện -> tải lại theo chi nhánh mới
      const storedBranchId = localStorage.getItem('activeBranchId') || '';
      if (storedBranchId !== activeBranchId) {
        setActiveBranchId(storedBranchId);
        return;
      }
      // Lần đầu sau đăng nhập app chưa chọn xong chi nhánh: chờ sự kiện branchChanged,
      // không lọc theo chi nhánh rỗng (trước đây báo nhầm "chưa được phân lịch")
      if (!activeBranchId) return;

      // Fetch schedules from today - 3 days to today + 3 days to capture last, current and upcoming shifts
      const start = dayjs().subtract(3, 'day').format('YYYY-MM-DD');
      const end = dayjs().add(3, 'day').format('YYYY-MM-DD');

      const resolvedSchedules = await scheduleService.getSchedules({
        staffIds: [user.staff.id],
        startDate: start,
        endDate: end,
      });
      if (isStale()) return;

      // Flatten and filter shifts for the active branch
      const allShifts = [];
      resolvedSchedules.forEach((daySched) => {
        if (daySched.staffId !== user.staff.id || daySched.isLeave) return;
        daySched.shifts.forEach((s) => {
          if (s.branchId !== activeBranchId) return;

          const [startH, startM] = s.startTime.split(':').map(Number);
          const [endH, endM] = s.endTime.split(':').map(Number);

          const shiftStart = dayjs(daySched.date).hour(startH).minute(startM).second(0).toDate();
          const shiftEnd = dayjs(daySched.date).hour(endH).minute(endM).second(0).toDate();

          allShifts.push({
            ...s,
            date: daySched.date,
            dayOfWeek: daySched.dayOfWeek,
            shiftStart,
            shiftEnd,
          });
        });
      });

      // Sort shifts by start time
      allShifts.sort((a, b) => a.shiftStart.getTime() - b.shiftStart.getTime());

      const now = new Date();
      const nowTime = now.getTime();

      // Find current shift
      const curr = allShifts.find(s => nowTime >= s.shiftStart.getTime() && nowTime <= s.shiftEnd.getTime()) || null;

      // Find upcoming shift
      const upcoming = allShifts.find(s => s.shiftStart.getTime() > nowTime) || null;

      // Find last shift
      const pastShifts = allShifts.filter(s => s.shiftEnd.getTime() < nowTime);
      const last = pastShifts.length > 0 ? pastShifts[pastShifts.length - 1] : null;

      // Fetch attendance status for the unique dates of these shifts
      const uniqueDates = Array.from(new Set([last?.date, curr?.date, upcoming?.date].filter(Boolean)));
      let allAttendances = [];
      if (uniqueDates.length > 0) {
        const attendancePromises = uniqueDates.map((d) => attendanceService.getTodayStatus(user.staff.id, d));
        const attendanceResults = await Promise.all(attendancePromises);
        allAttendances = attendanceResults.flat();
      }
      if (isStale()) return;
      // Đặt ca và điểm danh CÙNG LÚC: tránh khoảnh khắc hiện "Sẵn sàng điểm danh" cho ca đã vào
      setCurrentShift(curr);
      setUpcomingShift(upcoming);
      setLastShift(last);
      setAttendances(allAttendances);
    } catch (err) {
      console.error(err);
      if (!isStale()) message.error('Không thể tải thông tin điểm danh ca trực');
    } finally {
      if (!isStale()) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Listen to branch change event
    const handleBranchChange = () => {
      setActiveBranchId(localStorage.getItem('activeBranchId') || '');
    };
    window.addEventListener('branchChanged', handleBranchChange);
    return () => window.removeEventListener('branchChanged', handleBranchChange);
  }, [activeBranchId]);

  const handleCheckIn = async (shift) => {
    try {
      setLoading(true);
      const record = await attendanceService.checkIn({
        staffId: currentUser.staff.id,
        branchId: activeBranchId,
        shiftId: shift.shiftId,
        date: shift.date,
      });
      message.success(`Điểm danh vào ca (${shift.shiftName}) thành công!`);
      // Hiện ngay trạng thái "Đang trực" từ bản ghi vừa tạo, không chờ lần tải lại
      if (record?.id) {
        setAttendances((prev) => [
          ...prev.filter((a) => a.id !== record.id),
          { ...record, shiftId: record.shiftId ?? shift.shiftId, date: String(record.date ?? shift.date).slice(0, 10) },
        ]);
      }
      await fetchData();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Điểm danh Check-in thất bại');
      setLoading(false);
    }
  };

  const handleOpenCheckOut = (attendance) => {
    setCheckoutTarget(attendance);
    setCheckoutReason('Hết ca trực');
    setCustomReason('');
    setCheckoutModalVisible(true);
  };

  const handleCheckOutSubmit = async () => {
    if (!checkoutTarget) return;
    try {
      setSubmitting(true);
      const finalReason = checkoutReason === 'Khác' ? customReason : checkoutReason;
      if (!finalReason.trim()) {
        message.warning('Vui lòng nhập lý do check-out');
        setSubmitting(false);
        return;
      }

      await attendanceService.checkOut({
        attendanceId: checkoutTarget.id,
        checkoutReason: finalReason,
      });

      message.success('Điểm danh kết thúc ca trực thành công!');
      setCheckoutModalVisible(false);
      await fetchData();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Điểm danh Check-out thất bại');
      await fetchData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAccepting = async (attendanceId, checked) => {
    try {
      setLoading(true);
      await attendanceService.toggleAcceptingPatients(attendanceId, checked);
      message.success(checked ? 'Đã bật nhận bệnh nhân mới!' : 'Đã ngưng nhận bệnh nhân mới.');
      await fetchData();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Không thể cập nhật trạng thái nhận bệnh');
      setLoading(false);
    }
  };

  const getCheckInStatus = (shift) => {
    const now = new Date().getTime();
    const startMs = shift.shiftStart.getTime();
    const endMs = shift.shiftEnd.getTime();

    // Check-in early limit: maximum 1 hour early
    if (now < startMs - 3600000) {
      return {
        allowed: false,
        reason: `Chưa đến giờ điểm danh (chỉ cho phép trước ca tối đa 1 tiếng, từ ${dayjs(startMs - 3600000).format('HH:mm')})`,
        statusLabel: 'CHƯA ĐẾN GIỜ',
        tagColor: 'default',
      };
    }
    // Check-in late limit: cannot check-in after the shift ends
    if (now > endMs) {
      return {
        allowed: false,
        reason: `Ca trực này đã kết thúc vào lúc ${shift.endTime}. Không thể thực hiện điểm danh Check-in.`,
        statusLabel: 'VẮNG MẶT',
        tagColor: 'error',
      };
    }
    return {
      allowed: true,
      reason: 'Bạn có lịch trực ca này hôm nay. Vui lòng bấm Điểm danh Check-in khi bắt đầu làm việc.',
      statusLabel: 'SẴN SÀNG ĐIỂM DANH',
      tagColor: 'processing',
    };
  };

  const getCheckOutStatus = (shift, attendance) => {
    if (!attendance) return { allowed: false, reason: null };
    const now = new Date().getTime();
    const endMs = shift.shiftEnd.getTime();

    // Check-out late limit: maximum 1 hour after shift ends
    if (now > endMs + 3600000) {
      return {
        allowed: false,
        reason: `Ca trực đã kết thúc lúc ${shift.endTime} và quá 1 tiếng sau ca. Bạn không thể tự thực hiện Check-out.`,
      };
    }
    return {
      allowed: true,
      reason: null,
    };
  };

  if (loading && !currentUser) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!currentUser?.staff) {
    return (
      <PageContainer>
        <Alert
          title="Tài khoản chưa gắn với hồ sơ nhân sự"
          description="Chỉ nhân sự (bác sĩ, điều dưỡng, kỹ thuật viên) mới điểm danh ca trực. Nhờ quản trị viên liên kết tài khoản với hồ sơ nhân sự."
          type="warning"
          showIcon
        />
      </PageContainer>
    );
  }

  const formatTimeString = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const displayShifts = [
    { type: 'LAST', title: 'Ca trực gần nhất', data: lastShift },
    { type: 'CURRENT', title: 'Ca trực hiện tại', data: currentShift },
    { type: 'UPCOMING', title: 'Ca trực tiếp theo', data: upcomingShift },
  ].filter(item => item.data !== null);

  const SHIFT_KIND = {
    LAST: 'Ca gần nhất',
    CURRENT: 'Ca đang diễn ra',
    UPCOMING: 'Ca tiếp theo',
  };

  return (
    <PageContainer>
      <PageHeader
        icon={<SolutionOutlined />}
        title="Điểm danh ca trực"
        description={`${currentUser.staff.fullName} · điểm danh khi vào ca và báo kết thúc khi hết ca.`}
        extra={
          <div className="attend-clock">
            <span className="attend-clock__time">{time.toLocaleTimeString('vi-VN')}</span>
            <span className="attend-clock__date">{dayjs(time).format('DD/MM/YYYY')}</span>
          </div>
        }
      />

      {(loading && displayShifts.length === 0) || !activeBranchId ? (
        <SectionCard>
          <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
            <Spin />
          </div>
        </SectionCard>
      ) : displayShifts.length === 0 ? (
        <SectionCard>
          <EmptyState description="Hôm nay và các ngày lân cận bạn chưa được phân lịch trực tại chi nhánh này." />
        </SectionCard>
      ) : (
        <div className="attend-grid">
          {displayShifts.map((item) => {
            const shift = item.data;
            const attendance = attendances.find((a) => a.shiftId === shift.shiftId && a.date === shift.date);
            const checkInStatus = getCheckInStatus(shift);
            const checkOutStatus = getCheckOutStatus(shift, attendance);

            let tone = 'idle';
            let tagColor = checkInStatus.tagColor;
            let tagText = checkInStatus.statusLabel;
            if (attendance?.status === 'CHECKED_IN') {
              tone = 'on';
              tagColor = 'green';
              tagText = 'Đang trực';
            } else if (attendance) {
              tone = 'done';
              tagColor = 'default';
              tagText = 'Đã kết thúc';
            } else if (checkInStatus.allowed) {
              tone = 'ready';
            }

            return (
              <section key={`${shift.date}-${shift.shiftId}`} className={`attend-card attend-card--${tone}`}>
                <header className="attend-card__head">
                  <div>
                    <div className="attend-card__kind">{SHIFT_KIND[item.type]}</div>
                    <div className="attend-card__name">
                      <CalendarOutlined /> {shift.shiftName}
                    </div>
                    <div className="attend-card__time">
                      {dayjs(shift.date).format('DD/MM/YYYY')} · {WEEKDAY_LABEL[shift.dayOfWeek] || shift.dayOfWeek} · {shift.startTime?.slice(0, 5)}–{shift.endTime?.slice(0, 5)}
                    </div>
                  </div>
                  <Tag color={tagColor} variant="filled" style={{ margin: 0 }}>{tagText}</Tag>
                </header>

                <div className="attend-card__body">
                  {!attendance ? (
                    <>
                      <Text type={checkInStatus.allowed ? 'secondary' : 'danger'}>{checkInStatus.reason}</Text>
                      {checkInStatus.allowed && (
                        <Button type="primary" size="large" block icon={<CheckCircleOutlined />} onClick={() => handleCheckIn(shift)}>
                          Điểm danh vào ca
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="attend-row">
                        <Text type="secondary">Vào ca</Text>
                        <Text strong>{formatTimeString(attendance.checkInTime)}</Text>
                      </div>

                      {attendance.status === 'CHECKED_IN' && (
                        <div className="attend-row attend-row--box">
                          <div>
                            <Text strong>Nhận bệnh nhân mới</Text>
                            <div style={{ fontSize: 12, color: '#8c8c8c' }}>
                              {attendance.isAcceptingPatients !== false ? 'Đang nhận thêm bệnh nhân vào phòng' : 'Tạm dừng nhận bệnh nhân mới'}
                            </div>
                          </div>
                          <Switch
                            checked={attendance.isAcceptingPatients !== false}
                            onChange={(checked) => handleToggleAccepting(attendance.id, checked)}
                          />
                        </div>
                      )}

                      {attendance.status === 'CHECKED_OUT' && (
                        <>
                          <div className="attend-row">
                            <Text type="secondary">Kết thúc</Text>
                            <Text strong>{formatTimeString(attendance.checkOutTime)}</Text>
                          </div>
                          <div className="attend-row">
                            <Text type="secondary">Lý do</Text>
                            <Text>{attendance.checkoutReason}</Text>
                          </div>
                        </>
                      )}

                      {attendance.status === 'CHECKED_IN' &&
                        (checkOutStatus.allowed ? (
                          <Button danger block icon={<LogoutOutlined />} onClick={() => handleOpenCheckOut(attendance)}>
                            Kết thúc ca trực
                          </Button>
                        ) : (
                          <Text type="secondary" style={{ fontSize: 12 }}>{checkOutStatus.reason}</Text>
                        ))}
                    </>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal checkout reason selection */}
      <Modal
        title="Kết thúc ca trực"
        open={checkoutModalVisible}
        onOk={handleCheckOutSubmit}
        onCancel={() => setCheckoutModalVisible(false)}
        confirmLoading={submitting}
        okText="Kết thúc ca"
        cancelText="Hủy"
        width={450}
      >
        <div>
          <Paragraph type="secondary">
            Vui lòng chọn lý do kết thúc ca trực của bạn hôm nay:
          </Paragraph>
          <Form layout="vertical">
            <Form.Item label="Lý do check-out:">
              <Radio.Group
                value={checkoutReason}
                onChange={(e) => setCheckoutReason(e.target.value)}
                style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <Radio value="Hết ca trực">Hết giờ làm việc (Hoàn thành ca trực)</Radio>
                <Radio value="Có việc riêng xin nghỉ sớm">Có việc riêng xin về sớm</Radio>
                <Radio value="Khác">Lý do khác (Vui lòng điền chi tiết)</Radio>
              </Radio.Group>
            </Form.Item>

            {checkoutReason === 'Khác' && (
              <Form.Item label="Lý do chi tiết:" required>
                <Input.TextArea
                  rows={3}
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Ghi rõ lý do kết thúc ca trực sớm/muộn..."
                  style={{ borderRadius: 6 }}
                />
              </Form.Item>
            )}
          </Form>
        </div>
      </Modal>
    </PageContainer>
  );
}
