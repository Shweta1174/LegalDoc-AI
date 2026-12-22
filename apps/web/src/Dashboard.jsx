import { useRef, useState } from 'react'
import './Dashboard.css'

const navigationItems = [
  { id: 'overview', label: 'Overview', path: '/dashboard', icon: 'overview' },
  {
    id: 'documents',
    label: 'My Documents',
    path: '/dashboard/documents',
    icon: 'documents',
  },
  {
    id: 'assistant',
    label: 'AI Assistant',
    path: '/dashboard/assistant',
    icon: 'assistant',
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/dashboard/settings',
    icon: 'settings',
  },
]

const viewTitles = {
  overview: 'Overview',
  documents: 'My Documents',
  assistant: 'AI Assistant',
  settings: 'Settings',
}

const summaryCards = [
  {
    label: 'Documents',
    value: '08',
    detail: 'Across your workspace',
    icon: 'documents',
  },
  {
    label: 'Questions asked',
    value: '126',
    detail: 'In this workspace',
    icon: 'assistant',
  },
  {
    label: 'Recent activity',
    value: '04',
    detail: 'Updates this week',
    icon: 'activity',
  },
]

const sampleDocuments = [
  {
    title: 'Northstar acquisition',
    fileName: 'Acquisition agreement.pdf',
    category: 'Corporate',
    updated: 'Today',
    size: '2.4 MB',
    tone: 'sage',
  },
  {
    title: 'Orchard Street lease',
    fileName: 'Commercial lease.pdf',
    category: 'Real estate',
    updated: 'Yesterday',
    size: '1.8 MB',
    tone: 'sand',
  },
  {
    title: 'Meridian services agreement',
    fileName: 'Services agreement.pdf',
    category: 'Commercial',
    updated: '3 days ago',
    size: '3.2 MB',
    tone: 'blue',
  },
]

const sampleActivity = [
  {
    title: 'Northstar acquisition',
    action: 'Document added to workspace',
    time: 'Today, 10:42 AM',
    tone: 'gold',
  },
  {
    title: 'Orchard Street lease',
    action: 'Last reviewed',
    time: 'Yesterday, 3:18 PM',
    tone: 'sage',
  },
  {
    title: 'Meridian services agreement',
    action: 'Workspace updated',
    time: 'Monday, 11:06 AM',
    tone: 'blue',
  },
]

const maxPdfSize = 20 * 1024 * 1024

