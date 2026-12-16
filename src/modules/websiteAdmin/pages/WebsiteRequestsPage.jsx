import { Tabs } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import { PageContainer, PageHeader } from '../../../components/Page/Page';
import { RegistrationsTab, SupportTab } from '../components/RequestsTabs';
import useReferenceData from '../useReferenceData';

const DEFAULT_TAB = 'registrations';

/** Tiếp nhận yêu cầu từ website: đăng ký gói thành viên và yêu cầu hỗ trợ. */
export default function WebsiteRequestsPage() {
  const [params, setParams] = useSearchParams();
  const { doctors, branches } = useReferenceData();
  const tab = params.get('tab') || DEFAULT_TAB;
  const canWrite = true;

  const items = [
    { key: 'registrations', label: 'Đăng ký gói', children: <RegistrationsTab canWrite={canWrite} doctors={doctors} branches={branches} /> },
    { key: 'support', label: 'Yêu cầu hỗ trợ', children: <SupportTab canWrite={canWrite} /> },
  ];

  return (
    <PageContainer>
      <PageHeader icon={<InboxOutlined />} title="Yêu cầu từ website" description="Đăng ký gói thành viên, yêu cầu hỗ trợ, hợp tác và ứng tuyển" />
      <Tabs size="small" activeKey={tab} onChange={(key) => setParams({ tab: key }, { replace: true })} items={items} destroyOnHidden />
    </PageContainer>
  );
}
