import { ARTICLES, DEFAULT_AUTHOR, INFOGRAPHICS, SEASON_ARTICLES } from './library';

/** Tìm nội dung thư viện theo loại + id. */
export function findLibraryItem(kind, id) {
  if (kind === 'article') {
    const a = ARTICLES.find((x) => x.id === id);
    return a && { title: a.title, meta: `${a.topic} · ${a.reviewer ? `${a.reviewer} thẩm định` : DEFAULT_AUTHOR} · ${a.minutes} phút đọc`, body: a.body };
  }
  if (kind === 'season') {
    const a = SEASON_ARTICLES[id];
    return a && { title: a.title, meta: a.meta, body: a.body };
  }
  if (kind === 'infographic') {
    const g = INFOGRAPHICS.find((x) => x.id === id);
    return g && { title: g.title, meta: `${g.tag} · ${g.full.length} bước`, body: [{ list: g.full }], steps: g.full };
  }
  return null;
}
