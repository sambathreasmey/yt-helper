"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  ArrowRight,
  Activity,
  BellRing,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Coins,
  LayoutGrid,
  Menu,
  Pause,
  PlatinumIcon,
  Play,
  Send,
  ShieldCheck,
  SilverIcon,
  Smartphone,
  Sparkles,
  X,
  YouTubeIcon,
  Zap,
} from "@/components/icons";
import { GoldIcon } from "@/components/icons/gold-icon";
import { LanguageSwitcher } from "@/components/language-switcher";
import { WelcomeBannerDemo } from "@/components/welcome-banner-demo";
import { BOT_LINK, StickyTelegramCta, TelegramCta } from "@/components/landing/telegram-cta";
import { LandingMarket } from "@/components/landing/landing-market";
import { useReveal } from "@/components/landing/use-reveal";
import { useInView } from "@/hooks/use-in-view";
import { useLanguage, type TranslationKey } from "@/providers/language-provider";
import { cn } from "@/lib/utils";

const STICKY_WATCH = ["landing-hero-cta", "landing-market-cta", "landing-final-cta"];

function scrollToSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  event.preventDefault();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", `#${id}`);
}

function SectionHeading({ id, eyebrow, title, className }: { id?: string; eyebrow?: string; title: string; className?: string }) {
  return (
    <div className={cn("landing-heading reveal", className)}>
      {eyebrow && <p className="landing-eyebrow">{eyebrow}</p>}
      <h2 id={id}>{title}</h2>
    </div>
  );
}

function LandingHeader() {
  const { t } = useLanguage();
  const headerRef = useRef<HTMLElement>(null);
  const [activeId, setActiveId] = useState<string>("market");
  const [menuOpen, setMenuOpen] = useState(false);

  const links: { id: string; label: TranslationKey }[] = [
    { id: "market", label: "navLiveMarket" },
    { id: "features", label: "navFeatures" },
    { id: "how-it-works", label: "navHowItWorks" },
    { id: "faq", label: "navFaq" },
  ];

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      header.dataset.scrolled = window.scrollY > 12 ? "true" : "false";
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Scroll-spy for active menu pill highlight
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const sectionIds = ["market", "features", "how-it-works", "faq"];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const handleNavClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    setActiveId(id);
    setMenuOpen(false);
    scrollToSection(event, id);
  };

  return (
    <header className="landing-header landing-menubar-v2" data-open={menuOpen ? "true" : "false"} data-scrolled="false" ref={headerRef}>
      <div className="landing-header-inner">
        <a className="landing-brand" href="#top" onClick={(event) => handleNavClick(event, "top")}>
          <Image
            alt=""
            className="landing-brand-logo"
            height={128}
            priority
            src="/logo-128.webp"
            width={128}
          />
          <span className="landing-brand-copy">
            <span className="landing-brand-name">Helper</span>
            <span className="landing-brand-tag">
              <i aria-hidden="true" />
              Mini App
            </span>
          </span>
        </a>

        <nav aria-label="Sections" className="landing-nav landing-nav-rail">
          {links.map((link) => (
            <a
              aria-current={activeId === link.id ? "location" : undefined}
              className="landing-nav-pill"
              data-active={activeId === link.id ? "true" : "false"}
              href={`#${link.id}`}
              key={link.id}
              onClick={(event) => handleNavClick(event, link.id)}
            >
              <span>{t(link.label)}</span>
              {link.id === "market" && <span className="landing-nav-new">{t("newFeature")}</span>}
            </a>
          ))}
        </nav>

        <div className="landing-header-actions">
          <LanguageSwitcher />
          {BOT_LINK && <TelegramCta className="landing-header-cta" size="md" />}
          <button
            aria-controls="landing-mobile-menu"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="landing-menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav aria-label="Mobile navigation" className="landing-mobile-drawer" id="landing-mobile-menu">
          <div className="landing-mobile-links">
            {links.map((link) => (
              <a
                className="landing-mobile-link"
                data-active={activeId === link.id ? "true" : "false"}
                href={`#${link.id}`}
                key={link.id}
                onClick={(event) => handleNavClick(event, link.id)}
              >
                <span>{t(link.label)}</span>
                <span className="landing-mobile-link-right">
                  {link.id === "market" && <span className="landing-nav-new">{t("newFeature")}</span>}
                  <ChevronRight aria-hidden="true" size={16} />
                </span>
              </a>
            ))}
          </div>
          {BOT_LINK && (
            <div className="landing-mobile-cta">
              <TelegramCta size="md" />
            </div>
          )}
        </nav>
      )}
    </header>
  );
}

