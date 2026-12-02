import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../lib/api.ts';
import { useSession } from '../lib/session.tsx';
import { Button, ConfirmSheet, Field, Input, Notice, Pill, Select } from '../components/ui.tsx';
import { IconLogout } from '../components/icons.tsx';

export function Settings() {
  const { user, setUser } = useSession();
  const navigate = useNavigate();

  const logout = async () => {
    await api.post('/api/auth/logout');
    setUser(null);
    navigate('/login');
  };

  return (
    <div className="page-stack">
      <header className="page-head">
        <div>
          <h1>Settings</h1>
        </div>
      </header>

      <section className="panel" aria-labelledby="account-h">
        <div className="panel-head">
          <h2 id="account-h">Account</h2>
        </div>
        <dl className="kv">
          <Row label="Email" value={user?.email ?? 'Not set'} />
          <Row label="Username" value={user?.username ?? 'Not set'} />
          {user?.isAdmin && <Row label="Role" value="Admin" />}
        </dl>
      </section>

      <LlmSettings />

      <ArtworkSettings />

      <WatchRegionSettings />
      <TraktHideSettings />

      <ChangePassword />

      <div>
        <Button variant="secondary" onClick={logout}>
          <IconLogout /> Sign Out
        </Button>
      </div>
    </div>
  );
}

type Msg = { tone: 'ok' | 'err'; text: string };

/** A save or test result under a form, announced as it appears. */
function Result({ msg }: { msg: Msg | null }) {
  if (!msg) return null;
  return (
    <p role={msg.tone === 'ok' ? 'status' : 'alert'} className={`status-line ${msg.tone === 'ok' ? 'up' : 'down'}`}>
      {msg.text}
    </p>
  );
}

function PresetChips({ presets, onPick }: { presets: Record<string, string>; onPick: (url: string) => void }) {
  return (
    <div className="chips form-chips">
      {Object.entries(presets).map(([label, url]) => (
        <button key={label} type="button" onClick={() => onPick(url)}>
          {label}
        </button>
      ))}
    </div>
  );
}

interface AiStatus {
  configured: boolean;
  baseUrl: string | null;
  model: string | null;
}

const PRESETS: Record<string, string> = {
  OpenRouter: 'https://openrouter.ai/api/v1',
  'Local (Ollama)': 'http://localhost:11434/v1',
};

