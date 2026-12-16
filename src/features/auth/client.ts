import { createDemoAuth } from './demo-client';
import type { AuthClient } from './types';

/** The one place that decides which sign-in service the app uses. */
export const auth: AuthClient = createDemoAuth();