function PhoneMock() {
  const { t } = useLanguage();
  const features = [
    { id: "gold", icon: <GoldIcon size={21} />, title: t("goldTrading"), detail: t("goldFeature1") },
    { id: "metals", icon: <PlatinumIcon size={21} />, title: `${t("silverTrading")} & ${t("platinumTrading")}`, detail: t("goldFeature5") },
    { id: "alerts", icon: <BellRing size={20} />, title: t("priceAlerts"), detail: t("goldFeature4") },
    { id: "youtube", icon: <YouTubeIcon size={21} />, title: t("youtubeTitle"), detail: t("youtubeFeature1") },
  ];

  // Respect prefers-reduced-motion and allow user pause/prev/next keyboard control (WCAG 2.2 AA).
  const [visualRef, visualInView] = useInView<HTMLDivElement>("80px");
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [userPaused, setUserPaused] = useState(false);
  const [hoverOrFocusPaused, setHoverOrFocusPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const isAutoPlaying = visualInView && !userPaused && !hoverOrFocusPaused && !reducedMotion;

  useEffect(() => {
    if (!isAutoPlaying) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setSlideDir("next");
        setActiveIndex((prev) => (prev + 1) % features.length);
      }
    }, 4200);
    return () => window.clearInterval(timer);
  }, [features.length, isAutoPlaying]);

  const current = features[activeIndex];
  const stepSlide = (delta: number) => {
    setSlideDir(delta >= 0 ? "next" : "prev");
    setActiveIndex((prev) => (prev + delta + features.length) % features.length);
  };
  const jumpSlide = (targetIndex: number) => {
    if (targetIndex === activeIndex) return;
    setSlideDir(targetIndex > activeIndex ? "next" : "prev");
    setActiveIndex(targetIndex);
  };

  return (
    <div
      aria-roledescription="carousel"
      aria-label={t("landingPhoneAlt")}
      className="landing-visual"
      data-active={visualInView ? "true" : "false"}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setHoverOrFocusPaused(false);
        }
      }}
      onFocus={() => setHoverOrFocusPaused(true)}
      onMouseEnter={() => setHoverOrFocusPaused(true)}
      onMouseLeave={() => setHoverOrFocusPaused(false)}
      ref={visualRef}
      role="region"
    >
      <div aria-hidden="true" className="landing-glow" />
      <div className="landing-phone landing-phone-interactive">
        <span aria-hidden="true" className="landing-phone-notch" />
        <div className="landing-phone-screen">
          <div aria-hidden="true" className="landing-phone-appbar">
            <Image alt="" className="landing-phone-app-mark" height={64} src="/logo-128.webp" width={64} />
            <strong>Helper</strong>
            <span className="landing-phone-live"><i />{t("liveBadge")}</span>
          </div>
          <div aria-live="polite" className="landing-phone-feature-window landing-phone-controlled">
            <div
              className="landing-phone-feature-slide landing-phone-active-slide"
              data-dir={slideDir}
              key={`${current.id}-${activeIndex}`}
            >
              <span aria-hidden="true" className="landing-phone-slide-icon">{current.icon}</span>
              <strong>{current.title}</strong>
              {current.id === "metals" && <span className="landing-new-badge">{t("newFeature")}</span>}
              <p>{current.detail}</p>
              {current.id === "youtube" ? (
                <div className="landing-phone-preview landing-phone-preview-video">
                  <span><CirclePlay aria-hidden="true" size={27} /></span>
                  <i />
                  <i />
                </div>
              ) : current.id === "alerts" ? (
                <div className="landing-phone-preview landing-phone-preview-alert">
                  <BellRing aria-hidden="true" size={19} />
                  <span><i /><i /></span>
                </div>
              ) : current.id === "metals" ? (
                <div className="landing-phone-preview landing-phone-preview-metals">
                  <span data-metal="gold">XAU · LIVE</span>
                  <span data-metal="silver">XAG · LIVE</span>
                  <span data-metal="platinum">XPT · LIVE</span>
                </div>
              ) : (
                <div className="landing-phone-preview landing-phone-preview-chart">
                  <span><i />{t("liveBadge")}</span>
                  <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 160 52">
                    <path d="M2 42 23 35 40 39 61 24 78 30 100 16 119 22 139 8 158 12" />
                  </svg>
                </div>
              )}
              <small>{`${activeIndex + 1} / ${features.length}`}</small>
            </div>
          </div>

          <div aria-hidden="true" className="landing-phone-progress-track" data-playing={isAutoPlaying ? "true" : "false"}>
            <span className="landing-phone-progress-fill" key={`progress-${activeIndex}`} />
          </div>
          <div className="landing-phone-controls">
            <button
              aria-label="Previous feature"
              className="landing-phone-ctrl-btn"
              onClick={() => stepSlide(-1)}
              type="button"
            >
              <ChevronLeft aria-hidden="true" size={14} />
            </button>
            <div className="landing-phone-dots" role="tablist" aria-label="Preview slides">
              {features.map((feature, index) => (
                <button
                  aria-label={feature.title}
                  aria-selected={index === activeIndex}
                  className="landing-phone-dot"
                  data-active={index === activeIndex ? "true" : "false"}
                  key={feature.id}
                  onClick={() => jumpSlide(index)}
                  role="tab"
                  type="button"
                />
              ))}
            </div>
            <button
              aria-label={userPaused ? "Resume showcase rotation" : "Pause showcase rotation"}
              aria-pressed={userPaused}
              className="landing-phone-ctrl-btn"
              onClick={() => setUserPaused((paused) => !paused)}
              type="button"
            >
              {userPaused ? <Play aria-hidden="true" size={12} /> : <Pause aria-hidden="true" size={12} />}
            </button>
            <button
              aria-label="Next feature"
              className="landing-phone-ctrl-btn"
              onClick={() => stepSlide(1)}
              type="button"
            >
              <ChevronRight aria-hidden="true" size={14} />
            </button>
          </div>
          <div aria-hidden="true" className="landing-phone-bottom-bar"><i /><i /><i /></div>
        </div>
      </div>
      {features.map((feature, index) => (
        <button
          aria-pressed={index === activeIndex}
          className={`landing-orbit-chip landing-orbit-chip-${index + 1}`}
          data-active={index === activeIndex ? "true" : "false"}
          key={feature.id}
          onClick={() => jumpSlide(index)}
          type="button"
        >
          <span aria-hidden="true" className="landing-orbit-chip-icon">{feature.icon}</span>
          <span>{feature.title}</span>
          {feature.id === "metals" && <span className="landing-new-badge">{t("newFeature")}</span>}
          {feature.id === "gold" && <span className="landing-live"><i />{t("liveBadge")}</span>}
        </button>
      ))}
    </div>
  );
}

