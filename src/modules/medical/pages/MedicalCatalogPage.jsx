import { Tabs } from 'antd';
import { MedicineBoxOutlined, AppstoreOutlined, FileSearchOutlined, TagsOutlined, BookOutlined } from '@ant-design/icons';
import SpecialtyListTable from '../components/SpecialtyListTable';
import ServiceListTable from '../components/ServiceListTable';
import Icd10ListTable from '../components/Icd10ListTable';
import MedicationListTable from '../components/MedicationListTable';
import { PageContainer, PageHeader, SectionCard } from '../../../components/Page/Page';

const TABS = [
  { key: 'specialties', icon: <AppstoreOutlined />, label: 'Chuyên khoa', children: <SpecialtyListTable /> },
  { key: 'services', icon: <TagsOutlined />, label: 'Dịch vụ & bảng giá', children: <ServiceListTable /> },
  { key: 'icd10', icon: <FileSearchOutlined />, label: 'Mã bệnh ICD-10', children: <Icd10ListTable /> },
  { key: 'medications', icon: <MedicineBoxOutlined />, label: 'Thuốc', children: <MedicationListTable /> },
];

export default function MedicalCatalogPage() {
  return (
    <PageContainer>
      <PageHeader
        icon={<BookOutlined />}
        title="Danh mục y tế"
        description="Chuyên khoa, dịch vụ kỹ thuật và giá, mã bệnh ICD-10, danh mục thuốc dùng chung."
      />
      <SectionCard>
        <Tabs defaultActiveKey="specialties" items={TABS} destroyOnHidden />
      </SectionCard>
    </PageContainer>
  );
}
