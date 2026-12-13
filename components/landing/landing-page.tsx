"use client";

import Image from "next/image";
import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import {
  ArrowRight,
  Activity,
  BellRing,
  Check,
  ChevronDown,
  CirclePlay,
  Coins,
  LayoutGrid,
  Play,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap,
} from "lucide-react";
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

  const links: { id: string; label: TranslationKey }[] = [
    { id: "market", label: "navLiveMarket" },
    { id: "features", label: "navFeatures" },
    { id: "how-it-works", label: "navHowItWorks" },
    { id: "faq", label: "navFaq" },
  ];

  return (
    <header className="landing-header" data-scrolled="false" ref={headerRef}>
      <div className="landing-header-inner">
        <a className="landing-brand" href="#top" onClick={(event) => scrollToSection(event, "top")}>
          <Image
            alt=""
            className="landing-brand-logo"
            height={128}
            priority
            src="/logo-128.webp"
            width={128}
          />
          <span className="landing-brand-name">Helper</span>
        </a>
        <nav aria-label="Sections" className="landing-nav">
          {links.map((link) => (
            <a href={`#${link.id}`} key={link.id} onClick={(event) => scrollToSection(event, link.id)}>
              {t(link.label)}
              {link.id === "market" && <span className="landing-nav-new">{t("newFeature")}</span>}
            </a>
          ))}
        </nav>
        <div className="landing-header-actions">
          <LanguageSwitcher />
          {BOT_LINK && <TelegramCta className="landing-header-cta" size="md" />}
        </div>
      </div>
    </header>
  );
}