function Hero() {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="landing-title" className="landing-hero">
      <div className="landing-hero-copy">
        <p className="landing-pill landing-pill-dual reveal">
          <span aria-hidden="true" className="landing-pill-emblems">
            <GoldIcon size={15} />
            <YouTubeIcon size={15} />
          </span>
          <span>{t("welcomeEyebrow")}</span>
        </p>
        <h1 className="landing-title reveal" id="landing-title" style={{ "--d": "60ms" } as React.CSSProperties}>
          {t("welcomeTitle")}
        </h1>
        <p className="landing-lead reveal" style={{ "--d": "120ms" } as React.CSSProperties}>
          {t("welcomeDescription")}
        </p>
        <div className="landing-actions reveal" style={{ "--d": "180ms" } as React.CSSProperties}>
          <TelegramCta hint id="landing-hero-cta" />
          <a className="landing-secondary" href="#demo" onClick={(event) => scrollToSection(event, "demo")}>
            <Play aria-hidden="true" fill="currentColor" size={15} />
            {t("homeGuideTitle")}
          </a>
        </div>
        <ul className="landing-trust reveal" style={{ "--d": "240ms" } as React.CSSProperties}>
          <li><Check aria-hidden="true" size={14} />{t("trustTelegram")}</li>
          <li><Check aria-hidden="true" size={14} />{t("trustNoInstall")}</li>
          <li><Check aria-hidden="true" size={14} />{t("trustLanguages")}</li>
        </ul>
      </div>
      <PhoneMock />
    </section>
  );
}

