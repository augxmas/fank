import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, Globe2, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { copy, type Language } from '../lib/fank-copy';
import { slidePosition, storyState } from '../lib/fank-story';
import { useScrollFilm } from '../hooks/use-scroll-film';
import desktopPoster from '../assets/fank-teaser-desktop-poster.png.asset.json';
import mobilePoster from '../assets/fank-teaser-mobile-poster.png.asset.json';
import logo from '../assets/fank-ci-hd.png.asset.json';
const fankCi = import.meta.env.VITE_NO_LOGO === '1' ? { url: '/favicon.png' } : logo;

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'FANK' },
    { name: 'description', content: 'FANK, 팬의 마음을 한 장의 카드로' },
    { property: 'og:title', content: 'FANK' },
    { property: 'og:description', content: 'FANK, 팬의 마음을 한 장의 카드로' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Index,
});

const BUSINESS_EMAIL = 'business@fank.cards';

const lineIcon = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

function SharedBenefitsIcon() {
  return <svg {...lineIcon}><circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/></svg>;
}

function StackedCardsIcon() {
  return <svg {...lineIcon}><rect x="3" y="9" width="15" height="11" rx="2"/><path d="M7 5h12a2 2 0 0 1 2 2v9"/></svg>;
}

const promiseIcons = [<Globe2 key="globe" strokeWidth={1.5} aria-hidden="true"/>, <SharedBenefitsIcon key="shared"/>, <ShieldCheck key="shield" strokeWidth={1.5} aria-hidden="true"/>];
const fanIcons = [<MapPin key="pin" strokeWidth={1.5} aria-hidden="true"/>, <StackedCardsIcon key="cards"/>, <Sparkles key="sparkle" strokeWidth={1.5} aria-hidden="true"/>];

function StoryList({ title, items }: { title: string; items: { icon: ReactNode; title: string; body?: string }[] }) {
  return <>
    <h2 className="list-title">{title}</h2>
    <ul className="story-list">{items.map(item => <li className="story-list-item" key={item.title}>
      <span className="story-list-icon">{item.icon}</span>
      <div className="story-list-copy"><h3>{item.title}</h3>{item.body ? <p>{item.body}</p> : null}</div>
    </li>)}</ul>
  </>;
}

