import { useState } from 'react'
import './AuthPages.css'

function AuthBrand({ onNavigate }) {
  return (
    <a
      className="auth-brand"
      href="/"
      onClick={(event) => {
        event.preventDefault()
        onNavigate('/')
      }}
      aria-label="LegalDoc AI home"
    >
      <span className="auth-brand-mark" aria-hidden="true">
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
      <span className="auth-brand-name">
        LegalDoc<span> AI</span>
      </span>
    </a>
  )
}

function AuthLink({ to, onNavigate, children, className }) {
  return (
    <a
      className={className}
      href={to}
      onClick={(event) => {
        event.preventDefault()
        onNavigate(to)
      }}
    >
      {children}
    </a>
  )
}

function AuthField({
  id,
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  autoComplete,
  inputMode,
  labelExtra,
}) {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const isPassword = type === 'password'
  const inputType = isPassword && passwordVisible ? 'text' : type

  return (
    <div className="auth-field">
      {labelExtra ? (
        <div className="auth-label-row">
          <label htmlFor={id}>{label}</label>
          {labelExtra}
        </div>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}
      <div className={isPassword ? 'auth-input-wrap' : undefined}>
        <input
          id={id}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          inputMode={inputMode}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {isPassword && (
          <button
            className="password-toggle"
            type="button"
            onClick={() => setPasswordVisible((visible) => !visible)}
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            aria-pressed={passwordVisible}
          >
            {passwordVisible ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

function AuthLayout({
  page,
  title,
  description,
  eyebrow,
  children,
  onNavigate,
}) {
  return (
    <main className="auth-shell">
      <aside className="auth-aside">
        <AuthBrand onNavigate={onNavigate} />
        <div className="auth-aside-copy">
          <span className="auth-eyebrow">{eyebrow}</span>
          <h1>A more considered space for legal work.</h1>
          <p>
            Keep the details that matter in view, with a workspace designed
            for clarity.
          </p>
        </div>
        <p className="auth-aside-note">
          Thoughtful tools for the details that matter.
        </p>
      </aside>

      <section className="auth-main" aria-labelledby="auth-title">
        <div className="auth-card">
          <span className="auth-card-eyebrow">{page}</span>
          <h2 id="auth-title">{title}</h2>
          <p className="auth-description">{description}</p>
          {children}
          <AuthLink
            className="auth-home-link"
            to="/"
            onNavigate={onNavigate}
          >
            <span aria-hidden="true">←</span> Back to LegalDoc AI
          </AuthLink>
        </div>
      </section>
    </main>
  )
}

function validateEmail(email) {
  if (!email.trim()) return 'Enter your email address.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Enter a valid email address.'
  }
  return ''
}

function LoginForm({ onNavigate }) {
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('')

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    setStatus('')
  }

  function submitForm(event) {
    event.preventDefault()
    const nextErrors = {
      email: validateEmail(form.email),
      password: form.password ? '' : 'Enter your password.',
    }
    setErrors(nextErrors)

    if (!nextErrors.email && !nextErrors.password) {
      setStatus('Sign-in is not connected yet. Your details were not sent.')
    }
  }

  return (
    <AuthLayout
      page="Welcome back"
      title="Sign in to your workspace"
      description="Enter your details to continue to LegalDoc AI."
      eyebrow="Your work, in focus"
      onNavigate={onNavigate}
    >
      <form className="auth-form" onSubmit={submitForm} noValidate>
        <AuthField
          id="login-email"
          label="Email address"
          name="email"
          type="email"
          value={form.email}
          onChange={updateField}
          error={errors.email}
          autoComplete="email"
          inputMode="email"
        />
        <AuthField
          id="login-password"
          label="Password"
          labelExtra={
            <AuthLink
              className="auth-inline-link"
              to="/forgot-password"
              onNavigate={onNavigate}
            >
              Forgot password?
            </AuthLink>
          }
          name="password"
          type="password"
          value={form.password}
          onChange={updateField}
          error={errors.password}
          autoComplete="current-password"
        />
        <button className="auth-submit" type="submit">
          Sign in
        </button>
        <p className="auth-status" role="status" aria-live="polite">
          {status}
        </p>
      </form>
      <p className="auth-switch">
        New to LegalDoc AI?{' '}
        <AuthLink to="/register" onNavigate={onNavigate}>
          Create an account
        </AuthLink>
      </p>
    </AuthLayout>
  )
}

function getPasswordStrength(password) {
  const checks = [
    password.length >= 8,
    /[A-Za-z]/.test(password),
    /\d/.test(password),
  ]
  const level = checks.filter(Boolean).length
  const label = ['Not entered', 'Weak', 'Fair', 'Strong'][level]
  return { level, label }
}

function RegisterForm({ onNavigate }) {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('')
  const strength = getPasswordStrength(form.password)

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => {
      const nextErrors = { ...current, [name]: '' }
      if (name === 'password' || name === 'confirmPassword') {
        const password =
          name === 'password' ? value : form.password
        const confirmPassword =
          name === 'confirmPassword' ? value : form.confirmPassword
        nextErrors.confirmPassword =
          confirmPassword && password !== confirmPassword
            ? 'Passwords do not match.'
            : ''
      }
      return nextErrors
    })
    setStatus('')
  }

  function submitForm(event) {
    event.preventDefault()
    const nextErrors = {
      fullName: form.fullName.trim() ? '' : 'Enter your full name.',
      email: validateEmail(form.email),
      password: form.password
        ? form.password.length >= 8
          ? ''
          : 'Use at least 8 characters for your password.'
        : 'Enter a password.',
      confirmPassword: form.confirmPassword
        ? form.password === form.confirmPassword
          ? ''
          : 'Passwords do not match.'
        : 'Confirm your password.',
    }
    setErrors(nextErrors)

    if (!Object.values(nextErrors).some(Boolean)) {
      setStatus(
        'Account creation is not connected yet. Your details were not sent.',
      )
    }
  }

  return (
    <AuthLayout
      page="Create your account"
      title="A clearer way to work."
      description="Set up your LegalDoc AI workspace in a few steps."
      eyebrow="A thoughtful start"
      onNavigate={onNavigate}
    >
      <form className="auth-form" onSubmit={submitForm} noValidate>
        <AuthField
          id="register-full-name"
          label="Full name"
          name="fullName"
          value={form.fullName}
          onChange={updateField}
          error={errors.fullName}
          autoComplete="name"
        />
        <AuthField
          id="register-email"
          label="Email address"
          name="email"
          type="email"
          value={form.email}
          onChange={updateField}
          error={errors.email}
          autoComplete="email"
          inputMode="email"
        />
        <div className="auth-field">
          <AuthField
            id="register-password"
            label="Password"
            name="password"
            type="password"
            value={form.password}
            onChange={updateField}
            error={errors.password}
            autoComplete="new-password"
          />
          <div className={`password-strength strength-${strength.level}`}>
            <div className="strength-meter" aria-hidden="true">
              {[1, 2, 3].map((step) => (
                <span
                  className={step <= strength.level ? 'is-active' : ''}
                  key={step}
                />
              ))}
            </div>
            <span>Password strength: {strength.label}</span>
          </div>
          <p className="password-hint">
            Use 8 or more characters, including a letter and a number.
          </p>
        </div>
        <AuthField
          id="register-confirm-password"
          label="Confirm password"
          name="confirmPassword"
          type="password"
          value={form.confirmPassword}
          onChange={updateField}
          error={errors.confirmPassword}
          autoComplete="new-password"
        />
        <button className="auth-submit" type="submit">
          Create account
        </button>
        <p className="auth-status" role="status" aria-live="polite">
          {status}
        </p>
      </form>
      <p className="auth-switch">
        Already have an account?{' '}
        <AuthLink to="/login" onNavigate={onNavigate}>
          Sign in
        </AuthLink>
      </p>
    </AuthLayout>
  )
}

function ForgotPasswordForm({ onNavigate }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  function submitForm(event) {
    event.preventDefault()
    const nextError = validateEmail(email)
    setError(nextError)
    setStatus(
      nextError
        ? ''
        : 'Password reset is not connected yet. No email was sent.',
    )
  }

  return (
    <AuthLayout
      page="Account recovery"
      title="Forgot your password?"
      description="Enter the email address associated with your account."
      eyebrow="A way back in"
      onNavigate={onNavigate}
    >
      <form className="auth-form" onSubmit={submitForm} noValidate>
        <AuthField
          id="forgot-email"
          label="Email address"
          name="email"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            setError('')
            setStatus('')
          }}
          error={error}
          autoComplete="email"
          inputMode="email"
        />
        <button className="auth-submit" type="submit">
          Send reset instructions
        </button>
        <p className="auth-status" role="status" aria-live="polite">
          {status}
        </p>
      </form>
      <p className="auth-switch">
        Remembered your password?{' '}
        <AuthLink to="/login" onNavigate={onNavigate}>
          Back to sign in
        </AuthLink>
      </p>
    </AuthLayout>
  )
}

function AuthPages({ page, onNavigate }) {
  if (page === 'register') {
    return <RegisterForm onNavigate={onNavigate} />
  }
  if (page === 'forgot-password') {
    return <ForgotPasswordForm onNavigate={onNavigate} />
  }
  return <LoginForm onNavigate={onNavigate} />
}

export default AuthPages
