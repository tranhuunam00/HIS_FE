import { Eyebrow } from '../components/ui';
import BranchLiveTable from '../components/BranchLiveTable';
import { webApi } from '../services/webApi';
import { useAsync } from '../hooks';

/** Hệ thống chi nhánh: bảng tiếp nhận theo thời gian thực (cùng bảng ở trang Bác sĩ, PDF trang 8–9). */
export default function BranchesPage() {
  const branches = useAsync(() => webApi.getPublicBranches());
  return (
    <div className="w-container">
      <section className="w-page-head">
        <Eyebrow>Hệ thống chi nhánh</Eyebrow>
        <h1>Chi nhánh D-CARE gần bạn</h1>
        <p>Đến chi nhánh nào, hồ sơ của bạn cũng đầy đủ nhờ mã định danh duy nhất toàn hệ thống.</p>
      </section>
      <BranchLiveTable branches={branches.data} error={branches.error} />
    </div>
  );
}