function Index() {
  const [language, setLanguage] = useState<Language>('ko');
  const { container, film, progress, ready, hydrated, jumpTo } = useScrollFilm();
  const { slide } = storyState(progress);
  const t = copy[language];
  const caption = t.captions[slide];
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  // A slide taller than the stage shrinks to fit instead of scrolling inside itself, so the wheel never pushes its top out of view.
  const shell = useRef<HTMLDivElement>(null);
  const slideBox = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const frame = shell.current;
    const box = slideBox.current;
    if (!frame || !box) return;
    const fit = () => {
      const scale = Math.min(1, frame.clientHeight / Math.max(1, box.offsetHeight));
      box.style.scale = scale < 1 ? scale.toFixed(3) : '';
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(frame);
    watch.observe(box);
    return () => watch.disconnect();
  }, [slide, language]);
  const [mailNote, setMailNote] = useState<'copied' | 'shown' | null>(null);
  const mailTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (mailTimer.current) clearTimeout(mailTimer.current); }, []);
  // The link still opens the mail app; the note covers devices and embedded previews where no mail app responds.
  const showMailNote = () => {
    const show = (state: 'copied' | 'shown') => {
      setMailNote(state);
      if (mailTimer.current) clearTimeout(mailTimer.current);
      mailTimer.current = setTimeout(() => setMailNote(null), 6000);
    };
    show('shown');
    navigator.clipboard?.writeText(BUSINESS_EMAIL).then(() => show('copied'), () => undefined);
  };
  return <div ref={container} className="film-story" lang={language}>
    <header className="site-header">
      <a className="brand" href="#" aria-label="FANK" onClick={(e) => { e.preventDefault(); jumpTo(0); }}><img className="brand-ci" src={fankCi.url} alt="" width={29} height={46}/><span>FANK</span></a>
      <nav aria-label={language === 'ko' ? '메뉴' : 'Navigation'}>
        <a href={`mailto:${BUSINESS_EMAIL}`} className="about-link" onClick={showMailNote}>{t.business}</a>
        <div className="language-toggle" data-language={language} aria-label={language === 'ko' ? '언어 선택' : 'Choose language'}>
          <button aria-pressed={language === 'ko'} onClick={() => setLanguage('ko')}>KO</button>
          <button aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
        </div>
      </nav>
      <p className="mail-note" role="status">{mailNote ? <><span className="mail-address">{BUSINESS_EMAIL}</span><span>{mailNote === 'copied' ? t.mailCopied : t.mailShown}</span></> : null}</p>
    </header>
    <main className="film-stage" data-testid="film-stage" data-hydrated={hydrated} data-slide={slide}>
      <div className="film-background" aria-hidden="true">
        {import.meta.env.VITE_NO_POSTER !== '1' && <picture className={`film-poster ${ready && progress > 0.001 ? 'is-ready' : ''}`}>
          <source media="(max-width: 767px)" srcSet={mobilePoster.url}/>
          <img src={desktopPoster.url} alt="" width="1920" height="1080" fetchPriority="high"/>
        </picture>}
        <canvas ref={film} className={ready ? 'is-ready' : ''} data-testid="scroll-film"/>
      </div>
      <div className={`film-scrim ${slide >= 4 ? 'content-scrim' : ''}`}/>
      <div className="stage-topline" aria-hidden="true"><span>FANK</span><span>{t.tagline}</span></div>
      <div ref={shell} className={`slide-shell ${slide < 4 ? 'caption-shell' : slide === 5 || slide === 6 ? 'list-shell' : ''}`}>
        <section ref={slideBox} key={`${slide}-${language}`} className={`story-slide ${slide < 4 ? 'caption-slide' : slide === 5 || slide === 6 ? 'content-slide list-slide' : 'content-slide'}`} aria-live="polite" aria-atomic="true">
          {caption && slide < 4 ? <>
            <div className="caption-eyebrow"><img className="eyebrow-ci" src={fankCi.url} alt="" width={29} height={46}/><span>FANK</span></div>
            <h1>{caption[0]}<br/><span>{caption[1]}</span></h1>
            <p className="caption-description">{caption[2]}</p>
          </> : null}
          {slide === 4 && <><h2 className="section-title">{t.aboutTitle}</h2><p className="about-lead">{t.lead}</p><div className="principle"><Sparkles size={23}/><div><h3>{t.principleTitle}</h3><p>{t.principle}</p></div></div></>}
          {slide === 5 && <StoryList title={t.promisesTitle} items={t.promises.map(([title, body], i) => ({ icon: promiseIcons[i], title, body }))}/>}
          {slide === 6 && <StoryList title={t.fansTitle} items={t.fans.map((title, i) => ({ icon: fanIcons[i], title }))}/>}
          {slide === 7 && <div className="closing"><img className="closing-ci" src={fankCi.url} alt="" width={29} height={46}/><h2 className="section-title">{t.closing}</h2><p>{t.soon}</p><a href="#" className="replay-link" onClick={e => { e.preventDefault(); jumpTo(0); }}><span className="replay-label" data-label={t.replay}>{t.replay}</span></a></div>}
        </section>
      </div>
      <aside className="story-rail" aria-label={language === 'ko' ? '이야기 탐색' : 'Explore the story'}>{[...t.captions.map(c => `${c[0]} ${c[1]}`), t.kicker, t.promisesTitle, t.fansTitle, t.closing.replace('\n', ' ')].map((name, i) => <button key={i} aria-label={name} aria-current={i === slide ? 'step' : undefined} onClick={() => jumpTo(slidePosition(i))}><span/></button>)}</aside>
      <div className="stage-bottom">
        {slide !== 7 ? <button className="scroll-hint" onClick={() => jumpTo(slidePosition(slide + 1))}><span className="scroll-icon"><ArrowDown size={15}/></span>{t.hint}</button> : <span className="footer-note">© 2026 FANK</span>}
        <span className="bottom-wordmark" aria-hidden="true">FANK</span>
      </div>
      <div className="story-progress" aria-hidden="true"><div style={{ transform: `scaleX(${progress})` }}/></div>
    </main>
  </div>;
}
