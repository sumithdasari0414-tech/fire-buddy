import { useState } from 'react';

/**
 * Local-only consent UX preview. It deliberately does not request geolocation,
 * upload files, persist choices, or submit an incident.
 */
export default function CitizenConsentPreview() {
  const [locationLevel, setLocationLevel] = useState<'none' | 'approximate' | 'precise'>('none');
  const [evidenceConsent, setEvidenceConsent] = useState(false);

  return (
    <section aria-labelledby="citizen-consent-heading" className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs font-mono tracking-[0.16em] text-primary">FUTURE REPORTING · CONSENT PREVIEW</p>
      <h2 id="citizen-consent-heading" className="mt-2 text-sm font-semibold">Choose what a future report may include</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        These controls demonstrate the intended choices only. Nothing is collected, saved, uploaded, or sent from this page.
      </p>

      <fieldset className="mt-4 space-y-3">
        <legend className="text-sm font-medium">Location precision</legend>
        <label className="flex items-start gap-3 rounded-md border border-border p-3">
          <input
            type="radio"
            name="location-consent-preview"
            value="none"
            checked={locationLevel === 'none'}
            onChange={() => setLocationLevel('none')}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-medium">Do not share location</span>
            <span className="block text-xs text-muted-foreground">No location permission would be requested.</span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-md border border-border p-3">
          <input
            type="radio"
            name="location-consent-preview"
            value="approximate"
            checked={locationLevel === 'approximate'}
            onChange={() => setLocationLevel('approximate')}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-medium">Approximate location</span>
            <span className="block text-xs text-muted-foreground">A coarse area only, if the future service supports it.</span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-md border border-border p-3">
          <input
            type="radio"
            name="location-consent-preview"
            value="precise"
            checked={locationLevel === 'precise'}
            onChange={() => setLocationLevel('precise')}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-medium">Precise location</span>
            <span className="block text-xs text-muted-foreground">A precise device location, only if separately requested and explained.</span>
          </span>
        </label>
      </fieldset>

      <label className="mt-4 flex items-start gap-3 rounded-md border border-border p-3">
        <input
          type="checkbox"
          checked={evidenceConsent}
          onChange={(event) => setEvidenceConsent(event.target.checked)}
          className="mt-1"
        />
        <span>
          <span className="block text-sm font-medium">Optional evidence attachment consent</span>
          <span className="block text-xs text-muted-foreground">
            A future workflow would explain file types, access, retention, and deletion before any upload. This preview does not select or upload files.
          </span>
        </span>
      </label>

      <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
        Preview selection: location — {locationLevel}; optional evidence consent — {evidenceConsent ? 'selected' : 'not selected'}.
        This is not a recorded consent or an SOS submission.
      </p>
    </section>
  );
}