function ValueMetricsStrip() {
  const { t } = useLanguage();
  const metrics = [
    { icon: <Coins aria-hidden="true" size={18} />, value: t("metricMetalsValue"), label: t("metricMetalsLabel"), tone: "gold" },
    { icon: <Activity aria-hidden="true" size={18} />, value: t("metricLiveValue"), label: t("metricLiveLabel"), tone: "cyan" },
    { icon: <BellRing aria-hidden="true" size={18} />, value: t("metricAlertsValue"), label: t("metricAlertsLabel"), tone: "violet" },
    { icon: <ShieldCheck aria-hidden="true" size={18} />, value: t("metricFreeValue"), label: t("metricFreeLabel"), tone: "emerald" },
  ];

  return (
    <section aria-label={t("navFeatures")} className="landing-metrics">
      {metrics.map((metric, index) => (
        <div
          className="landing-metric-card glass reveal reveal-scale"
          data-tone={metric.tone}
          key={metric.tone}
          style={{ "--d": `${index * 65}ms` } as React.CSSProperties}
        >
          <span className="landing-metric-icon">{metric.icon}</span>
          <div className="min-w-0">
            <strong className="landing-metric-value">{metric.value}</strong>
            <span className="landing-metric-label">{metric.label}</span>
          </div>
        </div>
      ))}
    </section>
  );
}

function FeatureCard({
  tone,
  bento = "standard",
  icon,
  title,
  subtitle,
  bullets,
  newBulletIndex,
  newLabel,
  children,
  delay,
  revealDirection = "left",
}: {
  tone: "red" | "gold";
  bento?: "wide" | "tall" | "standard";
  icon: ReactNode;
  title: string;
  subtitle: string;
  bullets: string[];
  newBulletIndex?: number;
  newLabel?: string;
  children?: ReactNode;
  delay: string;
  revealDirection?: "left" | "right";
}) {
  return (
    <article
      className={cn("landing-feature landing-bento-card glass reveal", revealDirection === "left" ? "reveal-left" : "reveal-right")}
      data-bento={bento}
      data-tone={tone}
      style={{ "--d": delay } as React.CSSProperties}
    >
      <div className="landing-feature-head">
        <span aria-hidden="true" className="landing-feature-icon">{icon}</span>
        <div className="min-w-0">
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>
      <ul className="landing-checklist">
        {bullets.map((bullet, index) => (
          <li key={index}>
            <Check aria-hidden="true" size={15} strokeWidth={2.6} />
            <span>{bullet}</span>
            {index === newBulletIndex && newLabel && <span className="landing-new-badge">{newLabel}</span>}
          </li>
        ))}
      </ul>
      {children}
    </article>
  );
}

