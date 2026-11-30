import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  GraduationCap,
  Heart,
  Scale,
  Sparkles,
} from 'lucide-react';
import type { GaokaoConfig, StudyHubData } from '../types';
import {
  loadCompletedReadings,
  saveCompletedReadings,
} from '../lib/localWatchlist';

interface StudyHubSectionProps {
  gaokao: GaokaoConfig;
  study: StudyHubData;
}

function computeCountdown(targetIso: string, startIso: string, nowMs: number) {
  const targetMs = new Date(targetIso).getTime();
  const startMs = new Date(startIso).getTime();
  const diff = Math.max(0, targetMs - nowMs);

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);

  const totalSpan = Math.max(1, targetMs - startMs);
  const elapsed = Math.min(totalSpan, Math.max(0, nowMs - startMs));
  const progressPct = Math.round((elapsed / totalSpan) * 100);

  return { days, hours, minutes, progressPct };
}

export function StudyHubSection({ gaokao, study }: StudyHubSectionProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [letterIndex, setLetterIndex] = useState(0);
  const [subTab, setSubTab] = useState<'majors' | 'readings'>('majors');
  const [selectedMajorIds, setSelectedMajorIds] = useState<string[]>(() =>
    study.majors.slice(0, 2).map((m) => m.id)
  );
  const [showTranslations, setShowTranslations] = useState<Record<string, boolean>>({});
  const [expandedVocab, setExpandedVocab] = useState<Record<string, boolean>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [completedReadings, setCompletedReadings] = useState<string[]>(() =>
    loadCompletedReadings()
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const { days, hours, minutes, progressPct } = computeCountdown(
    gaokao.targetDate,
    gaokao.stageStartDate,
    nowMs
  );

  const activeLetter = study.weeklyLetters[letterIndex] || study.weeklyLetters[0];
  const comparedMajors = study.majors.filter((m) => selectedMajorIds.includes(m.id));

  function toggleMajorCompare(id: string) {
    setSelectedMajorIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  function toggleReadingDone(id: string) {
    setCompletedReadings((prev) => {
      const next = prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id];
      saveCompletedReadings(next);
      return next;
    });
  }

  return (
    <section aria-label="高考与专业探索专属加油站">
      <div className="section-bar">
        <div>
          <h2 className="section-title">高二 → 高三 · 高考与专业探索加油站</h2>
          <p className="section-desc">
            跨越山海的专属学习角：不制造焦虑，陪女儿从容认识大学专业、积累地道英文阅读
          </p>
        </div>
      </div>

      {/* Countdown + Dad's Weekly Letter */}
      <div className="study-hero-grid">
        <div className="countdown-card">
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 13,
                color: 'rgba(255,255,255,0.85)',
              }}
            >
              <GraduationCap size={16} />
              <span>{gaokao.targetYear} 年全国高考倒计时（6 月 7 日）</span>
            </div>

            <div className="countdown-digits">
              <div className="digit-box">
                <div className="digit-num">{days}</div>
                <div className="digit-label">天</div>
              </div>
              <div className="digit-box">
                <div className="digit-num">{String(hours).padStart(2, '0')}</div>
                <div className="digit-label">小时</div>
              </div>
              <div className="digit-box">
                <div className="digit-num">{String(minutes).padStart(2, '0')}</div>
                <div className="digit-label">分钟</div>
              </div>
            </div>
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 12.5,
                color: 'rgba(255,255,255,0.88)',
              }}
            >
              <span>{gaokao.milestoneLabel}</span>
              <span>已走过 {progressPct}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        {activeLetter && (
          <div className="letter-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: 'var(--kl-sunset-deep)',
                }}
              >
                <Heart size={14} fill="currentColor" /> {activeLetter.weekLabel} · {activeLetter.date}
              </span>

              {study.weeklyLetters.length > 1 && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {study.weeklyLetters.map((ltr, idx) => (
                    <button
                      key={ltr.id}
                      type="button"
                      className={`chip ${idx === letterIndex ? 'active' : ''}`}
                      style={{ padding: '3px 10px', fontSize: 12 }}
                      onClick={() => setLetterIndex(idx)}
                    >
                      第 {study.weeklyLetters.length - idx} 封
                    </button>
                  ))}
                </div>
              )}
            </div>

            <h3 className="letter-title">{activeLetter.title}</h3>
            <div className="letter-body">
              {activeLetter.content.split(/\n+/).map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            <div className="letter-footer">
              <span>{activeLetter.signOff}</span>
            </div>
          </div>
        )}
      </div>

      {/* Sub-navigation: Majors vs English Readings */}
      <div className="study-subtabs" role="tablist">
        <button
          type="button"
          className={`chip ${subTab === 'majors' ? 'sea-active' : ''}`}
          style={{ padding: '9px 18px', fontSize: 14 }}
          onClick={() => setSubTab('majors')}
        >
          <Compass size={16} />
          大学专业探索与对比（{study.majors.length}）
        </button>
        <button
          type="button"
          className={`chip ${subTab === 'readings' ? 'sea-active' : ''}`}
          style={{ padding: '9px 18px', fontSize: 14 }}
          onClick={() => setSubTab('readings')}
        >
          <BookOpen size={16} />
          精选英文精读卡片（已打卡 {completedReadings.length}/{study.readings.length}）
        </button>
      </div>

      {subTab === 'majors' ? (
        <div>
          {/* Side-by-side comparison drawer */}
          {comparedMajors.length >= 2 && (
            <div className="compare-drawer">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontWeight: 700,
                    color: 'var(--dl-sea)',
                    fontSize: 15.5,
                  }}
                >
                  <Scale size={18} />
                  专业并排对比（已选 {comparedMajors.length}/3 个，点击下方卡片可随时替换）
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '5px 11px', fontSize: 12.5 }}
                  onClick={() => setSelectedMajorIds([])}
                >
                  收起对比
                </button>
              </div>

              <table className="compare-table">
                <thead>
                  <tr>
                    <th>对比维度</th>
                    {comparedMajors.map((m) => (
                      <th key={m.id}>
                        {m.name}
                        <div style={{ fontSize: 11.5, fontWeight: 400, opacity: 0.85 }}>
                          {m.field}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>一句话看懂</td>
                    {comparedMajors.map((m) => (
                      <td key={m.id}>{m.summary}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>高中学科关联</td>
                    {comparedMajors.map((m) => (
                      <td key={m.id}>{m.subjectLink}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>毕业常见去向</td>
                    {comparedMajors.map((m) => (
                      <td key={m.id}>{m.careerPaths.join(' / ')}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>代表优势高校</td>
                    {comparedMajors.map((m) => (
                      <td key={m.id}>{m.topUniversities.join('、')}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>爸爸的建议</td>
                    {comparedMajors.map((m) => (
                      <td key={m.id}>{m.dadTip}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <div className="majors-grid">
            {study.majors.map((major) => {
              const isSelected = selectedMajorIds.includes(major.id);
              return (
                <article
                  key={major.id}
                  className={`major-card ${isSelected ? 'selected' : ''}`}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--dl-sea)', fontWeight: 600 }}>
                        {major.field} · {major.heatTag}
                      </div>
                      <h3 style={{ margin: '4px 0 2px', fontSize: 18 }}>{major.name}</h3>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {major.englishName}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`chip ${isSelected ? 'sea-active' : ''}`}
                      style={{ padding: '5px 11px', fontSize: 12 }}
                      onClick={() => toggleMajorCompare(major.id)}
                    >
                      {isSelected ? '对比中 ✓' : '+ 对比'}
                    </button>
                  </div>

                  <p style={{ margin: 0, fontSize: 13.5, color: '#333b44' }}>
                    {major.summary}
                  </p>

                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                      📚 大学主要学什么
                    </div>
                    <ul className="major-list">
                      {major.whatYouLearn.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                      ✨ 适合怎样的你
                    </div>
                    <ul className="major-list">
                      {major.bestFor.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    <strong>代表高校：</strong>
                    {major.topUniversities.join(' · ')}
                  </div>

                  <div className="dad-tip-box">
                    <strong>爸爸小贴士：</strong>
                    {major.dadTip}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <div>
          {study.readings.map((reading) => {
            const showZh = !!showTranslations[reading.id];
            const isDone = completedReadings.includes(reading.id);
            return (
              <article key={reading.id} className="reading-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        gap: 8,
                        flexWrap: 'wrap',
                        fontSize: 12,
                        marginBottom: 6,
                      }}
                    >
                      <span className="meta-pill">{reading.topic}</span>
                      <span className="meta-pill">{reading.difficulty}</span>
                      <span className="meta-pill">约 {reading.readMinutes} 分钟</span>
                      <span className="meta-pill">{reading.publishedAt}</span>
                    </div>
                    <h3 style={{ margin: '0 0 4px', fontSize: 20, lineHeight: 1.35 }}>
                      {reading.title}
                    </h3>
                    <div style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                      {reading.chineseTitle}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() =>
                        setShowTranslations((prev) => ({
                          ...prev,
                          [reading.id]: !prev[reading.id],
                        }))
                      }
                    >
                      {showZh ? <EyeOff size={15} /> : <Eye size={15} />}
                      {showZh ? '隐藏中文译文' : '对照中文译文'}
                    </button>
                    <button
                      type="button"
                      className={isDone ? 'btn-sea' : 'btn-secondary'}
                      onClick={() => toggleReadingDone(reading.id)}
                    >
                      <CheckCircle2 size={15} />
                      {isDone ? '已精读打卡' : '打卡已读'}
                    </button>
                  </div>
                </div>

                <div>
                  {reading.englishParagraphs.map((para, idx) => (
                    <div key={idx}>
                      <p className="reading-para-en">{para}</p>
                      {showZh && reading.chineseParagraphs[idx] && (
                        <p className="reading-para-zh">{reading.chineseParagraphs[idx]}</p>
                      )}
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: 18 }}>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: 'var(--ink-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Sparkles size={15} color="#D96B43" />
                    高频核心词汇卡片（点击展开例句）
                  </div>
                  <div className="vocab-grid">
                    {reading.vocab.map((v) => {
                      const key = `${reading.id}-${v.word}`;
                      const open = !!expandedVocab[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          className="vocab-card"
                          onClick={() =>
                            setExpandedVocab((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                        >
                          <div>
                            <span className="vocab-word">{v.word}</span>
                            <span className="vocab-phonetic">{v.phonetic}</span>
                          </div>
                          <div className="vocab-meaning">{v.meaning}</div>
                          {open && <div className="vocab-example">{v.example}</div>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {reading.questions.length > 0 && (
                  <div className="question-box">
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--dl-sea)', marginBottom: 8 }}>
                      ✍️ 读后小思考 / 写作迁移
                    </div>
                    {reading.questions.map((q, idx) => {
                      const qKey = `${reading.id}-q-${idx}`;
                      const showHint = !!revealedHints[qKey];
                      return (
                        <div key={qKey} style={{ marginBottom: idx < reading.questions.length - 1 ? 10 : 0 }}>
                          <div style={{ fontSize: 13.5, color: 'var(--ink-primary)' }}>
                            {idx + 1}. {q.prompt}
                          </div>
                          <button
                            type="button"
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: 'var(--dl-sea)',
                              fontSize: 12.5,
                              padding: '4px 0 0',
                              textDecoration: 'underline',
                            }}
                            onClick={() =>
                              setRevealedHints((prev) => ({ ...prev, [qKey]: !prev[qKey] }))
                            }
                          >
                            {showHint ? '收起参考思路' : '查看参考思路'}
                          </button>
                          {showHint && (
                            <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 4 }}>
                              💡 {q.hint}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div style={{ marginTop: 12, fontSize: 12, color: 'var(--ink-muted)' }}>
                  来源说明：{reading.sourceNote}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
