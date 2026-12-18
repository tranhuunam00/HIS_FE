import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, Col, Progress, Result, Row, Skeleton, Statistic, Table, Tag } from 'antd';
import { corporateService } from '../../../services/expansionService';
import { ddmmyyyy } from '../../care/careUtils';
import '../../care/care.css';

/** Cổng HR Doanh nghiệp công khai (mở qua accessToken): Theo dõi tiến độ KSK & tổng hợp phân loại Loại I–V. */
export default function CorporateHrPortalPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    corporateService
      .getPortalByToken(token)
      .then(setData)
      .catch(() => setError('Liên kết Cổng doanh nghiệp KSK không tồn tại hoặc đã bị khóa.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="dcp" style={{ maxWidth: 1080, margin: '24px auto', padding: 20 }}>
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }
  if (error || !data) {
    return <Result status="404" title="Không truy cập được Cổng Doanh nghiệp" subTitle={error} />;
  }

  return (
    <div className="dcp" style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 16px' }}>
      <div className="dcp-card" style={{ background: '#0c3060', color: '#fff', marginBottom: 16 }}>
        <div style={{ fontSize: 12, opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1 }}>
          D-CARE · Cổng HR Doanh nghiệp KSK
        </div>
        <h1 style={{ color: '#fff', margin: '4px 0 4px', fontSize: 22 }}>{data.company.companyName}</h1>
        <div style={{ opacity: 0.88, fontSize: 13 }}>
          Mã DN: {data.company.code} {data.company.taxCode ? `· MST ${data.company.taxCode}` : ''} · Đầu mối HR: {data.company.contactName}
        </div>
      </div>

      {data.contracts.map((c) => (
        <div key={c.id} className="dcp-card" style={{ marginBottom: 16 }}>
          <div className="dcp-card__head">
            <div>
              <div className="dcp-card__title">{c.title} ({c.contractCode})</div>
              <div className="dcp-muted" style={{ fontSize: 12 }}>
                Gói: {c.packageName} · {ddmmyyyy(c.examStartDate)} → {ddmmyyyy(c.examEndDate)}
              </div>
            </div>
            <Tag color={c.status === 'COMPLETED' ? 'green' : 'blue'}>{c.status === 'COMPLETED' ? 'Hoàn tất' : 'Đang triển khai'}</Tag>
          </div>

          <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
            <Col xs={12} md={6}><Card size="small"><Statistic title="Tổng nhân sự" value={c.analytics.total} /></Card></Col>
            <Col xs={12} md={6}><Card size="small"><Statistic title="Đã hoàn thành" value={c.analytics.completed} /></Card></Col>
            <Col xs={24} md={6}><Card size="small"><small className="dcp-muted">Tiến độ chung</small><Progress percent={c.analytics.completionRate} /></Card></Col>
            <Col xs={24} md={6}>
              <Card size="small">
                <small className="dcp-muted">Phân loại sức khỏe</small>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                  {['LOAI_1', 'LOAI_2', 'LOAI_3', 'LOAI_4', 'LOAI_5'].map((g) => (
                    <Tag key={g}>{g.replace('LOAI_', 'Loại ')}: {c.analytics.grades[g] || 0}</Tag>
                  ))}
                </div>
              </Card>
            </Col>
          </Row>

          <Table
            size="small"
            rowKey="id"
            dataSource={c.examinees}
            pagination={{ pageSize: 12 }}
            columns={[
              { title: 'Mã NV', dataIndex: 'employeeCode', width: 100, render: (v) => v || '—' },
              { title: 'Họ tên', dataIndex: 'fullName' },
              { title: 'Phòng ban', dataIndex: 'department', width: 160, render: (v) => v || '—' },
              { title: 'Trạng thái', dataIndex: 'examStatus', width: 120, render: (v) => <Tag color={v === 'COMPLETED' ? 'green' : 'default'}>{v === 'COMPLETED' ? 'Đã khám' : 'Chưa khám'}</Tag> },
              { title: 'Phân loại', dataIndex: 'healthGrade', width: 110, render: (v) => (v ? <Tag color="blue">{v.replace('LOAI_', 'Loại ')}</Tag> : '—') },
              { title: 'Kết luận', dataIndex: 'doctorConclusion', ellipsis: true },
            ]}
          />
        </div>
      ))}
    </div>
  );
}