function DashboardIcon({ name }) {
  const paths = {
    overview: (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
      </>
    ),
    documents: (
      <>
        <path d="M6 3.5h8l4 4v13H6v-17Z" />
        <path d="M14 3.5v4h4M9 12h6M9 15.5h6" />
      </>
    ),
    assistant: (
      <>
        <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.5 1.5m9 9L18 18m0-12-1.5 1.5m-9 9L6 18" />
        <circle cx="12" cy="12" r="4.25" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.2.9-1.2 2.1-1.4-.5a7.8 7.8 0 0 1-1.6.9l-.2 1.5h-2.5l-.2-1.5a7.8 7.8 0 0 1-1.6-.9l-1.4.5-1.2-2.1 1.2-.9a7.7 7.7 0 0 1 0-1.8l-1.2-.9 1.2-2.1 1.4.5a7.8 7.8 0 0 1 1.6-.9l.2-1.5h2.5l.2 1.5a7.8 7.8 0 0 1 1.6.9l1.4-.5 1.2 2.1-1.2.9a7.7 7.7 0 0 1 0 1.7Z" />
      </>
    ),
    activity: (
      <>
        <path d="M3.5 12h4l2.2-5 4.1 10 2.3-5h4.4" />
        <circle cx="12" cy="12" r="9" />
      </>
    ),
    upload: (
      <>
        <path d="M12 15V4m-4 4 4-4 4 4" />
        <path d="M5 14.5v5h14v-5" />
      </>
    ),
    sparkle: (
      <>
        <path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" />
        <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
      </>
    ),
    check: <path d="m5 12 4.5 4.5L19 7" />,
  }

  return (
    <svg
      className="dashboard-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function DashboardBrand({ onNavigate }) {
  return (
    <a
      className="dashboard-brand"
      href="/"
      onClick={(event) => {
        event.preventDefault()
        onNavigate('/')
      }}
      aria-label="LegalDoc AI home"
    >
      <span className="dashboard-brand-mark">
        <DashboardIcon name="documents" />
      </span>
      <span>
        LegalDoc<span className="dashboard-brand-accent"> AI</span>
      </span>
    </a>
  )
}

function DashboardSidebar({ view, onNavigate }) {
  return (
    <aside className="dashboard-sidebar">
      <DashboardBrand onNavigate={onNavigate} />
      <span className="dashboard-nav-label">WORKSPACE</span>
      <nav className="dashboard-nav" aria-label="Dashboard navigation">
        {navigationItems.map((item) => (
          <a
            className={
              view === item.id
                ? 'dashboard-nav-item is-active'
                : 'dashboard-nav-item'
            }
            href={item.path}
            key={item.id}
            aria-current={view === item.id ? 'page' : undefined}
            onClick={(event) => {
              event.preventDefault()
              onNavigate(item.path)
            }}
          >
            <DashboardIcon name={item.icon} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>
      <div className="dashboard-sidebar-profile">
        <span className="dashboard-profile-avatar">JD</span>
        <span className="dashboard-profile-copy">
          <strong>Jordan Davis</strong>
          <small>Legal team</small>
        </span>
        <span className="dashboard-profile-menu" aria-hidden="true">
          ···
        </span>
      </div>
    </aside>
  )
}

function DashboardTopbar({ view }) {
  return (
    <header className="dashboard-topbar">
      <p className="dashboard-breadcrumb">
        Workspace <span>/</span> {viewTitles[view]}
      </p>
      <div className="dashboard-topbar-user">
        <span className="dashboard-topbar-avatar">JD</span>
        <span>Jordan Davis</span>
      </div>
    </header>
  )
}

function DashboardPageHeading({ eyebrow, title, description, children }) {
  return (
    <div className="dashboard-page-heading">
      <div>
        {eyebrow && <span className="dashboard-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  )
}

function SummaryCard({ card }) {
  return (
    <article className="dashboard-summary-card">
      <span className="dashboard-summary-icon">
        <DashboardIcon name={card.icon} />
      </span>
      <div className="dashboard-summary-copy">
        <span>{card.label}</span>
        <strong>{card.value}</strong>
        <small>{card.detail}</small>
      </div>
    </article>
  )
}

function RecentDocuments({ documents, emptyState = false }) {
  if (emptyState || documents.length === 0) {
    return (
      <div className="dashboard-empty-state">
        <span className="dashboard-empty-icon">
          <DashboardIcon name="documents" />
        </span>
        <h3>No documents yet</h3>
        <p>
          Your uploaded documents will appear here when document storage is
          connected.
        </p>
      </div>
    )
  }

  return (
    <div className="dashboard-document-list">
      {documents.map((document) => (
        <article className="dashboard-document-row" key={document.title}>
          <span className={`dashboard-file-icon file-${document.tone}`}>
            <DashboardIcon name="documents" />
          </span>
          <span className="dashboard-document-copy">
            <strong>{document.title}</strong>
            <small>
              {document.fileName} <span>·</span> {document.size}
            </small>
          </span>
          <span className="dashboard-document-category">
            {document.category}
          </span>
          <span className="dashboard-document-updated">
            {document.updated}
          </span>
        </article>
      ))}
    </div>
  )
}

function RecentActivity() {
  return (
    <div className="dashboard-activity-list">
      {sampleActivity.map((activity) => (
        <article className="dashboard-activity-row" key={activity.title}>
          <span
            className={`dashboard-activity-marker marker-${activity.tone}`}
          />
          <div className="dashboard-activity-copy">
            <strong>{activity.title}</strong>
            <span>{activity.action}</span>
            <small>{activity.time}</small>
          </div>
        </article>
      ))}
    </div>
  )
}

function UploadPanel({ onFileSelect, selectedFile, error }) {
  const inputRef = useRef(null)

  function chooseFile() {
    inputRef.current?.click()
  }

  function handleDrop(event) {
    event.preventDefault()
    onFileSelect(event.dataTransfer.files[0])
  }

  function handleInputChange(event) {
    onFileSelect(event.target.files[0])
    event.target.value = ''
  }

  return (
    <section
      className="dashboard-upload-panel"
      aria-labelledby="upload-title"
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        className="dashboard-file-input"
        id="dashboard-pdf-upload"
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleInputChange}
        aria-describedby="upload-guidance"
      />
      <span className="dashboard-upload-icon">
        <DashboardIcon name="upload" />
      </span>
      <div className="dashboard-upload-copy">
        <h2 id="upload-title">Add a document</h2>
        <p id="upload-guidance">
          Choose a PDF or drag it here. Files can be up to 20 MB.
        </p>
        <p className="dashboard-upload-disclaimer">
          Files stay in this preview; upload and document processing are not
          connected.
        </p>
        {error && (
          <p className="dashboard-upload-feedback is-error" role="alert">
            {error}
          </p>
        )}
        {selectedFile && !error && (
          <p className="dashboard-upload-feedback" role="status">
            <DashboardIcon name="check" />
            {selectedFile.name} selected ({formatFileSize(selectedFile.size)}).
            It has not been uploaded.
          </p>
        )}
      </div>
      <button
        className="dashboard-upload-button"
        type="button"
        onClick={chooseFile}
      >
        Choose PDF
      </button>
    </section>
  )
}

function formatFileSize(size) {
  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} KB`
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function OverviewView({ onNavigate }) {
  return (
    <div className="dashboard-content">
      <DashboardPageHeading
        eyebrow="YOUR WORKSPACE"
        title="A little more clarity."
        description="A considered view of the work ahead."
      >
        <span className="dashboard-demo-badge">Sample workspace</span>
      </DashboardPageHeading>

      <section
        className="dashboard-summary-grid"
        aria-label="Workspace summary"
      >
        {summaryCards.map((card) => (
          <SummaryCard card={card} key={card.label} />
        ))}
      </section>

      <div className="dashboard-overview-grid">
        <section
          className="dashboard-panel dashboard-documents-panel"
          aria-labelledby="recent-documents-title"
        >
          <div className="dashboard-panel-heading">
            <div>
              <span className="dashboard-section-label">YOUR LIBRARY</span>
              <h2 id="recent-documents-title">Recent documents</h2>
            </div>
            <a
              href="/dashboard/documents"
              onClick={(event) => {
                event.preventDefault()
                onNavigate('/dashboard/documents')
              }}
            >
              View all <span aria-hidden="true">→</span>
            </a>
          </div>
          <RecentDocuments documents={sampleDocuments} />
          <p className="dashboard-sample-note">
            Sample documents shown for preview only.
          </p>
        </section>

        <section
          className="dashboard-panel dashboard-activity-panel"
          aria-labelledby="recent-activity-title"
        >
          <div className="dashboard-panel-heading">
            <div>
              <span className="dashboard-section-label">THE LATEST</span>
              <h2 id="recent-activity-title">Recent activity</h2>
            </div>
          </div>
          <RecentActivity />
        </section>
      </div>
    </div>
  )
}

function DocumentsView({ onFileSelect, selectedFile, uploadError }) {
  return (
    <div className="dashboard-content">
      <DashboardPageHeading
        eyebrow="YOUR LIBRARY"
        title="My documents"
        description="A focused home for the documents that matter."
      />
      <UploadPanel
        onFileSelect={onFileSelect}
        selectedFile={selectedFile}
        error={uploadError}
      />
      <section
        className="dashboard-panel dashboard-library-panel"
        aria-labelledby="my-documents-title"
      >
        <div className="dashboard-panel-heading">
          <div>
            <span className="dashboard-section-label">DOCUMENT LIBRARY</span>
            <h2 id="my-documents-title">Your documents</h2>
          </div>
        </div>
        <RecentDocuments documents={[]} emptyState />
      </section>
    </div>
  )
}

function AssistantView() {
  return (
    <div className="dashboard-content">
      <DashboardPageHeading
        eyebrow="THOUGHTFUL TOOLS"
        title="AI Assistant"
        description="A considered space for questions about your legal documents."
      />
      <section className="dashboard-placeholder-panel">
        <span className="dashboard-placeholder-icon">
          <DashboardIcon name="sparkle" />
        </span>
        <span className="dashboard-section-label">COMING LATER</span>
        <h2>Your assistant is not connected yet.</h2>
        <p>
          AI features will be available when document processing and the
          assistant service are connected.
        </p>
      </section>
    </div>
  )
}

function SettingsView() {
  return (
    <div className="dashboard-content">
      <DashboardPageHeading
        eyebrow="YOUR PREFERENCES"
        title="Settings"
        description="Workspace details and preferences."
      />
      <section className="dashboard-panel dashboard-settings-panel">
        <span className="dashboard-section-label">PROFILE</span>
        <div className="dashboard-settings-profile">
          <span className="dashboard-profile-avatar">JD</span>
          <span>
            <strong>Jordan Davis</strong>
            <small>jordan.davis@example.com</small>
          </span>
        </div>
        <p>
          Profile settings are part of this visual preview and are not
          connected to an account service.
        </p>
      </section>
    </div>
  )
}

function Dashboard({ view, onNavigate }) {
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadError, setUploadError] = useState('')

  function handleFileSelect(file) {
    if (!file) return

    const hasPdfExtension = /\.pdf$/i.test(file.name)
    if (
      !hasPdfExtension ||
      (file.type && file.type !== 'application/pdf')
    ) {
      setSelectedFile(null)
      setUploadError('Choose a PDF file to continue.')
      return
    }

    if (file.size > maxPdfSize) {
      setSelectedFile(null)
      setUploadError('The PDF must be 20 MB or smaller.')
      return
    }

    setUploadError('')
    setSelectedFile(file)
  }

  return (
    <div className="dashboard-app">
      <DashboardSidebar view={view} onNavigate={onNavigate} />
      <div className="dashboard-workspace">
        <DashboardTopbar view={view} />
        {view === 'overview' && <OverviewView onNavigate={onNavigate} />}
        {view === 'documents' && (
          <DocumentsView
            onFileSelect={handleFileSelect}
            selectedFile={selectedFile}
            uploadError={uploadError}
          />
        )}
        {view === 'assistant' && <AssistantView />}
        {view === 'settings' && <SettingsView />}
      </div>
    </div>
  )
}

export default Dashboard
