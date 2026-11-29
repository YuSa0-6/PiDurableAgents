import * as v from "valibot";
import { EventsPage, GoogleToken, type CalendarEvent } from "./schemas";

export type GoogleSecrets = {
  readonly GOOGLE_CLIENT_ID: string;
  readonly GOOGLE_CLIENT_SECRET: string;
  readonly GOOGLE_REFRESH_TOKEN: string;
};

export type CalendarChanges = {
  readonly events: readonly CalendarEvent[];
  readonly nextSyncToken: string;
  readonly reset: boolean;
};

const EVENTS_URL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

export async function googleAccessToken(secrets: GoogleSecrets): Promise<string> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: secrets.GOOGLE_CLIENT_ID,
      client_secret: secrets.GOOGLE_CLIENT_SECRET,
      refresh_token: secrets.GOOGLE_REFRESH_TOKEN,
    }),
  });
  if (!response.ok) throw new Error(`Google token: ${response.status} ${await response.text()}`);
  return v.parse(GoogleToken, await response.json()).access_token;
}

function eventsPage(accessToken: string, params: URLSearchParams): Promise<Response> {
  return fetch(`${EVENTS_URL}?${params}`, { headers: { authorization: `Bearer ${accessToken}` } });
}

class SyncTokenExpired extends Error {}

function changeParams(syncToken: string | null, now: Date, pageToken?: string): URLSearchParams {
  const params = new URLSearchParams({ singleEvents: "true", maxResults: "250" });
  if (syncToken) params.set("syncToken", syncToken);
  else params.set("timeMin", now.toISOString());
  if (pageToken) params.set("pageToken", pageToken);
  return params;
}

async function changePage(accessToken: string, params: URLSearchParams) {
  const response = await eventsPage(accessToken, params);
  if (response.status === 410) throw new SyncTokenExpired();
  if (!response.ok) throw new Error(`Calendar events: ${response.status} ${await response.text()}`);
  return v.parse(EventsPage, await response.json());
}

async function readChanges(
  accessToken: string,
  syncToken: string | null,
  now: Date,
): Promise<CalendarChanges> {
  const events: CalendarEvent[] = [];
  let page = await changePage(accessToken, changeParams(syncToken, now));
  events.push(...(page.items ?? []));
  while (page.nextPageToken) {
    page = await changePage(accessToken, changeParams(syncToken, now, page.nextPageToken));
    events.push(...(page.items ?? []));
  }
  if (!page.nextSyncToken) throw new Error("Calendar events: no nextSyncToken");
  return { events, nextSyncToken: page.nextSyncToken, reset: syncToken === null };
}

export async function fetchChanges(
  accessToken: string,
  syncToken: string | null,
  now: Date,
): Promise<CalendarChanges> {
  try {
    return await readChanges(accessToken, syncToken, now);
  } catch (error) {
    if (!(error instanceof SyncTokenExpired) || syncToken === null) throw error;
    return readChanges(accessToken, null, now);
  }
}

export async function fetchUpcoming(
  accessToken: string,
  from: Date,
  to: Date,
): Promise<CalendarEvent[]> {
  const params = new URLSearchParams({
    singleEvents: "true",
    orderBy: "startTime",
    timeMin: from.toISOString(),
    timeMax: to.toISOString(),
  });
  const response = await eventsPage(accessToken, params);
  if (!response.ok) {
    throw new Error(`Calendar upcoming: ${response.status} ${await response.text()}`);
  }
  return v.parse(EventsPage, await response.json()).items ?? [];
}

export function startOf(event: CalendarEvent): string {
  return event.start?.dateTime ?? event.start?.date ?? "";
}
