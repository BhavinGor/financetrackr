import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Mark, Wordmark } from '../../components/brand/Mark';
import './landing.css';
import { bestMonth, features, inr, keptOct, savedByMonth, savedYear, stages, statement } from './data';
import { StageFragment, StatementCard, panels, useCount } from './fragments';

interface LandingProps {
    onSignIn: () => void;
    onSignUp: (email?: string) => void;
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Adds `is-in` once the element has entered the viewport. */
const useReveal = () => {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (reduced() || !('IntersectionObserver' in window)) {
            el.classList.add('is-in');
            return;
        }
        const io = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting) {
                    el.classList.add('is-in');
                    io.disconnect();
                }
            },
            { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
        );
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return ref;
};

const Reveal = ({ children, delay = 0, className = '', as: Tag = 'div' }: { children: React.ReactNode; delay?: number; className?: string; as?: any }) => {
    const ref = useReveal();
    return (
        <Tag ref={ref} className={`lp-reveal ${className}`} style={{ '--d': `${delay}ms` } as React.CSSProperties}>
            {children}
        </Tag>
    );
};

/* ------------------------------------------------------------------ nav */

const Nav = ({ onSignIn, onSignUp }: LandingProps) => {
    const [solid, setSolid] = useState(false);
    useEffect(() => {
        const on = () => setSolid(window.scrollY > 24);
        on();
        window.addEventListener('scroll', on, { passive: true });
        return () => window.removeEventListener('scroll', on);
    }, []);
    return (
        <header className={`lp-nav ${solid ? 'is-solid' : ''}`}>
            <a href="#top" className="lp-brand" aria-label="FinanceTrackr home">
                <Mark size={30} />
                <Wordmark />
            </a>
            <nav className="lp-nav-links" aria-label="Page">
                <a href="#features">Features</a>
                <a href="#showcase">Screens</a>
                <a href="#how">How it works</a>
            </nav>
            <div className="lp-nav-act">
                <button className="lp-link" onClick={onSignIn}>Sign in</button>
                <button className="lp-btn lp-btn-sm" onClick={() => onSignUp()}>Create account</button>
            </div>
        </header>
    );
};

/* ----------------------------------------------------------------- hero */

const captions = [
    'Drop in a bank statement. Every line is read, dated and given an amount.',
    'Each one is sorted: rent, food, fuel, salary. Change any you disagree with.',
    'Then the month adds itself up: what came in, what went out, what is left.',
];

