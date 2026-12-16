import { webApi } from './services/webApi';
import { useAsync } from './hooks';

const AUTHOR = 'Đội ngũ y khoa D-CARE';

/** Các mục danh sách trong nội dung (khối { list }) gộp thành một mảng bước. */
const listItems = (body) => (body || []).flatMap((b) => (typeof b === 'string' ? [] : b.list || []));

export const toArticle = (c) => ({
  id: c.slug,
  topic: c.topic || 'Sức khỏe',
  filterTopic: c.filterTopic,
  minutes: c.readingMinutes,
  featured: c.isFeatured,
  title: c.title,
  summary: c.summary,
  body: c.body || [],
  reviewer: c.reviewer?.fullName || null,
});

export const toSeason = (c) => ({
  key: c.slug,
  name: c.tag || c.title,
  title: c.title,
  months: c.months,
  monthNumbers: c.monthNumbers || [],
  bullets: c.bullets || [],
  minutes: c.readingMinutes,
  body: c.body || [],
});

export const toInfographic = (c) => ({
  id: c.slug,
  tag: c.tag || 'Hướng dẫn',
  title: c.title,
  steps: c.bullets || [],
  full: listItems(c.body).length ? listItems(c.body) : c.bullets || [],
});

/** Nội dung cho hộp thoại đọc (LibraryReader). */
export function readerItem(kind, x) {
  if (kind === 'article') {
    const minutes = x.minutes ? ` · ${x.minutes} phút đọc` : '';
    return { title: x.title, meta: `${x.topic} · ${x.reviewer ? `${x.reviewer} thẩm định` : AUTHOR}${minutes}`, body: x.body };
  }
  if (kind === 'season') {
    return { title: x.title, meta: `Cẩm nang ${x.name.toLowerCase()}${x.minutes ? ` · ${x.minutes} phút đọc` : ''}`, body: x.body };
  }
  return { title: x.title, meta: `${x.tag} · ${x.full.length} bước`, steps: x.full };
}

/** Bài viết, cẩm nang mùa, infographic đã xuất bản (quản trị nhập ở /admin). */
export function useLibraryContent() {
  return useAsync(async () => {
    const [articles, seasons, infographics] = await Promise.all([
      webApi.getContents({ kind: 'ARTICLE' }),
      webApi.getContents({ kind: 'SEASON' }),
      webApi.getContents({ kind: 'INFOGRAPHIC' }),
    ]);
    return { articles: articles.map(toArticle), seasons: seasons.map(toSeason), infographics: infographics.map(toInfographic) };
  });
}
