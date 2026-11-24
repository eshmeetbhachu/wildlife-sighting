import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { db } from '../src/db/client.js';
import { sightings } from '../src/db/schema.js';
import { CAMPUS, postSighting, signup, speciesId } from './helpers.js';

describe('share links', () => {
  it('serves preview tags and sends people on to the sighting', async () => {
    const token = await signup('amy');
    const created = await postSighting(token, {
      speciesId: await speciesId('Halcyon smyrnensis'),
      note: 'On the <b>wire</b> by the lake',
    });
    const id = created.body.sighting.id;

    const res = await request(app).get(`/s/${id}`);

    expect(res.status).toBe(200);
    expect(res.text).toContain(
      '<meta property="og:title" content="White-throated Kingfisher spotted by @amy">',
    );
    expect(res.text).toContain('content="On the &lt;b&gt;wire&lt;/b&gt; by the lake"');
    expect(res.text).toContain('name="twitter:card" content="summary_large_image"');
    expect(res.text).toMatch(/og:image" content="https:\/\/res\.cloudinary\.com\/[^"]+c_fill/);
    expect(res.text).toContain(`url=http://localhost:5173/sightings/${id}`);

    // never leaks the location
    expect(res.text).not.toContain(String(CAMPUS.lat));
  });

  it('uses the species description when there is no note, and asks for an id when unsure', async () => {
    const token = await signup('amy');
    const named = await postSighting(token, {
      speciesId: await speciesId('Pavo cristatus'),
      note: '',
    });
    const unknown = await postSighting(token, { speciesId: null, note: '' });

    const namedPage = await request(app).get(`/s/${named.body.sighting.id}`);
    expect(namedPage.text).toContain('India&#39;s national bird');

    const unknownPage = await request(app).get(`/s/${unknown.body.sighting.id}`);
    expect(unknownPage.text).toContain('Can you identify this? Spotted by @amy');
  });

  it('gives a plain 404 for hidden or missing sightings', async () => {
    const token = await signup('amy');
    const created = await postSighting(token);
    await db
      .update(sightings)
      .set({ hiddenAt: new Date() })
      .where(eq(sightings.id, created.body.sighting.id));

    expect((await request(app).get(`/s/${created.body.sighting.id}`)).status).toBe(404);
    expect((await request(app).get('/s/not-an-id')).status).toBe(404);
  });
});

describe('species descriptions', () => {
  it('come with the sighting detail and the species endpoint', async () => {
    const token = await signup('amy');
    const id = await speciesId('Pavo cristatus');
    const created = await postSighting(token, { speciesId: id });

    const detail = await request(app).get(`/api/sightings/${created.body.sighting.id}`);
    expect(detail.body.sighting.species.description).toMatch(/national bird/);

    const one = await request(app).get(`/api/species/${id}`);
    expect(one.body.species.description).toMatch(/national bird/);
  });
});