function LlmSettings() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [msg, setMsg] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    void api.get<AiStatus>('/api/ai').then((s) => {
      setStatus(s);
      setBaseUrl(s.baseUrl ?? '');
      setModel(s.model ?? '');
    });
  }, []);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const s = await api.put<AiStatus>('/api/ai', { baseUrl, model, apiKey });
      setStatus(s);
      setApiKey('');
      setMsg({ tone: 'ok', text: 'Saved.' });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.post<{ ok: boolean; error?: string }>('/api/ai/test');
      setMsg(
        r.ok
          ? { tone: 'ok', text: 'Connection works.' }
          : { tone: 'err', text: r.error ?? 'Test failed.' },
      );
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Test failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    await api.del('/api/ai');
    setStatus({ configured: false, baseUrl: null, model: null });
    setBaseUrl('');
    setModel('');
    setApiKey('');
    setMsg(null);
    setConfirming(false);
  }

  return (
    <section className="panel" aria-labelledby="ai-h">
      <div className="panel-head">
        <div className="panel-title">
          <h2 id="ai-h">AI Recommendations</h2>
          {status?.configured ? <Pill tone="success">Connected</Pill> : <Pill tone="neutral">Optional</Pill>}
        </div>
      </div>
      <div className="panel-body">
        <div className="stack">
          <p className="muted small">
            Bring your own OpenAI-compatible key (OpenRouter, or a local model) to enable smarter
            re-ranking and natural-language catalogs. Everything works without it.
          </p>
          <Field label="Base URL" hint="OpenAI-compatible endpoint.">
            <Input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://openrouter.ai/api/v1"
              className="mono"
            />
          </Field>
          <PresetChips presets={PRESETS} onPick={setBaseUrl} />
          <Field label="Model">
            <Input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="anthropic/claude-3.5-haiku"
              className="mono"
            />
          </Field>
          <Field
            label="API key"
            hint={
              status?.configured
                ? 'Stored encrypted. Leave blank to keep the current key.'
                : 'Stored encrypted.'
            }
          >
            <Input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-…"
              autoComplete="off"
            />
          </Field>
          <Result msg={msg} />
          <div className="btn-row">
            <Button
              variant="secondary"
              onClick={save}
              loading={busy}
              disabled={!baseUrl || !model || (!apiKey && !status?.configured)}
            >
              Save
            </Button>
            {status?.configured && (
              <>
                <Button variant="secondary" onClick={test} loading={busy}>
                  Test
                </Button>
                <Button variant="danger" onClick={() => setConfirming(true)}>
                  Remove
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      {confirming && (
        <ConfirmSheet
          title="Remove AI Key?"
          confirmLabel="Remove Key"
          onConfirm={clear}
          onClose={() => setConfirming(false)}
        >
          Watchmuse deletes the saved endpoint, model and key. Catalogs described with AI fall back to
          your top picks, and everything else keeps working.
        </ConfirmSheet>
      )}
    </section>
  );
}

interface WatchRegion {
  chosen: string | null;
  detected: string | null;
  effective: string | null;
}

interface RegionOption {
  code: string;
  name: string;
}

/**
 * Which country's streaming availability catalogs answer for. Detected from
 * where requests arrive so it works untouched, and overridable because a VPN or
 * a trip abroad makes that guess wrong.
 */
function WatchRegionSettings() {
  const [region, setRegion] = useState<WatchRegion | null>(null);
  const [options, setOptions] = useState<RegionOption[]>([]);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api.get<WatchRegion>('/api/watch/region').then(setRegion);
    void api
      .get<{ regions: RegionOption[] }>('/api/watch/regions')
      .then((r) => setOptions(r.regions))
      .catch(() => setOptions([]));
  }, []);

  async function save(code: string) {
    setBusy(true);
    setMsg(null);
    try {
      const next = await api.put<WatchRegion>('/api/watch/region', { region: code || null });
      setRegion(next);
      setMsg({
        tone: 'ok',
        text: code
          ? 'Saved. Availability now answers for this country.'
          : 'Following where your requests come from again.',
      });
    } catch (err) {
      setMsg({
        tone: 'err',
        text: err instanceof ApiError ? err.message : 'Could not save your country.',
      });
    } finally {
      setBusy(false);
    }
  }

  const nameOf = (code: string | null) =>
    code ? (options.find((o) => o.code === code)?.name ?? code) : null;
  const effective = nameOf(region?.effective ?? null);

  return (
    <section className="panel" aria-labelledby="region-h">
      <div className="panel-head">
        <div className="panel-title">
          <h2 id="region-h">Streaming Country</h2>
          {region?.chosen ? <Pill tone="success">Chosen</Pill> : <Pill tone="neutral">Detected</Pill>}
        </div>
      </div>
      <div className="panel-body">
        <div className="stack">
          <p className="muted small">
            Streaming availability differs by country, so catalogs that filter on where a title
            streams need to know yours. It is worked out from where your requests come from, which a
            VPN or a trip abroad will get wrong. Set it here to pin it.
          </p>
          <Field label="Country">
            <Select
              value={region?.chosen ?? ''}
              disabled={busy || options.length === 0}
              onChange={(e) => void save(e.target.value)}
            >
              <option value="">
                {region?.detected
                  ? `Follow where I connect from (${nameOf(region.detected)})`
                  : 'Follow where I connect from'}
              </option>
              {options.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.name}
                </option>
              ))}
            </Select>
          </Field>
          <p className="hint">
            {effective
              ? `Answering availability for ${effective}.`
              : 'No country known yet. Open Watchmuse in Stremio, or pick one above.'}
          </p>
          {options.length === 0 && (
            <p className="hint">This server has no TMDB key, so streaming availability is unavailable.</p>
          )}
          <Result msg={msg} />
          <p className="hint">Streaming availability data provided by JustWatch.</p>
        </div>
      </div>
    </section>
  );
}

interface ArtworkStatus {
  configured: boolean;
  template: string | null;
}

const ARTWORK_PRESETS: Record<string, string> = {
  XRDB: 'https://extendedratings.com/poster/{id}.jpg',
  RatingPosterDB: 'https://api.ratingposterdb.com/YOUR-KEY/imdb/poster-default/{imdb}.jpg',
};

