'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ArrowRight, ArrowLeft, Bookmark, Check, ChevronLeft, ChevronRight, Clock3, Compass, ExternalLink, Focus, MapPin, Search, SlidersHorizontal, X, Camera, BookOpen, CalendarDays, Aperture, Sun, MoveRight, Heart } from 'lucide-react';
import photographersData from './data/photographers.json';
import lessonsData from './data/lessons.json';
import initialExhibitions from './data/exhibitions.json';
import { assetUrl, loadEdition } from './site-data';

type Tab = 'home' | 'photographers' | 'learn' | 'exhibitions' | 'saved';
type Photographer = { id: string; name: string; englishName: string; region: string; country: string; tags: string[]; description: string; url: string; image: string; imageLabel: string; credit: string; imageSource?: string; imageLicenseUrl?: string; imageRights?: string; };
type Lesson = { id: string; title: string; subtitle: string; category: string; minutes: number; intro: string; sections: { heading: string; text: string }[]; exercise: string; };
type Exhibition = { id: string; title: string; artist: string; venue: string; address: string; startDate: string; endDate: string; description: string; url: string; image?: string; price?: string; };
type Edition = { month: string; updatedAt: string | null; checkedAt: string | null; exhibitions: Exhibition[]; note?: string; };

type SavedCollection = { ids: string[]; exhibitions: Exhibition[] };
type ToggleSaved = (id: string, exhibition?: Exhibition) => void;
type SaveProps = { saved: string[]; onToggle: ToggleSaved };
const SAVED_STORAGE_KEY = 'jianguang-collection-v2';

const photographers = photographersData as Photographer[];
const lessons = lessonsData as Lesson[];
const seedEdition = initialExhibitions as Edition;
const photos = {
  hero: '/images/hero-camera.jpg',
  street: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1000&q=85',
  mountain: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=85',
  city: 'https://images.unsplash.com/photo-1537531383496-f4749b8032cf?auto=format&fit=crop&w=1000&q=85',
  camera: 'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1000&q=85',
};
const nav: { tab: Tab; title: string; icon: typeof Compass }[] = [
  { tab: 'home', title: '发现', icon: Compass },
  { tab: 'photographers', title: '摄影师', icon: Camera },
  { tab: 'learn', title: '影像课堂', icon: BookOpen },
  { tab: 'exhibitions', title: '上海看展', icon: CalendarDays },
];
function currentMonth() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7); }
function monthTitle(month: string) { const [y, m] = month.split('-'); return `${y} 年 ${Number(m)} 月`; }
function shiftMonth(month: string, n: number) { const [y, m] = month.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; }
function priceLabel(price?: string) { if (!price) return '票务见官方'; const nums = [...price.matchAll(/(\d+)元/g)].map(m => Number(m[1])); return nums.length ? `场馆票 ¥${Math.min(...nums)}${Math.max(...nums) !== Math.min(...nums) ? '–' + Math.max(...nums) : ''}` : price; }
function dateLabel(date: string) { return date.slice(5).replace('-', '.'); }

function isCachedExhibition(value: unknown): value is Exhibition {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  const required = ['id', 'title', 'artist', 'venue', 'address', 'startDate', 'endDate', 'description', 'url'];
  if (!required.every(key => typeof item[key] === 'string')) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.startDate as string) || !/^\d{4}-\d{2}-\d{2}$/.test(item.endDate as string)) return false;
  if (item.price !== undefined && typeof item.price !== 'string') return false;
  try { return ['https:', 'http:'].includes(new URL(item.url as string).protocol); } catch { return false; }
}

function readSavedCollection(value: unknown): SavedCollection {
  const stored = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  const rawIds = Array.isArray(value) ? value : stored?.ids;
  const ids = Array.isArray(rawIds) ? [...new Set(rawIds.filter((id): id is string => typeof id === 'string' && /^(p|l|e):.+/.test(id)))] : [];
  const cached = Array.isArray(stored?.exhibitions) ? stored.exhibitions.filter(isCachedExhibition) : [];
  // Only selected exhibition snapshots are retained; seed data also migrates old ID-only bookmarks.
  const exhibitions = Array.from(new Map([...seedEdition.exhibitions, ...cached].map(item => [item.id, item])).values()).filter(item => ids.includes(`e:${item.id}`));
  return { ids, exhibitions };
}


