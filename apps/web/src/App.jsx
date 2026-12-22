import { useEffect, useState } from 'react'
import './App.css'
import AuthPages from './AuthPages.jsx'
import Dashboard from './Dashboard.jsx'

const features = [
  {
    number: '01',
    title: 'A calmer place for case files',
    description:
      'Bring the documents and details you work with into a workspace designed to feel clear, not crowded.',
    icon: 'folder',
  },
  {
    number: '02',
    title: 'Built around your review process',
    description:
      'Keep the important parts of legal work in view, with a considered interface for reading and review.',
    icon: 'search',
  },
  {
    number: '03',
    title: 'Your work, thoughtfully organized',
    description:
      'A focused foundation for keeping matters, notes, and supporting materials easy to navigate.',
    icon: 'layers',
  },
]

const steps = [
  {
    number: '01',
    title: 'Bring your matter together',
    description:
      'Start with the documents and context that belong to a matter.',
  },
  {
    number: '02',
    title: 'Review at your own pace',
    description:
      'Move through the material in a workspace made for careful reading.',
  },
  {
    number: '03',
    title: 'Keep the next step clear',
    description:
      'Stay oriented with a more considered view of the work in front of you.',
  },
]

function BrandMark() {
  return (
    <a className="brand" href="#top" aria-label="LegalDoc AI home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path
            d="M8 4.75h10l6 6V27.25H8V4.75Z"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M18 5v6h6" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M12 16h8M12 20h8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="brand-name">
        LegalDoc<span> AI</span>
      </span>
    </a>
  )
}

function ArrowIcon({ diagonal = false }) {
  return (
    <svg
      aria-hidden="true"
      className={diagonal ? 'arrow-icon arrow-icon-diagonal' : 'arrow-icon'}
      viewBox="0 0 20 20"
      fill="none"
    >
      <path
        d="M3.5 10h12m-5-5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function FeatureIcon({ name }) {
  const paths = {
    folder: (
      <>
        <path d="M3.5 6.5h6l2 2h9v10h-17v-12Z" />
        <path d="M3.5 9h17" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.25" />
        <path d="m15 15 4.5 4.5" />
      </>
    ),
    layers: (
      <>
        <path d="m12 3.5 8 4.25-8 4.25-8-4.25 8-4.25Z" />
        <path d="m4 12 8 4.25L20 12M4 16.25l8 4.25 8-4.25" />
      </>
    ),
  }

  return (
    <span className="feature-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        {paths[name]}
      </svg>
    </span>
  )
}

function Header({ onNavigate }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <BrandMark />
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#features">Platform</a>
          <a href="#how-it-works">How it works</a>
          <a className="nav-about" href="#about">About</a>
          <a
            className="nav-auth-link"
            href="/login"
            onClick={(event) => {
              event.preventDefault()
              onNavigate('/login')
            }}
          >
            Sign in
          </a>
        </nav>
        <a className="header-link" href="#how-it-works">
          Explore the concept <ArrowIcon diagonal />
        </a>
      </div>
    </header>
  )
}

