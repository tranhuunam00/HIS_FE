import dayjs from 'dayjs';

/** Câu báo sau khi hoàn tất bệnh án: kèm lịch tái khám hệ thống vừa tự tạo (nếu có). */
export function finalizeMessage(result, base = 'Đã hoàn tất bệnh án') {
  const appt = result?.followUpAppointment;
  if (!appt) {
    return result?.followUpDate && dayjs(result.followUpDate).isAfter(dayjs().subtract(1, 'day'))
      ? `${base}. Chưa tự tạo được lịch tái khám (đã có lịch hoặc bác sĩ kín lịch), vui lòng đặt lịch thủ công.`
      : base;
  }
  return `${base}. Đã tạo lịch tái khám ${appt.appointmentCode} lúc ${appt.startTime} ngày ${dayjs(appt.appointmentDate).format('DD/MM/YYYY')}.`;
}
