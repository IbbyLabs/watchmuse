import { useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../lib/api.ts';
import {
  genreNames,
  genresForMediaType,
  remapGenresForMediaType,
  type Catalog,
  type CatalogDiagnosis,
  type CatalogMediaType,
  type CatalogPreview,
  type CatalogSort,
  type ConstraintReport,
  type CatalogType,
  type InstallInfo,
  type PreviewItem,
  type WatchService,
} from '../lib/types.ts';
import {
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  Field,
  Input,
  Modal,
  Notice,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui.tsx';
import {
  IconEye,
  IconPencil,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconX,
} from '../components/icons.tsx';

const MEDIA_LABEL: Record<CatalogMediaType, string> = {
  movie: 'Movies',
  series: 'Series',
  both: 'Movies & Series',
};

/** One-line description of a catalog for its list row: media, genres, rating, services. */
function catalogSummary(cat: Catalog): string {
  const parts: string[] = [MEDIA_LABEL[cat.mediaType]];
  if (cat.type === 'nl') parts.push('described with AI');
  if (cat.type === 'rewatch') parts.push('watched over two years ago');
  if (cat.type === 'newseason') parts.push('a season you have not seen');
  const names = cat.filter?.genres ? genreNames(cat.filter.genres) : [];
  if (names.length)
    parts.push(names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3}` : ''));
  if (cat.filter?.minRating) parts.push(`${cat.filter.minRating}+ rating`);
  const services = cat.filter?.providers?.length ?? 0;
  if (services) parts.push(services === 1 ? '1 service' : `${services} services`);
  return parts.join(' · ');
}

export function Catalogs() {
  const [catalogs, setCatalogs] = useState<Catalog[]>([]);
  const [install, setInstall] = useState<InstallInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Catalog | null>(null);
  const [viewing, setViewing] = useState<Catalog | null>(null);
  const [deleting, setDeleting] = useState<Catalog | null>(null);
  const [copied, setCopied] = useState(false);
  const [refreshed, setRefreshed] = useState(false);
  const [reinstallHint, setReinstallHint] = useState(false);

  async function load() {
    const [cats, inst] = await Promise.all([
      api.get<Catalog[]>('/api/catalogs'),
      api.get<InstallInfo>('/api/catalogs/install'),
    ]);
    setCatalogs(cats);
    setInstall(inst);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function setEnabled(cat: Catalog, enabled: boolean) {
    if (cat.enabled === enabled) return;
    const updated = await api.patch<Catalog>(`/api/catalogs/${cat.id}`, { enabled });
    setCatalogs((cs) => cs.map((c) => (c.id === cat.id ? updated : c)));
    setReinstallHint(true);
  }

  async function remove(id: string) {
    await api.del(`/api/catalogs/${id}`);
    setCatalogs((cs) => cs.filter((c) => c.id !== id));
    setDeleting(null);
    setReinstallHint(true);
  }

  async function copyUrl() {
    if (!install) return;
    await navigator.clipboard.writeText(install.manifestUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function refresh() {
    await api.post('/api/catalogs/refresh');
    setRefreshed(true);
    setTimeout(() => setRefreshed(false), 2500);
  }

  return (
    <div className="page-stack">
      <header className="page-head">
        <div>
          <h1>Catalogs</h1>
        </div>
        <Button onClick={() => setCreating(true)}>
          <IconPlus /> New Catalog
        </Button>
      </header>

      {loading ? (
        <Skeleton rows={3} label="Loading catalogs" />
      ) : (
        <>
          {catalogs.length === 0 ? (
            <EmptyState title="No Catalogs Yet">Create one to build your first row.</EmptyState>
          ) : (
            <div className="card-list">
              {catalogs.map((cat) => (
                <Card key={cat.id} className="catalog">
                  <div className="cat-head">
                    <div className="cat-title">
                      <h2>{cat.name}</h2>
                      <p>{catalogSummary(cat)}</p>
                    </div>
                    <div className="cat-acts">
                      <div className="seg onoff" role="group" aria-label={`Show ${cat.name} in Stremio`}>
                        <button type="button" aria-pressed={!cat.enabled} onClick={() => void setEnabled(cat, false)}>
                          Off
                        </button>
                        <button type="button" aria-pressed={cat.enabled} onClick={() => void setEnabled(cat, true)}>
                          On
                        </button>
                      </div>
                      <button
                        type="button"
                        className="icon-btn tint"
                        onClick={() => setViewing(cat)}
                        title="View"
                        aria-label={`View ${cat.name}`}
                      >
                        <IconEye />
                      </button>
                      <button
                        type="button"
                        className="icon-btn tint"
                        onClick={() => setEditing(cat)}
                        title="Edit"
                        aria-label={`Edit ${cat.name}`}
                      >
                        <IconPencil />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="icon-btn cat-del"
                      onClick={() => setDeleting(cat)}
                      title="Delete"
                      aria-label={`Delete ${cat.name}`}
                    >
                      <IconTrash />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {install && (
            <section className="panel" aria-labelledby="install-h">
              <div className="panel-head">
                <h2 id="install-h">Add to Stremio</h2>
              </div>
              <div className="panel-body">
                <div className="stack">
                  <p className="muted small">
                    Install this URL in Stremio to get your catalogs as home-screen rows.
                  </p>
                  <div className="input-row">
                    <Input
                      readOnly
                      value={install.manifestUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="mono"
                      aria-label="Stremio install URL"
                    />
                    <div className="btn-row">
                      <Button variant="secondary" onClick={copyUrl}>
                        {copied ? 'Copied' : 'Copy'}
                      </Button>
                      <a href={install.stremioUrl} className="btn btn-tint">
                        Open in Stremio
                      </a>
                    </div>
                  </div>
                  <div>
                    <button type="button" onClick={refresh} className="text-btn">
                      <IconRefresh />
                      {refreshed ? 'Refreshing Recommendations…' : 'Refresh Recommendations'}
                    </button>
                  </div>
                  {reinstallHint && (
                    <Notice
                      tone="info"
                      actions={
                        <button type="button" onClick={() => setReinstallHint(false)} aria-label="Dismiss">
                          Dismiss
                        </button>
                      }
                    >
                      <p>
                        Added or removed a catalog? Re-add this URL in Stremio (same link) to see the new
                        rows. Edits to a catalog's filters show up on their own.
                      </p>
                    </Notice>
                  )}
                </div>
              </div>
            </section>
          )}


          <ShareSetup onImported={() => void load()} />
        </>
      )}

      {deleting && (
        <ConfirmSheet
          title={`Delete ${deleting.name}?`}
          confirmLabel="Delete Catalog"
          onConfirm={() => remove(deleting.id)}
          onClose={() => setDeleting(null)}
        >
          This deletes the catalog and the titles you hid in it. Your other catalogs, your connected
          accounts and your Stremio install link stay as they are.
        </ConfirmSheet>
      )}
      {creating && (
        <CatalogForm
          onClose={() => setCreating(false)}
          onSaved={(c) => {
            setCatalogs((cs) => [...cs, c]);
            setCreating(false);
            setReinstallHint(true);
          }}
        />
      )}
      {editing && (
        <CatalogForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={(c) => {
            setCatalogs((cs) => cs.map((x) => (x.id === c.id ? c : x)));
            setEditing(null);
            setReinstallHint(true);
          }}
        />
      )}
      {viewing && <CatalogViewer catalog={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

const MODES = ['filter', 'nl', 'rewatch', 'newseason'] as const;

const MODE_LABEL: Record<CatalogType, string> = {
  filter: 'Filters',
  nl: 'Describe It',
  rewatch: 'Watch Again',
  newseason: 'New Seasons',
};

const MODE_HINT: Record<'rewatch' | 'newseason', string> = {
  rewatch:
    'Titles you watched more than two years ago, with the ones you rated highest first. Needs watch dates, which Simkl and MDBList do not provide.',
  newseason:
    'Shows you watch that have a season you have not seen. Exact where your service reports episodes; otherwise it falls back to shows still running.',
};

function CatalogForm({
  initial,
  onClose,
  onSaved,
}: {
  initial?: Catalog;
  onClose: () => void;
  onSaved: (c: Catalog) => void;
}) {
  const [mode, setMode] = useState<CatalogType>(initial?.type ?? 'filter');
  const [name, setName] = useState(initial?.name ?? '');
  const [mediaType, setMediaType] = useState<CatalogMediaType>(initial?.mediaType ?? 'both');
  const [genres, setGenres] = useState<number[]>(initial?.filter?.genres ?? []);
  const [minRating, setMinRating] = useState(
    initial?.filter?.minRating != null ? String(initial.filter.minRating) : '',
  );
  const [yearMin, setYearMin] = useState(
    initial?.filter?.yearMin != null ? String(initial.filter.yearMin) : '',
  );
  const [sort, setSort] = useState<CatalogSort>(initial?.filter?.sort ?? 'score');
  const [providers, setProviders] = useState<number[]>(initial?.filter?.providers ?? []);
  const [services, setServices] = useState<WatchService[] | null>(null);
  const [prompt, setPrompt] = useState(initial?.prompt ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function toggleGenre(id: number) {
    setGenres((g) => (g.includes(id) ? g.filter((x) => x !== id) : [...g, id]));
  }

  function toggleProvider(id: number) {
    setProviders((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  // Services depend on the country, so an unset country means no list to offer.
  useEffect(() => {
    const type = mediaType === 'series' ? 'series' : 'movie';
    void api
      .get<{ providers: WatchService[] }>(`/api/watch/providers?type=${type}`)
      .then((r) => setServices(r.providers))
      .catch(() => setServices([]));
  }, [mediaType]);

  function changeMediaType(next: CatalogMediaType) {
    setMediaType(next);
    setGenres((g) => remapGenresForMediaType(g, next));
  }

  async function submit() {
    if (!name.trim()) {
      setError('Give the catalog a name.');
      return;
    }
    if (mode === 'nl' && !prompt.trim()) {
      setError('Describe what this catalog should contain.');
      return;
    }
    setSaving(true);
    setError('');
    const body =
      mode === 'nl'
        ? { name: name.trim(), type: 'nl' as const, mediaType, prompt: prompt.trim() }
        : mode === 'rewatch' || mode === 'newseason'
          ? { name: name.trim(), type: mode, mediaType }
          : (() => {
            const filter: Catalog['filter'] = { sort };
            if (genres.length) filter.genres = genres;
            if (minRating) filter.minRating = Number(minRating);
            if (yearMin) filter.yearMin = Number(yearMin);
            if (providers.length) filter.providers = providers;
            return { name: name.trim(), mediaType, filter };
            })();
    try {
      const saved = initial
        ? await api.patch<Catalog>(`/api/catalogs/${initial.id}`, body)
        : await api.post<Catalog>('/api/catalogs', body);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save catalog.');
      setSaving(false);
    }
  }

  return (
    <Modal title={initial ? 'Edit Catalog' : 'New Catalog'} onClose={onClose}>
      <div className="stack">
        <div className="seg mode-seg" role="group" aria-label="How this catalog picks titles">
          {MODES.map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
              {MODE_LABEL[m]}
            </button>
          ))}
        </div>

        <Field label="Name">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Sci-Fi I haven't seen"
            autoFocus
          />
        </Field>
        <Field label="Include">
          <Select
            value={mediaType}
            onChange={(e) => changeMediaType(e.target.value as CatalogMediaType)}
          >
            <option value="both">Movies & Series</option>
            <option value="movie">Movies only</option>
            <option value="series">Series only</option>
          </Select>
        </Field>

        {mode === 'rewatch' || mode === 'newseason' ? (
          <p className="mode-hint">{MODE_HINT[mode as 'rewatch' | 'newseason']}</p>
        ) : mode === 'nl' ? (
          <Field
            label="Describe this catalog"
            hint="Needs an AI key (Settings). Without one it falls back to your top picks."
          >
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="Cozy sci-fi like my recent favorites, but lighter"
            />
          </Field>
        ) : (
          <>
            <Field label="Genres" hint="Optional. Match any selected genre." group>
              <div className="chips form-chips">
                {genresForMediaType(mediaType).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={genres.includes(g.id)}
                    onClick={() => toggleGenre(g.id)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </Field>
            <div className="field-pair">
              <Field label="Min rating" hint="0–10">
                <Input
                  type="number"
                  min="0"
                  max="10"
                  step="0.5"
                  value={minRating}
                  onChange={(e) => setMinRating(e.target.value)}
                  placeholder="7"
                />
              </Field>
              <Field label="From year">
                <Input
                  type="number"
                  value={yearMin}
                  onChange={(e) => setYearMin(e.target.value)}
                  placeholder="2015"
                />
              </Field>
            </div>
            <Field
              label="Streaming on"
              hint="Optional. Show only titles streaming on these. Leave empty to ignore availability."
              group
            >
              {services === null ? (
                <p className="hint" role="status">
                  Loading services…
                </p>
              ) : services.length === 0 ? (
                <p className="hint">Set your streaming country in Settings to filter by service.</p>
              ) : (
                <>
                  <div className="chips form-chips chip-scroll">
                    {services.map((sv) => (
                      <button
                        key={sv.id}
                        type="button"
                        onClick={() => toggleProvider(sv.id)}
                        aria-pressed={providers.includes(sv.id)}
                      >
                        {sv.name}
                      </button>
                    ))}
                  </div>
                  <p className="hint">Streaming availability data provided by JustWatch.</p>
                </>
              )}
            </Field>
            <Field label="Sort by">
              <Select value={sort} onChange={(e) => setSort(e.target.value as CatalogSort)}>
                <option value="score">Best match</option>
                <option value="rating">Rating</option>
                <option value="popularity">Popularity</option>
                <option value="year">Newest</option>
              </Select>
            </Field>
          </>
        )}
        {error && (
          <p role="alert" className="status-line down">
            {error}
          </p>
        )}
        <div className="btn-row end">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            {initial ? 'Save' : 'Create'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const MEDIA_NOUN: Record<CatalogMediaType, string> = {
  movie: 'movies',
  series: 'series',
  both: 'titles',
};

/** One poster with its title, year, and a corner action (hide or restore). */
function PosterTile({
  item,
  dimmed,
  action,
}: {
  item: PreviewItem;
  dimmed?: boolean;
  action: ReactNode;
}) {
  return (
    <li className="poster">
      <div className={`poster-art${dimmed ? ' dim' : ''}`}>
        {item.poster ? (
          <img src={item.poster} alt="" loading="lazy" />
        ) : (
          <div className="poster-fallback">{item.title}</div>
        )}
      </div>
      {action}
      <p className="poster-title" title={item.title}>
        {item.title}
      </p>
      {item.year != null && <p className="poster-year">{item.year}</p>}
    </li>
  );
}

function PosterSkeleton({ label }: { label: string }) {
  return (
    <div role="status">
      <ul className="posters" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i}>
            <span className="sk-block poster-sk" />
          </li>
        ))}
      </ul>
      <span className="sr">{label}</span>
    </div>
  );
}

const CONSTRAINT_LABEL: Record<ConstraintReport['key'], string> = {
  mediaType: 'the media type',
  genres: 'the genre filter',
  years: 'the year range',
  minRating: 'the rating floor',
  providers: 'the streaming service filter',
  sources: 'the source restriction',
};

/** Under this many titles a row looks broken, so it is worth explaining. */
const THIN_ROW = 10;

/**
 * Says why a catalog is short. Recommendations come from what you have watched,
 * so a filter for something outside that will stay thin no matter how many
 * times you rebuild — worth saying plainly rather than leaving a gap.
 *
 * It reports what each filter costs rather than recommending one to drop: the
 * filter with the largest gain is often the whole point of the catalog, and
 * "loosen the genre" is useless advice on a catalog called Documentaries. Which
 * filter is negotiable is the reader's call.
 */
function ThinCatalogNote({ diagnosis }: { diagnosis: CatalogDiagnosis }) {
  const { matched, constraints } = diagnosis;
  if (matched >= THIN_ROW) return null;

  const options = constraints.filter((c) => c.withoutThis > matched).slice(0, 2);

  return (
    <Notice tone="warn">
      <p className="notice-lead">
        {matched === 0
          ? 'Nothing in your recommendations matches these filters.'
          : `Only ${matched} ${matched === 1 ? 'title matches' : 'titles match'} these filters.`}
      </p>
      {options.length > 0 && (
        <ul>
          {options.map((c) => (
            <li key={c.key}>
              <span>Without {CONSTRAINT_LABEL[c.key]}</span>
              <b>
                {c.withoutThis} {c.withoutThis === 1 ? 'title' : 'titles'}
              </b>
            </li>
          ))}
        </ul>
      )}
      <p className="small">
        Picks come from what you have watched, so a filter for something outside your history stays
        thin however often you rebuild.
      </p>
    </Notice>
  );
}

function CatalogViewer({ catalog, onClose }: { catalog: Catalog; onClose: () => void }) {
  const [preview, setPreview] = useState<CatalogPreview | null>(null);
  const [note, setNote] = useState('');
  const [rebuilding, setRebuilding] = useState(false);
  const [showHidden, setShowHidden] = useState(false);

  async function loadPreview() {
    const p = await api.get<CatalogPreview>(`/api/catalogs/${catalog.id}/preview`);
    setPreview(p);
  }

  useEffect(() => {
    void loadPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog.id]);

  async function hide(item: PreviewItem) {
    // Drop it immediately; refetch pulls the next-best match into the freed slot.
    setPreview((p) =>
      p
        ? { ...p, items: p.items.filter((i) => i.tmdbId !== item.tmdbId || i.type !== item.type) }
        : p,
    );
    await api.post(`/api/catalogs/${catalog.id}/hide`, { tmdbId: item.tmdbId, type: item.type });
    await loadPreview();
  }

  async function unhide(item: PreviewItem) {
    setPreview((p) =>
      p
        ? { ...p, hidden: p.hidden.filter((i) => i.tmdbId !== item.tmdbId || i.type !== item.type) }
        : p,
    );
    await api.post(`/api/catalogs/${catalog.id}/unhide`, { tmdbId: item.tmdbId, type: item.type });
    await loadPreview();
  }

  // Rebuilds the whole recommendation pool from your latest history (hits TMDB, so it's rate-limited).
  async function rebuild() {
    setRebuilding(true);
    setNote('');
    try {
      await api.post('/api/catalogs/refresh');
      setNote('rebuilding');
    } catch (err) {
      setNote(err instanceof ApiError && err.status === 429 ? 'ratelimited' : 'error');
    } finally {
      setRebuilding(false);
    }
  }

  const items = preview?.items ?? [];
  const hidden = preview?.hidden ?? [];
  const building = preview?.status === 'building';

  return (
    <Modal title={catalog.name} onClose={onClose} size="lg">
      <div className="stack">
        <div className="viewer-bar">
          <p role="status">
            {building
              ? 'Building your recommendations…'
              : `${items.length} ${MEDIA_NOUN[catalog.mediaType]}${items.length ? ' · hide any you are not into and the next pick fills in' : ''}`}
          </p>
          <Button
            variant="secondary"
            onClick={rebuild}
            loading={rebuilding}
            title="Rebuild recommendations from your latest history"
          >
            <IconRefresh /> Rebuild
          </Button>
        </div>

        {note && (
          <Notice
            tone={note === 'rebuilding' ? 'info' : 'warn'}
            role="status"
            actions={
              note === 'rebuilding' ? (
                <button type="button" onClick={loadPreview}>
                  Reload
                </button>
              ) : undefined
            }
          >
            <p>
              {note === 'rebuilding' ? (
                'Rebuilding from your latest history. This takes a moment. Reload once it is done.'
              ) : note === 'ratelimited' ? (
                'You have rebuilt a few times recently. Give it a little while before trying again.'
              ) : (
                'Could not rebuild right now. Try again in a moment.'
              )}
            </p>
          </Notice>
        )}

        {!building && preview?.diagnosis && <ThinCatalogNote diagnosis={preview.diagnosis} />}

        {preview === null || building ? (
          <PosterSkeleton label="Loading titles" />
        ) : items.length === 0 ? (
          // With a diagnosis above, the note already explains it.
          preview.diagnosis ? null : (
            <p className="muted small">
              Nothing here yet. Loosen the filters, or rebuild to refresh your recommendations.
            </p>
          )
        ) : (
          <ul className="posters">
            {items.map((item) => (
              <PosterTile
                key={`${item.type}:${item.tmdbId}`}
                item={item}
                action={
                  <button
                    type="button"
                    onClick={() => hide(item)}
                    title="Hide"
                    aria-label={`Hide ${item.title}`}
                    className="poster-act"
                  >
                    <IconX />
                  </button>
                }
              />
            ))}
          </ul>
        )}

        {hidden.length > 0 && (
          <div className="hidden-block">
            <button
              type="button"
              onClick={() => setShowHidden((s) => !s)}
              aria-expanded={showHidden}
              className="text-btn"
            >
              {showHidden ? 'Hide' : 'Show'} Hidden ({hidden.length})
            </button>
            {showHidden && (
              <ul className="posters">
                {hidden.map((item) => (
                  <PosterTile
                    key={`${item.type}:${item.tmdbId}`}
                    item={item}
                    dimmed
                    action={
                      <button
                        type="button"
                        onClick={() => unhide(item)}
                        title="Restore"
                        aria-label={`Restore ${item.title}`}
                        className="poster-act"
                      >
                        <IconRefresh />
                      </button>
                    }
                  />
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

/**
 * Export the current setup as a string, or paste someone else's in.
 *
 * The code carries catalogs and display preferences only. It is stated plainly
 * because people paste these into public threads, and "does this contain my
 * Trakt login?" is the first thing anyone sensible would want to know.
 */
function ShareSetup({ onImported }: { onImported: () => void }) {
  const [code, setCode] = useState('');
  const [paste, setPaste] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  async function exportSetup() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.get<{ code: string }>('/api/catalogs/share');
      setCode(r.code);
    } catch {
      setMsg({ tone: 'err', text: 'Could not build a setup code just now.' });
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function importSetup() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.post<{ imported: number }>('/api/catalogs/share', { code: paste.trim() });
      setPaste('');
      setMsg({
        tone: 'ok',
        text: `Added ${r.imported} ${r.imported === 1 ? 'catalog' : 'catalogs'}.`,
      });
      onImported();
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'That code did not work.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="share-h">
      <div className="panel-head">
        <h2 id="share-h">Share Your Setup</h2>
      </div>
      <div className="panel-body">
        <div className="stack">
          <p className="muted small">
            A setup code holds your catalogs and display preferences. It never holds your account
            logins, so it is safe to post. Importing adds to your catalogs rather than replacing
            them.
          </p>

          <div className="input-row">
            {code ? (
              <Input
                readOnly
                value={code}
                onFocus={(e) => e.currentTarget.select()}
                className="mono"
                aria-label="Your setup code"
              />
            ) : (
              <p className="quiet small share-empty">Build a code you can send to someone else.</p>
            )}
            <div className="btn-row">
              <Button variant="secondary" onClick={exportSetup} loading={busy && !paste}>
                {code ? 'Rebuild' : 'Create Code'}
              </Button>
              {code && (
                <Button variant="secondary" onClick={copy}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              )}
            </div>
          </div>

          <div className="input-row">
            <Input
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder="Paste a setup code to import"
              className="mono"
              autoComplete="off"
              spellCheck={false}
              aria-label="Setup code to import"
            />
            <div className="btn-row">
              <Button
                variant="secondary"
                onClick={importSetup}
                loading={busy && Boolean(paste)}
                disabled={!paste.trim()}
              >
                Import
              </Button>
            </div>
          </div>

          {msg && (
            <p role={msg.tone === 'ok' ? 'status' : 'alert'} className={`status-line ${msg.tone === 'ok' ? 'up' : 'down'}`}>
              {msg.text}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
