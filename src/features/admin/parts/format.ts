const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const moment = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** "22 Dec". The API counts days in UTC. */
export const formatDay = (isoDate: string): string => day.format(new Date(`${isoDate}T00:00:00Z`));

/** "22 Dec, 06:30", on the admin's own clock. */
export const formatMoment = (iso: string): string => moment.format(new Date(iso));

export const formatShare = (share: number): string => `${Math.round(share * 100)}%`;