function SaveButton({ id, saved, onToggle, exhibition, label, className = '' }: SaveProps & { id: string; className?: string; exhibition?: Exhibition; label?: string }) { return <button className={`save-button ${saved.includes(id) ? 'is-saved' : ''} ${className}`} onClick={() => onToggle(id, exhibition)} title={saved.includes(id) ? '取消收藏' : '收藏'} aria-label={`${saved.includes(id) ? '取消收藏' : '收藏'}${label ? `：${label}` : ''}`} aria-pressed={saved.includes(id)}><Bookmark size={17} fill={saved.includes(id) ? 'currentColor' : 'none'} /></button>; }
function PhotographerCard({ p, saved, onToggle }: SaveProps & { p: Photographer }) { return <article className="photographer-card"><a className="photographer-image" href={p.url} target="_blank" rel="noopener noreferrer"><img src={assetUrl(p.image)} alt={p.imageLabel} loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /><span className="image-fallback" aria-hidden="true">{p.name.slice(0, 1)}<small>PHOTOGRAPHER</small></span><span className="card-arrow"><ArrowUpRight size={20} /></span><span className="image-credit">{p.credit}</span></a>{(p.imageSource || p.imageLicenseUrl) && <small className="photographer-source" style={{ display: 'block', marginTop: 7, fontSize: 10, lineHeight: 1.6, color: 'var(--muted)' }}>{p.imageSource && <a href={p.imageSource} target="_blank" rel="noopener noreferrer">图片来源</a>}{p.imageSource && p.imageLicenseUrl && ' · '}{p.imageLicenseUrl && <><a href={p.imageLicenseUrl} target="_blank" rel="noopener noreferrer">许可说明</a><span> · 卡片裁切展示</span></>}</small>}<div className="photographer-info"><div><a href={p.url} target="_blank" rel="noopener noreferrer"><h3>{p.name}</h3></a><p className="english-name">{p.englishName}</p></div><SaveButton id={`p:${p.id}`} saved={saved} onToggle={onToggle} label={p.name} /></div><p className="artist-description">{p.description}</p><div className="tags"><span>{p.country}</span>{p.tags.slice(0, 2).map(t => <span key={t}>{t}</span>)}</div></article>; }
function LessonCard({ l, i, saved, onToggle, onOpen }: SaveProps & { l: Lesson; i: number; onOpen: (lesson: Lesson) => void }) { return <article className="lesson-card"><button className={`lesson-art lesson-art-${i % 4}`} onClick={() => onOpen(l)} aria-label={`阅读：${l.title}`}><span className="lesson-index">LESSON {String(i + 1).padStart(2, '0')}</span>{i > 3 ? <div className="later-lesson-art">{i === 4 ? <Sun strokeWidth={.8} /> : i === 5 ? <Camera strokeWidth={.8} /> : i === 6 ? <MapPin strokeWidth={.8} /> : <SlidersHorizontal strokeWidth={.8} />}</div> : i % 4 === 0 ? <div className="aperture-art"><Aperture strokeWidth={.7} /></div> : i % 4 === 1 ? <div className="motion-art"><i /><i /><i /><i /><i /></div> : i % 4 === 2 ? <div className="iso-art">ISO<span>100 · 400 · 1600</span></div> : <div className="composition-art"><i /><i /><i /><i /><span /></div>}<span className="lesson-art-label">{l.category}</span><span className="lesson-art-plus">↗</span></button><div className="lesson-card-body"><div className="lesson-meta">零基础友好 <span>·</span> {l.minutes} 分钟</div><button onClick={() => onOpen(l)} className="text-button"><h3>{l.title}</h3></button><p>{l.subtitle}</p><SaveButton id={`l:${l.id}`} saved={saved} onToggle={onToggle} label={l.title} /></div></article>; }
function ExhibitionCard({ e, month, saved, onToggle }: SaveProps & { e: Exhibition; month?: string }) { const isOpening = !!month && e.startDate.startsWith(month); const badge = month ? isOpening ? '本月新开' : '本月在展' : '展览收藏'; return <article className="exhibition-card"><div className={`exhibition-poster poster-${e.id.length % 3}`}><span className="poster-eyebrow">SHANGHAI / EXHIBITION</span><div className="poster-shape"><span /><span /><span /></div><div className="poster-title">{e.title.split('：').pop()?.replace(/《|》/g, '')}<small>{e.artist}</small></div><span className="poster-date">{dateLabel(e.startDate)} — {dateLabel(e.endDate)}</span><span className="poster-caption">见光 · 展览信息卡</span></div><div className="exhibition-body"><div className="exhibition-badges"><span className={isOpening ? 'opening' : 'ongoing'}>{badge}</span><span title={e.price}>{priceLabel(e.price)}</span></div><h3><a href={e.url} target="_blank" rel="noopener noreferrer">{e.title}</a></h3><p className="exhibition-description">{e.description}</p><p className="location"><MapPin size={14} />{e.venue}</p><p className="date"><CalendarDays size={14} />{e.startDate.replaceAll('-', '.')} — {e.endDate.replaceAll('-', '.')}</p><p className="venue-address">{e.address}</p><div className="exhibition-bottom"><a href={e.url} target="_blank" rel="noopener noreferrer">查看官方详情 <ArrowUpRight size={15} /></a><SaveButton id={`e:${e.id}`} saved={saved} onToggle={onToggle} exhibition={e} label={e.title} /></div></div></article>; }

