import { useMemo, useState } from 'react';
import {
  Calendar,
  CloudSun,
  MapPin,
  Pin,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { DiaryCategory, DiaryEntry, MediaAssetMeta } from '../types';
import { EncryptedImage } from './EncryptedImage';

interface DiarySectionProps {
  entries: DiaryEntry[];
  mediaIndex: Record<string, MediaAssetMeta>;
  vaultKey: CryptoKey;
}

const CATEGORIES: Array<'全部' | DiaryCategory> = [
  '全部',
  '晚霞',
  '高尔夫',
  '美食',
  '家书',
  '日常',
];

export function DiarySection({ entries, mediaIndex, vaultKey }: DiarySectionProps) {
  const [selectedCat, setSelectedCat] = useState<'全部' | DiaryCategory>('全部');
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<{ url: string; caption?: string } | null>(null);

  const sortedEntries = useMemo(() => {
    const filtered =
      selectedCat === '全部'
        ? entries
        : entries.filter((item) => item.category === selectedCat);
    return [...filtered].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
    });
  }, [entries, selectedCat]);

  return (
    <section aria-label="爸爸的 KL 日记">
      <div className="section-bar">
        <div>
          <h2 className="section-title">爸爸的 KL 日记</h2>
          <p className="section-desc">
            吉隆坡晚霞、Bukit Jalil 清晨球场、地道茶室美食与随手写给大连母女俩的小家书
          </p>
        </div>
        <span className="source-label">
          <Send size={13} /> 共 {entries.length} 篇生活记录 · 支持 Telegram 自动排版同步
        </span>
      </div>

      <div className="filter-row" role="tablist" aria-label="日记分类筛选">
        {CATEGORIES.map((cat) => {
          const count =
            cat === '全部'
              ? entries.length
              : entries.filter((e) => e.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              className={`chip ${selectedCat === cat ? 'active' : ''}`}
              onClick={() => setSelectedCat(cat)}
            >
              <span>{cat}</span>
              <span style={{ opacity: 0.78, fontSize: 11.5 }}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="diary-timeline">
        {sortedEntries.map((entry) => (
          <article
            key={entry.id}
            className={`diary-card ${entry.pinned ? 'pinned' : ''}`}
          >
            <div className="diary-card-inner">
              <div className="diary-meta-row">
                <div className="diary-date-group">
                  <span className="diary-date-badge">
                    <Calendar size={13} />
                    {entry.date} · {entry.time}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <MapPin size={13} /> {entry.location}
                  </span>
                  {entry.weather && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CloudSun size={13} /> {entry.weather}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {entry.pinned && (
                    <span
                      className="diary-cat-pill"
                      style={{ background: '#ffe8dc', color: '#b5451d' }}
                    >
                      <Pin size={11} /> 爸爸置顶
                    </span>
                  )}
                  <span className={`diary-cat-pill cat-${entry.category}`}>
                    {entry.category}
                  </span>
                </div>
              </div>

              <h3 className="diary-title">{entry.title}</h3>

              <div className="diary-body">
                {entry.body.split(/\n+/).map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              {entry.photos.length > 0 && (
                <div className="diary-photos">
                  {entry.photos.map((photo, idx) => {
                    const meta = mediaIndex[photo.media];
                    const cachedUrl = photoUrls[photo.media];
                    return (
                      <figure
                        key={`${entry.id}-photo-${idx}`}
                        className="diary-photo-figure"
                        onClick={() => {
                          if (cachedUrl) {
                            setLightbox({ url: cachedUrl, caption: photo.caption });
                          }
                        }}
                      >
                        <EncryptedImage
                          meta={meta}
                          vaultKey={vaultKey}
                          alt={photo.caption || entry.title}
                          className="diary-photo-img"
                          onLoadedUrl={(url) =>
                            setPhotoUrls((prev) =>
                              prev[photo.media] === url
                                ? prev
                                : { ...prev, [photo.media]: url }
                            )
                          }
                        />
                        {photo.caption && (
                          <figcaption className="diary-photo-caption">
                            {photo.caption}
                          </figcaption>
                        )}
                      </figure>
                    );
                  })}
                </div>
              )}

              <div className="diary-footer-tags">
                <div className="tag-list">
                  {entry.tags.map((tag) => (
                    <span key={tag} className="hash-tag">
                      #{tag}
                    </span>
                  ))}
                </div>
                <span className="source-label">
                  {entry.source === 'telegram' ? (
                    <>
                      <Sparkles size={12} /> 来自爸爸的 Telegram 随手拍
                    </>
                  ) : (
                    '爸爸手写记录'
                  )}
                </span>
              </div>
            </div>
          </article>
        ))}

        {sortedEntries.length === 0 && (
          <div className="card" style={{ padding: 36, textAlign: 'center', color: 'var(--ink-muted)' }}>
            这个分类下暂时还没有日记，等爸爸在吉隆坡随手拍发过来～
          </div>
        )}
      </div>

      {lightbox && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="lightbox-close"
            aria-label="关闭大图"
            onClick={() => setLightbox(null)}
          >
            <X size={20} />
          </button>
          <img
            src={lightbox.url}
            alt={lightbox.caption || '日记大图'}
            className="lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
          {lightbox.caption && <p className="lightbox-caption">{lightbox.caption}</p>}
        </div>
      )}
    </section>
  );
}
