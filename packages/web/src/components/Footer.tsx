import { useEffect, useState } from 'react';
import { IBBYLABS } from '../lib/brand.ts';
import { fetchVersion } from '../lib/version.ts';
import { IconDiscord, IconDm, IconKofi } from './icons.tsx';

export function Footer() {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchVersion().then((v) => {
      if (active) setVersion(v);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <footer>
      <a className="credit" href={IBBYLABS.siteUrl} target="_blank" rel="noreferrer" title="IbbyLabs website">
        <img src="/ibbylabs-mark-60.png" alt="" width="18" height="20" />
        {IBBYLABS.developerCredit}
      </a>
      <ul className="foot-links" aria-label="Contact and support">
        <li>
          <a href={IBBYLABS.discordServerUrl} target="_blank" rel="noreferrer" title="Join the Discord community">
            <IconDiscord />
            Discord
          </a>
        </li>
        <li>
          <a
            href={IBBYLABS.discordDmUrl}
            target="_blank"
            rel="noreferrer"
            title={`Message ${IBBYLABS.discordDmHandle} on Discord`}
          >
            <IconDm />
            DM
          </a>
        </li>
        <li>
          <a href={IBBYLABS.kofiUrl} target="_blank" rel="noreferrer" title="Support on Ko-fi">
            <IconKofi />
            Ko-fi
          </a>
        </li>
      </ul>
      <ul className="foot-nav" aria-label="Watchmuse">
        <li>
          <a href={IBBYLABS.sourceUrl} target="_blank" rel="noreferrer" title="Watchmuse source on GitHub">
            Source
          </a>
        </li>
        <li>
          <a href={IBBYLABS.privacyUrl} target="_blank" rel="noreferrer" title="Watchmuse privacy notice">
            Privacy
          </a>
        </li>
        {version && (
          <li>
            <span className="foot-version" title="Watchmuse version">
              v{version}
            </span>
          </li>
        )}
      </ul>
      {/* TMDB's terms require their logo and this wording, unaltered. */}
      <div className="foot-tmdb">
        <a
          href="https://www.themoviedb.org/"
          target="_blank"
          rel="noreferrer"
          aria-label="The Movie Database (TMDB)"
          title="The Movie Database"
        >
          <img src="/tmdb-logo.svg" alt="" width={64} height={27} />
        </a>
        <p>
          This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data
          provided by JustWatch.
        </p>
      </div>
    </footer>
  );
}
