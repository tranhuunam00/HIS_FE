import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, BookmarkCheck, ChevronDown, ChevronsUpDown, ChevronUp, ExternalLink } from 'lucide-react';
import { classifyBmi, classifyHomeBp, TOOL_CRITERIA, TOOL_GROUPS, TOOL_WEB_SUBTITLE, TOOLS } from '../data/screeningTools';
import { WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import { useWebSession } from '../utils';
import { Eyebrow } from './ui';

const toolSubtitle = (t) => TOOL_WEB_SUBTITLE[t.id] || t.desc;

const bookingLink = (tool, note) => {
  const q = new URLSearchParams({ need: tool.group === 'Ung bướu' ? 'Tầm soát' : 'Khám bệnh', note: note || tool.booking });
  return `${WEB_ROUTES.BOOKING}?${q}`;
};

const formatBmi = (v) => v.toFixed(1).replace('.', ',');

function Slider({ label, value, unit, min, max, step = 1, onChange }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <div className="w-slider">
      <div className="w-slider__head">
        <span>{label}</span>
        <b>
          {value} {unit}
        </b>
      </div>
      <input className="w-range" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ '--p': `${p}%` }} aria-label={label} />
    </div>
  );
}

/** Thang BMI 15–35 có điểm đánh dấu (khối Tự sàng lọc trên Trang chủ). */
function BmiScale({ bmi }) {
  const pos = Math.min(100, Math.max(0, ((bmi - 15) / 20) * 100));
  const ticks = [15, 18.5, 23, 25, 35];
  return (
    <>
      <div className="w-scale">
        <span className="w-scale__dot" style={{ left: `${pos}%` }} />
      </div>
      <div className="w-scale__ticks">
        {ticks.map((t) => (
          <span key={t} style={{ left: `${((t - 15) / 20) * 100}%` }}>
            {String(t).replace('.', ',')}
          </span>
        ))}
      </div>
    </>
  );
}

