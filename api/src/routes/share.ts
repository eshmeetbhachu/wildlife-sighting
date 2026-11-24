import { and, eq, isNull } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { db } from '../db/client.js';
import { sightings, species, users } from '../db/schema.js';
import { shareImageUrl } from '../lib/storage.js';

// share links (/s/<id>) land here through the vercel rewrite. x, whatsapp and others read the
// preview tags; people are sent straight on to the real page. no location is ever included
export const shareRouter = Router();

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

type Preview = { title: string; description: string; image: string | null; target: string };

function page({ title, description, image, target }: Preview) {
  const tags = [
    ['og:type', 'article'],
    ['og:site_name', 'Wildlife Sighting Map'],
    ['og:title', title],
    ['og:description', description],
    ['og:url', target],
    ...(image ? [['og:image', image]] : []),
    ['twitter:card', image ? 'summary_large_image' : 'summary'],
    ['twitter:title', title],
    ['twitter:description', description],
    ...(image ? [['twitter:image', image]] : []),
  ];

  const meta = tags
    .map(([key, value]) => {
      const attr = key!.startsWith('og:') ? 'property' : 'name';
      return `<meta ${attr}="${key}" content="${escapeHtml(value!)}">`;
    })
    .join('\n    ');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    ${meta}
    <link rel="canonical" href="${escapeHtml(target)}">
    <meta http-equiv="refresh" content="0; url=${escapeHtml(target)}">
  </head>
  <body>
    <p><a href="${escapeHtml(target)}">${escapeHtml(title)}</a></p>
  </body>
</html>`;
}

shareRouter.get('/:id', async (req, res) => {
  const id = String(req.params.id);

  const [row] = z.uuid().safeParse(id).success
    ? await db
        .select({
          publicId: sightings.photoPublicId,
          note: sightings.note,
          username: users.username,
          commonName: species.commonName,
          description: species.description,
        })
        .from(sightings)
        .innerJoin(users, eq(users.id, sightings.userId))
        .leftJoin(species, eq(species.id, sightings.speciesId))
        .where(and(eq(sightings.id, id), isNull(sightings.hiddenAt)))
    : [];

  if (!row) {
    res
      .status(404)
      .type('html')
      .send(
        page({
          title: 'Wildlife Sighting Map',
          description: 'This sighting is no longer available.',
          image: null,
          target: env.CLIENT_URL,
        }),
      );
    return;
  }

  const title = row.commonName
    ? `${row.commonName} spotted by @${row.username}`
    : `Can you identify this? Spotted by @${row.username}`;

  const description =
    row.note ||
    row.description ||
    'A wildlife sighting waiting for the community to identify it. Have a look and add your ID.';

  res
    .set('Cache-Control', 'public, max-age=300')
    .type('html')
    .send(
      page({
        title,
        description: description.slice(0, 200),
        image: shareImageUrl(row.publicId),
        target: `${env.CLIENT_URL}/sightings/${id}`,
      }),
    );
});