function Features() {
  const { t } = useLanguage();
  const youtube = (["youtubeFeature1", "youtubeFeature2", "youtubeFeature3", "youtubeFeature4"] as const).map((key) => t(key));
  const gold = (["goldFeature1", "goldFeature2", "goldFeature3", "goldFeature4", "goldFeature5"] as const).map((key) => t(key));
  const bentoHighlights = [
    { icon: <BellRing aria-hidden="true" size={19} />, title: t("priceAlerts"), desc: t("goldFeature4"), tone: "violet" },
    { icon: <Zap aria-hidden="true" size={19} />, title: t("trustNoInstall"), desc: t("step1Text"), tone: "cyan" },
    { icon: <ShieldCheck aria-hidden="true" size={19} />, title: t("trustLanguages"), desc: t("trustTelegram"), tone: "emerald" },
  ];

  return (
    <section aria-labelledby="features-title" className="landing-section" id="features">
      <SectionHeading eyebrow={t("navFeatures")} id="features-title" title={t("featuresTitle")} />
      <div className="landing-bento-grid">
        <FeatureCard
          bento="wide"
          bullets={gold}
          delay="0ms"
          icon={<GoldIcon size={30} />}
          revealDirection="left"
          subtitle={`${t("goldTrading")} · ${t("silverTrading")} · ${t("platinumTrading")}`}
          title={t("goldTrading")}
          tone="gold"
          newBulletIndex={4}
          newLabel={t("newFeature")}
        >
          <div aria-hidden="true" className="landing-metal-pills">
            <span data-metal="gold"><GoldIcon size={15} />{t("goldTrading")}</span>
            <span data-metal="silver"><SilverIcon size={15} />{t("silverTrading")}</span>
            <span data-metal="platinum"><PlatinumIcon size={15} />{t("platinumTrading")}</span>
          </div>
          <div aria-hidden="true" className="landing-mini landing-mini-gold">
            <span className="landing-live"><i />{t("liveBadge")}</span>
            <svg preserveAspectRatio="none" viewBox="0 0 120 36">
              <defs>
                <linearGradient id="landing-spark" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 28 L14 24 L26 27 L40 18 L54 21 L68 12 L82 15 L96 8 L120 4 L120 36 L0 36 Z" fill="url(#landing-spark)" />
              <path d="M0 28 L14 24 L26 27 L40 18 L54 21 L68 12 L82 15 L96 8 L120 4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          {BOT_LINK && (
            <a className="landing-feature-cta" href={BOT_LINK} rel="noreferrer" target="_blank">
              <span>{t("openInTelegram")}</span>
              <ArrowRight aria-hidden="true" size={15} />
            </a>
          )}
        </FeatureCard>

        <FeatureCard
          bento="tall"
          bullets={youtube}
          delay="90ms"
          icon={<YouTubeIcon size={30} />}
          revealDirection="right"
          subtitle={t("youtubeSubtitle")}
          title={t("youtubeTitle")}
          tone="red"
        >
          <div aria-hidden="true" className="landing-mini landing-mini-youtube">
            <span><YouTubeIcon size={15} />{t("shorts")}</span>
            <span>{t("favorites")}</span>
            <span>{t("recent")}</span>
          </div>
          {BOT_LINK && (
            <a className="landing-feature-cta" href={BOT_LINK} rel="noreferrer" target="_blank">
              <span>{t("openInTelegram")}</span>
              <ArrowRight aria-hidden="true" size={15} />
            </a>
          )}
        </FeatureCard>

        {bentoHighlights.map((tile, index) => (
          <div
            className="landing-bento-mini glass reveal reveal-scale"
            data-tone={tile.tone}
            key={tile.tone}
            style={{ "--d": `${(index + 1) * 70}ms` } as React.CSSProperties}
          >
            <span aria-hidden="true" className="landing-bento-mini-icon">{tile.icon}</span>
            <div className="min-w-0">
              <h4>{tile.title}</h4>
              <p>{tile.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Steps() {
  const { t } = useLanguage();
  const steps = [
    { icon: <Send aria-hidden="true" size={22} />, title: t("step1Title"), text: t("step1Text") },
    { icon: <LayoutGrid aria-hidden="true" size={22} />, title: t("step2Title"), text: t("step2Text") },
    { icon: <Smartphone aria-hidden="true" size={22} />, title: t("step3Title"), text: t("step3Text") },
  ];
  return (
    <section aria-labelledby="steps-title" className="landing-section" id="how-it-works">
      <SectionHeading eyebrow={t("navHowItWorks")} id="steps-title" title={t("stepsTitle")} />
      <ol className="landing-steps">
        {steps.map((step, index) => (
          <li className="landing-step glass reveal reveal-scale" key={index} style={{ "--d": `${index * 90}ms` } as React.CSSProperties}>
            <span aria-hidden="true" className="landing-step-number">{index + 1}</span>
            <span aria-hidden="true" className="landing-step-icon">{step.icon}</span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Showcase() {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="demo-title" className="landing-section" id="demo">
      <SectionHeading eyebrow={t("showcaseEyebrow")} id="demo-title" title={t("showcaseTitle")} />
      <div className="reveal reveal-scale">
        <WelcomeBannerDemo />
      </div>
      <figure className="landing-banner reveal reveal-scale" style={{ "--d": "80ms" } as React.CSSProperties}>
        <div className="relative aspect-[1.9/1] w-full">
          <Image alt="" className="object-cover" fill sizes="(max-width: 1024px) 100vw, 1024px" src="/banner.webp?v=20261213" />
          <div aria-hidden="true" className="welcome-banner-shade absolute inset-0 bg-gradient-to-t from-[#07142c]/40 via-transparent to-transparent" />
          <figcaption className="landing-banner-caption">
            <Sparkles aria-hidden="true" size={13} />
            {t("welcomeEyebrow")}
          </figcaption>
        </div>
      </figure>
    </section>
  );
}

function Faq() {
  const { t } = useLanguage();
  const items = [
    { q: t("faq1Q"), a: t("faq1A") },
    { q: t("faq2Q"), a: t("faq2A") },
    { q: t("faq3Q"), a: t("faq3A") },
    { q: t("faq4Q"), a: t("faq4A") },
  ];
  return (
    <section aria-labelledby="faq-title" className="landing-section landing-faq-split" id="faq">
      <div className="landing-faq-aside reveal reveal-left">
        <p className="landing-eyebrow">{t("navFaq")}</p>
        <h2 id="faq-title">{t("faqTitle")}</h2>
        <p className="landing-faq-sub">{t("finalCtaText")}</p>
        {BOT_LINK && <TelegramCta className="landing-faq-cta" size="md" />}
      </div>
      <div className="landing-faq-list reveal reveal-right">
        {items.map((item, index) => (
          <details className="landing-faq-item glass" key={index} name="landing-faq">
            <summary>
              <span>{item.q}</span>
              <ChevronDown aria-hidden="true" className="landing-faq-chevron" size={18} />
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="final-title" className="landing-final reveal reveal-scale">
      <div aria-hidden="true" className="landing-final-glow" />
      <p className="landing-final-badge">
        <Zap aria-hidden="true" size={13} />
        {t("welcomeEyebrow")}
      </p>
      <h2 id="final-title">{t("finalCtaTitle")}</h2>
      <p>{t("finalCtaText")}</p>
      <TelegramCta className="mx-auto max-w-sm" hint id="landing-final-cta" />
      <ul className="landing-final-perks">
        <li><Check aria-hidden="true" size={13} />{t("trustTelegram")}</li>
        <li><Check aria-hidden="true" size={13} />{t("trustNoInstall")}</li>
        <li><Check aria-hidden="true" size={13} />{t("trustLanguages")}</li>
      </ul>
      <p className="landing-telegram-only">{t("telegramOnly")}</p>
    </section>
  );
}

function LandingFooter() {
  const { t } = useLanguage();
  return (
    <footer className="welcome-footer mx-auto mt-10 w-full max-w-3xl sm:mt-14">
      <div className="welcome-footer-card">
        <div className="welcome-footer-copyright">
          <span className="welcome-footer-mark" aria-hidden="true">H</span>
          <div>
            <p className="text-sm font-bold tracking-tight">Helper</p>
            <p className="mt-1 text-xs text-muted">{t("copyrightNotice", { year: new Date().getFullYear() })}</p>
          </div>
        </div>
        <div className="welcome-footer-owner">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">{t("ownerLabel")}</span>
          <span className="text-sm font-semibold">Sambath Reasmey</span>
        </div>
        <a
          aria-label={t("contactOwner")}
          className="welcome-footer-contact"
          href="https://t.me/sambathreasmey"
          rel="noreferrer"
          target="_blank"
        >
          <Send aria-hidden="true" size={15} />
          <span>@sambathreasmey</span>
          <ArrowRight aria-hidden="true" className="welcome-footer-arrow" size={14} />
        </a>
      </div>
    </footer>
  );
}

/** Shown to anyone who opens the site outside Telegram. Also the server-rendered HTML that search engines read. */
export function LandingPage() {
  const rootRef = useRef<HTMLElement>(null);
  useReveal(rootRef);

  return (
    <main className="landing" data-landing id="top" ref={rootRef}>
      <a className="skip-to-content" href="#main-content">Skip to main content</a>
      <LandingHeader />
      <div className="landing-body" id="main-content">
        <Hero />
        <ValueMetricsStrip />
        <LandingMarket />
        <Features />
        <Steps />
        <Showcase />
        <Faq />
        <FinalCta />
        <LandingFooter />
      </div>
      {BOT_LINK && <StickyTelegramCta watchIds={STICKY_WATCH} />}
    </main>
  );
}
