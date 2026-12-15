import { useState, useEffect } from 'react';
import { PageContainer, PageHeader, SectionCard, FilterBar, FilterField } from '../../../components/Page/Page';
import { Table, Input, Select, DatePicker, Button, Space, Typography, Tag, message } from 'antd';
import { HistoryOutlined, SearchOutlined, SyncOutlined } from '@ant-design/icons';
import { auditLogService } from '../../../services/auditLogService';
import dayjs from 'dayjs';

const { Text } = Typography;
const { RangePicker } = DatePicker;

export default function AuditLogsPage() {
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Filter states
  const [searchText, setSearchText] = useState('');
  const [selectedModule, setSelectedModule] = useState(undefined);
  const [selectedAction, setSelectedAction] = useState(undefined);
  const [dateRange, setDateRange] = useState(null);

  const fetchLogs = async (page = currentPage, size = pageSize) => {
    try {
      setLoading(true);
      const offset = (page - 1) * size;
      
      const filters = {
        limit: size,
        offset,
      };

      if (searchText.trim()) {
        filters.search = searchText.trim();
      }
      if (selectedModule) {
        filters.module = selectedModule;
      }
      if (selectedAction) {
        filters.action = selectedAction;
      }
      if (dateRange && dateRange[0] && dateRange[1]) {
        filters.startDate = dateRange[0].format('YYYY-MM-DD');
        filters.endDate = dateRange[1].format('YYYY-MM-DD');
      }

      const res = await auditLogService.getAuditLogs(filters);
      setLogs(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      console.error(err);
      message.error('Không thể tải nhật ký thao tác hệ thống');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1, pageSize);
    setCurrentPage(1);
  }, [selectedModule, selectedAction, dateRange]);

  const handleSearch = () => {
    fetchLogs(1, pageSize);
    setCurrentPage(1);
  };

  const handleReset = () => {
    setSearchText('');
    setSelectedModule(undefined);
    setSelectedAction(undefined);
    setDateRange(null);
    setCurrentPage(1);
  };

  const columns = [
    {
      title: 'Thời gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      render: (text) => dayjs(text).format('DD/MM/YYYY HH:mm:ss'),
    },
    {
      title: 'Người thao tác',
      key: 'user',
      width: 180,
      render: (_, record) => (
        <Space orientation="vertical" size={0}>
          <Text strong>{record.userName || 'N/A'}</Text>
          <Text type="secondary" style={{ fontSize: 11 }}>ID: {record.userId?.slice(-8) || 'System'}</Text>
        </Space>
      ),
    },
    {
      title: 'Vai trò',
      dataIndex: 'userRole',
      key: 'userRole',
      width: 120,
      render: (role) => {
        let color = 'default';
        if (role === 'ADMIN') color = 'red';
        else if (role === 'DOCTOR') color = 'blue';
        else if (role === 'NURSE') color = 'green';
        return <Tag color={color} style={{ fontWeight: 600 }}>{role || 'N/A'}</Tag>;
      },
    },
    {
      title: 'Phân hệ',
      dataIndex: 'module',
      key: 'module',
      width: 130,
      render: (mod) => {
        let color = 'default';
        if (mod === 'BILLING') color = 'gold';
        else if (mod === 'RECEPTION') color = 'blue';
        else if (mod === 'AUTH') color = 'cyan';
        return <Tag color={color} style={{ fontWeight: 600 }}>{mod}</Tag>;
      },
    },
    {
      title: 'Hành động',
      dataIndex: 'action',
      key: 'action',
      width: 180,
      render: (act) => {
        let color = 'default';
        let label = act;
        switch (act) {
          case 'ADD_SERVICE':
            color = 'green';
            label = 'Thêm chỉ định';
            break;
          case 'UPDATE_SERVICE':
            color = 'orange';
            label = 'Sửa chỉ định / KQ';
            break;
          case 'DELETE_SERVICE':
            color = 'volcano';
            label = 'Xóa chỉ định';
            break;
          case 'CHECK_IN':
            color = 'geekblue';
            label = 'Tiếp nhận khám';
            break;
          case 'UPDATE_VITALS':
            color = 'cyan';
            label = 'Cập nhật sinh hiệu';
            break;
          case 'TRANSFER_ROOM':
            color = 'purple';
            label = 'Điều phối phòng';
            break;
          case 'CONFIRM_RESULTS_WAIT':
            color = 'magenta';
            label = 'Chờ kết quả';
            break;
          case 'ACCEPT_PATIENT':
            color = 'pink';
            label = 'Nhận khám';
            break;
          case 'COMPLETE_PATIENT':
            color = 'success';
            label = 'Hoàn thành khám';
            break;
        }
        return <Tag color={color} style={{ fontWeight: 'bold' }}>{label}</Tag>;
      },
    },
    {
      title: 'Mô tả hoạt động',
      dataIndex: 'description',
      key: 'description',
      width: 360,
      ellipsis: { showTitle: true },
    },
    {
      title: 'Địa chỉ IP',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 130,
      render: (ip) => ip || 'N/A',
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={<HistoryOutlined />}
        title="Nhật ký hệ thống"
        description="Ai đã thêm, sửa, xóa gì: tiếp đón, điều phối, chỉ định dịch vụ và phân quyền."
        extra={
          <Button icon={<SyncOutlined spin={loading} />} onClick={() => fetchLogs(currentPage, pageSize)}>
            Làm mới
          </Button>
        }
      />

      <FilterBar
        extra={
          <Space size={4}>
            <Button type="primary" onClick={handleSearch}>Lọc</Button>
            <Button onClick={handleReset}>Xóa lọc</Button>
          </Space>
        }
      >
        <FilterField label="Tìm kiếm">
          <Input
            placeholder="Người dùng, vai trò, mô tả"
            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onPressEnter={handleSearch}
            allowClear
            style={{ width: 220 }}
          />
        </FilterField>
        <FilterField label="Phân hệ">
          <Select
            placeholder="Tất cả"
            value={selectedModule}
            onChange={setSelectedModule}
            allowClear
            style={{ width: 160 }}
            options={[
              { value: 'RECEPTION', label: 'Tiếp đón' },
              { value: 'BILLING', label: 'Chỉ định & thu ngân' },
              { value: 'AUTH', label: 'Tài khoản & quyền' },
            ]}
          />
        </FilterField>
        <FilterField label="Hành động">
          <Select
            placeholder="Tất cả"
            value={selectedAction}
            onChange={setSelectedAction}
            allowClear
            style={{ width: 170 }}
            options={[
              { value: 'CHECK_IN', label: 'Tiếp nhận khám' },
              { value: 'UPDATE_VITALS', label: 'Cập nhật sinh hiệu' },
              { value: 'TRANSFER_ROOM', label: 'Điều phối phòng' },
              { value: 'ADD_SERVICE', label: 'Thêm chỉ định' },
              { value: 'UPDATE_SERVICE', label: 'Sửa chỉ định / KQ' },
              { value: 'DELETE_SERVICE', label: 'Xóa chỉ định' },
              { value: 'CONFIRM_RESULTS_WAIT', label: 'Chờ kết quả' },
              { value: 'ACCEPT_PATIENT', label: 'Nhận khám' },
              { value: 'COMPLETE_PATIENT', label: 'Hoàn thành khám' },
            ]}
          />
        </FilterField>
        <FilterField label="Khoảng ngày">
          <RangePicker value={dateRange} onChange={setDateRange} format="DD/MM/YYYY" />
        </FilterField>
      </FilterBar>

      <SectionCard title={`${total} bản ghi`} bodyPadding={false}>
        <Table
          dataSource={logs}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1300 }}
          pagination={{
            current: currentPage,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: ['15', '30', '50', '100'],
            showTotal: (n) => `${n} bản ghi`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
              fetchLogs(page, size);
            },
          }}
          size="small"
        />
      </SectionCard>
    </PageContainer>
  );
}
