import { useEffect, useState } from 'react';
import { App, Skeleton } from 'antd';
import { careService } from '../../../services/careService';
import { realtimeService } from '../../../services/expansionService';
import { apiError } from '../careUtils';
import '../care.css';

const METRICS = [
  ['coci', 'Liên tục chăm sóc (COCI)', 'Tỷ lệ lượt khám của người bệnh do chính bác sĩ gia đình phụ trách trong 90 ngày (chỉ số Bice–Boxerman).'],
  ['referralCompletion', 'Hoàn tất vòng chuyển tuyến', 'Phiếu chuyển tuyến đã có hồi chuyển và được bác sĩ gia đình rà soát / tổng phiếu đã phát hành.'],
  ['prevention', 'Tuân thủ dự phòng (14 ngày)', 'Thành viên có hoạt động dự phòng (đo chỉ số tại nhà, tiêm chủng, tầm soát) trong 14 ngày gần nhất.'],
];

/** Báo cáo hệ thống: chỉ số chất lượng & phân tầng nguy cơ của các hộ đang phụ trách. */
export default function CareReportsPage() {
  const { message } = App.useApp();
  const [panel, setPanel] = useState(null);
  const [refs, setRefs] = useState(null);
  const [ratings, setRatings] = useState(null);

  useEffect(() => {
    Promise.all([careService.getPanel(), careService.listReferrals(), realtimeService.getRatingSummary().catch(() => null)])
      .then(([p, r, rt]) => {
        setPanel(p);
        setRefs(r);
        setRatings(rt);
      })
      .catch((err) => message.error(apiError(err, 'Không tải được báo cáo')));
  }, [message]);

  if (!panel || !refs) {
    return (
      <div className="dcp">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }
  const t = panel.totals;
  const tiers = [
    ['Đỏ', t.red, '#b12418'],
    ['Vàng', t.yellow, '#d9822b'],
    ['Xanh', t.green, '#0c7a4b'],
  ];
  const byStatus = refs.items.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Tháng này · hộ đang phụ trách</div>
          <h1 className="dcp-head__title">Báo cáo hệ thống</h1>
        </div>
      </div>
      <div className="dcp-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        {METRICS.map(([k, label, desc]) => {
          const m = panel.quality[k];
          const below = m.value < m.target;
          return (
            <div className="dcp-card" key={k}>
              <div className="dcp-kpi__label">{label}</div>
              <div className="dcp-kpi__value" style={{ color: below ? '#925004' : '#057f71', margin: '6px 0' }}>
                {m.value}% <small>/ mục tiêu ≥{m.target}%</small>
              </div>
              <div className={`dcp-bar${below ? ' dcp-bar--amber' : ''}`}>
                <span style={{ width: `${m.value}%` }} />
              </div>
              <div className="dcp-muted" style={{ fontSize: 11.5, marginTop: 8 }}>
                {desc}
              </div>
            </div>
          );
        })}
      </div>
      <div className="dcp-grid dcp-grid--main">
        <div className="dcp-card">
          <div className="dcp-card__title" style={{ marginBottom: 12 }}>
            Phân tầng nguy cơ ({t.households} hộ)
          </div>
          <div style={{ display: 'flex', height: 18, borderRadius: 99, overflow: 'hidden', background: '#e8eef2' }}>
            {tiers.map(([l, n, c]) => (n ? <span key={l} title={`${l}: ${n}`} style={{ width: `${(n / t.households) * 100}%`, background: c }} /> : null))}
          </div>
          <div style={{ display: 'flex', gap: 18, marginTop: 10 }}>
            {tiers.map(([l, n, c]) => (
              <span key={l}>
                <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: c, marginRight: 6 }} />
                {l}: <b>{n}</b>
              </span>
            ))}
          </div>
          <div className="dcp-list-row" style={{ marginTop: 12 }}>
            <span>Mới ra viện ≤ 30 ngày</span>
            <b>{t.recentDischarge}</b>
          </div>
          <div className="dcp-list-row">
            <span>Mạn tính quá hạn tái khám &gt; 15 ngày</span>
            <b>{t.overdueChronic}</b>
          </div>
          <div className="dcp-list-row">
            <span>Cảnh báo đỏ chưa xử lý</span>
            <b className="tier-RED">{t.openRedAlerts}</b>
          </div>
        </div>
        <div className="dcp-card">
          <div className="dcp-card__title" style={{ marginBottom: 12 }}>
            Vòng chuyển tuyến
          </div>
          {[
            ['Đã gửi · chưa đến khám', (byStatus.SENT || 0) + (byStatus.VIEWED || 0)],
            ['Đã hồi chuyển · chờ rà soát', byStatus.COUNTER_REFERRED || 0],
            ['Đã rà soát · khép vòng', byStatus.REVIEWED || 0],
          ].map(([l, n]) => (
            <div className="dcp-list-row" key={l}>
              <span>{l}</span>
              <b>{n}</b>
            </div>
          ))}
          <div className="dcp-card__title" style={{ margin: '14px 0 8px' }}>
            Hài lòng sau tư vấn (5 sao)
          </div>
          <div className="dcp-list-row">
            <span>Điểm trung bình</span>
            <b>{ratings?.total ? `${ratings.avgRating}/5 ★ (${ratings.total} lượt)` : 'Chưa có đánh giá'}</b>
          </div>
          <div className="dcp-list-row">
            <span>Tỷ lệ hài lòng 5 sao</span>
            <b style={{ color: '#057f71' }}>{ratings?.total ? `${ratings.fiveStarRate}%` : '—'}</b>
          </div>
        </div>
      </div>
    </div>
  );
}