function ArtworkSettings() {
  const [status, setStatus] = useState<ArtworkStatus | null>(null);
  const [template, setTemplate] = useState('');
  const [sample, setSample] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    void api.get<ArtworkStatus>('/api/artwork').then((s) => {
      setStatus(s);
      setTemplate(s.template ?? '');
    });
  }, []);

  async function save() {
    setBusy(true);
    setMsg(null);
    setSample(null);
    try {
      const s = await api.put<ArtworkStatus>('/api/artwork', { template });
      setStatus(s);
      setMsg({ tone: 'ok', text: 'Saved. New posters appear as Stremio refreshes your catalogs.' });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }

  async function preview() {
    setBusy(true);
    setMsg(null);
    setSample(null);
    try {
      const r = await api.post<{ ok: boolean; sample?: string; error?: string }>(
        '/api/artwork/test',
      );
      if (r.ok && r.sample) setSample(r.sample);
      else setMsg({ tone: 'err', text: r.error ?? 'Could not build a preview.' });
    } catch (err) {
      setMsg({
        tone: 'err',
        text: err instanceof ApiError ? err.message : 'Could not build a preview.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    await api.del('/api/artwork');
    setStatus({ configured: false, template: null });
    setTemplate('');
    setSample(null);
    setMsg(null);
    setConfirming(false);
  }

  return (
    <section className="panel" aria-labelledby="artwork-h">
      <div className="panel-head">
        <div className="panel-title">
          <h2 id="artwork-h">Custom Artwork</h2>
          {status?.configured ? <Pill tone="success">Custom</Pill> : <Pill tone="neutral">Optional</Pill>}
        </div>
      </div>
      <div className="panel-body">
        <div className="stack">
          <p className="muted small">
            Show ratings on your catalog posters by pointing them at a poster service. XRDB needs no
            key and works as soon as you save it; RatingPosterDB needs your own key. Leave this blank
            for plain TMDB posters. Titles the template cannot key, such as one with no IMDb id, keep
            their TMDB poster.
          </p>
          <Field
            label="Poster URL template"
            hint="Placeholders: {id} (imdb id, tmdb: fallback), {imdb}, {tmdb}, {type}. HTTPS only."
          >
            <Input
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              placeholder="https://your-source/poster/{id}.jpg"
              className="mono"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
          <PresetChips presets={ARTWORK_PRESETS} onPick={setTemplate} />
          <Result msg={msg} />
          {sample && (
            <div className="sample">
              <img
                src={sample}
                alt="Sample poster from your source"
                onError={() =>
                  setMsg({
                    tone: 'err',
                    text: 'Your source returned no image for the sample title. Check the URL.',
                  })
                }
              />
              <p className="hint">
                Sample poster for a known title. A broken image means the source or key is wrong.
              </p>
            </div>
          )}
          <div className="btn-row">
            <Button variant="secondary" onClick={save} loading={busy} disabled={!template}>
              Save
            </Button>
            {status?.configured && (
              <>
                <Button variant="secondary" onClick={preview} loading={busy}>
                  Preview
                </Button>
                <Button variant="danger" onClick={() => setConfirming(true)}>
                  Remove
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      {confirming && (
        <ConfirmSheet
          title="Remove Custom Artwork?"
          confirmLabel="Remove Artwork"
          onConfirm={clear}
          onClose={() => setConfirming(false)}
        >
          Watchmuse deletes your saved poster template, and your catalogs go back to plain TMDB
          posters as Stremio refreshes them. Your catalogs themselves are not changed.
        </ConfirmSheet>
      )}
    </section>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDone(false);
    if (next !== confirm) {
      setError('New passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.post('/api/auth/password/change', { currentPassword: current, newPassword: next });
      setDone(true);
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="password-h">
      <div className="panel-head">
        <h2 id="password-h">Change Password</h2>
      </div>
      <div className="panel-body">
        <form onSubmit={submit} className="stack">
          <Field label="Current password">
            <Input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <Input
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </Field>
          <Field label="Confirm new password" error={error ?? undefined}>
            <Input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </Field>
          {done && (
            <Notice tone="up" role="status">
              <p>Password updated. Other devices have been signed out.</p>
            </Notice>
          )}
          <div>
            <Button type="submit" variant="secondary" loading={loading}>
              Update Password
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="kv-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/**
 * Whether dismissing a title should also hide it on Trakt.
 *
 * Off unless asked for: this edits an account the user owns somewhere else, and
 * the copy says plainly what it will do rather than leaving them to find out.
 */
function TraktHideSettings() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api
      .get<{ enabled: boolean }>('/api/catalogs/trakt-hides')
      .then((r) => setEnabled(r.enabled))
      .catch(() => setEnabled(false));
  }, []);

  async function set(next: boolean) {
    if (enabled === null || busy || next === enabled) return;
    setBusy(true);
    try {
      const r = await api.put<{ enabled: boolean }>('/api/catalogs/trakt-hides', { enabled: next });
      setEnabled(r.enabled);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="trakt-hides-h">
      <div className="panel-head">
        <h2 id="trakt-hides-h">Dismissals on Trakt</h2>
        <div className="seg onoff" role="group" aria-label="Also hide dismissed titles on Trakt" aria-busy={busy || undefined}>
          <button type="button" aria-pressed={enabled === false} disabled={enabled === null} onClick={() => void set(false)}>
            Off
          </button>
          <button type="button" aria-pressed={enabled === true} disabled={enabled === null} onClick={() => void set(true)}>
            On
          </button>
        </div>
      </div>
      <div className="panel-body">
        <p className="muted small">
          Hiding a title here normally only affects Watchmuse. Turn this on and it is also hidden
          from Trakt's recommendations, so it stops being suggested in your other apps too. This
          writes to your Trakt account, so it stays off until you ask for it.
        </p>
      </div>
    </section>
  );
}