const Hero = ({ onSignUp }: LandingProps) => {
    const wrap = useRef<HTMLDivElement>(null);
    const [p, setP] = useState(0);
    const [auto, setAuto] = useState(() => !(window.matchMedia('(min-width: 900px)').matches && !reduced()));
    const [pinned, setPinned] = useState(() => window.matchMedia('(min-width: 900px)').matches && !reduced());

    // Pinned on wide screens: scroll position drives the story. On phones and
    // with reduced motion the sorted state is simply shown.
    useEffect(() => {
        const mq = window.matchMedia('(min-width: 900px)');
        const setMode = () => {
            const pin = mq.matches && !reduced();
            setPinned(pin);
            setAuto(!pin);
        };
        setMode();
        mq.addEventListener('change', setMode);
        return () => mq.removeEventListener('change', setMode);
    }, []);

    useEffect(() => {
        if (!pinned) return;
        let raf = 0;
        const on = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
                const el = wrap.current;
                if (!el) return;
                const r = el.getBoundingClientRect();
                const total = r.height - window.innerHeight;
                setP(Math.max(0, Math.min(1, -r.top / total)));
            });
        };
        on();
        window.addEventListener('scroll', on, { passive: true });
        window.addEventListener('resize', on);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('scroll', on);
            window.removeEventListener('resize', on);
        };
    }, [pinned]);

    // Not pinned: sort the rows on a timer so the fragment still plays once.
    const [tick, setTick] = useState(() => (reduced() ? statement.length + 2 : 0));
    useEffect(() => {
        if (!auto) return;
        if (reduced()) {
            setTick(statement.length + 2);
            return;
        }
        const id = setInterval(() => setTick((t) => (t < statement.length + 2 ? t + 1 : t)), 520);
        return () => clearInterval(id);
    }, [auto]);

    const sorted = pinned ? Math.round(Math.max(0, Math.min(1, (p - 0.14) / 0.56)) * statement.length) : Math.min(tick, statement.length);
    const settled = pinned ? p > 0.78 : tick > statement.length;
    const phase = !pinned ? -1 : p < 0.1 ? 0 : p < 0.42 ? 1 : p < 0.76 ? 2 : 3;

    return (
        <div ref={wrap} className={`lp-hero ${pinned ? 'is-pinned' : ''}`} id="top">
            <div className="lp-stage">
                <div className="lp-hero-text">
                    <div className={`lp-hero-intro ${phase > 0 ? 'is-away' : ''}`}>
                        <h1 className="lp-h1">
                            <span className="lp-line"><span>Every rupee,</span></span>
                            <span className="lp-line"><span style={{ animationDelay: '120ms' }}>in its place.</span></span>
                        </h1>
                        <p className="lp-lead lp-in" style={{ animationDelay: '420ms' }}>
                            FinanceTrackr reads your bank statements, sorts every transaction, and shows where the month went.
                        </p>
                        <div className="lp-cta-row lp-in" style={{ animationDelay: '560ms' }}>
                            <button className="lp-btn" onClick={() => onSignUp()}>
                                Create your account <ArrowRight size={18} />
                            </button>
                            <a className="lp-link" href="#features">See what it does</a>
                        </div>
                    </div>
                    {pinned &&
                        captions.map((c, i) => (
                            <p key={i} className={`lp-caption ${phase === i + 1 ? 'is-on' : ''}`} aria-hidden={phase !== i + 1}>
                                {c}
                            </p>
                        ))}
                </div>
                <div className="lp-hero-frag lp-in" style={{ animationDelay: '300ms' }}>
                    <StatementCard sorted={sorted} settled={settled} />
                </div>
                {pinned && (
                    <div className={`lp-scroll-cue ${phase > 0 ? 'is-away' : ''}`} aria-hidden="true">
                        Scroll to watch it sort
                        <span className="lp-cue-bar"><span style={{ transform: `scaleY(${0.15 + p * 0.85})` }} /></span>
                    </div>
                )}
            </div>
        </div>
    );
};

const cats = ['Rent', 'Food', 'Groceries', 'Fuel', 'Utilities', 'Salary', 'Shopping', 'Travel', 'Insurance', 'Savings', 'Investments', 'Entertainment'];
const Marquee = () => (
    <div className="lp-marquee" aria-hidden="true">
        <div className="lp-marquee-track">
            {[0, 1].map((k) => (
                <span key={k}>
                    {cats.map((c) => (
                        <React.Fragment key={c}>{c}<i /></React.Fragment>
                    ))}
                </span>
            ))}
        </div>
    </div>
);

/* ------------------------------------------------------------- features */

