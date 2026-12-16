import { useCallback, useEffect, useState } from 'react';
import { message } from 'antd';
import { staffService } from '../../services/staffService';
import { orgService } from '../../services/orgService';
import { DOCTOR_TITLE } from './constants';

/** Bác sĩ đang hoạt động và chi nhánh, dùng cho ô chọn và bảng hồ sơ công khai. */
export default function useReferenceData() {
  const [doctors, setDoctors] = useState([]);
  const [branches, setBranches] = useState([]);

  const reload = useCallback(async () => {
    try {
      const [d, b] = await Promise.all([
        staffService.getStaffList({ title: DOCTOR_TITLE, isActive: true }),
        orgService.getBranches(),
      ]);
      setDoctors(d);
      setBranches(b);
    } catch {
      message.error('Không tải được danh sách bác sĩ / chi nhánh');
    }
  }, []);

  // Tải lần đầu sau khi render (không setState đồng bộ trong effect)
  useEffect(() => { Promise.resolve().then(() => reload()); }, [reload]);
  return { doctors, branches, reload };
}
