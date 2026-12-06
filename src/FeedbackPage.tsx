import { useEffect, useState, type FormEvent } from 'react';
import { isSupabaseConfigured, supabase } from './lib/supabase';

type FeedbackState = 'idle' | 'submitting' | 'success' | 'error' | 'unconfigured';

export default function FeedbackPage() {
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<FeedbackState>('idle');

  useEffect(() => {
    document.title = 'Feedback | CreatorGear';
    let description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!description) {
      description = document.createElement('meta');
      description.name = 'description';
      document.head.append(description);
    }
    description.content = 'Send feedback to help improve CreatorGear.';
    document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.remove();
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (website) {
      setMessage('');
      setState('success');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setState('unconfigured');
      return;
    }

    setState('submitting');
    try {
      const { error } = await supabase.from('creatorgear_public_feedback').insert({
        message: message.trim(),
        page_path: window.location.pathname,
      });
      if (error) {
        setState('error');
        return;
      }
    } catch {
      setState('error');
      return;
    }
    setMessage('');
    setState('success');
  };

  const statusText = {
    idle: '',
    submitting: 'Sending feedback…',
    success: 'Thanks for helping improve CreatorGear.',
    error: 'Feedback could not be sent. The feedback service may still need setup; please try again later.',
    unconfigured: 'Feedback is unavailable until the database connection is configured.',
  }[state];

  return (
    <main id="main-content" className="content">
      <div className="page-head">
        <p className="eyebrow">HELP US IMPROVE</p>
        <h1>Send feedback</h1>
        <p className="page-subtitle">
          Tell us what was useful, what was missing, or what we should fix. We store your message and the page you were viewing; no email address is collected.
        </p>
      </div>

      <section className="feedback-card" aria-label="Feedback form">
        <form className="feedback-form" onSubmit={submit}>
          <label htmlFor="feedback-message">Your feedback</label>
          <textarea
            id="feedback-message"
            name="message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            minLength={10}
            maxLength={2000}
            required
            rows={7}
            placeholder="Share a suggestion or report a problem…"
          />
          <div className="feedback-meta-row">
            <span>10–2,000 characters. Please don’t include passwords or private information.</span>
            <span>{message.length} / 2,000</span>
          </div>
          <label className="feedback-honeypot" aria-hidden="true">
            Leave this field empty
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </label>
          <button className="button" type="submit" disabled={state === 'submitting'}>
            {state === 'submitting' ? 'Sending…' : 'Send feedback'}
          </button>
          {statusText && (
            <p
              className={state === 'error' || state === 'unconfigured' ? 'notice' : 'feedback-status'}
              role={state === 'error' || state === 'unconfigured' ? 'alert' : 'status'}
              aria-live="polite"
            >
              {statusText}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}
