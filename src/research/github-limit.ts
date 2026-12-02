import { retried, transientStatus } from '../chain/https.ts';
import type { HttpAnswer, NoteUnread } from '../chain/https.ts';
import { retryingGet } from './source-page.ts';
import type { HttpGet } from './source-page.ts';

/** GitHub's answer that its hourly limit is used up, and when GitHub says it resets. */
type Spent = { readonly answer: HttpAnswer; readonly limit: number | undefined; readonly resetsAt: Date | undefined };

let spent: Spent | undefined;

const header = (answer: HttpAnswer, name: string): string | undefined => {
  const value = answer.headers?.[name];
  return Array.isArray(value) ? value[0] : value;
};

const isGithubApi = (url: string): boolean => new URL(url).hostname === 'api.github.com';

/** A secondary limit, which GitHub lifts in seconds, leaves requests remaining; only the hourly one says none are left. */
function spentOf(url: string, answer: HttpAnswer): Spent | undefined {
  if (!isGithubApi(url) || (answer.status !== 403 && answer.status !== 429)) return undefined;
  if (header(answer, 'x-ratelimit-remaining') !== '0' && !/API rate limit exceeded/i.test(answer.text)) return undefined;
  const [limit, reset] = ['x-ratelimit-limit', 'x-ratelimit-reset'].map((name) => Number(header(answer, name) ?? Number.NaN)) as [number, number];
  return { answer, limit: Number.isSafeInteger(limit) && limit > 0 ? limit : undefined, resetsAt: Number.isSafeInteger(reset) && reset > 0 ? new Date(reset * 1000) : undefined };
}

const clock = (at: Date): string => `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;

function message({ limit, resetsAt }: Spent, withToken: boolean): string {
  const perHour = limit ?? (withToken ? 5000 : 60);
  const minutes = resetsAt === undefined ? undefined : Math.max(1, Math.ceil((resetsAt.getTime() - Date.now()) / 60_000));
  const when = resetsAt === undefined ? 'within the hour' : `at ${clock(resetsAt)} (in ${minutes} minutes)`;
  return [
    `NOTE  GitHub's API limit of ${perHour.toLocaleString('en-US')} requests an hour is used up; it resets ${when}.`,
    '  This run asks GitHub nothing more. Nothing is recorded wrong: each read GitHub refused stays unread, never a finding, and --record writes nothing while one is unread.',
    `  Run the command again ${resetsAt === undefined ? 'in an hour' : `after ${clock(resetsAt)}`}${perHour > 60 ? '.' : ', or raise the limit to 5,000 an hour with a token: pnpm kiss-sign key add github'}`,
  ].join('\n');
}

/** Notes an api.github.com answer: the first that says the limit is spent is told to the caller, with when it resets and what to do. */
export function noteGithubAnswer(url: string, answer: HttpAnswer, withToken: boolean): void {
  if (spent !== undefined) return;
  spent = spentOf(url, answer);
  if (spent !== undefined) console.error(message(spent, withToken));
}

/** The answer that spent GitHub's limit, for an api.github.com request before the reset GitHub stated. */
function whileSpent(url: string): HttpAnswer | undefined {
  if (spent === undefined || !isGithubApi(url)) return undefined;
  if (spent.resetsAt !== undefined && spent.resetsAt.getTime() <= Date.now()) spent = undefined;
  return spent?.answer;
}

/**
 * `retryingGet`, except that GitHub's spent hourly limit is not asked again: no pause of seconds outlasts it. From the
 * first answer that says so until the reset GitHub states, each api.github.com read is noted unread without a request.
 */
export function retryingGetUntilGithubLimit(get: HttpGet, withToken: boolean, note: NoteUnread, pausesMs?: readonly number[]): HttpGet {
  const others = retryingGet(get, note, pausesMs);
  const unread = (url: string, answer: HttpAnswer): HttpAnswer => (note(`${url}: ${transientStatus(answer, true)}`), answer);
  return async (url) => {
    if (!isGithubApi(url)) return others(url);
    const known = whileSpent(url);
    if (known !== undefined) return unread(url, known);
    const answer = await retried(url, () => get(url), (a) => (spentOf(url, a) === undefined ? transientStatus(a, true) : undefined), note, pausesMs);
    if (spentOf(url, answer) === undefined) return answer;
    noteGithubAnswer(url, answer, withToken);
    return unread(url, answer);
  };
}
