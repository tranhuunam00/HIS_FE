import { useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { IconTile, Pill, SectionHead } from '../components/ui';
import { ScreeningWorkbench } from '../components/Screening';
import LibraryReader from '../components/LibraryReader';
import { ARTICLE_TOPICS, LIBRARY_ENTRIES, TOPIC_ICON } from '../data/library';
import { readerItem, useLibraryContent } from '../libraryContent';
import { useSiteSettings } from '../hooks';
import { TOOLS } from '../data/screeningTools';
import { WEB_ROUTES } from '../data/site';

const SECTION_IDS = { articles: 'bai-viet', seasons: 'cam-nang', infographics: 'infographic', screening: 'tu-sang-loc' };

const fold = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

/** Tải ảnh infographic: vẽ 3 bước lên canvas rồi lưu PNG. */
function downloadInfographic(g, hotline) {
  const W = 1080;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2f6f9';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0c3060';
  ctx.fillRect(0, 0, W, 260);
  ctx.fillStyle = '#43d5a1';
  ctx.font = '700 34px "Be Vietnam Pro", sans-serif';
  ctx.fillText(`D-CARE · ${g.tag}`, 70, 100);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 52px "Be Vietnam Pro", sans-serif';
  ctx.fillText(g.title, 70, 180, W - 140);
  const wrap = (text, x, y, maxW, lh) => {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    words.forEach((w) => {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = w;
        yy += lh;
      } else line = test;
    });
    ctx.fillText(line, x, yy);
    return yy;
  };
  let y = 340;
  g.full.forEach((step, i) => {
    ctx.fillStyle = '#057f71';
    ctx.beginPath();
    ctx.roundRect(70, y - 42, 64, 64, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px "Be Vietnam Pro", sans-serif';
    ctx.fillText(String(i + 1), 91, y + 2);
    ctx.fillStyle = '#0d223a';
    ctx.font = '500 32px "Be Vietnam Pro", sans-serif';
    y = wrap(step, 160, y, W - 240, 44) + 110;
  });
  ctx.fillStyle = '#5b6b7d';
  ctx.font = '500 26px "Be Vietnam Pro", sans-serif';
  ctx.fillText(`Thư viện sức khỏe D-CARE${hotline ? ` · Tổng đài ${hotline}` : ''}`, 70, H - 60);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `dcare-${g.id}.png`;
  a.click();
}

export default function LibraryPage() {
  const { toast } = useOutletContext();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [topic, setTopic] = useState('Tất cả');
  const [query, setQuery] = useState('');
  const [reader, setReader] = useState(null);
  const month = new Date().getMonth() + 1;
  const library = useLibraryContent();
  const hotline = useSiteSettings()?.contact?.hotline;
  const ARTICLES = library.data?.articles || [];
  const SEASONS = library.data?.seasons || [];
  const INFOGRAPHICS = library.data?.infographics || [];
  const loading = !library.data && !library.error;

  const articles = topic === 'Tất cả' ? ARTICLES : ARTICLES.filter((a) => a.topic === topic || a.filterTopic === topic);
  const featured = articles.find((a) => a.featured) || articles[0];
  const others = articles.filter((a) => a !== featured).slice(0, 4);

  const results = useMemo(() => {
    const q = fold(query.trim());
    if (q.length < 2) return [];
    const out = [];
    ARTICLES.forEach((a) => fold(`${a.title} ${a.topic}`).includes(q) && out.push({ key: `a-${a.id}`, title: a.title, sub: `Bài viết · ${a.topic}`, open: readerItem('article', a) }));
    INFOGRAPHICS.forEach((g) => fold(`${g.title} ${g.tag}`).includes(q) && out.push({ key: `g-${g.id}`, title: g.title, sub: `Infographic · ${g.tag}`, open: readerItem('infographic', g) }));
    SEASONS.forEach((s) => fold(`${s.name} ${s.bullets.join(' ')}`).includes(q) && out.push({ key: `s-${s.key}`, title: `Cẩm nang ${s.name.toLowerCase()}`, sub: s.months, anchor: SECTION_IDS.seasons }));
    TOOLS.forEach((t) => fold(`${t.title} ${t.group}`).includes(q) && out.push({ key: `t-${t.id}`, title: t.title, sub: `Tự sàng lọc · ${t.group}`, tool: t.id }));
    return out.slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, library.data]);

  const openResult = (r) => {
    setQuery('');
    if (r.open) setReader(r.open);
    else if (r.tool) navigate(`${WEB_ROUTES.SCREENING}?tool=${r.tool}#tu-sang-loc`);
    else document.getElementById(r.anchor)?.scrollIntoView({ behavior: 'smooth' });
  };

  const openSeason = (s) => {
    if (s.body.length) setReader(readerItem('season', s));
    else toast(`Cẩm nang ${s.name.toLowerCase()} đang được bác sĩ D-CARE biên soạn.`);
  };

  return (
    <div className="w-container">
      <section className="w-lib-hero">
        <div className="w-eyebrow w-eyebrow--light">Thư viện sức khỏe cộng đồng</div>
        <h1>Hiểu đúng để phòng bệnh sớm</h1>
        <div className="w-search">
          <Search size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bài viết, cẩm nang, công cụ sàng lọc..." aria-label="Tìm trong thư viện" />
          {results.length > 0 && (
            <div className="w-search__results">
              {results.map((r) => (
                <button key={r.key} type="button" onClick={() => openResult(r)}>
                  {r.title}
                  <small>{r.sub}</small>
                </button>
              ))}
            </div>
          )}
          {query.trim().length >= 2 && results.length === 0 && (
            <div className="w-search__results">
              <button type="button" disabled>
                Không tìm thấy nội dung phù hợp.
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="w-lib-entries">
        {LIBRARY_ENTRIES.map((e) => (
          <a key={e.key} href={`#${SECTION_IDS[e.key]}`} className="w-card w-lib-entry">
            <IconTile name={e.icon} />
            <b>{e.title}</b>
            <small>{e.sub}</small>
          </a>
        ))}
      </div>

      <section className="w-section" id={SECTION_IDS.articles}>
        <SectionHead eyebrow="01 · Bài viết tham khảo" title="Kiến thức y khoa cho cả nhà" sub="Bài viết do bác sĩ D-CARE biên soạn và thẩm định, phân loại theo độ tuổi và bệnh mạn tính." />
        <div className="w-chips">
          {ARTICLE_TOPICS.map((t) => (
            <button key={t} type="button" className={`w-chip${topic === t ? ' is-active' : ''}`} onClick={() => setTopic(t)}>
              {t}
            </button>
          ))}
        </div>
        {library.error && <p className="w-error">{library.error}</p>}
        {loading && <p className="w-empty">Đang tải bài viết…</p>}
        {featured ? (
          <div className="w-articles">
            <button type="button" className="w-card w-article-card w-article-card--featured" onClick={() => setReader(readerItem('article', featured))}>
              <span className="w-article-card__top">
                <IconTile name={TOPIC_ICON[featured.topic]} size="sm" />
                <Pill tone="mint">{featured.topic}</Pill>
              </span>
              <h3>{featured.title}</h3>
              {featured.summary && <p>{featured.summary}</p>}
              <small>
                {featured.reviewer ? `${featured.reviewer} thẩm định · ` : ''}
                {featured.minutes ? `${featured.minutes} phút đọc` : ''}
              </small>
              <span className="w-link">
                Đọc bài viết <ArrowRight size={15} />
              </span>
            </button>
            <div className="w-articles__side">
              {others.map((a) => (
                <button key={a.id} type="button" className="w-card w-article-card" onClick={() => setReader(readerItem('article', a))}>
                  <span className="w-article-card__top">
                    <IconTile name={TOPIC_ICON[a.topic]} size="sm" />
                    <Pill tone="mint">{a.topic}</Pill>
                  </span>
                  <h3>{a.title}</h3>
                  {a.minutes && <small>{a.minutes} phút đọc</small>}
                </button>
              ))}
            </div>
          </div>
        ) : library.data && (
          <div className="w-card" style={{ marginTop: 20, padding: 28, color: 'var(--text-2)' }}>
            Chủ đề “{topic}” đang được bác sĩ D-CARE biên soạn. Mời bạn xem các chủ đề khác.
          </div>
        )}
      </section>

      <section className="w-section" id={SECTION_IDS.seasons}>
        <SectionHead eyebrow="02 · Cẩm nang theo mùa" title="Phòng bệnh theo từng mùa trong năm" />
        <div className="w-seasons">
          {SEASONS.map((s) => {
            const current = s.monthNumbers.includes(month);
            return (
              <div key={s.key} className={`w-card w-season${current ? ' w-season--current' : ''}`}>
                <div className="w-season__head">
                  <h3>{s.name}</h3>
                  {current && <Pill tone="mint-solid">Đang vào mùa</Pill>}
                </div>
                <div className="w-season__months">{s.months}</div>
                <ul>
                  {s.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
                <div className="w-season__foot">
                  {current ? (
                    <button type="button" className="w-btn w-btn--mint w-btn--block" onClick={() => openSeason(s)}>
                      Đọc cẩm nang {s.name.toLowerCase()}
                    </button>
                  ) : (
                    <button type="button" className="w-link" style={{ textDecoration: 'underline' }} onClick={() => openSeason(s)}>
                      Xem cẩm nang →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="w-section" id={SECTION_IDS.infographics}>
        <SectionHead eyebrow="03 · Infographic" title="Hướng dẫn chăm sóc tại nhà" sub="Các bước ngắn gọn, dễ làm theo – có thể tải ảnh để lưu hoặc chia sẻ cho người thân." />
        <div className="w-infos">
          {INFOGRAPHICS.map((g) => (
            <div key={g.id} className="w-card w-info">
              <div className="w-info__head">
                <Pill tone="mint">{g.tag}</Pill>
                <span>{g.steps.length} bước</span>
              </div>
              <h3>{g.title}</h3>
              <ol>
                {g.steps.map((s, i) => (
                  <li key={s}>
                    <span>{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
              <div className="w-info__actions">
                <button type="button" className="w-btn w-btn--primary w-btn--sm" onClick={() => setReader(readerItem('infographic', g))}>
                  Xem đầy đủ
                </button>
                <button type="button" className="w-btn w-btn--outline w-btn--sm" onClick={() => downloadInfographic(g, hotline)}>
                  Tải ảnh
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="w-section" id={SECTION_IDS.screening}>
        <SectionHead
          eyebrow="04 · Tự sàng lọc trong 1 phút"
          title="10 công cụ đánh giá nguy cơ bệnh thường gặp"
          sub="Béo phì, rối loạn chuyển hóa, tim mạch và 5 loại ung thư có số ca mắc mới cao nhất tại Việt Nam."
        />
        <ScreeningWorkbench initialId={params.get('tool')} />
      </section>

      {reader && <LibraryReader item={reader} onClose={() => setReader(null)} />}
    </div>
  );
}