function PhoneMock() {
  const { t } = useLanguage();
  const features = [
    { id: "gold", icon: <GoldIcon size={20} />, title: t("goldTrading"), detail: t("goldFeature1") },
    { id: "youtube", icon: <CirclePlay size={20} />, title: t("youtubeTitle"), detail: t("youtubeFeature1") },
    { id: "alerts", icon: <BellRing size={20} />, title: t("priceAlerts"), detail: t("goldFeature4") },
    { id: "live", icon: <Activity size={20} />, title: t("landingLiveAvailability"), detail: t("goldFeature5") },
  ];
  const slides = [...features, { ...features[0], id: "gold-loop" }];

  // The phone animates forever, so let it rest while it is scrolled out of view.
  const [visualRef, visualInView] = useInView<HTMLDivElement>("80px");

  return (
    <div aria-hidden={false} className="landing-visual" data-active={visualInView ? "true" : "false"} ref={visualRef}>
      <div aria-hidden="true" className="landing-glow" />
      <div className="landing-phone">
        <span aria-hidden="true" className="landing-phone-notch" />
        <div aria-label={t("landingPhoneAlt")} className="landing-phone-screen" role="img">
          <div aria-hidden="true" className="landing-phone-appbar">
          <Image alt="" className="landing-phone-app-mark" height={64} src="/logo-128.webp" width={64} />
            <strong>Helper</strong>
            <span className="landing-phone-live"><i />{t("liveBadge")}</span>
          </div>
          <div className="landing-phone-feature-window">
            <div className="landing-phone-feature-track">
              {slides.map((feature, index) => (
                <div
                  aria-hidden={index === features.length ? true : undefined}
                  className="landing-phone-feature-slide"
                  key={feature.id}
                >
                  <span className="landing-phone-slide-icon">{feature.icon}</span>
                  <strong>{feature.title}</strong>
                  {feature.id === "live" && <span className="landing-new-badge">{t("newFeature")}</span>}
                  <p>{feature.detail}</p>
                  {feature.id === "youtube" ? (
                    <div className="landing-phone-preview landing-phone-preview-video">
                      <span><CirclePlay aria-hidden="true" size={27} /></span>
                      <i />
                      <i />
                    </div>
                  ) : feature.id === "alerts" ? (
                    <div className="landing-phone-preview landing-phone-preview-alert">
                      <BellRing aria-hidden="true" size={19} />
                      <span><i /><i /></span>
                    </div>
                  ) : (
                    <div className="landing-phone-preview landing-phone-preview-chart">
                      <span><i />{t("liveBadge")}</span>
                      <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 160 52">
                        <path d="M2 42 23 35 40 39 61 24 78 30 100 16 119 22 139 8 158 12" />
                      </svg>
                    </div>
                  )}
                  <small>{`${(index % features.length) + 1} / ${features.length}`}</small>
                </div>
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="landing-phone-bottom-bar"><i /><i /><i /></div>
        </div>
      </div>
      {features.map((feature, index) => (
        <div
          aria-hidden="true"
          className={`landing-orbit-chip landing-orbit-chip-${index + 1}`}
          key={feature.id}
        >
          <span className="landing-orbit-chip-icon">{feature.icon}</span>
          <span>{feature.title}</span>
          {feature.id === "live" && <span className="landing-new-badge">{t("newFeature")}</span>}
          {feature.id === "gold" && <span className="landing-live"><i />{t("liveBadge")}</span>}
        </div>
      ))}
    </div>
  );
}

function Hero() {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="landing-title" className="landing-hero">
      <div className="landing-hero-copy">
        <p className="landing-pill reveal">
          <Sparkles aria-hidden="true" size={14} />
          {t("welcomeEyebrow")}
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
    <section aria-label={t("navFeatures")} className="landing-metrics reveal">
      {metrics.map((metric) => (
        <div className="landing-metric-card glass" data-tone={metric.tone} key={metric.tone}>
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
  icon,
  title,
  subtitle,
  bullets,
  newBulletIndex,
  newLabel,
  children,
  delay,
}: {
  tone: "red" | "gold";
  icon: ReactNode;
  title: string;
  subtitle: string;
  bullets: string[];
  newBulletIndex?: number;
  newLabel?: string;
  children?: ReactNode;
  delay: string;
}) {
  return (
    <article className="landing-feature glass reveal" data-tone={tone} style={{ "--d": delay } as React.CSSProperties}>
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
  return (
    <section aria-labelledby="features-title" className="landing-section" id="features">
      <SectionHeading eyebrow={t("navFeatures")} id="features-title" title={t("featuresTitle")} />
      <div className="landing-feature-grid">
        <FeatureCard
          bullets={youtube}
          delay="0ms"
          icon={<CirclePlay size={26} strokeWidth={1.9} />}
          subtitle={t("youtubeSubtitle")}
          title={t("youtubeTitle")}
          tone="red"
        >
          <div aria-hidden="true" className="landing-mini landing-mini-youtube">
            <span><CirclePlay size={14} />{t("shorts")}</span>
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
        <FeatureCard
          bullets={gold}
          delay="90ms"
          icon={<GoldIcon size={26} strokeWidth={1.9} />}
          subtitle={`${t("goldTrading")} · ${t("silverTrading")} · ${t("platinumTrading")}`}
          title={t("goldTrading")}
          tone="gold"
          newBulletIndex={4}
          newLabel={t("newFeature")}
        >
          <div aria-hidden="true" className="landing-metal-pills">
            <span data-metal="gold"><GoldIcon size={13} />{t("goldTrading")}</span>
            <span data-metal="silver"><Coins size={13} />{t("silverTrading")}</span>
            <span data-metal="platinum"><Coins size={13} />{t("platinumTrading")}</span>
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
          <li className="landing-step glass reveal" key={index} style={{ "--d": `${index * 90}ms` } as React.CSSProperties}>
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
      <div className="reveal">
        <WelcomeBannerDemo />
      </div>
      <figure className="landing-banner reveal">
        <div className="relative aspect-[1.9/1] w-full">
          <Image alt="" className="object-cover" fill sizes="(max-width: 1024px) 100vw, 1024px" src="/banner.webp" />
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
    <section aria-labelledby="faq-title" className="landing-section landing-faq" id="faq">
      <SectionHeading eyebrow={t("navFaq")} id="faq-title" title={t("faqTitle")} />
      <div className="landing-faq-list reveal">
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
    <section aria-labelledby="final-title" className="landing-final reveal">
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
      <LandingHeader />
      <div className="landing-body">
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
