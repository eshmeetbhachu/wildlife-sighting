import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { db } from '../src/db/client.js';
import { sightings, users } from '../src/db/schema.js';
import { postSighting, signup, speciesId } from './helpers.js';

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function makeAdmin(username: string) {
  const token = await signup(username);
  await db.update(users).set({ role: 'admin' }).where(eq(users.username, username));
  return token;
}

function report(token: string, sightingId: string, reason = 'not_wildlife') {
  return request(app)
    .post(`/api/sightings/${sightingId}/report`)
    .set(bearer(token))
    .send({ reason });
}

async function postedSighting() {
  const owner = await signup('poster');
  const res = await postSighting(owner, { speciesId: await speciesId('Passer domesticus') });
  return { owner, id: res.body.sighting.id as string };
}

describe('reporting sightings', () => {
  it('hides a sighting after 3 reports from different people', async () => {
    const { owner, id } = await postedSighting();
    const [a, b, c] = await Promise.all([signup('ann'), signup('ben'), signup('cat')]);

    expect((await report(a, id)).status).toBe(204);
    // the same person reporting twice only counts once
    expect((await report(a, id, 'spam')).status).toBe(204);
    expect((await report(b, id)).status).toBe(204);

    expect((await request(app).get(`/api/sightings/${id}`)).status).toBe(200);

    await report(c, id);

    // gone for everyone else, from the detail page and from the lists
    expect((await request(app).get(`/api/sightings/${id}`)).status).toBe(404);
    const list = await request(app).get('/api/sightings');
    expect(list.body.items).toHaveLength(0);

    // the owner can still open it and sees that it's hidden
    const own = await request(app).get(`/api/sightings/${id}`).set(bearer(owner));
    expect(own.status).toBe(200);
    expect(own.body.sighting.hidden).toBe(true);
  });

  it('checks the reason and does not let people report their own sighting', async () => {
    const { owner, id } = await postedSighting();
    const other = await signup('other');

    expect((await report(owner, id)).status).toBe(400);
    expect((await report(other, id, 'ugly')).status).toBe(400);
    expect((await request(app).post(`/api/sightings/${id}/report`).send({})).status).toBe(401);
  });

  it('hides a comment after 3 reports', async () => {
    const { owner, id } = await postedSighting();
    const comment = await request(app)
      .post(`/api/sightings/${id}/comments`)
      .set(bearer(owner))
      .send({ body: 'buy cheap followers here' });
    const commentId = comment.body.comment.id;

    for (const name of ['ann', 'ben', 'cat']) {
      const res = await request(app)
        .post(`/api/sightings/${id}/comments/${commentId}/report`)
        .set(bearer(await signup(name)))
        .send({ reason: 'spam' });
      expect(res.status).toBe(204);
    }

    const comments = await request(app).get(`/api/sightings/${id}/comments`);
    expect(comments.body.comments).toHaveLength(0);
  });
});

describe('admin review', () => {
  it('is only open to admins', async () => {
    const user = await signup('regular');

    expect((await request(app).get('/api/admin/reports')).status).toBe(401);
    expect((await request(app).get('/api/admin/reports').set(bearer(user))).status).toBe(403);
  });

  it('lists reported, hidden and flagged sightings, and can restore them', async () => {
    const { id } = await postedSighting();
    const admin = await makeAdmin('mod');
    const reporters = await Promise.all(['ann', 'ben', 'cat'].map((n) => signup(n)));
    for (const token of reporters) await report(token, id);

    // a second sighting the model flagged as not wildlife
    const flaggedOwner = await signup('flagged');
    const flagged = await postSighting(flaggedOwner);
    await db
      .update(sightings)
      .set({ photoFlag: 'a screenshot' })
      .where(eq(sightings.id, flagged.body.sighting.id));

    const queue = await request(app).get('/api/admin/reports').set(bearer(admin));
    expect(queue.status).toBe(200);
    expect(queue.body.sightings).toHaveLength(2);
    expect(queue.body.sightings[0]).toMatchObject({
      id,
      hidden: true,
      reports: [{ reason: 'not_wildlife', count: 3 }],
    });
    expect(queue.body.sightings[1]).toMatchObject({ photoFlag: 'a screenshot', hidden: false });

    // admins can open a hidden sighting
    expect((await request(app).get(`/api/sightings/${id}`).set(bearer(admin))).status).toBe(200);

    const restored = await request(app)
      .post(`/api/admin/sightings/${id}/restore`)
      .set(bearer(admin));
    expect(restored.status).toBe(204);
    expect((await request(app).get(`/api/sightings/${id}`)).status).toBe(200);

    // the old reports are closed, so it drops out of the queue
    const after = await request(app).get('/api/admin/reports').set(bearer(admin));
    expect(after.body.sightings.map((s: { id: string }) => s.id)).not.toContain(id);
  });

  it('can delete a reported sighting', async () => {
    const { id } = await postedSighting();
    const admin = await makeAdmin('mod');

    expect(
      (await request(app).delete(`/api/admin/sightings/${id}`).set(bearer(admin))).status,
    ).toBe(204);
    expect((await request(app).get(`/api/sightings/${id}`).set(bearer(admin))).status).toBe(404);
    expect(
      (await request(app).delete(`/api/admin/sightings/${id}`).set(bearer(admin))).status,
    ).toBe(404);
  });

  it('tells the website who is an admin', async () => {
    const admin = await makeAdmin('mod');
    const me = await request(app).get('/api/users/me').set(bearer(admin));

    expect(me.body.user.role).toBe('admin');
  });
});
