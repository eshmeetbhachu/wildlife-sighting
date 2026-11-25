import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { usePageTitle } from '../hooks/usePageTitle';

export function AboutPage() {
  usePageTitle('About');
  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">About Wildlife Map</h1>
        <p className="text-lg text-muted">
          A shared map of the birds, animals, reptiles and insects people spot across India. Post
          what you see, and the community helps name it.
        </p>
      </header>

      <Section title="How it works">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <strong>Post a sighting.</strong> Add a photo, mark where you saw it, and pick the
            species if you know it. Not sure? Leave it blank.
          </li>
          <li>
            <strong>Get a suggestion.</strong> A free, open model called BioCLIP looks at your photo
            and suggests the three most likely species from our list of about 350. It is only a
            hint: it never counts as a vote.
          </li>
          <li>
            <strong>The community confirms it.</strong> Anyone can agree or suggest another species.
            When at least two people and two thirds of the votes agree, the sighting is marked{' '}
            <em>Verified</em>.
          </li>
          <li>
            <strong>Build your life list.</strong> Every species you log goes on your profile, with
            badges along the way, and the weekly leaderboard resets every Monday.
          </li>
        </ol>
      </Section>

      <Section title="Protecting wildlife">
        <p>
          Some species are poached, trafficked or easily disturbed, like owls, pangolins, tortoises
          and big cats. For these, everyone except the person who posted the sighting only sees an
          area of about 3 km, never the exact spot. Searches and distance filters work on that
          rounded area too, so they can&apos;t be used to narrow it down.
        </p>
        <p>Please don&apos;t disturb animals, nests or roosts to get a photo.</p>
      </Section>

      <Section title="Your privacy">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Hidden data in your photos, like your phone&apos;s GPS position, is removed before
            anyone else sees them. The location shown is only the one you choose.
          </li>
          <li>Your email address is never shown to anyone.</li>
          <li>You can delete your own sightings and comments at any time.</li>
        </ul>
      </Section>

      <Section title="Keeping it friendly">
        <p>
          If a sighting or comment isn&apos;t wildlife, is spam or is unkind, use{' '}
          <strong>Report</strong>. After three reports it is hidden until a moderator reviews it.
        </p>
      </Section>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/sightings/new"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover"
        >
          Add a sighting
        </Link>
        <Link
          to="/"
          className="rounded-lg border border-line px-4 py-2 text-sm font-medium hover:bg-accent-soft"
        >
          Explore the map
        </Link>
      </div>
    </article>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 leading-relaxed">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
