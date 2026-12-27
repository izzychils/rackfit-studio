import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { Page } from '@playwright/test';
import type { State } from '../stand-in/state.ts';
import { OWNER } from '../stand-in/state.ts';

const API = 'http://127.0.0.1:8766/stand-in';
const send = (path: string, state: Partial<State>) => fetch(API + path, { method: 'POST', body: JSON.stringify(state) });

/** Starts the API over, with nothing in it but its admins. */
export const reset = (state: Partial<State> = {}) => send('/reset', state);
export const set = (state: Partial<State>) => send('/set', state);

/** The stand-in only pretends to keep pictures on Cloudinary. This hands over the ones in the repository. */
export async function servePictures(page: Page): Promise<void> {
  await page.route(/_next\/image\?url=https%3A%2F%2Fres\.cloudinary\.com/, async (route) => {
    const source = new URL(route.request().url()).searchParams.get('url') ?? '';
    const body = await readFile(join('public/assets/garments', basename(source))).catch(() => null);
    await (body ? route.fulfill({ body, contentType: 'image/png' }) : route.abort());
  });
}

export async function signIn(page: Page, who = OWNER): Promise<void> {
  await page.goto('/admin/service');
  await page.getByLabel('Work email').fill(who.email);
  await page.getByLabel('Password').fill(who.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** Fills the API with every piece the studio has a shape for, the way an admin would. */
export async function addStudioPieces(page: Page): Promise<void> {
  await signIn(page);
  await page.getByRole('link', { name: 'Pieces', exact: true }).click();
  await page.getByRole('button', { name: 'Add the studio pieces' }).click();
  await page.getByText(/^Added 39 products/).waitFor({ timeout: 60_000 });
}