export default function PhotographyApp() {
  const [tab, setTab] = useState<Tab>('home');
  const [region, setRegion] = useState('全部');
  const [genre, setGenre] = useState('全部风格');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [collection, setCollection] = useState<SavedCollection>({ ids: [], exhibitions: [] });
  const saved = collection.ids;
  const [storageReady, setStorageReady] = useState(false);
  const [notice, setNotice] = useState('');
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [lessonCategory, setLessonCategory] = useState('全部');
  const [month, setMonth] = useState(seedEdition.month);
  const [edition, setEdition] = useState<Edition>(seedEdition);
  const [exhibitionMode, setExhibitionMode] = useState('本月新开');
  const [loadingEdition, setLoadingEdition] = useState(false);
  const [editionError, setEditionError] = useState(false);
  const [shutter, setShutter] = useState(1);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SAVED_STORAGE_KEY);
      setCollection(readSavedCollection(JSON.parse(stored ?? localStorage.getItem('jianguang-saved') ?? '[]')));
    } catch { setNotice('浏览器未允许储存，收藏仅在本次访问保留'); }
    setStorageReady(true);
    setMonth(currentMonth());
    const onHash = () => { const h = location.hash.slice(1) as Tab; if (['home', 'photographers', 'learn', 'exhibitions', 'saved'].includes(h)) setTab(h); };
    onHash(); window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    if (!storageReady) return;
    try { localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(collection)); }
    catch { setNotice('浏览器未允许储存，收藏仅在本次访问保留'); }
  }, [collection, storageReady]);
  useEffect(() => {
    if (!storageReady || edition.month !== month) return;
    setCollection(current => {
      const snapshots = new Map(current.exhibitions.map(item => [item.id, item]));
      let changed = false;
      for (const item of edition.exhibitions) {
        if (current.ids.includes(`e:${item.id}`) && JSON.stringify(snapshots.get(item.id)) !== JSON.stringify(item)) {
          snapshots.set(item.id, item); changed = true;
        }
      }
      return changed ? { ...current, exhibitions: [...snapshots.values()].filter(item => current.ids.includes(`e:${item.id}`)) } : current;
    });
  }, [edition, month, storageReady]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 2600); return () => clearTimeout(t); }, [notice]);
  useEffect(() => {
    const controller = new AbortController();
    setLoadingEdition(true); setEditionError(false);
    loadEdition(month, controller.signal).then(value => {
      if (!controller.signal.aborted) setEdition(value);
    }).catch(error => {
      if (!controller.signal.aborted && error.name !== 'AbortError') {
        setEditionError(true);
        setEdition(month === seedEdition.month ? seedEdition : { month, updatedAt: null, checkedAt: null, exhibitions: [], note: '网络暂不可用，未能读取这个月的展讯，请稍后重试。' });
      }
    }).finally(() => { if (!controller.signal.aborted) setLoadingEdition(false); });
    return () => controller.abort();
  }, [month]);
  useEffect(() => {
    if (lesson) { dialogRef.current?.showModal(); document.body.style.overflow = 'hidden'; }
    else { dialogRef.current?.close(); document.body.style.overflow = ''; }
    return () => { document.body.style.overflow = ''; };
  }, [lesson]);

  function go(next: Tab) { setTab(next); setSearch(''); setSearchOpen(false); history.replaceState(null, '', `#${next}`); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function toggle(id: string, exhibition?: Exhibition) {
    setCollection(current => {
      const exists = current.ids.includes(id);
      const ids = exists ? current.ids.filter(item => item !== id) : [...current.ids, id];
      const snapshots = new Map(current.exhibitions.map(item => [item.id, item]));
      if (!exists && exhibition) snapshots.set(exhibition.id, exhibition);
      return { ids, exhibitions: [...snapshots.values()].filter(item => ids.includes(`e:${item.id}`)) };
    });
    setNotice(saved.includes(id) ? '已取消收藏' : '已收藏，在「我的收藏」里随时找到');
  }
  const editionMatchesMonth = edition.month === month;
  const isEditionLoading = loadingEdition || !editionMatchesMonth;
  const monthExhibitions = editionMatchesMonth ? edition.exhibitions : [];
  const missingExhibitionIds = saved.filter(id => id.startsWith('e:') && !collection.exhibitions.some(item => `e:${item.id}` === id));
  const filteredPhotographers = useMemo(() => photographers.filter(p => (region === '全部' || p.region === region) && (genre === '全部风格' || p.tags.includes(genre)) && (!search || `${p.name} ${p.englishName} ${p.tags.join(' ')}`.toLowerCase().includes(search.toLowerCase()))), [region, genre, search]);
  const filteredLessons = lessons.filter(l => (lessonCategory === '全部' || l.category === lessonCategory) && (!search || `${l.title} ${l.subtitle} ${l.intro}`.includes(search)));
  const visibleExhibitions = monthExhibitions.filter(e => (exhibitionMode !== '本月新开' || e.startDate.startsWith(month)) && (!search || `${e.title}${e.artist}${e.venue}`.includes(search)));
  const openingCount = monthExhibitions.filter(e => e.startDate.startsWith(month)).length;



  return <>
    <header className="site-header"><div className="header-inner"><button className="brand" onClick={() => go('home')} aria-label="见光首页"><span className="brand-mark"><Focus size={27} strokeWidth={1.4} /></span><span>见光<small>LIGHT ATLAS</small></span></button><nav className="desktop-nav" aria-label="主导航">{nav.map(n => <button key={n.tab} className={tab === n.tab ? 'active' : ''} onClick={() => go(n.tab)}>{n.title}</button>)}</nav><div className="header-actions"><button className="icon-button" title="搜索" aria-label="打开搜索" onClick={() => { setSearchOpen(v => !v); if (tab === 'home') setTab('photographers'); }}><Search size={20} /></button><span className="header-divider" /><button className={`my-saved ${tab === 'saved' ? 'active' : ''}`} onClick={() => go('saved')}><Bookmark size={17} /><span>我的收藏</span>{saved.length > 0 && <b>{saved.length}</b>}</button></div></div></header>
    {searchOpen && <div className="search-panel"><div className="search-input"><Search size={19} /><input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder={tab === 'learn' ? '搜索快门、构图、手机摄影…' : tab === 'exhibitions' ? '搜索展览、摄影师或场馆…' : '搜索摄影师姓名或摄影风格…'} aria-label="搜索内容" /><button className="icon-button" onClick={() => { setSearch(''); setSearchOpen(false); }} aria-label="关闭搜索"><X size={18} /></button></div></div>}
    <main>
      {tab === 'home' && <>
        <section className="hero page-width"><div className="hero-copy"><span className="eyebrow"><span className="little-line" /> 一本随身的摄影手册</span><h1>从看见，<br />到<span className="hero-italic">拍下。</span><span className="heading-dot" /></h1><p className="hero-description">这是 CHEN CHUANDONG 建立的、以摄影为主题的网站。<br />好照片，始于一双好奇的眼睛。<br />在大师的视角里找灵感，在日常的光影里练习。</p><div className="hero-buttons"><button className="button-primary" onClick={() => go('photographers')}>遇见摄影师 <ArrowUpRight size={19} /></button><button className="button-text" onClick={() => go('learn')}>从零开始学 <ArrowRight size={18} /></button></div><div className="hero-note"><span className="status-dot" /> 不必先有好相机，先有想拍的生活。</div></div><div className="hero-visual"><img src={assetUrl(photos.hero)} alt="相机与镜头静物，摄影主题示意" fetchPriority="high" /><div className="hero-frame"><span className="frame-corner top-left" /><span className="frame-corner top-right" /><span className="frame-corner bottom-left" /><span className="frame-corner bottom-right" /><span className="frame-cross">+</span></div><span className="hero-photo-label">THE ART OF SEEING</span><div className="hero-photo-bottom"><span>把平凡的瞬间，留在画面里。</span><span>01 / 见光</span></div><div className="hero-stamp">保持<br />好奇<span>STAY CURIOUS</span></div></div></section>
        <div className="manifesto-strip page-width"><span><Camera size={18} /> 看见不同的视角 <b>{String(photographers.length).padStart(2, '0')} 位摄影师</b></span><span><Aperture size={19} /> 让知识变成直觉 <b>{String(lessons.length).padStart(2, '0')} 堂入门课</b></span><span><MapPin size={18} /> 把周末留给好展览 <b>上海 · 每月更新</b></span></div>
        <section className="section page-width"><div className="section-heading"><div><span className="eyebrow">THROUGH THEIR EYES</span><h2>借一双眼睛，看世界<span className="section-period">。</span></h2><p>从国内到世界，从纪实到日常，每一种视角都值得停留。</p></div><button className="section-link" onClick={() => go('photographers')}>全部摄影师 <ArrowUpRight size={18} /></button></div><div className="photographer-grid">{photographers.slice(0, 4).map(p => <PhotographerCard p={p} saved={saved} onToggle={toggle} key={p.id} />)}</div><p className="subtle-note">点击照片或姓名，前往摄影师官网或权威作品集；图片署名见卡片。</p></section>
        <section className="learning-feature"><div className="page-width learning-layout"><div className="learning-intro"><span className="eyebrow">LESS GEAR, MORE IDEAS</span><h2>把复杂的摄影，<br />讲得简单一点。</h2><p>不用背术语，不用买新设备。<br />每次学一点，下次拍好一点。</p><button className="section-link" onClick={() => go('learn')}>走进影像课堂 <ArrowUpRight size={18} /></button><span className="handwritten">今天，也拍一张吧 ↗</span></div><div className="learning-cards">{lessons.slice(0, 2).map((l, i) => <LessonCard l={l} i={i} saved={saved} onToggle={toggle} onOpen={setLesson} key={l.id} />)}</div></div></section>
        <section className="section page-width"><div className="section-heading"><div><span className="eyebrow">MEET PHOTOGRAPHY, IN REAL LIFE</span><h2>这个月，去看一场展<span className="section-period">。</span></h2><p>上海的摄影现场，从屏幕走进真实的影像。</p></div><button className="section-link" onClick={() => go('exhibitions')}>上海看展日历 <ArrowUpRight size={18} /></button></div><div className="month-summary"><div><span className="month-icon"><CalendarDays size={21} /></span><strong>{monthTitle(month)}</strong><span className="month-summary-desc">{isEditionLoading ? '正在读取展讯' : `${openingCount} 场新开摄影展`}</span></div><span className="update-note"><span className="status-dot" /> {!isEditionLoading && edition.checkedAt ? `核实于 ${edition.checkedAt}` : '展讯待核实'}</span></div><div className="exhibition-grid">{monthExhibitions.filter(e => e.startDate.startsWith(month)).slice(0, 2).map(e => <ExhibitionCard e={e} month={month} saved={saved} onToggle={toggle} key={e.id} />)}</div>{!isEditionLoading && openingCount === 0 && <Empty title="本月新展，正在留意中" text="暂未收录已核实的新开摄影展，你可以先浏览场馆的官方展讯。" action={() => go('exhibitions')} actionText="查看场馆与展讯" />}</section>
        <section className="closing-note page-width"><span className="closing-icon"><Focus size={28} strokeWidth={1.2} /></span><p>相机记录光，<br className="mobile-only" />而你决定看见什么。</p><span>KEEP LOOKING. KEEP FEELING.</span></section>
      </>}

      {tab === 'photographers' && <section className="section page-width inner-page"><div className="page-intro"><span className="eyebrow">THE PHOTOGRAPHERS</span><h1>每一种目光，<br className="mobile-only" />都是一个世界。</h1><p>认识摄影师，走进他们的作品。点击姓名或照片，直接前往作品集。</p></div><div className="filter-bar"><div className="segmented">{['全部', '国内', '国际'].map(r => <button className={region === r ? 'selected' : ''} key={r} onClick={() => setRegion(r)}>{r}{r === '全部' && <span>{photographers.length}</span>}</button>)}</div><div className="filters-right"><div className="inline-search"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索摄影师" aria-label="搜索摄影师" /></div><label className="genre-select"><SlidersHorizontal size={16} /><select aria-label="筛选摄影风格" value={genre} onChange={e => setGenre(e.target.value)}>{['全部风格', ...Array.from(new Set(photographers.flatMap(p => p.tags)))].map(g => <option key={g}>{g}</option>)}</select></label></div></div><div className="photographer-grid full-grid">{filteredPhotographers.map(p => <PhotographerCard p={p} saved={saved} onToggle={toggle} key={p.id} />)}</div>{filteredPhotographers.length === 0 && <Empty title="还没有找到这位摄影师" text="试试中文名、英文名，或换一种摄影风格。" action={() => { setSearch(''); setRegion('全部'); setGenre('全部风格'); }} actionText="重置筛选" />}<p className="subtle-note">作品版权属于摄影师及原权利人。本站提供作品集导航，卡片图片依署名展示；海外站点的访问速度可能因网络而异。</p></section>}

      {tab === 'learn' && <section className="section page-width inner-page"><div className="page-intro"><span className="eyebrow">THE EVERYDAY PHOTO SCHOOL</span><h1>懂一点，就能拍好一点。</h1><p>从光线、构图到手机摄影，给每个喜欢拍照的人一份入门指南。</p></div><div className="practice-banner"><div><span className="eyebrow">30 秒，读懂快门</span><h2>同一阵风，不同的时间。</h2><p>拖动快门，看小球如何在画面里留下痕迹。</p><label className="shutter-label">快门速度 <strong>{['1/15 秒', '1/125 秒', '1/1000 秒'][shutter]}</strong></label><input type="range" min="0" max="2" step="1" value={shutter} onChange={e => setShutter(Number(e.target.value))} aria-label="调整示意快门速度" /><p className="practice-hint">{['慢快门：运动容易留下拖影，适合表现流动。', '中等快门：日常活动可从这里尝试，注意手持稳定。', '快快门：更容易定格运动，但需要更多光线。'][shutter]}</p></div><div className={`shutter-demo shutter-${shutter}`}><div className="demo-grid" /><span className="moving-ball" /><span className="demo-label">运动轨迹示意 / 非真实曝光模拟</span><span className="demo-corner">S {['1/15', '1/125', '1/1000'][shutter]}</span></div></div><div className="lesson-filter"><div className="segmented">{['全部', ...Array.from(new Set(lessons.map(l => l.category)))].map(c => <button key={c} onClick={() => setLessonCategory(c)} className={lessonCategory === c ? 'selected' : ''}>{c}</button>)}</div></div><div className="lesson-grid">{filteredLessons.map(l => <LessonCard key={l.id} l={l} i={lessons.findIndex(i => i.id === l.id)} saved={saved} onToggle={toggle} onOpen={setLesson} />)}</div>{filteredLessons.length === 0 && <Empty title="暂时没有相关课程" text="换个关键词，继续发现摄影里的小技巧。" action={() => { setSearch(''); setLessonCategory('全部'); }} actionText="查看全部课程" />}</section>}

      {tab === 'exhibitions' && <section className="section page-width inner-page"><div className="page-intro"><span className="eyebrow">SHANGHAI EXHIBITION GUIDE</span><h1>在上海，与影像见面。</h1><p>每月整理新开的摄影展。展期、票价与开放时间，请以场馆官方公告为准。</p></div><div className="exhibition-controls"><div className="month-control"><button className="icon-button" aria-label="上一个月" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={21} /></button><label><span className="sr-only">选择月份</span><input type="month" value={month} onChange={e => { if (e.target.value) setMonth(e.target.value); }} /></label><button className="icon-button" aria-label="下一个月" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={21} /></button><button className="today-button" onClick={() => setMonth(currentMonth())}>本月</button></div><div className="segmented">{['本月新开', '本月全部'].map(m => <button key={m} className={exhibitionMode === m ? 'selected' : ''} onClick={() => setExhibitionMode(m)}>{m}</button>)}</div></div><div className="exhibition-status"><span>{isEditionLoading ? '正在载入展讯…' : `${monthTitle(month)} · ${visibleExhibitions.length} 场${exhibitionMode === '本月新开' ? '新展' : '展览'}`}</span><span>{isEditionLoading ? '正在核实所选月份展讯' : editionError ? month === seedEdition.month ? '网络暂不可用，显示随站保存的资料' : '网络暂不可用，请稍后重试' : edition.checkedAt ? `资料核实：${edition.checkedAt} · 每月整理一次` : '本月资料尚未发布'}</span></div><div className="exhibition-grid exhibition-full">{visibleExhibitions.map(e => <ExhibitionCard e={e} month={month} saved={saved} onToggle={toggle} key={e.id} />)}</div>{!isEditionLoading && visibleExhibitions.length === 0 && <Empty title="这一月的展讯，还在路上" text="暂未收录这一月已核实的展览。可切换月份，或前往下方官方渠道查看最新公告。" action={() => { setMonth(seedEdition.month); setExhibitionMode('本月全部'); }} actionText="查看已收录展览" />}<p className="subtle-note">{editionMatchesMonth ? edition.note || '只收录公开来源中可核实的摄影展。展览信息卡为本站排版，并非官方展览海报。' : '正在读取所选月份展讯。'}</p><div className="venue-sources"><div><span className="eyebrow">FOLLOW THE OFFICIAL SOURCES</span><h3>也去场馆看看</h3><p>关注官方展讯，提前了解预约与开放安排。</p></div><a href="https://shanghai.fotografiska.com/zh/exhibitions" target="_blank" rel="noopener noreferrer">Fotografiska 影像艺术中心<ArrowUpRight size={18} /></a><a href="https://www.artmuseumonline.org/art/art/index.html" target="_blank" rel="noopener noreferrer">上海美术馆<ArrowUpRight size={18} /></a><a href="https://whlyj.sh.gov.cn/wbzx/" target="_blank" rel="noopener noreferrer">上海市文旅局 · 官方展讯<ArrowUpRight size={18} /></a></div></section>}

      {tab === 'saved' && <section className="section page-width inner-page">
        <div className="page-intro"><span className="eyebrow">YOUR LITTLE COLLECTION</span><h1>让喜欢的，多停留一会。</h1><p>你收藏的摄影师、课程和各月份的展览，都在这里。收藏仅保存在当前浏览器。</p></div>
        {saved.length === 0 ? <Empty title="第一份灵感，等你收藏" text="点一下书签，把想看的作品、想学的技巧留在这里。" action={() => go('photographers')} actionText="发现摄影师" /> : <>
          {photographers.some(p => saved.includes(`p:${p.id}`)) && <><h2 className="saved-heading">摄影师</h2><div className="photographer-grid">{photographers.filter(p => saved.includes(`p:${p.id}`)).map(p => <PhotographerCard p={p} saved={saved} onToggle={toggle} key={p.id} />)}</div></>}
          {lessons.some(l => saved.includes(`l:${l.id}`)) && <><h2 className="saved-heading">影像课堂</h2><div className="lesson-grid">{lessons.filter(l => saved.includes(`l:${l.id}`)).map(l => <LessonCard l={l} i={lessons.findIndex(i => i.id === l.id)} saved={saved} onToggle={toggle} onOpen={setLesson} key={l.id} />)}</div></>}
          {collection.exhibitions.length > 0 && <><h2 className="saved-heading">上海看展</h2><div className="exhibition-grid">{collection.exhibitions.map(e => <ExhibitionCard e={e} saved={saved} onToggle={toggle} key={e.id} />)}</div><p className="subtle-note">展览收藏保留收藏时的资料，请在出发前查看官方最新安排。</p></>}
          {missingExhibitionIds.length > 0 && <div className="subtle-note"><p>部分旧版展览收藏缺少详情，载入对应月份后可恢复，也可在这里移除。</p>{missingExhibitionIds.map(id => <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}><span>{id.slice(2)}</span><SaveButton id={id} saved={saved} onToggle={toggle} label="移除这条旧版展览收藏" /></div>)}</div>}
        </>}
      </section>}

    </main>
    <footer className="site-footer"><div className="page-width footer-inner"><button className="footer-brand" onClick={() => go('home')}><Focus size={23} strokeWidth={1.3} />见光<span>LIGHT ATLAS</span></button><p>给每个愿意停下来观察的人。</p><span>看见 · 学习 · 走出去</span></div></footer>
    <nav className="mobile-nav" aria-label="手机主导航">{[...nav.slice(1), { tab: 'saved' as Tab, title: '收藏', icon: Bookmark }].map(n => <button key={n.tab} className={tab === n.tab ? 'active' : ''} onClick={() => go(n.tab)}><n.icon size={21} strokeWidth={1.6} /><span>{n.title}</span></button>)}</nav>
    {notice && <div className="toast" role="status"><Check size={16} />{notice}</div>}
    <dialog ref={dialogRef} className="lesson-dialog" aria-labelledby="lesson-dialog-title" onCancel={() => setLesson(null)} onClick={e => { if (e.target === e.currentTarget) setLesson(null); }}><div className="dialog-content">{lesson && <><div className="dialog-toolbar"><span>见光 / 影像课堂</span><div><SaveButton id={`l:${lesson.id}`} saved={saved} onToggle={toggle} label={lesson.title} /><button className="icon-button" onClick={() => setLesson(null)} aria-label="关闭教程"><X size={23} /></button></div></div><span className="eyebrow">{lesson.category} · {lesson.minutes} 分钟阅读</span><h2 id="lesson-dialog-title">{lesson.title}</h2><p className="lesson-intro">{lesson.intro}</p>{lesson.sections.map((s, i) => <section className="article-section" key={s.heading}><span>{String(i + 1).padStart(2, '0')}</span><div><h3>{s.heading}</h3><p>{s.text}</p></div></section>)}<div className="exercise-box"><Camera size={23} /><div><h3>现在就试一下</h3><p>{lesson.exercise}</p></div></div><p className="subtle-note">建议参数是练习起点，请根据现场光线、设备与想表达的效果调整。</p><button className="button-primary" onClick={() => { const i = lessons.findIndex(l => l.id === lesson.id); setLesson(lessons[(i + 1) % lessons.length]); dialogRef.current?.scrollTo({ top: 0 }); }}>下一堂，继续发现 <ArrowRight size={18} /></button></>}</div></dialog>
  </>;
}

function Empty({ title, text, action, actionText }: { title: string; text: string; action: () => void; actionText: string }) { return <div className="empty-state"><Focus size={36} strokeWidth={1} /><h3>{title}</h3><p>{text}</p><button className="button-primary" onClick={action}>{actionText}<ArrowRight size={16} /></button></div>; }
