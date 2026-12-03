import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { forgetAccount, leaveAccount, useAccount } from '../../account/account.js'
import { useDenoise } from '../../denoise/context.js'
import { useGo } from '../../router.js'
import './AccountTab.css'

// General > Account: the guest account's six words (shown straight away for a
// new account), Copy, and Log out.
export default function AccountTab() {
  const { t } = useTranslation()
  const account = useAccount()
  const go = useGo()
  const { refresh } = useDenoise()
  const [showWords, setShowWords] = useState(() => Boolean(account?.fresh))
  const [copied, setCopied] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [leaving, setLeaving] = useState(false)

  // The page changed in place: re-sample it, so the next dissolve matches.
  useEffect(() => {
    refresh()
  }, [showWords, copied, confirming, leaving, refresh])

  useEffect(() => {
    if (!copied) return undefined
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  if (!account) return null

  const copyWords = async () => {
    try {
      await navigator.clipboard.writeText(account.words)
      setCopied(true)
    } catch {
      setShowWords(true) // no clipboard access: show them to copy by hand
    }
  }

  const logOut = async () => {
    setLeaving(true)
    await leaveAccount()
    go('/', forgetAccount)
  }

  return (
    <>
      <h1 className="dashboard__title">{t('dashboard.general.account')}</h1>
      <section className="account" data-control="account" aria-labelledby="account-heading">
        <h2 id="account-heading" className="account__heading">
          {t('account.heading')}
        </h2>
        {account.fresh && <p className="account__notice">{t('account.saveNow')}</p>}

        <h3 className="account__label">{t('account.words')}</h3>
        {/* One line, spaced exactly as it's typed under Log in. */}
        {showWords && <p className="account__words">{account.words}</p>}
        <div className="account__actions">
          <button type="button" className="nl-button" onClick={() => setShowWords((shown) => !shown)}>
            {showWords ? t('account.hide') : t('account.show')}
          </button>
          <button type="button" className="nl-button" onClick={copyWords}>
            {copied ? t('account.copied') : t('account.copy')}
          </button>
        </div>
        <p className="account__hint">{t('account.hint')}</p>

        {confirming ? (
          <div className="account__confirm">
            <p className="account__warning" role="alert">
              {t('account.logOutWarning')}
            </p>
            <div className="account__actions">
              <button type="button" className="nl-button nl-button--primary" disabled={leaving} onClick={logOut}>
                {leaving ? t('account.loggingOut') : t('account.logOutConfirm')}
              </button>
              <button type="button" className="nl-button" disabled={leaving} onClick={() => setConfirming(false)}>
                {t('account.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="nl-button" onClick={() => setConfirming(true)}>
            {t('account.logOut')}
          </button>
        )}
      </section>
    </>
  )
}
