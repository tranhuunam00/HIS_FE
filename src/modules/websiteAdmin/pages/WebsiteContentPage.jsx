import { Tabs } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import { PageContainer, PageHeader } from '../../../components/Page/Page';
import PackagesTab from '../components/PackagesTab';
import ContentsTab from '../components/ContentsTab';
import PartnersTab from '../components/PartnersTab';
import ProfilesTab from '../components/ProfilesTab';
import SettingsTab from '../components/SettingsTab';
import useReferenceData from '../useReferenceData';

const DEFAULT_TAB = 'packages';

/** Quản trị nội dung website D-CARE (gói, thư viện, chính sách, danh bạ, cấu hình). */
export default function WebsiteContentPage() {
  const [params, setParams] = useSearchParams();
  const { doctors, branches, reload } = useReferenceData();
  const tab = params.get('tab') || DEFAULT_TAB;
  // Ai vào được trang (canConfigureSystem) thì được sửa; backend kiểm tra thêm quyền WEBSITE_WRITE.
  const canWrite = true;

  const items = [
    { key: 'packages', label: 'Gói & quyền lợi', children: <PackagesTab canWrite={canWrite} /> },
    { key: 'contents', label: 'Nội dung', children: <ContentsTab canWrite={canWrite} doctors={doctors} /> },
    { key: 'partners', label: 'Cơ sở liên kết', children: <PartnersTab canWrite={canWrite} /> },
    { key: 'profiles', label: 'Hồ sơ công khai', children: <ProfilesTab canWrite={canWrite} doctors={doctors} branches={branches} reloadRefs={reload} /> },
    { key: 'settings', label: 'Cấu hình', children: <SettingsTab canWrite={canWrite} /> },
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={<GlobalOutlined />}
        title="Nội dung website"
        description="Dữ liệu hiển thị trên website và ứng dụng D-CARE"
      />
      <Tabs size="small" activeKey={tab} onChange={(key) => setParams({ tab: key }, { replace: true })} items={items} destroyOnHidden />
    </PageContainer>
  );
}
