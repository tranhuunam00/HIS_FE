import { Tabs } from 'antd';
import { BuildOutlined, SettingOutlined, HomeOutlined, TeamOutlined, BankOutlined, KeyOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import OrgSettingsForm from '../components/OrgSettingsForm';
import BranchListTable from '../components/BranchListTable';
import RoomListTable from '../components/RoomListTable';
import StaffListTable from '../components/StaffListTable';
import UserManagementPage from '../../auth/pages/UserManagementPage';
import { PageContainer, PageHeader, SectionCard } from '../../../components/Page/Page';

const TABS = [
  { key: 'org-settings', icon: <SettingOutlined />, label: 'Thông tin tổ chức', render: () => <OrgSettingsForm /> },
  { key: 'branches', icon: <BuildOutlined />, label: 'Chi nhánh', render: () => <BranchListTable /> },
  { key: 'rooms', icon: <HomeOutlined />, label: 'Phòng', render: () => <RoomListTable /> },
  { key: 'staff', icon: <TeamOutlined />, label: 'Nhân sự', render: () => <StaffListTable /> },
  // Tài khoản (khóa/mở, reset mật khẩu, phạm vi chi nhánh) + phân quyền theo chi nhánh
  { key: 'accounts', icon: <KeyOutlined />, label: 'Tài khoản & phân quyền', render: () => <UserManagementPage isSubComponent /> },
];

export default function OrgManagementPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || TABS[0].key;

  return (
    <PageContainer>
      <PageHeader
        icon={<BankOutlined />}
        title="Tổ chức & cơ sở"
        description="Thông tin pháp nhân, chi nhánh, phòng, nhân sự và phân quyền theo chi nhánh."
      />
      <SectionCard>
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setSearchParams({ tab: key })}
          destroyOnHidden
          items={TABS.map((t) => ({ key: t.key, icon: t.icon, label: t.label, children: t.render() }))}
        />
      </SectionCard>
    </PageContainer>
  );
}