const Features = () => {
    const [q, setQ] = useState('');
    const [sel, setSel] = useState(0);
    const list = useMemo(() => {
        const s = q.trim().toLowerCase();
        return s ? features.filter((f) => f.name.toLowerCase().includes(s) || f.line.toLowerCase().includes(s)) : features;
    }, [q]);
    useEffect(() => setSel(0), [q]);

    const onKey = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSel((s) => Math.min(list.length - 1, s + 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSel((s) => Math.max(0, s - 1));
        }
    };

    return (
        <section id="features" className="lp-sec lp-features" aria-labelledby="features-h">
            <div className="lp-cmd" data-ui onKeyDown={onKey}>
                <h2 id="features-h" className="lp-sr">What FinanceTrackr does</h2>
                <label className="lp-cmd-in">
                    <Search size={30} aria-hidden="true" />
                    <input
                        type="text"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Find a command"
                        aria-label="Find a command"
                        autoComplete="off"
                    />
                </label>
                <ul className="lp-cmd-list" role="listbox" aria-label="Features">
                    {list.length === 0 && <li className="lp-cmd-empty">Nothing by that name. Try “budget” or “fuel”.</li>}
                    {list.map((f, i) => (
                        <li
                            key={f.name}
                            role="option"
                            aria-selected={i === sel}
                            className={`lp-cmd-row ${i === sel ? 'is-sel' : ''}`}
                            onMouseEnter={() => setSel(i)}
                            onClick={() => setSel(i)}
                        >
                            <div className="lp-cmd-main">
                                <span className="lp-cmd-name">{f.name}</span>
                                <span className="lp-cmd-line">{f.line}</span>
                            </div>
                            <kbd className="lp-key">{f.key}</kbd>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
};

/* ------------------------------------------------------------- showcase */

const SLIDE = 680;

const Showcase = () => {
    const rail = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState(0);
    const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 1000px)').matches);

    useEffect(() => {
        const mq = window.matchMedia('(max-width: 1000px)');
        const f = () => setPhone(mq.matches);
        f();
        mq.addEventListener('change', f);
        return () => mq.removeEventListener('change', f);
    }, []);

    const slideW = useCallback(() => {
        const first = rail.current?.querySelector('.lp-slide') as HTMLElement | null;
        return first ? first.getBoundingClientRect().width : SLIDE;
    }, []);

    const onScroll = () => {
        const el = rail.current;
        if (!el) return;
        const i = Math.round(el.scrollLeft / slideW());
        setActive(Math.max(0, Math.min(panels.length - 1, i)));
    };

    const go = (i: number) => {
        const next = Math.max(0, Math.min(panels.length - 1, i));
        rail.current?.scrollTo({ left: next * slideW(), behavior: reduced() ? 'auto' : 'smooth' });
    };

    // drag with a mouse; touch uses native scrolling
    const drag = useRef<{ x: number; left: number } | null>(null);
    const onDown = (e: React.PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        drag.current = { x: e.clientX, left: rail.current!.scrollLeft };
        rail.current!.classList.add('is-drag');
    };
    const onMove = (e: React.PointerEvent) => {
        if (!drag.current) return;
        rail.current!.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
    };
    const onUp = () => {
        if (!drag.current) return;
        drag.current = null;
        rail.current!.classList.remove('is-drag');
        go(Math.round(rail.current!.scrollLeft / slideW()));
    };

    return (
        <section id="showcase" className="lp-sec lp-showcase" aria-labelledby="showcase-h">
            <h2 id="showcase-h" className="lp-sr">Screens from the app</h2>
            <div
                ref={rail}
                className="lp-rail"
                onScroll={onScroll}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerLeave={onUp}
                tabIndex={0}
                role="region"
                aria-label="Screens, scroll sideways"
                onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') { e.preventDefault(); go(active + 1); }
                    if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - 1); }
                }}
            >
                {panels.map((p, i) => (
                    <div key={p.name} className={`lp-slide ${i === active ? 'is-active' : ''}`} aria-hidden={i !== active}>
                        <div className="lp-slide-panel" inert={i !== active}>{p.node}</div>
                        {!phone && (
                            <div className="lp-slide-cap">
                                <h3>{p.name}</h3>
                                <p>{p.line}</p>
                            </div>
                        )}
                    </div>
                ))}
            </div>
            {phone && (
                <div className="lp-cap-phone">
                    <h3>{panels[active].name}</h3>
                    <p>{panels[active].line}</p>
                </div>
            )}
            <div className="lp-rail-ctl">
                <button onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous screen"><ChevronLeft size={20} /></button>
                <span>{active + 1} of {panels.length}</span>
                <button onClick={() => go(active + 1)} disabled={active === panels.length - 1} aria-label="Next screen"><ChevronRight size={20} /></button>
            </div>
        </section>
    );
};

/* ---------------------------------------------------------- how it works */