/** Khối “Tự sàng lọc trong 1 phút” + lưới 10 công cụ ở Trang chủ. */
export function HomeScreening() {
  const [height, setHeight] = useState(165);
  const [weight, setWeight] = useState(66);
  const [group, setGroup] = useState('all');
  const bmi = weight / (height / 100) ** 2;
  const level = classifyBmi(bmi);
  const tools = group === 'all' ? TOOLS : TOOLS.filter((t) => t.group === group);
  const bmiTool = TOOLS[0];

  return (
    <div className="w-screen-grid">
      <div className="w-bmi">
        <span className="w-pill w-pill--dark" style={{ color: 'var(--mint)', fontWeight: 700, letterSpacing: '0.04em' }}>
          MIỄN PHÍ · KHÔNG CẦN TÀI KHOẢN
        </span>
        <h2>
          Tự sàng lọc
          <br />
          trong 1 phút
        </h2>
        <p className="w-bmi__lead">Thử ngay chỉ số BMI theo chuẩn người châu Á – kéo thanh trượt, có kết quả tức thì.</p>
        <div className="w-bmi__box">
          <Slider label="Chiều cao" value={height} unit="cm" min={120} max={200} onChange={setHeight} />
          <Slider label="Cân nặng" value={weight} unit="kg" min={30} max={130} onChange={setWeight} />
          <div className="w-bmi__result">
            <div className="w-bmi__label">Chỉ số BMI của bạn</div>
            <div className="w-bmi__row">
              <span className="w-bmi__value">{formatBmi(bmi)}</span>
              <span className={`w-badge-level w-badge-level--${level.level}`}>{level.label}</span>
            </div>
            <BmiScale bmi={bmi} />
          </div>
        </div>
        <div className="w-bmi__actions">
          <Link to={`${WEB_ROUTES.SCREENING}?tool=01`} className="w-btn w-btn--mint">
            Đánh giá đầy đủ cùng vòng eo <ArrowRight size={17} />
          </Link>
          <Link to={bookingLink(bmiTool, `BMI ${formatBmi(bmi)} (${level.label})`)} className="w-btn w-btn--outline-light">
            Đặt lịch tư vấn
          </Link>
        </div>
        <p className="w-bmi__note">Ngưỡng BMI theo WHO khu vực Tây Thái Bình Dương (2000). Kết quả chỉ mang tính tham khảo, không thay thế chẩn đoán của bác sĩ.</p>
      </div>

      <div className="w-card w-tools">
        <Eyebrow>10 công cụ · 4 nhóm bệnh thường gặp</Eyebrow>
        <h3>Bạn muốn kiểm tra điều gì hôm nay?</h3>
        <div className="w-tools__stats">
          <div>
            <b>≤ 1′</b>
            <small>mỗi công cụ</small>
          </div>
          <div>
            <b>WHO · BYT</b>
            <small>tiêu chí gốc</small>
          </div>
        </div>
        <div className="w-chips">
          <button type="button" className={`w-chip${group === 'all' ? ' is-active' : ''}`} onClick={() => setGroup('all')}>
            Tất cả <small>{TOOLS.length}</small>
          </button>
          {TOOL_GROUPS.map((g) => (
            <button key={g} type="button" className={`w-chip${group === g ? ' is-active' : ''}`} onClick={() => setGroup(g)}>
              {g} <small>{TOOLS.filter((t) => t.group === g).length}</small>
            </button>
          ))}
        </div>
        <div className="w-tools__grid">
          {tools.map((t) => (
            <Link key={t.id} to={`${WEB_ROUTES.SCREENING}?tool=${t.id}`} className="w-tool">
              <span className="w-tool__no">{t.id}</span>
              <span className="w-tool__body">
                <span className="w-tool__meta">
                  {t.group} · {t.duration}
                </span>
                <span className="w-tool__title" style={{ display: 'block' }}>
                  {t.title}
                </span>
              </span>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
        <div className="w-tools__foot">
          <Link to={`${WEB_ROUTES.SCREENING}`} className="w-link">
            Xem tiêu chí & tài liệu gốc của từng công cụ <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}

const BMI_BANDS = [
  { label: '<18,5', c: '#5aa7e8', test: (b) => b < 18.5 },
  { label: '18,5–22,9', c: '#0c7a4b', test: (b) => b >= 18.5 && b < 23 },
  { label: '23–24,9', c: '#e6b04b', test: (b) => b >= 23 && b < 25 },
  { label: '≥25', c: '#e2674d', test: (b) => b >= 25 },
];

function ResultCard({ title, value, level, label, note, children }) {
  return (
    <div className="w-tool-result">
      <div className="w-tool-result__head">
        <span>{title}</span>
        {label && <span className={`w-badge-level w-badge-level--${level}`}>{label}</span>}
      </div>
      <div className="w-tool-result__value">{value}</div>
      {children}
      {note && <p>{note}</p>}
    </div>
  );
}

function useBmiTool(sex) {
  const [height, setHeight] = useState(165);
  const [weight, setWeight] = useState(68);
  const [waist, setWaist] = useState(88);
  const bmi = weight / (height / 100) ** 2;
  const level = classifyBmi(bmi);
  const waistLimit = sex === 'FEMALE' ? 80 : 90;
  const waistNote =
    waist >= waistLimit
      ? `Vòng eo từ ngưỡng ${waistLimit} cm (${sex === 'FEMALE' ? 'nữ' : 'nam'}) trở lên: béo bụng.`
      : `Vòng eo dưới ngưỡng ${waistLimit} cm (${sex === 'FEMALE' ? 'nữ' : 'nam'}).`;
  return {
    inputs: (
      <>
        <Slider label="Chiều cao" value={height} unit="cm" min={120} max={200} onChange={setHeight} />
        <Slider label="Cân nặng" value={weight} unit="kg" min={30} max={130} onChange={setWeight} />
        <Slider label="Vòng eo" value={waist} unit="cm" min={50} max={140} onChange={setWaist} />
      </>
    ),
    result: (
      <ResultCard title="Chỉ số BMI" value={Math.round(bmi * 10) / 10 === Math.round(bmi) ? Math.round(bmi) : formatBmi(bmi)} level={level.level} label={level.label} note={waistNote}>
        <div className="w-bmi-bands">
          {BMI_BANDS.map((b) => (
            <span key={b.label} className={b.test(bmi) ? 'is-on' : ''} style={{ '--c': b.c }}>
              {b.label}
            </span>
          ))}
        </div>
      </ResultCard>
    ),
    note: `BMI ${formatBmi(bmi)} (${level.label}), vòng eo ${waist} cm`,
    payload: {
      score: Math.round(bmi * 10) / 10,
      level: level.level,
      summary: `BMI ${formatBmi(bmi)} (${level.label}), vòng eo ${waist} cm`,
      answers: { sex, height, weight, waist },
    },
  };
}

function useBpTool() {
  const [sys, setSys] = useState('');
  const [dia, setDia] = useState('');
  const s = Number(sys);
  const d = Number(dia);
  const valid = s >= 60 && s <= 260 && d >= 30 && d <= 160;
  const r = valid ? classifyHomeBp(s, d) : null;
  return {
    inputs: (
      <div className="w-bp-inputs">
        <label>
          Tâm thu (số trên)
          <input inputMode="numeric" value={sys} onChange={(e) => setSys(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="120" />
        </label>
        <label>
          Tâm trương (số dưới)
          <input inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="80" />
        </label>
      </div>
    ),
    result: r ? (
      <ResultCard title="Huyết áp tại nhà" value={`${s}/${d}`} level={r.level} label={r.label} note={r.note} />
    ) : (
      <ResultCard title="Huyết áp tại nhà" value="--/--" note="Nhập trung bình các lần đo (mmHg) để xem phân loại." />
    ),
    note: valid ? `Huyết áp tự đo ${s}/${d} mmHg (${r.label})` : '',
    payload: valid ? { score: s, level: r.level, summary: `HA tại nhà ${s}/${d} mmHg (${r.label})`, answers: { sys: s, dia: d } } : null,
  };
}

function useQuizTool(tool, sex) {
  const [answers, setAnswers] = useState({});
  const ctx = { sex };
  const questions = tool.questions;
  const done = questions.every((q) => answers[q.id] !== undefined);
  const r = done ? tool.evaluate(answers, ctx) : null;
  const resolve = (v) => (typeof v === 'function' ? v(ctx) : v);
  return {
    inputs: (
      <div className="w-quiz">
        {questions.map((q) => (
          <div key={q.id}>
            <div className="w-quiz__q">{resolve(q.label)}</div>
            <div className="w-quiz__opts">
              {resolve(q.options).map((o) => (
                <button key={o.label} type="button" className={answers[q.id] === o.value ? 'is-active' : ''} onClick={() => setAnswers((a) => ({ ...a, [q.id]: o.value }))}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    ),
    result: r ? (
      <ResultCard title="Kết quả" value={r.value} level={r.level} label={r.label} note={r.note} />
    ) : (
      <ResultCard title="Kết quả" value={`${Object.keys(answers).length}/${questions.length}`} note="Trả lời đủ các câu hỏi để xem mức nguy cơ." />
    ),
    note: r ? `${tool.title}: ${r.label} (${r.value})` : '',
    payload: r ? { score: typeof r.value === 'number' ? r.value : null, level: r.level, summary: `${r.label} · ${r.value}`, answers: { sex, ...answers } } : null,
  };
}

const LEVEL_TO_API = { low: 'LOW', mid: 'MEDIUM', high: 'HIGH' };

function PanelShell({ tool, view, sex, setSex, needsSex }) {
  const criteria = TOOL_CRITERIA[tool.id];
  const session = useWebSession();
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');

  useEffect(() => {
    if (!session) return undefined;
    let alive = true;
    webApi.getMyPatients().then((list) => {
      if (!alive) return;
      setPatients(list || []);
      if (list?.[0]) setPatientId((prev) => prev || list[0].id);
    }).catch(() => {});
    return () => { alive = false; };
  }, [session]);

  const saveToProfile = async () => {
    if (!patientId || !view.payload) return;
    setSaving(true);
    setSavedMsg('');
    try {
      await webApi.saveScreening(patientId, {
        toolId: tool.id,
        toolName: tool.title,
        score: view.payload.score ?? null,
        level: LEVEL_TO_API[view.payload.level] || 'LOW',
        summary: view.payload.summary || view.note || tool.title,
        answers: view.payload.answers || {},
      });
      setSavedMsg('Đã lưu kết quả vào hồ sơ sức khỏe.');
    } catch (err) {
      setSavedMsg(err.message || 'Không lưu được kết quả.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-tool-panel">
      <div className="w-tool-panel__top">
        <span>
          CÔNG CỤ {tool.id} / {String(TOOLS.length).padStart(2, '0')}
        </span>
        <span className="w-pill w-pill--dark">
          {tool.group} · {tool.duration}
        </span>
      </div>
      <h3>{tool.title}</h3>
      <p className="w-tool-panel__sub">{toolSubtitle(tool)}</p>
      {needsSex && (
        <div className="w-seg" role="group" aria-label="Giới tính">
          <button type="button" className={sex === 'MALE' ? 'is-active' : ''} onClick={() => setSex('MALE')}>
            Nam
          </button>
          <button type="button" className={sex === 'FEMALE' ? 'is-active' : ''} onClick={() => setSex('FEMALE')}>
            Nữ
          </button>
        </div>
      )}
      {view.inputs}
      {view.result}
      {criteria && (
        <>
          <p className="w-tool-criteria">
            <b>Tiêu chí / Tiêu chuẩn:</b> {criteria.text}
          </p>
          <div className="w-refs">
            {criteria.refs.map((r) => (
              <span key={r} className="w-ref">
                {r} <ExternalLink size={11} />
              </span>
            ))}
          </div>
        </>
      )}
      {view.payload && (
        session && patients.length > 0 ? (
          <div className="w-tool-save">
            {patients.length > 1 && (
              <select className="w-select" value={patientId} onChange={(e) => setPatientId(e.target.value)} aria-label="Lưu cho thành viên">
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName}</option>
                ))}
              </select>
            )}
            <button type="button" className="w-btn w-btn--outline-light w-btn--block" onClick={saveToProfile} disabled={saving}>
              <BookmarkCheck size={16} /> {saving ? 'Đang lưu…' : 'Lưu kết quả vào hồ sơ'}
            </button>
            {savedMsg && <small style={{ color: 'var(--mint)' }}>{savedMsg}</small>}
          </div>
        ) : (
          <Link to={`${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(`${WEB_ROUTES.SCREENING}?tool=${tool.id}`)}`} className="w-btn w-btn--outline-light w-btn--block">
            <BookmarkCheck size={16} /> Đăng nhập để lưu kết quả vào hồ sơ
          </Link>
        )
      )}
      <Link to={bookingLink(tool, view.note)} className="w-btn w-btn--mint w-btn--block">
        {tool.booking}
      </Link>
      <div className="w-disclaimer">
        <AlertTriangle size={16} />
        <span>
          Kết quả tự sàng lọc chỉ mang tính tham khảo, <b>không thay thế chẩn đoán của bác sĩ.</b> Nếu kết quả ở mức nguy cơ, hãy đặt lịch với bác sĩ gia đình để được tư vấn và chỉ định tầm soát phù hợp.
        </span>
      </div>
    </div>
  );
}

function BmiPanel({ tool }) {
  const [sex, setSex] = useState('MALE');
  const view = useBmiTool(sex);
  return <PanelShell tool={tool} view={view} sex={sex} setSex={setSex} needsSex />;
}

function BpPanel({ tool }) {
  const view = useBpTool();
  return <PanelShell tool={tool} view={view} />;
}

function QuizPanel({ tool }) {
  const [sex, setSex] = useState('MALE');
  const view = useQuizTool(tool, sex);
  const needsSex = tool.questions.some((q) => typeof q.label === 'function' || typeof q.options === 'function');
  return <PanelShell tool={tool} view={view} sex={sex} setSex={setSex} needsSex={needsSex} />;
}

function ToolPanel({ tool }) {
  if (tool.kind === 'bmi') return <BmiPanel tool={tool} />;
  if (tool.kind === 'bp') return <BpPanel tool={tool} />;
  return <QuizPanel tool={tool} />;
}

/** Mục 04 của Thư viện: bảng công cụ bên trái, danh sách cuộn dọc bên phải. */
export function ScreeningWorkbench({ initialId }) {
  const [, setSearchParams] = useSearchParams();
  const [activeId, setActiveId] = useState(() => (TOOLS.some((t) => t.id === initialId) ? initialId : TOOLS[0].id));
  const index = TOOLS.findIndex((t) => t.id === activeId);
  const tool = TOOLS[index];
  const listRef = useRef(null);
  const itemRefs = useRef({});

  const select = (id) => {
    setActiveId(id);
    setSearchParams({ tool: id }, { replace: true, preventScrollReset: true });
    const el = itemRefs.current[id];
    if (el && listRef.current) listRef.current.scrollTo({ top: el.offsetTop - listRef.current.offsetTop - 4, behavior: 'smooth' });
  };
  const step = (d) => select(TOOLS[(index + d + TOOLS.length) % TOOLS.length].id);

  const counter = useMemo(() => `${String(index + 1).padStart(2, '0')} / ${TOOLS.length}`, [index]);

  return (
    <>
      <div className="w-tool-panel-grid">
        <ToolPanel key={tool.id} tool={tool} />
        <div>
          <div className="w-tool-list__bar">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ChevronsUpDown size={15} /> Cuộn dọc để chọn công cụ
            </span>
            <div>
              <span>{counter}</span>
              <button type="button" className="w-icon-btn" style={{ width: 34, height: 34 }} onClick={() => step(-1)} aria-label="Công cụ trước">
                <ChevronUp size={16} />
              </button>
              <button type="button" className="w-icon-btn" style={{ width: 34, height: 34, background: 'var(--teal)', color: 'var(--teal-text)', borderColor: 'var(--teal)' }} onClick={() => step(1)} aria-label="Công cụ sau">
                <ChevronDown size={16} />
              </button>
            </div>
          </div>
          <div className="w-tool-list" ref={listRef}>
            {TOOLS.map((t) => {
              const c = TOOL_CRITERIA[t.id];
              const active = t.id === activeId;
              return (
                <div key={t.id} ref={(el) => (itemRefs.current[t.id] = el)} className={`w-card w-tool-item${active ? ' is-active' : ''}`}>
                  <div className="w-tool-item__head">
                    <span className="w-tool__no">{t.id}</span>
                    <div>
                      <div className="w-tool-item__meta">
                        {t.group} · {t.duration}
                      </div>
                      <div className="w-tool-item__title">{t.title}</div>
                      <div className="w-tool-item__sub">{toolSubtitle(t)}</div>
                    </div>
                    {active ? (
                      <span className="w-pill w-pill--mint" style={{ padding: '6px 12px' }}>
                        <ArrowLeft size={13} /> Đang hiển thị
                      </span>
                    ) : (
                      <button type="button" className="w-btn w-btn--primary w-btn--sm" onClick={() => select(t.id)}>
                        Chọn
                      </button>
                    )}
                  </div>
                  {c && (
                    <>
                      <p className="w-tool-item__criteria">
                        <b>Tiêu chí:</b> {c.text}
                      </p>
                      <div className="w-refs">
                        {c.refs.map((r) => (
                          <span key={r} className="w-ref">
                            {r} <ExternalLink size={11} />
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="w-card w-cancer-note">
        <b>Căn cứ chọn 5 loại ung thư:</b>
        <span>Vú, phổi, đại trực tràng, gan, dạ dày – 5 loại có số ca mắc mới cao nhất tại Việt Nam (cả hai giới) theo GLOBOCAN 2024.</span>
        <span className="w-ref">
          GLOBOCAN (IARC/WHO) – Việt Nam <ExternalLink size={11} />
        </span>
      </div>
    </>
  );
}
