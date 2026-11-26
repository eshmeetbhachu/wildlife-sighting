import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

// a 1x1 png, enough for the browser to resize and "upload"
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

// keeps the tests offline from third parties: no map tiles, and cloudinary is faked.
// the fake upload is signed with the api's test secret, so the real signature check still runs
async function fakeOutsideServices(page: Page) {
  await page.route('https://server.arcgisonline.com/**', (route) => route.abort());
  await page.route('https://res.cloudinary.com/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: PIXEL }),
  );
  await page.route('https://api.cloudinary.com/**', (route) => {
    const publicId = `wildlife/sightings/smoke-${Date.now()}`;
    const version = 1_764_000_000;
    const signature = createHash('sha1')
      .update(`public_id=${publicId}&version=${version}test-secret`)
      .digest('hex');

    return route.fulfill({
      json: { public_id: publicId, version, signature, width: 1, height: 1 },
    });
  });
}

// any uncaught error in the page fails the test
let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await fakeOutsideServices(page);
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

test('a guest sees the map and the welcome card', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.getByText('Spot it. Share it. Name it.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
});

test('a new member confirms their email, posts a sighting and finds it on the map', async ({
  page,
}) => {
  const username = `smoke_${Date.now().toString(36)}`;
  const email = `${username}@example.com`;

  // sign up
  await page.goto('/signup');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('smoke-password-1');
  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(page.getByText('Confirm your email.')).toBeVisible();

  // posting is blocked until the email is confirmed
  await page.goto('/sightings/new');
  await expect(page.getByText(/once your email is confirmed/i)).toBeVisible();

  // open the link from the email (outside production the api keeps unsent emails)
  const res = await page.request.get(`/api/dev/emails?to=${encodeURIComponent(email)}`);
  const { emails } = (await res.json()) as { emails: { text: string }[] };
  const link = emails[0]!.text.match(/\/verify-email\?token=[\w-]+/)![0];

  await page.goto(link);
  await expect(page.getByText('Email confirmed')).toBeVisible();

  // post a sighting
  await page.goto('/sightings/new');
  await page.getByLabel('Choose photo').setInputFiles({
    name: 'bird.png',
    mimeType: 'image/png',
    buffer: PIXEL,
  });
  await expect(page.getByText('✓ Photo uploaded')).toBeVisible();

  // the photo has no gps, so the form explains and shows a map to tap
  await expect(page.getByText(/this photo has no location data/i)).toBeVisible();
  await page.locator('.leaflet-container').click();

  await page.getByRole('combobox').fill('House Sparrow');
  await page.getByRole('option', { name: /House Sparrow/ }).click();
  await page.getByRole('button', { name: 'Post sighting' }).click();

  await expect(page).toHaveURL(/\/sightings\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: 'House Sparrow' })).toBeVisible();

  // the same sighting opens in the map's side panel from a shared link
  const id = page.url().split('/').pop()!;
  await page.goto(`/?s=${id}`);
  await expect(page.getByRole('link', { name: 'Open full page →' })).toBeVisible();
});

test('the forgot password page answers without revealing accounts', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();

  await page.getByLabel('Email').fill('nobody-here@example.com');
  await page.getByRole('button', { name: 'Send reset link' }).click();

  await expect(page.getByText(/a reset link is on its way/i)).toBeVisible();
});