const How = () => {
    const [stage, setStage] = useState(0);
    const pct = (stage / (stages.length - 1)) * 100;
    return (
        <section id="how" className="lp-how" aria-labelledby="how-h">
            <div className="lp-how-l">
                <h2 id="how-h" key={stage} className="lp-how-h lp-swap">{stages[stage].word}.</h2>
            </div>
            <div className="lp-how-r">
                <StageFragment stage={stage} />
            </div>
            <div className="lp-how-ctl">
                <div className="lp-how-rail" style={{ '--pct': `${pct}%` } as React.CSSProperties}>
                <span className="lp-how-fill" />
                <input
                    type="range"
                    min={0}
                    max={stages.length - 1}
                    step={1}
                    value={stage}
                    onChange={(e) => setStage(Number(e.target.value))}
                    aria-label="Step of the import"
                    aria-valuetext={stages[stage].word}
                />
                </div>
                <ol className="lp-how-names">
                    {stages.map((s, i) => (
                        <li key={s.short} className={i === stage ? 'is-now' : ''}>
                            <button onClick={() => setStage(i)}>{s.short}</button>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
};

/* ----------------------------------------------------------------- stats */

const Stats = () => {
    const ref = useReveal();
    const max = Math.max(...savedByMonth.map((x) => x.v));
    const [hot, setHot] = useState<number | null>(null);
    const [seen, setSeen] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0, rootMargin: '0px 0px -25% 0px' });
        io.observe(el);
        return () => io.disconnect();
    }, [ref]);
    const fig = useCount(seen ? savedYear : 0, 1600);
    const shown = (i: number) => hot === i || savedByMonth[i].m === bestMonth.m || i === savedByMonth.length - 1 || i === 0;
    return (
        <section ref={ref as any} className={`lp-stats ${seen ? 'is-seen' : ''}`} aria-labelledby="stats-h">
            <div className="lp-stats-head">
                <p className="lp-big-fig" aria-live="off">{inr(fig)}</p>
                <h2 id="stats-h" className="lp-stats-claim">Saved across a sample year</h2>
            </div>
            <div className="lp-bars" data-ui role="img" aria-label={`Sample savings by month, ${savedByMonth.map((s) => `${s.m} ${inr(s.v)}`).join(', ')}`}>
                {savedByMonth.map((b, i) => (
                    <div
                        key={b.m}
                        className={`lp-bar-col ${b.m === bestMonth.m ? 'is-best' : ''}`}
                        onMouseEnter={() => setHot(i)}
                        onMouseLeave={() => setHot(null)}
                        onFocus={() => setHot(i)}
                        onBlur={() => setHot(null)}
                        tabIndex={0}
                        style={{ '--h': `${(b.v / max) * 100}%`, '--i': i } as React.CSSProperties}
                    >
                        <span className={`lp-bar-val ${shown(i) ? 'is-on' : ''}`}>{inr(b.v)}</span>
                        <span className="lp-bar" />
                        <span className="lp-bar-m">{b.m}</span>
                    </div>
                ))}
            </div>
            <p className="lp-stats-note">Sample data. {bestMonth.m} was the best month at {inr(bestMonth.v)}; the latest, October, is {inr(keptOct)}.</p>
        </section>
    );
};

/* ------------------------------------------------------------------- cta */

const Cta = ({ onSignUp }: LandingProps) => {
    const [email, setEmail] = useState('asha.rao@example.com');
    const [start, setStart] = useState<'import' | 'manual'>('import');
    return (
        <section className="lp-cta" aria-labelledby="cta-h">
            <div className="lp-cta-l">
                <Reveal>
                    <h2 id="cta-h" className="lp-cta-h">Start with one statement.</h2>
                    <p className="lp-cta-p">Create your account, set a password, and you land on your overview, ready to import.</p>
                </Reveal>
            </div>
            <Reveal className="lp-cta-r" delay={120}>
                <form
                    className="fx lp-dialog"
                    data-ui
                    onSubmit={(e) => {
                        e.preventDefault();
                        onSignUp(email);
                    }}
                >
                    <h3 className="fx-title">Create your account</h3>
                    <label className="lp-field">
                        <span>Email</span>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </label>
                    <fieldset className="lp-seg">
                        <legend>Begin with</legend>
                        <label className={start === 'import' ? 'is-on' : ''}>
                            <input type="radio" name="start" checked={start === 'import'} onChange={() => setStart('import')} /> A bank statement
                        </label>
                        <label className={start === 'manual' ? 'is-on' : ''}>
                            <input type="radio" name="start" checked={start === 'manual'} onChange={() => setStart('manual')} /> Entries by hand
                        </label>
                    </fieldset>
                    <button type="submit" className="lp-btn lp-btn-dark">Continue <ArrowRight size={18} /></button>
                </form>
            </Reveal>
        </section>
    );
};

const Footer = ({ onSignIn }: LandingProps) => (
    <footer className="lp-foot">
        <span>A personal finance ledger</span>
        <nav aria-label="Footer">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <button onClick={onSignIn}>Sign in</button>
        </nav>
        <span className="lp-foot-r">© {new Date().getFullYear()} FinanceTrackr</span>
    </footer>
);

export const LandingPage = (props: LandingProps) => {
    useEffect(() => {
        const prev = document.title;
        document.title = 'FinanceTrackr: every rupee, in its place';
        return () => { document.title = prev; };
    }, []);
    return (
        <div className="lp">
            <Nav {...props} />
            <main>
                <Hero {...props} />
                <Marquee />
                <Features />
                <Showcase />
                <How />
                <Stats />
                <Cta {...props} />
            </main>
            <Footer {...props} />
        </div>
    );
};
