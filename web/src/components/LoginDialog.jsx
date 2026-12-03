import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccountError, createGuestAccount, openAccount } from '../account/account.js'
import { loadWordlist } from '../account/words.js'
import Dialog from './Dialog.jsx'
import './LoginDialog.css'

// Errors about what was typed, as opposed to the server or the connection.
const WORD_ERRORS = new Set(['format', 'unknownWord', 'wrongWords'])

// Log in: continue as a guest (a new account with six words), or open an
// existing account by typing its six words. onLoggedIn(record) gets the account.
export default function LoginDialog({ open, onClose, onLoggedIn }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(null) // 'creating' | 'opening' | null
  const [error, setError] = useState(null) // { key, params } | null
  const [typed, setTyped] = useState('')
  const inputId = useId()

  // Fetch the word list while the person reads the dialog.
  useEffect(() => {
    if (open) loadWordlist().catch(() => {})
  }, [open])

  const run = async (kind, action) => {
    if (busy) return
    setBusy(kind)
    setError(null)
    try {
      const record = await action()
      setTyped('')
      onLoggedIn(record)
    } catch (caught) {
      if (!(caught instanceof AccountError)) console.error(caught)
      setError(caught instanceof AccountError ? { key: caught.key, params: caught.params } : { key: 'failed' })
    } finally {
      setBusy(null)
    }
  }

  const close = () => {
    setError(null)
    setTyped('')
    onClose()
  }

  const status = busy ? t(`login.${busy}`) : error ? t(`login.errors.${error.key}`, error.params) : ''

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('login.title')}
      closeLabel={t('login.close')}
      className="login"
      control="login"
    >
      <button
        type="button"
        className="nl-button nl-button--primary login__wide"
        disabled={Boolean(busy)}
        onClick={() => run('creating', createGuestAccount)}
      >
        {t('login.guest')}
      </button>
      <p className="login__hint">{t('login.guestHint')}</p>

      <p className="login__or">{t('login.or')}</p>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          run('opening', () => openAccount(typed))
        }}
      >
        <label htmlFor={inputId} className="login__label">
          {t('login.wordsLabel')}
        </label>
        <input
          id={inputId}
          className="login__input"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={t('login.wordsPlaceholder')}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-invalid={WORD_ERRORS.has(error?.key) || undefined}
        />
        <button type="submit" className="nl-button login__wide login__open" disabled={Boolean(busy)}>
          {t('login.open')}
        </button>
      </form>

      <p className="login__status" role="status" data-kind={error && !busy ? 'error' : undefined}>
        {status}
      </p>
    </Dialog>
  )
}