function ProductPreview() {
  return (
    <div className="preview-wrap" aria-label="Illustrative product preview">
      <div className="preview-glow" />
      <div className="preview-window">
        <div className="preview-sidebar">
          <div className="preview-brand">
            <span className="mini-mark">L</span>
            <span>LegalDoc</span>
          </div>
          <div className="sidebar-label">WORKSPACE</div>
          <div className="sidebar-item sidebar-item-active">
            <span className="sidebar-square" />
            Overview
          </div>
          <div className="sidebar-item">
            <span className="sidebar-square" />
            My matters
          </div>
          <div className="sidebar-item">
            <span className="sidebar-square" />
            Documents
          </div>
          <div className="sidebar-profile">
            <span className="profile-avatar">JD</span>
            <span>
              <strong>Jordan Davis</strong>
              <small>Legal team</small>
            </span>
            <span className="profile-dots">···</span>
          </div>
        </div>

        <div className="preview-main">
          <div className="preview-topbar">
            <span>Workspace / Overview</span>
            <span className="preview-date">MONDAY, OCTOBER 21</span>
          </div>
          <div className="preview-content">
            <div className="preview-heading">
              <div>
                <span className="preview-eyebrow">YOUR WORKSPACE</span>
                <h2>A little more clarity.</h2>
                <p>A considered view of the work ahead.</p>
              </div>
              <span className="preview-avatar">JD</span>
            </div>

            <div className="preview-stats">
              <div className="stat-card">
                <span>MATTERS</span>
                <strong>08</strong>
                <small>Across your workspace</small>
              </div>
              <div className="stat-card">
                <span>DOCUMENTS</span>
                <strong>24</strong>
                <small>Organized by matter</small>
              </div>
              <div className="stat-card stat-card-highlight">
                <span>IN REVIEW</span>
                <strong>03</strong>
                <small>Ready when you are</small>
              </div>
            </div>

            <div className="matter-card">
              <div className="matter-card-heading">
                <span>RECENT MATTERS</span>
                <span className="view-all">View all <ArrowIcon /></span>
              </div>
              <div className="matter-row">
                <span className="matter-icon">01</span>
                <span className="matter-name">
                  <strong>Northstar acquisition</strong>
                  <small>Corporate · Updated recently</small>
                </span>
                <span className="matter-status">In progress</span>
              </div>
              <div className="matter-row">
                <span className="matter-icon matter-icon-sand">02</span>
                <span className="matter-name">
                  <strong>Orchard Street lease</strong>
                  <small>Real estate · Updated this week</small>
                </span>
                <span className="matter-status matter-status-neutral">In review</span>
              </div>
              <div className="matter-row matter-row-last">
                <span className="matter-icon matter-icon-sage">03</span>
                <span className="matter-name">
                  <strong>Meridian services agreement</strong>
                  <small>Commercial · Updated last week</small>
                </span>
                <span className="matter-status matter-status-neutral">Draft</span>
              </div>
            </div>
            <p className="preview-disclaimer">
              Illustrative preview only · No document processing is connected
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function FeatureCard({ feature }) {
  return (
    <article className="feature-card">
      <div className="feature-card-top">
        <FeatureIcon name={feature.icon} />
        <span className="feature-number">{feature.number}</span>
      </div>
      <h3>{feature.title}</h3>
      <p>{feature.description}</p>
      <span className="feature-rule" />
    </article>
  )
}

function StepCard({ step }) {
  return (
    <article className="step-card">
      <span className="step-number">{step.number}</span>
      <span className="step-line" />
      <h3>{step.title}</h3>
      <p>{step.description}</p>
    </article>
  )
}

function App() {
  const [pathname, setPathname] = useState(window.location.pathname)

  useEffect(() => {
    const updatePathname = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', updatePathname)
    return () => window.removeEventListener('popstate', updatePathname)
  }, [])

  const navigate = (path) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path)
    }
    setPathname(path)
    window.scrollTo(0, 0)
  }

  const authPage = {
    '/login': 'login',
    '/register': 'register',
    '/forgot-password': 'forgot-password',
  }[pathname]

  const dashboardView = {
    '/dashboard': 'overview',
    '/dashboard/documents': 'documents',
    '/dashboard/assistant': 'assistant',
    '/dashboard/settings': 'settings',
  }[pathname]

  if (authPage) {
    return <AuthPages page={authPage} onNavigate={navigate} />
  }

  if (dashboardView) {
    return <Dashboard view={dashboardView} onNavigate={navigate} />
  }

  return (
    <div id="top" className="site-shell">
      <Header onNavigate={navigate} />
      <main>
        <section className="hero-section" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-line" />
              A more considered legal workspace
            </span>
            <h1 id="hero-title">
              Legal work,
              <br />
              <em>with more clarity.</em>
            </h1>
            <p className="hero-description">
              A thoughtfully designed home for legal documents, matters, and
              the details that move your work forward.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#features">
                Discover the platform <ArrowIcon />
              </a>
              <a className="text-link" href="#how-it-works">
                See how it works
              </a>
              <a
                className="text-link"
                href="/register"
                onClick={(event) => {
                  event.preventDefault()
                  navigate('/register')
                }}
              >
                Create an account
              </a>
            </div>
            <div className="hero-note">
              <span className="note-mark">✳</span>
              Made for careful work and clearer days.
            </div>
          </div>
          <ProductPreview />
          <div className="hero-bottom">
            <span>DESIGNED FOR THE DETAILS</span>
            <span className="hero-bottom-line" />
            <span>01 — 03</span>
          </div>
        </section>

        <section id="features" className="features-section">
          <div className="section-intro">
            <span className="eyebrow">
              <span className="eyebrow-line" />
              A better foundation
            </span>
            <h2>
              Thoughtful by design.
              <br />
              <em>Focused on your work.</em>
            </h2>
            <p>
              Legal work asks for focus. The space around it should make room
              for just that.
            </p>
          </div>
          <div className="feature-grid">
            {features.map((feature) => (
              <FeatureCard key={feature.number} feature={feature} />
            ))}
          </div>
        </section>

        <section
          id="how-it-works"
          className="process-section"
          aria-labelledby="process-title"
        >
          <div className="process-heading">
            <span className="eyebrow eyebrow-light">
              <span className="eyebrow-line" />
              The approach
            </span>
            <h2 id="process-title">
              Less searching.
              <br />
              <em>More seeing the whole picture.</em>
            </h2>
            <p>
              A simple, considered flow for bringing legal work into focus.
              This page presents the product vision; document processing is
              not yet available.
            </p>
          </div>
          <div className="steps-grid">
            {steps.map((step) => (
              <StepCard key={step.number} step={step} />
            ))}
          </div>
          <div className="process-footer">
            <span className="process-seal" aria-hidden="true">
              <svg viewBox="0 0 40 40" fill="none">
                <path d="M20 5v30M5 20h30M9.4 9.4l21.2 21.2m0-21.2L9.4 30.6" />
                <circle cx="20" cy="20" r="5" />
              </svg>
            </span>
            <p>Clearer thinking starts with a little more space.</p>
            <a href="#top" aria-label="Back to top">
              Back to top <ArrowIcon diagonal />
            </a>
          </div>
        </section>
      </main>
      <footer id="about" className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <BrandMark />
            <p>
              A more considered workspace
              <br />
              for legal work.
            </p>
          </div>
          <div className="footer-links">
            <span>EXPLORE</span>
            <a href="#features">Platform</a>
            <a href="#how-it-works">How it works</a>
          </div>
          <div className="footer-links">
            <span>THE PRODUCT</span>
            <p>Thoughtful tools for the details that matter.</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 LegalDoc AI</span>
          <span>Designed for clarity.</span>
        </div>
      </footer>
    </div>
  )
}

export default App
