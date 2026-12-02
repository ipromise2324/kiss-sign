import type { Language } from '../language.ts';
import type { RegistryEntry } from '../registry.ts';
import type { FreeClaim, ViewChange } from '../template/template.ts';
import type { Alone } from '../price/reference.ts';
import type { Confidence, FindingKind, Phrase, SourceWhy, State, StripLine } from './ledger.ts';
import type { NotCompared } from './listings.ts';
import type { AiTag, AiSourceResult, Reviewed, Span, Who } from './report-page.ts';
import type { PastGroupKind } from './report-past.ts';
import type { OutsideKind } from './study.ts';
import type { MoneyKind } from './trace.ts';

/** Chinese text before a word, or after one, with a space only where the word's own end is in Latin script or a digit. */
const before = (prefix: string, word: string): string => (/^[A-Za-z0-9]/.test(word) ? `${prefix} ${word}` : `${prefix}${word}`);
const after = (word: string, suffix: string): string => (/[A-Za-z0-9]$/.test(word) ? `${word} ${suffix}` : `${word}${suffix}`);
/** A card field in words, and whether the program computes it instead of the signer typing it. */
export type By = { readonly field: string; readonly computed: boolean };

const zhField = (prefix: string, { field, computed }: By): string => before(`${prefix}${computed ? '程式算的' : '你填的'}`, field);
const enField = ({ field, computed }: By): string => `the ${field} ${computed ? 'the program computes' : 'you type'}`;

/** What the perturbation tests saw of the other values they tried in a free place. */
export type FreeTest = 'not-tested' | 'all-failed' | 'tested';

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

const NOT_COMPARED_ZH: Readonly<Record<NotCompared, string>> = {
  'no-slug': '登記沒有寫 DefiLlama 協議，沒辦法比對網站。',
  'no-protocol': 'DefiLlama 找不到登記寫的協議，沒辦法比對網站。',
  'several-protocols': 'DefiLlama 有好幾個協議用登記寫的代號，沒辦法比對網站。',
  'no-suffixes': '程式沒有 Public Suffix List，判斷不了網域。',
  'not-repo': '這個 GitHub 網址不是 repo 的頁面，沒辦法比對。',
  'no-org': '這個 GitHub 網址看不出組織，沒辦法比對。',
  'no-domain': '這個網址沒有可登記的網域，或是共用的主機，沒辦法比對。',
};
const NOT_COMPARED_EN: Readonly<Record<NotCompared, string>> = {
  'no-slug': 'The entry names no DefiLlama protocol, so the site was not compared.',
  'no-protocol': 'DefiLlama lists no protocol under the entry\'s slug, so the site was not compared.',
  'several-protocols': 'DefiLlama lists several protocols under the entry\'s slug, so the site was not compared.',
  'no-suffixes': 'The program has no Public Suffix List to tell the domain.',
  'not-repo': 'This GitHub URL is not a repository page, so it was not compared.',
  'no-org': 'This GitHub URL names no organization, so it was not compared.',
  'no-domain': 'This URL has no registrable domain, or is a shared host, so it was not compared.',
};

/**
 * Of a paged year's transactions with a proven Safe party, how many were found and how many studied; `read`, when each
 * transaction's party was read from the transaction itself, from how many of the found transactions it was read.
 */
export type SafeParties = { readonly found: number; readonly studied: number; readonly read?: number };

/**
 * The block range a newest-first search read completely, with the time of its first and last block when both were
 * read: the whole last year, or the newest blocks when the cap of `cap` pages stopped it first.
 */
export type SearchSpan = { readonly kind: 'year' | 'recent'; readonly from: bigint; readonly to: bigint; readonly time: { readonly from: bigint; readonly to: bigint } | undefined; readonly cap: number };

export const dateOf = (seconds: bigint): string => new Date(Number(seconds) * 1000).toISOString().slice(0, 10);

/** How far a tolerance lets a balance end from the card's amount, such as `up to 2 base units lower or 1 base unit higher`. */
export const toleranceSpan = (less: bigint, more: bigint): string => {
  const units = (n: bigint): string => `${n} base unit${n === 1n ? '' : 's'}`;
  return `up to ${[less > 0n ? `${units(less)} lower` : '', more > 0n ? `${units(more)} higher` : ''].filter((t) => t !== '').join(' or ')}`;
};

/** How a length loses its last digits: `up` for one nothing exceeds, such as the longest seen, `down` for one nothing is below, not at all for a limit. */
type Rounding = 'up' | 'down' | 'exact';
type Unit = 'second' | 'minute' | 'hour' | 'day' | 'year';
/** Each unit, its seconds, and how many of it a length fills before it is said in that unit. */
const LENGTHS: readonly (readonly [Unit, bigint, bigint])[] = [['year', 365n * 86400n, 2n], ['day', 86400n, 1n], ['hour', 3600n, 1n], ['minute', 60n, 1n], ['second', 1n, 0n]];

/**
 * A length of time in the largest unit it fills, years from two on: in tenths when that says it exactly, such as
 * `1.5 hours`, or else with the units under it, such as `1 hour 30 minutes 36 seconds`, a rounded one to the next unit
 * alone, such as `1 hour 31 minutes`.
 */
function durationText(seconds: bigint, rounding: Rounding, unit: (n: string, of: Unit) => string): string {
  const at = LENGTHS.findIndex(([, length, from]) => seconds >= from * length);
  const [name, of] = LENGTHS[at] as (typeof LENGTHS)[number];
  const tenths = (seconds * 10n) / of;
  if (tenths * of === seconds * 10n) return unit(`${grouped(tenths / 10n)}${tenths % 10n === 0n ? '' : `.${tenths % 10n}`}`, name);
  if (rounding !== 'exact') {
    const [, part] = LENGTHS[at + 1] as (typeof LENGTHS)[number];
    return durationText((rounding === 'up' ? (seconds + part - 1n) / part : seconds / part) * part, 'exact', unit);
  }
  let left = seconds;
  const said = LENGTHS.slice(at).flatMap(([each, length]) => {
    const n = left / length;
    left %= length;
    return n === 0n ? [] : [unit(grouped(n), each)];
  });
  return said.join(' ');
}

const opposite = (rounding: Rounding): Rounding => (rounding === 'up' ? 'down' : rounding === 'down' ? 'up' : 'exact');
const grouped = (n: bigint): string => n.toString().replace(/\B(?=(\d{3})+$)/g, ',');
const ZH_UNITS = { second: '秒', minute: '分鐘', hour: '小時', day: '天', year: '年' } as const;
const zhDuration = (seconds: bigint, rounding: Rounding): string => durationText(seconds, rounding, (n, of) => `${n} ${ZH_UNITS[of]}`);
const enDuration = (seconds: bigint, rounding: Rounding): string => durationText(seconds, rounding, (n, of) => `${n} ${of}${n === '1' ? '' : 's'}`);

const ZH = {
  /** Joins the items of a list the way prose does: `a、b` in Chinese, `a, b` in English. */
  sep: '、',
  list: (items: readonly string[]): string => items.join('、'),
  sentences: (items: readonly string[]): string => items.join(''),

  tag: { research: 'AI 研究', ai: 'AI', safe: 'AI 研究：可以用', caution: 'AI 研究：要小心' } satisfies Record<AiTag, string>,
  strip: { sources: '交易地址', reference: '參考地址', abi: '原始碼驗證', code: '合約沒被換掉', params: '參數保護', trace: '呼叫追蹤', providers: '雙節點比對' } satisfies Record<StripLine | 'reference' | 'providers', string>,
  kind: {
    token: '代幣',
    vault: '金庫',
    router: '路由合約',
    multisend: 'MultiSend',
    adapter: '轉接合約',
    factory: '工廠合約',
    distributor: '發放合約',
    bridge: '跨鏈橋',
    lending: '借貸合約',
    oracle: '價格來源',
    irm: '利率模型',
    allowance: '授權合約',
    singleton: 'Safe 合約本體',
    pool: '流動性池',
    'pool-manager': '池子管理合約',
    hook: 'Hook 合約',
  } satisfies Record<RegistryEntry['kind'], string>,
  part: { asset: '資產', factory: '工廠', adapter: '轉接合約', lending: '借貸合約', loanToken: '借出代幣', collateralToken: '抵押代幣', oracle: 'oracle', irm: '利率模型', lltv: 'LLTV' },
  field: {
    floor: '最少收到的數量',
    ceiling: '最多付出的數量',
    shares: '股份數',
    amount: '金額',
    address: '地址',
    recipient: '收款人',
    nonce: 'nonce',
    owner: '簽署人',
    threshold: '門檻',
    market: '市場',
    percent: '百分比',
  },
  /** A card field's word with its name, when two fields share the word. */
  named: (word: string, name: string): string => `${word}（${name}）`,
  /** A part of a card field, such as the vault's asset. */
  partOf: (field: string, part: string): string => before(`${field}的`, part),
  typed: (by: By): string => zhField('', by),
  picked: (field: string): string => before('你選的', field),
  atLeastTyped: (by: By): string => zhField('至少', by),
  atMostTyped: (by: By): string => zhField('最多', by),
  exactlyTyped: (by: By): string => zhField('剛好', by),
  equalsTyped: (by: By): string => zhField('等於', by),

  free: {
    scalar: '換成別的值測過，結果不變或交易失敗',
    proof: '合約會驗證它，換成別的值交易就失敗',
    unread: '合約不讀它，換成別的值結果一樣',
    route: '換成別的值測過，會走別的池子，收到的仍不少於卡片',
  } satisfies Record<FreeClaim, string>,
  freeCaught: {
    scalar: '只有效果檢查限制它，而且只透過卡片的數量規則：Safe 給出和收到的數量仍符合這些規則的值都會通過，即使 Safe 因此收到得比較少。測試看到的：',
    route: '只有效果檢查限制它，而且只透過卡片的數量規則：別的路徑只要 Safe 給出和收到的數量仍符合這些規則就會通過，即使價格比較差。測試看到的：',
  } as Readonly<Partial<Record<FreeClaim, string>>>,
  freeReason: (why: string): string => `模板為什麼不檢查它：${why}`,
  cardHolds: '卡片記著這個值，交易裡不同就 MISMATCH',
  bookHolds: '從你的地址簿選，卡片記著完整地址，交易裡不同就 MISMATCH',
  freeNotTested: '沒有測試換過別的值',
  freeAllFailed: '換成別的值測過，每次交易都失敗或不符合卡片',
  freeKeyNotTested: '模板允許任何值，沒有測試換過別的值。',
  freeKeySomeNotTested: '模板允許任何值；其中有些沒有測試換過別的值。',
  freeKeyAllFailed: '換成別的值測過，每次交易都失敗或不符合卡片。',
  freeKey: {
    scalar: '換成別的值，結果一樣或交易失敗。',
    proof: '換成別的值，交易就失敗。',
    unread: '合約不讀它，換成別的值結果一樣。',
    route: '換成別的值會走別的池子，但 Safe 給出和收到的數量仍要符合卡片，否則交易失敗或 MISMATCH。',
  } satisfies Record<FreeClaim, string>,
  freeMember: '訂單裡的值，由雜湊鎖住；模板不限，也不換值測試',
  source: { api: '協議 API', coingecko: 'CoinGecko', factory: '工廠', bounty: 'Immunefi 漏洞賞金範圍', deployer: '部署者' },
  factoryChecks: '工廠和它登記的每一項檢查',
  officialPage: '官方頁',
  docsPage: '文件頁',
  standardPage: (name: string): string => `${name} 標準頁`,
  standardNote: '標準定義這個函式，不代表合約照標準做',
  githubDomains: 'GitHub 驗證網域',
  deployer: (address: string, siblings: readonly string[]): string => `部署者 ${address}${siblings.length === 0 ? '' : `，也部署了 ${siblings.join('、')}`}`,
  confirmed: (places: readonly string[], enough: boolean): string => (places.length === 0 ? '沒有任何地方確認' : `${enough ? '在' : '只在'} ${places.length} 個地方確認：${places.join('、')}`),
  fewConfirmations: (address: Span, places: readonly string[], min: number): Span[] =>
    places.length === 0 ? ['沒有任何地方列出 ', address, `；至少要 ${min} 個。`] : [`只在 ${places.join('、')} 找到 `, address, `；至少要 ${min} 個地方。`],
  readFor: (reads: readonly ReadFor[]): string =>
    `只需 1 個地方確認：它${reads.map((r) => `${r.supports ? '支援' : '是'}${r.field}的${r.price ? '價格來源' : '讀取對象'}`).join('、')}，card new 印出的數字由你確認。`,
  referenceExplain: (counted: number, review: number, siteOnly: readonly string[], price: boolean): string =>
    `${counted === 1 ? '這個參考地址' : `${counted} 個參考地址`}只需 1 個地方確認：交易不會碰到${counted === 1 ? '它' : '它們'}，card new 只從${counted === 1 ? '它' : '它們'}讀一個數字，由你確認。${
      price ? '價格來源錯了會壓低最少收到的數量，只有這組代幣有池子時才會拿池子的平均價格比對。' : '讀錯了，只有你核對 card new 印出的數字才看得出來。'
    }${review === 0 ? '' : `${review} 個有結果要你看，見「待確認」。`}${siteOnly.length === 0 ? '' : `${siteOnly.join('、')} 的網站結果只供參考，留在「地址」，不列入「待確認」。`}`,
  addressGroup: { touched: (n: number): string => `交易會碰到的地址 ${n} 個`, reference: (n: number): string => `參考地址 ${n} 個（不在交易裡）` },
  referenceLead: (price: boolean): string => `填卡片時，程式從這些地址讀${price ? '價格' : '卡片要用的數字'}。交易不會碰到它們。`,
  sourceWhy: (why: SourceWhy): string => {
    switch (why.kind) {
      case 'site-differs': {
        const { found, listed } = why.seen;
        if (found.kind === 'site') return `${why.via === 'bounty' ? '頁面連到' : '網站是'} ${found.site}，${listed.length === 0 ? `DefiLlama 沒有列這個協議的${found.site.startsWith('github.com/') ? ' GitHub 組織' : '網站'}` : `DefiLlama 列的是 ${listed.join('、')}`}。`;
        const given = found.kind === 'none' ? 'Immunefi 沒有給這個計畫網站或 GitHub 組織' : `Immunefi 給的網站 ${found.host} 沒有可登記的網域，或是共用的主機`;
        return `${given}，${listed.length === 0 ? 'DefiLlama 也沒有列這個協議的網站或 GitHub 組織' : `對不到 DefiLlama 列的 ${listed.join('、')}`}。`;
      }
      case 'no-second-source':
        return `網站是 ${why.site}；DefiLlama 沒有列${why.site.startsWith('github.com/') ? ' GitHub 組織' : '網站'}可比，也沒有別的來源證明它屬於這個協議。`;
      case 'site-not-compared':
        return NOT_COMPARED_ZH[why.cause];
      case 'coin':
        return why.named === undefined ? `CoinGecko 在這個地址列了 ${why.coins.join('、')}，登記沒有寫 coingecko id。` : `CoinGecko 在這個地址列的是 ${why.coins.join('、')}，登記的是 ${why.named}。`;
      case 'commit':
        return why.commit.kind === 'unpinned' ? '網址沒有釘在一個 commit 上。' : why.commit.kind === 'unknown' ? `程式查不出 commit ${why.commit.commit} 在不在預設分支上。` : `commit ${why.commit.commit} 不在預設分支 ${why.commit.branch} 上。`;
    }
  },
  seeReview: (reason: string, review: Span): Span[] => [`${reason}見「`, review, '」。'],
  referenceSite: (reason: string): string => `${reason}參考地址的網站結果只供參考，不列入「待確認」。`,

  finding: {
    'site-differs': { title: '網站跟 DefiLlama 列的不同', why: '這個頁面的網域或 GitHub 組織，不是 DefiLlama 列給這個協議的。' },
    'other-coin': { title: '地址跟 CoinGecko 不同', why: 'CoinGecko 在這個地址列的不是登記的那個幣，或列了不只一個。' },
    'other-answer': { title: '協議 API 回的是別的地址', why: '協議 API 在登記的路徑回了另一個地址、沒有地址，或不是 JSON。' },
    'pin-not-run': { title: '鏈上跑的不是登記的程式碼', why: '鏈上在這段區塊範圍跑的程式碼，跟 code pin 記錄的不一樣。' },
    'proof-not-pin': { title: '證明的程式碼不是現在登記的', why: 'ABI 證明用的程式碼，不是 code pin 現在的那一份。' },
    'not-created': { title: '工廠說這個合約不是它建的', why: '登記的工廠合約回答，這個地址不是它建立的，所以它不屬於工廠的協議。' },
    'factory-other-answer': { title: '工廠的回答看不懂', why: '問登記的工廠是否建立了這個合約，它沒有回答 true、false 或一個地址（例如 revert），所以不能說這個合約屬於工廠的協議。' },
    'check-denied': { title: '工廠登記的一項檢查說不是', why: '工廠的 instanceCheck 列出的一個 view，問的不是工廠本身，而是這個合約、它指名的登記合約，或指名它的登記合約；這個 view 回答 false，或回了另一個地址。例如金庫回答 isAdapter 為 false，或轉接合約回答它是為別的金庫建的。' },
    'check-other-answer': { title: '工廠登記的一項檢查的回答看不懂', why: '工廠的 instanceCheck 列出的一個 view 沒有回答 true、false 或一個地址（例如 revert）。' },
    refused: { title: 'ABI 證明被拒絕', why: '重新編譯 Etherscan 上驗證的原始碼，得不到鏈上的程式碼。' },
    'fn-not-in-abi': { title: '模板用的函式不在證明的 ABI 裡', why: '模板對這個合約呼叫或讀取的函式，不在重新編譯得到的 ABI 裡：' },
    'metadata-differs': {
      title: '原始碼不是部署時的那份文字',
      why: '重新編譯後，除了 metadata hash 以外每個 byte 都跟鏈上一樣，所以函式選擇器和參數型別有證明；但 metadata hash 不同，表示 Etherscan 上的原始碼文字（註解、檔名或參數名稱）跟部署時的不一樣，參數名稱沒有證明。',
    },
    'judged-otherwise': { title: '測試交易現在的判定不同', why: '用現在的模板重跑記錄的測試交易，結果跟記錄時不一樣。' },
    'line-not-every': {
      title: '不是每筆過去交易都有這條流程線',
      why: '在呼叫追蹤裡，這條線所在的呼叫底下，不是每筆過去交易都有這個呼叫。流程線必須每筆都成立；會依狀態或選擇走不同路的流程，要用卡片欄位或另一個範本分開。',
    },
    'money-uncovered': { title: '有動到錢的內部呼叫沒有說明', why: '呼叫追蹤裡有一筆動到送出交易者的錢的代幣轉帳、授權或 ETH 轉帳，模板綁定的呼叫和流程線都沒有說明它。' },
    'no-answer': { title: '讀取沒有回應', why: '程式重試後仍讀不到答案，記為 UNVERIFIABLE。' },
    'site-not-compared': { title: '沒辦法比對來源網站', why: 'DefiLlama 找不到這個協議，或網域無法判斷。' },
    'no-second-source': {
      title: '沒有第二個來源',
      why: 'DefiLlama、CoinGecko 的幣資料、Immunefi 和 GitHub 的驗證網域都沒有列出這個網站，CoinGecko 也沒有在這個地址列登記的幣，沒有別的來源能證明這個網站屬於這個協議。',
    },
    'newer-differs': { title: '最新版列的是別的地址', why: '同一個 GitHub 檔案在預設分支最新的版本、或同一個 SDK 在 npm 最新的版本，同一個標籤旁邊列的是另一個地址。協議可能換了合約，或釘選的版本已經過時。' },
    'label-differs': { title: '標籤旁列的是別的地址', why: '登記釘選的官方頁面或 SDK 檔案，在登記寫的標籤旁邊列的是另一個地址，不是這個地址：' },
    'package-differs': { title: 'SDK 套件不是釘選的那一份', why: '下載的 npm 套件 sha256 跟登記釘選的不同，或跟 npm 給的 integrity 不符。' },
    'provenance-other-tarball': { title: 'SDK 的建置證明指向另一個 tarball', why: 'npm 對這個 SDK 版本的建置證明指向另一個 tarball，不是下載的這一份，所以沒有東西證明這份 tarball 是從那個建置來的。' },
    'unexplained-coin': { title: 'CoinGecko 在這個地址列了幣，登記沒有給 id', why: '登記沒有寫 coingecko id，所以程式沒有比對 CoinGecko 在這個地址列的幣是不是這個合約。' },
    'commit-unconfirmed': { title: 'GitHub commit 沒確認', why: '程式沒能確認這個 GitHub 頁面釘在預設分支上的 commit。' },
    'page-not-fetched': { title: '文件頁沒讀到', why: '程式沒有這個文件頁的內容。' },
    'name-not-on-page': { title: '文件頁上找不到這個函式', why: '文件頁的原始網頁裡沒有寫成程式的函式名稱：緊接著括號、放在反引號裡，或自成一行（例如標題、清單項目或表格欄）。只在一般文字裡出現不算。' },
    'no-chain-result': { title: '程式碼區段沒有鏈上結果', why: '這段 code pin 沒有從鏈上讀到判定。' },
    'factory-unread': { title: '沒有讀到工廠的回答', why: '沒有記錄登記的工廠是否建立了這個合約。' },
    'check-unread': { title: '沒有讀到工廠登記的一項檢查', why: '沒有記錄工廠的 instanceCheck 列出的一個 view 的回答，或沒有可以問的對象，例如沒有登記合約指名這個合約。少了它，其他回答說不出這個合約扮演的角色。' },
    'not-pinned': { title: '沒有 code pin', why: '這個合約沒有登記程式碼，簽名時會是 UNVERIFIABLE。' },
    'no-abi-case': { title: '沒有 ABI 證明的紀錄', why: 'testdata/abi 沒有這個合約的 ABI 證明，程式沒有比對它的原始碼。' },
    'compiler-not-pinned': { title: '編譯器沒有釘選', why: '這個合約用的 solc 版本沒有釘選，程式沒有重新編譯它的原始碼。' },
    'pinned-before-spans': { title: 'code pin 沒有區段紀錄', why: '這個 code pin 寫在記錄區塊範圍之前，程式沒有讀鏈上從哪個區塊起跑這份程式碼。' },
    'few-confirmations': { title: '地址確認的地方不夠', why: '' },
  } satisfies { readonly [K in FindingKind]?: { readonly title: string; readonly why: string } },
  needsReview: '要你看',
  flowLine: (n: number): string => `流程線 ${n}`,
  money: {
    sender: '送出方',
    inPast: (n: number): string => `${n} 筆過去交易裡，`,
    transfer: (from: string, to: string, token: string): string => `${after(from, '付了')} ${token} ${before('給', to)}`,
    approve: (from: string, to: string, token: string): string => `${after(from, '讓')} ${to} ${before('動用它的', token)}`,
    eth: (from: string, to: string): string => `${after(from, '付了')} ETH ${before('給', to)}`,
    /** Put before what only some of the transactions did. */
    inSome: (n: number): string => `其中 ${n} 筆裡，`,
    /** A step whose addresses the trace did not keep. */
    unread: (kind: MoneyKind, call: number, token: string): string => {
      const step = {
        transfer: `動了送出方的 ${token}，付給誰沒有讀到`,
        transferFrom: `${before('是送出方做的 transferFrom，搬動', token)}，從誰到誰沒有讀到`,
        approve: `${before('授權別人動用送出方的', token)}，授權給誰沒有讀到`,
        eth: '付了 ETH，付給誰沒有讀到',
      }[kind];
      return `呼叫 ${call} 底下有一步${step}`;
    },
    and: (said: readonly string[]): string => said.join('；'),
    notDescribed: '，模板沒有說明這一步',
    several: (n: number, what: string): string => `${n} 個不同的${what}`,
    addresses: '地址',
    under: (call: number): string => `在呼叫 ${call} 底下。`,
    parties: (pairs: readonly string[], all: number): string => `付款方 → 收款方${all > pairs.length ? `（共 ${all} 組，列出 ${pairs.length} 組）` : ''}：${pairs.join('、')}。`,
  },
  seenIn: (seen: number, of: number): string => `在 ${of} 筆裡看到 ${seen} 筆。`,
  outsideRegistry: (shown: readonly string[], all: number): string => `不在登記表裡的地址${all > shown.length ? `（共 ${all} 個，列出 ${shown.length} 個）` : ''}：${shown.join('、')}。`,
  docSubject: (page: string, fn: Span): Span[] => [`${page} `, fn],
  notInStandard: (standard: string): string => `標準頁上沒有這個函式在 ${standard} 裡的宣告。`,
  span: (n: string): string => `第 ${n} 段`,
  latestBlock: '最新區塊',
  refusedWhy: (why: string): string => ` 原因：${why}。`,
  resultSubject: (source: string | undefined, where: string | undefined): string | undefined => (source === undefined ? where : where === undefined ? source : `${source}（${where}）`),

  noComputation: '無法計算，分母是 0',
  market: (loan: string, collateral: string, lltv: string): string => `${loan} / ${collateral}，LLTV ${lltv}`,
  marketId: '，market id ',
  baseUnits: ' 最小單位',
  baseUnitsOf: (token: string): string => ` 最小單位的 ${token}`,
  decimalsUnread: 'decimals() 沒讀到',

  safe: '你的 Safe',
  role: { sender: '發起', contract: '合約', fixed: '固定的地址', picked: '你選' },
  who: { 'you-type': '你填', 'you-pick': '你選', computed: '程式算', reads: '程式讀鏈上', fixed: '固定', free: '這裡不檢查', bounded: '有上限' } satisfies Record<Who, string>,
  chip: (who: string, field: string): string => `${who}：${field}`,
  whoMeans: { 'you-type': '每次簽名你自己填。', 'you-pick': '每次簽名你從清單裡選。', computed: 'card new 每次簽名從鏈上讀，你核對。', floor: 'card new 每次簽名用價格來源和池子算，你核對；沒有獨立價格可用時，你自己填。', reads: 'verify 每次檢查時在鏈上讀 Safe 的 getOwners() 算出。換成別的值就 MISMATCH。', fixed: '模板定的。改了就 MISMATCH。', bounded: '超過上限就 MISMATCH。', member: '訂單裡的值，由訂單的雜湊鎖住。' },
  whoGroup: { you: '你', program: 'kiss-sign', app: 'app' },
  change: { increases: '增加', decreases: '減少', same: '不變' } satisfies Record<ViewChange, string>,
  inParens: (items: readonly string[]): string => `（${items.join('、')}）`,

  zeroAddress: '無（零地址）',
  fixedAddress: '固定的地址',
  asWord: '，放在 32 bytes 裡、前面補 12 個 0 byte',
  fixedTo: (value: string): string => `固定為 ${value}`,
  fixedValue: '固定值',
  differs: '每筆不同',
  sameAs: (path: Span): Span[] => ['跟 ', path, ' 同一個數'],
  ownerBefore: (owner: string): string => before('Safe 簽署人名單裡排在這個人前面的', owner),
  ownerBeforeShort: (owner: string): string => before('簽署人名單裡排在前面的', owner),
  ownerBeforeHow: '程式在鏈上讀 getOwners() 算出，你不用填',
  priceMax: '價格上限',
  priceMin: '價格下限',
  priceHow: '依卡片的金額和股份數算出，交易裡的要一樣嚴或更嚴',
  atLeastHow: '比這個少就 MISMATCH',
  atMostHow: '比這個多就 MISMATCH',
  within: (seconds: bigint): string => `最多比區塊時間晚 ${zhDuration(seconds, 'exact')}`,
  withinHow: (seconds: bigint): string => `剛好 ${seconds} 秒。區塊時間：還沒執行的交易用 verify 讀到的最新區塊，已執行的用它所在的區塊；更晚就 MISMATCH。`,
  withinLabel: '怎麼算',
  argsOf: (fn: Span): Span[] => [fn, ' 的參數'],
  packed: (bytes: number, parts: number): string => `${bytes} bytes，${parts} 段接在一起`,
  eip712: (struct: Span): Span[] => [struct, ' 的 EIP-712 雜湊'],
  eip712How: 'verify 從 lookup 讀回原文，算出的雜湊要一樣',
  keccak: (fn: Span): Span[] => ['keccak256，', fn],
  items: (n: number): string => `${n} 項`,
  parts: (n: number): string => `${n} 個部分`,
  marketHow: (n: number): string => `${n} 個值，任何一個不同就 MISMATCH`,
  callsThen: (fn: Span): Span[] => ['呼叫 ', fn, '，參數見流程'],
  seeFlow: '見流程',
  any: '不限',

  self: '自己',
  sendEth: '轉 ETH',
  noDataZero: '0 ETH、沒有資料',
  noData: '沒有資料',
  narrateCall: (n: number, target: string, fn: string): string => `呼叫 ${n}：Safe 呼叫 ${target} 的 ${fn}。`,
  narrateEmpty: (n: number, target: string, sendsEth: boolean): string =>
    `呼叫 ${n}：Safe ${sendsEth ? before('轉 ETH 給', target) : before('呼叫', target)}，${sendsEth ? '沒有資料' : '0 ETH、沒有資料'}。`,
  youGet: (token: string | undefined): string => `你得到 ${token ?? '代幣'}`,
  youMayGet: (token: string | undefined): string => `你可能得到 ${token ?? '代幣'}`,
  increases: (contract: string, value: string): string => `${contract} 的 ${value} 增加`,
  result: (text: string): string => `結果：${text}。`,
  emptyHead: (target: string, sendsEth: boolean): string => (sendsEth ? before('轉 ETH 給', target) : `${before('呼叫', target)}，0 ETH、沒有資料`),
  sends: (words: readonly Span[]): Span[] => ['送出 ETH：', ...words],

  all: '全部',
  givesMore: '給出多於 0',
  getsMore: '收到多於 0',
  getsAny: '收到 0 或更多',
  riseOrStay: '可以增加或不變，不能減少',
  getsAtLeast: (by: By): string => zhField('收到的不能少於', by),
  givesAtMost: (by: By): string => `${zhField('給出的不能多於', by)}，Safe 的餘額也不能增加`,
  tolerance: (less: bigint, more: bigint): string =>
    `因為捨入，Safe 最後的餘額可以${[less > 0n ? `低最多 ${less}` : '', more > 0n ? `高最多 ${more}` : ''].filter((t) => t !== '').join(' 或')} 個最小單位`,
  touched: '只能因捨入變動',
  listSep: '；',
  wholeBalance: '全部餘額，交易後一個都不剩',
  directionOnly: '程式只查方向，不查數量',
  toWhom: (to: string): string => before('，給', to),
  safeOf: (token: string): string => `Safe 的 ${token}`,
  replaces: (removed: string, added: string): string => `${before('換掉', removed)}${before('，換成', added)}`,
  adds: (added: string): string => before('多一個', added),
  removes: (removed: string): string => before('少一個', removed),
  unchanged: '不變',
  safeOwners: 'Safe 的簽署人',
  ownersHow: '交易前後各讀一次 getOwners()，其他人不能變',
  safeThreshold: 'Safe 的門檻',
  becomesTyped: (by: By): string => zhField('變成', by),
  thresholdHow: '交易前後各讀一次 getThreshold()',
  readAround: (view: string): string => `${view}，交易前後各讀一次`,
  allowance: (spender: readonly Span[], token: string, permit2: boolean): Span[] => [permit2 ? '透過 Permit2 給 ' : '給 ', ...spender, ` 的 ${token} 授權`],
  usedUp: '交易內用完，不能比交易前高',
  keptForOrder: '留給之後成交的訂單用，不能超過這個數',
  mayRemain: '可以留著，不限數量',
  registryWhy: '登記資料說明為什麼這個合約可以留著授權',
  permit2Expiry: '到期時間記在 Permit2 裡，verify 的網頁會顯示',

  flow: '流程',
  calls: (n: number): string => `${n} 個呼叫`,

  notRead: '讀不到',
  noneFromDefillama: 'DefiLlama 沒給',
  onEthereum: 'Ethereum 上 ',
  listed: '上線',
  listedHow: 'DefiLlama 開始列的日期',
  proxy: { proxy: '是 proxy，可以換實作', 'not a proxy': '不是 proxy', 'not pinned': '沒有 code pin' },
  fromPin: '，從 code pin 讀到',
  fromPinAlone: '從 code pin 讀到',
  contracts: (n: number): string => `${n} 個合約`,
  audits: '稽核',
  incidents: '事故',
  incidentCount: (n: number): string => `${n} 起`,
  incidentsHow: 'DefiLlama hacks 列在這個協議或它上層協議下的',
  noAmount: '金額沒給',
  atBlock: (call: string, block: string): string => `${call}，區塊 ${block}`,
  protocolData: '協議資料',
  notReadShort: '沒讀到',
  noProtocolData: '這份報告的紀錄沒有協議資料：TVL、上線日期、proxy、事故和 facts 都沒有程式結果',
  onChain: '鏈上',
  /** The protocol API among the places the protocol section read. */
  readApi: '協議 API',

  vault: '實例',
  point: { unread: '讀不到', 'no-code': '還沒有程式碼', reverted: 'totalAssets() revert' },
  vaultLead: (vault: Span, command: Span): Span[] => [vault, '：程式記錄的 ', command, ' 輸出，每個數字都同時問兩家節點，只有曾經收過份額的地址名單來自 Alchemy 一家。這裡不換算成美元。'],
  vaultNone: (vault: Span, command: Span): Span[] => [vault, '：沒有 ', command, ' 的記錄。'],
  dateUnknown: '日期不明',
  factory: '工廠',
  answers: (factory: string, check: Span, answer: string): Span[] => [factory, ' 回答 ', check, ` = ${answer}`],
  noFactory: '沒有登記工廠，沒有工廠為它的程式碼背書',
  noFactoryAnswer: (factory: string): string => `沒有記錄到 ${factory} 回答它建立了這個合約`,
  block: (block: string): string => `區塊 ${block}`,
  sizeNow: (view: string): string => `現在的 ${view}`,
  holders: '持有人',
  holderCount: (holders: Span, candidates: Span): Span[] => [holders, ' 個地址持有，曾經收過的 ', candidates, ' 個'],
  largest: '最大持有人',
  ofShares: '占全部股份',
  top10: '前 10 名',

  review: '待確認',
  wallet: '錢包顯示',
  walletArg: {
    assets: '金額',
    amount: '金額',
    value: '金額',
    shares: '股份數',
    deadline: '期限',
    loanToken: '借出代幣',
    collateralToken: '抵押代幣',
    oracle: 'oracle',
    irm: '利率模型',
    lltv: 'LLTV',
    receiver: '收款地址',
    spender: '被授權者',
    referralFeePct: '推薦費比例',
    referralFeeRecipient: '推薦費收款地址',
  },
  descriptorsOf: (n: number, described: readonly string[], without: readonly string[]): string =>
    `呼叫 ${n}：列的是 ${described.join('、')} 的描述檔；${without.join('、')} 沒有描述檔，錢包只顯示原始資料。`,
  walletHides: (n: number, paths: readonly Span[]): Span[] => [`呼叫 ${n}：錢包不顯示 `, ...paths.flatMap((p, i): Span[] => [...(i === 0 ? [] : ['、']), p]), '。'],
  sameTokens: (n: number): string => `呼叫 ${n}：同樣兩種代幣的不同 market，只看錢包分不出來。`,
  safeTxTitle: 'Safe 交易（SafeTx）',
  safeTxCall: 'Call（0）',
  safeTxDelegate: 'Delegate Call（1），呼叫官方 MultiSend',
  officialMultiSendOf: (n: number): string => `官方 MultiSend，是這 ${n} 個 Safe 部署之一：`,
  innerCall: '下面的呼叫 1',
  multisendData: 'MultiSend 打包的呼叫，只顯示原始資料',
  emptyData: '空',
  safeTxHides: (paths: readonly Span[]): Span[] => ['SafeTx：錢包不顯示 ', ...paths.flatMap((p, i): Span[] => [...(i === 0 ? [] : ['、']), p]), '，只有 hash 涵蓋它們。'],
  safeTxWrapped: 'Safe 交易也可以把這一個呼叫包進官方 MultiSend（Delegate Call（1）），verify 一樣接受：這時 to 是官方 MultiSend、value 是 0，呼叫只顯示原始資料。',
  safeTxDescriptorsOf: (described: readonly string[], without: readonly string[]): string =>
    `SafeTx：列的是 ${described.join('、')} 的描述檔；${without.join('、')} 沒有，跑在它上面的 Safe 錢包只顯示原始資料。`,
  throughProxy: (proxy: string, implementations: readonly string[]): string =>
    `${proxy} 是 proxy：Ledger 透過 Ledger 自己的伺服器把它解析成 ${implementations.join(' 或 ')}，才用得上這些描述檔；不解析 proxy 的錢包只顯示原始資料。`,
  ledgerHash:
    '用 Ledger 簽的話，先在 Ethereum app 的設定打開「Transaction hash」：套用描述檔時，要打開它裝置才會顯示 domain hash 和 message hash。比對這兩個 hash 才是 kiss-sign 靠的檢查，解讀看起來再對也要比。',
  ethSent: '送出的 ETH',
  notAnArgument: '不是這個函式的參數',
  noValue: '—',

  checkedWith: (dependents: readonly Span[]): Span[] => ['每次簽名碰到 ', ...dependents, ' 時，程式也確認它的程式碼還是 code pin 記錄的那份。'],
  checkedWhenUsed: '每次簽名，卡片用到它時，程式確認它的程式碼還是 code pin 記錄的那份。',
  readAtLatest: '簽名時不碰；報告另外在最新區塊讀它跑的程式碼，跟 code pin 現在那一份比對。',
  noProof: (checked: readonly Span[]): Span[] => ['沒有呼叫直接打到這個合約，所以沒有 ABI 證明。', ...checked],
  routes: (n: number, provable: boolean): string => `它依函式選擇器把呼叫分給各自的實作${provable ? '' : '，沒有一份程式碼能做 ABI 證明'}。code pin 的 seeds 接到 ${n} 個實作：`,
  route: (address: Span, hash: Span, functions: number): Span[] => [address, '，程式碼 hash ', hash, `，${functions} 個函式`],
  unseeded: '沒有 seed 接到的實作，code pin 沒有記錄，程式也不檢查。',
  addresses: '地址',

  misfit: {
    allowed: (expected: readonly string[]): string =>
      expected.length === 1 ? `模板的 ${expected[0]}` : `模板允許的 ${expected.slice(0, -1).join('、')} 或 ${expected.at(-1)}`,
    to: (actual: Span, allowed: string): Span[] => ['呼叫的合約是 ', actual, `，不是${allowed}`],
    entry: (at: Span, actual: Span, allowed: string): Span[] => [at, ' 是 ', actual, `，不是${allowed}`],
    calls: (template: Span): Span[] => ['呼叫跟模板不同，模板是 ', template],
    items: (at: Span, got: number, expected: number): Span[] => [at, ` 有 ${got} 項，模板是 ${expected} 項`],
    field: (at: Span, expected: Span, actual: Span): Span[] => [at, ' 是 ', actual, '，模板要 ', expected],
    notSender: (at: Span): Span[] => [at, ' 不是送出交易的 Safe 或地址'],
    differs: (at: Span, other: Span): Span[] => [at, ' 跟 ', other, ' 的值不同，模板要兩個一樣'],
    late: (at: Span, seconds: bigint): Span[] => [at, ` 比交易所在區塊的時間晚超過 ${zhDuration(seconds, 'exact')}，模板不允許`],
    trailer: (at: Span): Span[] => ['參數後面多了模板不允許的位元組，在 ', at],
    foreignDelegatecall: 'delegatecall 到不是官方 MultiSend 的合約',
    noncanonical: 'MultiSend 的編碼不標準',
    other: '形狀跟模板不同',
  },
  inCalls: '，呼叫 ',
  noDataParens: '（沒有資料）',
  shortDataParens: (bytes: number): string => `（不呼叫任何函式：${bytes} 位元組資料）`,
  creation: '（建立合約）',
  /** A contract's call with no function: `usdc（沒有資料）`. */
  bareCall: (contract: string, word: string): string => `${contract}${word}`,
  otherContract: '別的合約',
  senderItself: '自己',
  anchor: { mintVault: '鑄造（存款）', mint: '鑄造', burnVault: '銷毀（提款）', burn: '銷毀', transfer: '轉帳' },
  outsideKind: { market: '市場', token: '代幣', vault: '金庫', address: '地址' } satisfies Record<OutsideKind, string>,
  sameShapeBut: (parts: readonly (readonly [Span, string])[]): Span[] => ['形狀一樣，但 ', ...parts.flatMap(([at, kind], i): Span[] => [...(i === 0 ? [] : ['、']), at, ` 用的是 registry 外的${kind}`])],
  otherOperations: (n: number, top: readonly (readonly [Span, number])[], more: boolean): Span[] => [
    `另外 ${n} 筆是別的操作，不列入：`,
    ...top.flatMap(([name, k], i): Span[] => [...(i === 0 ? [] : ['、']), name, ` ${k} 筆`]),
    ...(more ? ['，還有別的'] : []),
    '。',
  ],
  skipped: (n: number): string => `另外 ${n} 筆來自不是 Safe 的合約、執行失敗或讀不到，不列入。`,
  searchCount: (token: string, anchor: string, found: number, studied: number, safes?: SafeParties): string =>
    `搜尋 ${token} 的${/^[A-Za-z]/.test(anchor) ? ' ' : ''}${anchor}，找到 ${found} 筆，研究 ${studied} 筆${
      safes?.read === undefined ? '' : safes.read === found ? '，每一筆都讀取了參與方是否為 Safe' : `，找到的 ${found} 筆中 ${safes.read} 筆讀取了參與方是否為 Safe`
    }${
      safes === undefined ? ''
      : safes.found === 0 ? '，沒有證實為 Safe 的參與方'
      : safes.studied === safes.found ? `，含證實為 Safe 的參與方的 ${safes.found} 筆全數研究`
      : `，含證實為 Safe 的參與方的 ${safes.found} 筆中研究 ${safes.studied} 筆`
    }`,
  searchSpan: ({ kind, from, to, time, cap }: SearchSpan): string => {
    const at = (block: bigint, seconds: bigint | undefined) => `區塊 ${block}${seconds === undefined ? '' : `（${dateOf(seconds)}）`}`;
    const blocks = `${at(from, time?.from)}到${at(to, time?.to)}`;
    if (kind === 'year') return `搜尋了最近一年的每一筆交易，從${blocks}，沒有遺漏。`;
    const length = `${to - from + 1n} 個區塊${time === undefined ? '' : `，約 ${zhDuration(time.to - time.from, 'down')}`}`;
    return `從最新的區塊往回，搜尋了${blocks}的每一筆交易，共 ${length}，沒有遺漏；搜尋到 ${cap} 頁（每頁 1,000 筆）的上限就停止，所以最近一年裡更早的交易沒有搜尋。`;
  },
  searchEtherscanOnly: (count: Span): Span[] => ['只有 Etherscan 搜尋事件，找到 ', count, ' 筆；Alchemy 免費方案的 eth_getLogs 一次只讀 10 個區塊。'],
  searchSame: (same: boolean, counts: Span): Span[] => [same ? 'Alchemy 和 Etherscan 找到的完全一樣' : 'Alchemy 和 Etherscan 找到的不一樣', '（', counts, '）。'],
  amountsTitle: '餘額有沒有剛好照金額變動？',
  amountsLead: '每筆符合的交易都在它的上一個區塊上單獨重跑一次，比較它前後的餘額跟交易寫的金額。',
  amountsTolerance: (less: bigint, more: bigint): string => (less === 0n && more === 0n ? '模板沒有宣告誤差，所以容許 0' : `模板宣告的誤差：最多少 ${less}、多 ${more} 個最小單位`),
  amountsToken: (token: string, n: number, safes: number, eoas: number): string => `${token}：${n} 筆（Safe ${safes} 筆、EOA ${eoas} 筆）`,
  amountsHead: { by: '餘額最後', sender: '寄出方', receiver: '收款方' },
  amountsOutside: (n: number): string => `${n} 個不在 registry 裡的代幣；卡片不能選它們，所以不用確認`,
  amountsBy: (by: bigint): string => (by === 0n ? '剛好' : `${by < 0n ? '少' : '多'} ${by < 0n ? -by : by} 個最小單位`),
  amountsBeyond: (lower: bigint, higher: bigint): string =>
    `寄出方的餘額最多${[lower > 0n ? `少了 ${lower}` : '', higher > 0n ? `多了 ${higher}` : ''].filter((t) => t !== '').join('、')} 個最小單位，超過模板容許的誤差；這樣的交易拿來簽，會是 MISMATCH。`,
  amountsUnfounded: '模板宣告了誤差，但量到的交易都剛好照金額變動：這個誤差沒有證據。',
  amountsUnmeasured: (n: number): string => `另外 ${n} 筆量不到（單獨重跑失敗、跟實際執行的 log 不同，或讀不到）。`,
  past: '過去交易',
  pastWorked: '1. 這個模板的交易以前成功過嗎？',
  pastYes: (times: number, senders: number): string => `成功過，${senders} 個 Safe 一共做過 ${times} 次。`,
  pastNo: '研究過的交易裡沒有 Safe 這樣做過。',
  pastEoa: (times: number, senders: number, oneCall: boolean): string => (times === 0 ? 'EOA：0 次。' : `EOA：${times} 次，來自 ${senders} 個地址${oneCall ? '' : '，各自送模板的一個呼叫'}。`),
  pastNewest: (when: string): string => `${before('最近一次是', when)}。`,
  pastSucceeded: '全部成功執行。',
  pastLinks: (n: number, newest: boolean): string => `${newest ? `最近 ${n} 筆` : `其中 ${n} 筆`}：`,
  pastSucceededWhy: '這些交易是從事件紀錄（log）找到的，失敗的交易不會留下這種紀錄。',
  atBlockNumber: (block: bigint): string => `區塊 ${block}`,
  pastNumbers: '2. app 填的值，一般是多少？',
  pastNoNumbers: '這個模板沒有留任何值給 app 填。',
  pastNoNumberValues: '研究過的交易裡沒有這個值。',
  pastTimeLead: '設在多久之後，從交易所在的區塊起算',
  pastNumberLead: '填的數字',
  pastValueLead: '填的值',
  pastGroup: { 'safe-exact': 'Safe，符合模板', 'safe-differs': 'Safe，別的地方不同', 'eoa-exact': 'EOA，呼叫符合模板', 'eoa-differs': 'EOA，別的地方不同' } satisfies Record<PastGroupKind, string>,
  pastHead: { transactions: '交易', count: '數量', shortest: '最短', smallest: '最小', half: '一半不超過', most: '99% 不超過', longest: '最長', largest: '最大', value: '值', distinct: '不同的值', commonest: '最常見', safe: 'Safe', eoa: 'EOA', what: '哪裡不同', newest: '最近', example: '例子（最多 3 筆）' },
  pastNone: '無',
  pastLimit: (seconds: bigint): readonly [string, string, string] => ['模板上限：', zhDuration(seconds, 'exact'), '。更久就 MISMATCH。'],
  pastNotRecorded: '沒有記錄',
  pastUnrecorded: (group: string, n: number): string => `${group}：另外 ${n} 筆的區塊時間沒有記錄到，不在表裡。`,
  pastZero: (group: string, n: number): string => `${group}：另外 ${n} 筆設成 0，不是一個時間（合約把它當成沒設，或當成區塊本身的時間），不在表裡。`,
  pastNoEnd: (group: string, n: number): string => `${group}：另外 ${n} 筆設成它能存的最大數，也就是沒有期限，不在表裡。`,
  pastMost: (value: Span, times: number): Span[] => [value, `，${times} 筆`],
  pastExact: '完整數字',
  pastExactTime: (path: Span): Span[] => [path, '，單位是秒：'],
  duration: (seconds: bigint, rounding: Rounding): string => (seconds < 0n ? `區塊前 ${zhDuration(-seconds, opposite(rounding))}` : zhDuration(seconds, rounding)),
  pastDiffer: '3. 其他交易哪裡不同？',
  pastDifferLead: (n: number): string => `${n} 筆交易做了這個模板不允許的事。`,
  pastNoDiffer: '研究過的交易裡，沒有這個操作的其他做法。',
  pastDifferShow: (n: number): string => `顯示這 ${n} 種不同`,
  pastSearch: '程式怎麼搜尋',
  pastCallsOther: (calls: Span): Span[] => ['呼叫了別的函式：', calls],
  pastCallsMissing: (missing: Span, calls: Span): Span[] => ['沒有 ', missing, '：只有 ', calls],
  pastCallsExtra: (calls: Span): Span[] => ['除了模板的呼叫，還有別的：', calls],
  pastBatch: (n: number): string => `一次超過 ${n} 個呼叫的批次`,
  pastFieldMany: (at: Span, n: number, expected: Span): Span[] => [at, ` 是 ${n} 種別的值，模板要 `, expected],
  pastEncoding: (at: Span): Span[] => ['資料不是 ', at, ' 的標準編碼'],
  pastEntryMany: (at: Span, n: number, allowed: string): Span[] => [at, ` 是 ${n} 個別的地址，不是${allowed}`],

  prompt: (word: string, name: Span): Span[] => [`${word}（`, name, '）'],
  pickOnly: (only: Span, address: Span): Span[] => ['：它列出可選的合約，每個附完整地址。選 ', only, '，地址是 ', address],
  byName: (name: Span): Span[] => ['列表的編號可能跟別人的不同，照名字選；也可以直接打名字 ', name, ' 。'],
  pickKind: (kind: string, part?: string): string => `：它列出可選的${kind}${part === undefined ? '' : `，只列 registry/markets.json 裡某個市場的${part}`}，每個附完整地址。選你要的那個，名字和完整地址都要對。`,
  pickMarket: '：它列出每個市場的 id、lltv 和每個組成的完整地址。選你要的市場，id 要對。',
  pickAddress: '：它列出你的 Safe 和地址簿裡的名字，每個附完整地址。選你要的那個，完整地址要對。',
  typeNonce: '：打 Safe 交易的 nonce，純數字。',
  typePercent: (a: Span, b: Span): Span[] => ['：打百分比，最多 100，例如 ', a, ' 或 ', b, ' 。'],
  percentPrints: '它在問 [y/N] 之前顯示的卡片列出百分比和 base units（100% 是 10^18），核對數字是你要的。',
  typeThreshold: '：打新的門檻，也就是要幾個簽署人簽才能執行，純數字，至少 1。',
  pickOwner: '：它列出地址簿裡的名字，每個附完整地址。選你要的那個簽署人，完整地址要對。',
  typeAmount: (token: string, a: Span, b: Span): Span[] => [`：打 ${token} 的數量，用整顆幣，例如 `, a, ' ；可以有千位逗號，例如 ', b, ' 。'],
  amountPrints: '它在問 [y/N] 之前顯示的卡片列出整顆和 base units 兩種寫法，核對數字是你要的。',
  orMax: (max: Span, value: string): Span[] => ['也可以打 ', max, `，等於 ${value} base units；card new 會印出模板寫的理由。`],
  margin: (margin: string): string => `，再加 ${margin} 餘裕`,
  aiChose: (what: string, why: string): string => `${what}：由 AI 選定，不是協議或它的 app 定的。理由：${why}`,
  aiChoseNoted: (what: string, noted: boolean): string => `${what}：由 AI 選定，不是協議或它的 app 定的；${noted ? '理由寫在上面的說明。' : '說明裡沒有寫理由。'}`,
  marginChosen: (margin: string): string => `${margin} 的餘裕`,
  liquidityChosen: (pool: string, least: string): string => `池子 ${pool} 的最低流動性 ${least}`,
  limitChosen: (seconds: bigint): string => `${zhDuration(seconds, 'exact')}的上限`,
  trailerChosen: (bytes: number): string => `參數後面最多放行 ${bytes} bytes`,
  toleranceChosen: '這個容許差',
  maxWhy: (why: string): string => `為什麼可以打 max：${why}`,
  computedPrompt: (carried: boolean): string =>
    carried ? '：不用填。協議的 app 自己會填這個值，不會問使用者，所以程式自己算。' : '：不用填。交易裡沒有這個值，所以程式自己算，verify 拿模擬的結果跟它比。',
  computedHow: (fn: Span, token: string, floor: boolean, slippage: string, preset: string, margin: string): Span[] => [
    '它在鏈上讀 ',
    fn,
    `，兩個節點答案一樣才用，印出預期的 ${token} 數量，再${floor ? '少' : '多'} ${slippage}（協議預設的 ${preset}${margin}），${floor ? '無條件捨去' : '無條件進位'}。`,
  ],
  floorPrompt: (sells: Span): Span[] => ['：程式用你選的兩個代幣的獨立價格，替 ', sells, ' 算最少要收到多少。'],
  floorHow: (token: string, preset: string, most: string, margin: string): string => `兩個代幣都有價格來源、又錨定同一個價格時，它問 app 顯示的滑價（按 Enter 是 ${preset}，最多 ${most}），印出讀到的價格，取比較嚴的那個，扣掉滑價和 ${margin} 餘裕，無條件捨去。這個餘裕是程式定的，每組代幣都一樣，留給價格來源本身的誤差和 app 最少收到數量裡的手續費。核對 app 的最少收到數量不低於它印出的 ${token} 數量。`,
  floorPair: (sell: string, buy: string, computes: boolean, feeds: string, second: readonly string[]): string =>
    `${sell} 換 ${buy}：${computes ? '即時檢查都通過時程式算' : '你填，程式拿它比對價格'}，價格來源是 ${feeds}${second.map((clause) => `；${clause}`).join('')}。`,
  secondPool: (pools: string): string => `第二來源是池子 ${pools}`,
  floorAlone: {
    'no-pool': '只有一個價格來源：registry 裡沒有這兩個代幣之間的池子',
    'shared-upstream': '只有一個價格來源：這裡有價格來源本來就讀去中心化交易所，池子和它不算獨立',
    'own-pool': '只有一個價格來源：這兩個代幣之間的池子都是這筆交易可能經過的，模板或卡片寫到它，所以不算獨立價格',
  } satisfies Record<Alone, string>,
  unlessPicked: (pools: string): string => `池子 ${pools} 只在你的卡片沒選到它時才算第二來源`,
  floorLive:
    '「程式算」只在 card new 簽名當下的檢查都通過時成立：每個價格來源夠新、錨定的代幣離錨定價不遠、價格來源和池子的價格相符、池子流動性夠也讀得到。任何一項沒過，它會說是哪一項，改成你填 app 顯示的最少收到數量，而且要填兩次一樣的數量。',
  poolLiquidity: (pool: string, least: string): string => `${pool}（流動性至少 ${least}）`,
  floorRest: (n: number): string => `其他 ${n} 組：兩個代幣裡有一個在 registry 沒有價格來源，所以你填，程式沒有東西可以比。`,
  floorNone: '這份報告裡，卡片能選的代幣沒有任何一組兩邊都有價格來源，所以程式不算：你填 app 顯示的最少收到數量，程式沒有東西可以比。',
  floorTypedPrompt: (sells: Span): Span[] => ['：填 ', sells, ' 最少要收到多少，用整顆幣。'],
  howFilled: '這份報告裡 card new 怎麼填',
  request: '你的要求（建立這個模板時，原文）',
  instanceRequest: '你的要求（加這份報告時，原文）',
  floorElse: (retype: string): string => `其他情況程式不算，你填 app 顯示的最少收到數量：有價格時程式拿它跟價格比，比價格低超過 ${retype} 或價格有疑問就要再填一次一樣的數量；有代幣沒有價格來源時，程式說沒有東西可以比。`,
  presetSource: (source: Span): Span[] => ['預設值的來源：', source, '。核對印出的預期數量跟最後的數字合理。'],

  next: '下一步',
  trial: (vault: boolean): string => `（第一次用這個模板${vault ? '或這個合約' : ''}，先用小額）`,
  openSources: (addresses: Span): Span[] => ['核准前，到「', addresses, '」逐一打開每個地址的來源，確認每個網域都是協議自己的，而且頁面上列著這個地址。'],
  approveSay: '第一次用這個模板，或模板改過之後，先核准它',
  approveThen: (y: Span): Span[] => ['它印出模板、GitHub 上 main 的 commit 和模板的 keccak256。是你審過的那份才回答 ', y, '。'],
  ownerBook: '先把要加、要移除或要換的簽署人加進地址簿。名字自己取，用小寫英文和 - 連接；地址從聊天以外的來源取得',
  recipientBook: '收款人不是你的 Safe 時，先把它加進地址簿。名字自己取，用小寫英文和 - 連接；地址從聊天以外的來源取得',
  bookThen: (ask: Span, y: Span, recipient: boolean): Span[] => ['它印出名字和完整地址，問 ', ask, ' 。每個字元都跟聊天以外的來源核對過才打 ', y, recipient ? ' 。同一個收款人只要加一次。' : ' 。同一個人只要加一次。'],
  makeCard: '做卡片',
  cardNewStops: (templates: Span, registry: Span, pull: Span): Span[] => ['你這份 clone 的 ', templates, ' 或 ', registry, ' 跟 GitHub 上的 main 不一樣時，它什麼都不問就停下，叫你先跑 ', pull, ' 。'],
  sealSay: (ask: Span, y: Span): Span[] => ['它印出整張卡片，每個名字都附完整地址，最後問 ', ask, ' 。全部是你要的才打 ', y, ' 。'],
  sealThen: (sealed: Span): Span[] => ['它印出 ', sealed, ' ，這是卡片的 hash，下一步要用。'],
  propose: (trial: string): string => `在 Safe web app 提出交易${trial}，複製它的 safeTxHash，然後跑`,
  onMatch: (match: Span): Span[] => [match, '：它印出 safeTxHash 和一個網頁的路徑，網頁上有 domain hash、message hash 和比對清單，往下走。'],
  onMismatch: (mismatch: Span, unverifiable: Span, review: Span): Span[] => [mismatch, ' 或 ', unverifiable, '：不要簽。看它列出的檢查，再看本報告「', review, '」裡 AI 的判斷，可能說明原因。'],
  hardened: '加強等級：在獨立電腦上跑',
  hardenedThen: (verify: Span): Span[] => ['它算出的 hash 跟硬體錢包比對；它的網頁上的比對清單跟 ', verify, ' 網頁上的逐列比對。'],
  compareHashes: (verify: Span): Span[] => ['硬體錢包上的 domain hash 和 message hash，跟 ', verify, ' 網頁上的逐字比對，一樣才簽。'],
  onlyCalls: (n: number): string => `交易只有這 ${n} 個呼叫，MultiSend 也一個個解開`,
  everyArgument: '每個參數符合上面的規則，重新編碼要一模一樣',
  gives: (token: string, amount: { readonly kind: 'card' | 'at-most'; readonly by: By } | { readonly kind: 'all' | 'positive' }): string =>
    `模擬後 Safe 給出的 ${token} ${amount.kind === 'card' ? zhField('剛好是', amount.by) : amount.kind === 'at-most' ? zhField('不多於', amount.by) : amount.kind === 'all' ? '是全部餘額' : '多於 0'}`,
  toleranceLine: (token: string, tolerance: string): string => `模擬後 Safe 的 ${token}：${tolerance}`,
  gets: (token: string, atLeast: By | undefined): Span[] => [`模擬後 Safe 收到 ${token}`, ...(atLeast === undefined ? [] : [zhField('，不少於', atLeast)])],
  getsAnyAmount: (token: string): string => `模擬後 Safe 的 ${token} 可以增加或不變，不能減少`,
  noBalanceChange: '模擬後 Safe 的餘額一點都不能變',
  nonceIs: 'Safe 交易的 nonce 是',
  safeSettings: '模擬前後讀 Safe 的簽署人和門檻：只變卡片上寫的那一項；模組、guard、fallback handler、singleton 都不能變',
  noAllowance: '沒有任何授權在交易後變高',
  allowanceKeptFor: (spenders: readonly string[]): string => `除了留給 ${spenders.join('、')} 的授權最多是你填的數量，沒有任何授權在交易後變高`,
  allowanceKept: '除了上面「交易後」列出可以留著的授權，沒有任何授權在交易後變高',
  /** A view's changes after its name: each value and what it must do. */
  viewChanges: (changes: readonly (readonly [string, string])[]): string => `：${changes.map(([value, change]) => `${value} ${change}`).join('、')}`,
  equalsTypedList: (by: By): string => zhField('等於', by),
  pinned: '卡片用到的每個登記合約，程式碼還是 code pin 記錄的那份',

  unrecorded: '模板有不限的參數，但沒有換值測試的記錄，程式沒有測過它們。',
  allBound: (member: boolean): string =>
    `${member ? '交易裡不限的值只在簽的訂單裡，由雜湊鎖住，不換值測試。' : ''}模板沒有不限的參數：每個參數都綁定卡片或固定值，沒有參數要換值測試，所以沒有換值測試的記錄。每次簽名，verify 都把每個綁定的參數逐一改掉，確認都變成 MISMATCH。`,
  sourcesOk: (counted: number, min: number): string =>
    `${counted === 1 ? '這個地址' : `${counted} 個地址都`}至少在 ${min} 個地方確認：官方頁（GitHub 上的檔案算它的 GitHub 組織，跟文件網站是不同的地方）、協議 API、CoinGecko、登記工廠（連同它的檢查問到的其他合約）、Immunefi 漏洞賞金範圍、釘選的 SDK 套件或共用的部署者列出同一個地址。`,
  sourcesSome: (failed: number, passed: number, min: number): string =>
    `${failed === 0 ? '' : `${failed} 個地址有結果要你看，見「待確認」。`}${passed === 0 ? '' : passed === 1 ? `另外那個地址至少在 ${min} 個地方確認。` : `其餘 ${passed} 個都至少在 ${min} 個地方確認。`}`,
  abiExplain: (notCalled: readonly string[], unprovable: readonly string[], masked: readonly string[]): string =>
    `Etherscan 上驗證的原始碼用固定版本的編譯器重新編譯，跟鏈上的程式碼一模一樣，所以解碼交易用的函式定義確實屬於這些合約。${
      masked.length === 0 ? '' : `${masked.join('、')} 重新編譯後只有 metadata hash 跟鏈上不同，所以函式選擇器和參數型別有證明，算通過；參數名稱沒有證明。`
    }${
      notCalled.length === 0 ? '' : `${notCalled.join('、')} 沒有呼叫直接打到，也不用它的函式定義解碼，所以沒有證明，不算在內；它跑的程式碼在「合約沒被換掉」比對。`
    }${unprovable.length === 0 ? '' : `${unprovable.join('、')} 依函式選擇器把呼叫分給各自的實作，沒有一份程式碼能證明，不算在內；它的 routes 在「合約沒被換掉」比對。`}`,
  codeExplain: (one: boolean, reportOnly: readonly string[], today: readonly string[], routed: readonly string[]): string =>
    `每次簽名都確認卡片用到的${one ? '這個合約' : '每個合約'}還是研究時那份程式碼。被升級或換掉就擋下。${reportOnly.length === 0 ? '' : `${reportOnly.join('、')} 簽名時不碰，只有報告比對它的程式碼。`}${
      today.length === 0 ? '' : `${today.join('、')} 沒有 ABI 證明比對它今天的程式碼，報告另外在最新區塊讀它跑的程式碼，跟 code pin 現在那一份比對。`
    }${routed.length === 0 ? '' : `${routed.join('、')} 依函式選擇器把呼叫分給各自的實作：seeds 接到的每個實作和它的函式清單也一樣確認，沒有 seed 接到的實作不檢查。`}`,
  paramsExplain: (counted: number, eoas: number): string =>
    `程式把 ${counted} 筆測試交易的每個綁定參數逐一改掉，都要變成 MISMATCH；不限的參數換成別的值，結果要跟原本一樣。${eoas === 0 ? '' : `其中 ${eoas} 筆是 EOA 送的，不是 Safe：它們測得到模板的呼叫，測不到只有 Safe 才有的設定、nonce、delegatecall，以及 Safe 交易自己的欄位（gas 和退款欄位都填 0）。`}`,
  /** Follows a test transaction's name in a row title. */
  eoaTx: '（EOA 的交易）',
  noTests: '沒有測試',
  providersExplain:
    '鏈上資料都同時問兩家節點，答案不一樣就不給結果。研究時有三種資料只有一個來源，都不會影響判定：過去交易的呼叫追蹤（drpc）、搜尋過去交易（Alchemy 或 Etherscan 找到的都算，找事件只用 Etherscan），和金庫曾經收過份額的地址名單（Alchemy，每個地址的餘額仍問兩家）。',
  traceExplain: (passed: number, counted: number, untested: number): string =>
    `程式在過去交易的呼叫追蹤裡找 AI 寫的每條流程線，也確認每筆動到錢的內部呼叫都有模板或流程線說明；${counted} 項裡 ${passed} 項通過${untested === 0 ? '' : `，另有 ${untested} 條線只對看過的代幣確認，不計入`}。追蹤只來自 drpc，其中代幣的轉帳和授權都跟兩家節點都同意的收據核對過。`,
  usage: 'AI 用量',
  usageUnmeasured: '這份報告的 AI 用量未量測。',
  usageCalls: (models: string, calls: number, minutes: number): string => `${models} 用 ${calls} 次呼叫、${minutes} 分鐘做出這份報告。`,
  usageItem: '項目',
  usageTokens: 'token',
  usageReread: '重複讀取（cache 讀取）',
  usageFresh: '新讀入（input 與 cache 寫入）',
  usageOutput: 'output',
  usageTotal: '總共',
  usagePartial: '這次只重跑過去交易的搜尋，用量只算這部分。',
  usageSource: '來源：Claude Code 對話紀錄裡 API 回報的用量，不含協調者。這些數字程式不檢查。',
  footer: (command: Span, sources: readonly Span[], fetched: string, test: Span, notes: string, usage: boolean): Span[] => [
    '由 ',
    command,
    ' 從 ',
    ...sources.flatMap((s, i): Span[] => [...(i === 0 ? [] : ['、']), s]),
    ` 寫出，資料在 ${fetched} 讀取。不要手改；`,
    test,
    ` 會重算並比對。${notes} 是 AI 寫的，標 AI 的文字沒有程式檢查。${usage ? '用量的數字程式也不檢查。' : ''}`,
  ],

  state: { ok: '通過', warn: '注意', bad: '不通過', na: '沒資料可比', ask: 'AI 判斷' } satisfies Record<State | 'ask', string>,
  phrase: {
    unread: '讀不到',
    'other-address': '是另一個地址',
    'other-site': '是另一個網站',
    'nothing-to-compare': '沒資料可比',
    'not-created': '工廠說不是它建的',
    'check-denied': '工廠登記的一項檢查說不是',
    'not-on-page': '頁上沒有這個函式',
    'not-listed': '沒列出這個地址',
    'other-file': '是另一份檔案',
    'no-provenance': '沒有建置證明',
    'creation-unproven': '證明不了是誰部署',
    'deployer-alone': '沒有已確認的合約同一個部署者',
    'url-holds-address': '網址含地址',
  } satisfies Record<Phrase, string>,
  aiResult: { pass: 'AI 判斷：沒問題', attention: 'AI 判斷：要注意', fail: 'AI 判斷：有問題' } satisfies Record<AiSourceResult, string>,
  reviewed: { confirmed: 'AI 已確認', concern: 'AI 有疑慮' } satisfies Record<Reviewed, string>,
  confidence: { high: '高信心', medium: '中信心', low: '低信心' } satisfies Record<Confidence, string>,
  sourceLink: (n: number | undefined): string => `來源${n === undefined ? '' : ` ${n}`}`,
  explain: '說明',
  advice: '建議',
  onlyIn: '這份報告只有繁體中文版。',
  contents: '目錄',
  diagramTitle: '交易流程',
  scrollTo: (last: string): string => `圖可以左右滑動，最右邊是 ${last}`,
  docs: '文件：',
  fixedFold: (n: number): string => `${n} 個固定的值；改了任何一個都是 MISMATCH`,
  /** Text around a code span the renderer puts between the two. */
  callsLead: '下面逐一列出交易的每個呼叫。每個參數都寫出由誰決定、它的值或必須符合的規則，以及它的作用。',
  flowLead: '實線是 Safe 發出的呼叫、模板綁定的內部呼叫，和程式在過去交易裡看到的流程線；虛線是還沒核對的 AI 研究；綠線是你得到的。',
  seenOf: (seen: number, of: number): string => `${of} 筆中 ${seen} 筆`,
  seenByToken: (field: string, tested: readonly string[], untested: readonly string[]): string => `${field}：${[...tested, ...(untested.length === 0 ? [] : [`沒有交易用過 ${untested.join('、')}`])].join('、')}`,
  inner: (text: string): string => `［${text}］`,
  sentence: (text: string): string => `${text}。`,
  tokensOf: (field: string, tokens: string): string => `${field} ${tokens}`,
  onlyTokens: (tokens: readonly string[]): string => `（只看過 ${tokens.join('；')}）`,
  legendSomeTokens: (counts: readonly Span[]): Span[] => ['只對看過的代幣兩邊都確認：程式在過去交易的呼叫追蹤裡看到這條線（', ...counts, '），AI 也讀過合約原始碼；沒有交易用過的代幣還不算確認。每條線旁的說明是 AI 寫的。'],
  legendConfirmed: (counts: readonly Span[]): Span[] => ['兩邊都確認：程式在過去交易的呼叫追蹤裡看到這條線（', ...counts, '），AI 也讀過合約原始碼；每條線旁的說明是 AI 寫的。'],
  legendPartial: (counts: readonly Span[]): Span[] => ['程式只在部分過去交易的呼叫追蹤裡看到這條線（', ...counts, '），所以還不算確認。'],
  traceNote: '呼叫追蹤只顯示過去交易走過的路；合約可能依當時狀態走別條路，簽名時保護你的是效果檢查。',
  whoDecides: '每個值由誰決定',
  safeTx: 'Safe 交易',
  afterTx: '交易後',
  noAssets: 'Safe 不給出、也不收到任何資產：模擬後 Safe 的餘額有任何變化，都是 MISMATCH。',
  readSources: (date: string): string => `程式在 ${date} 讀 `,
  sourcesJoin: (i: number, n: number): string => (i === 0 ? '' : i === n - 1 ? '和' : '、'),
  sourcesEnd: '。標 AI 研究的是 AI 查的。',
  monthly: '每月的 totalAssets',
  month: (month: number): string => `${month}月`,
  barTitle: (date: string, words: string): string => `${date}：${words}`,
  chartDesc: (months: number, span: string, most: string): string => `${months} 個月，${span}，最高 ${most}`,
  chartSpan: (from: string, to: string): string => `${from} 到 ${to}`,
  highest: (most: string): string => `最高 ${most}`,
  monthsFigures: (n: number): string => `${n} 個月的數字`,
  nothingToReview: '沒有要你看的結果。',
  grade: { key: '重要', reference: '參考' },
  gradeName: '等級：',
  reviewLead: '每一項 AI 都先查過，附上建議。',
  seeSource: '看來源',
  details: '細節',
  multisendLead: (n: number): readonly [string, string] => [`這筆 Safe 交易用 MultiSend 打包 ${n} 個呼叫，沒有描述檔解得開打包在裡面的呼叫，所以請比對裝置上的 domain hash 和 message hash，跟 `, ' 產生的頁面上的是否一樣。'],
  noDataLead: '這筆交易的呼叫沒有資料，沒有函式可以用 ERC-7730 描述檔解讀。',
  walletLead: '支援 ERC-7730 的 Ledger 先用描述檔顯示 Safe 交易（SafeTx），再顯示裡面的呼叫。',
  walletRules: '右邊是模板的規則，不是描述檔的文字。',
  noDescriptor: '沒有描述檔列出這個地址，錢包只顯示原始資料',
  siteOk: (slug: string | undefined): string => `網站屬於 ${slug}`,
  siteNot: (phrase: string): string => `網站：${phrase}`,
  newestOk: (where: string): string => `最新版（${where}）也列這個地址`,
  newestNot: (where: string, phrase: string): string => `最新版（${where}）：${phrase}`,
  newestOther: (where: string, others: readonly string[]): string => `最新版（${where}）在同一個標籤旁列的是 ${others.join('、')}`,
  labelOther: (others: readonly string[]): string => `標籤旁列的是 ${others.join('、')}`,
  compared: ['（', ' 對照）'] as readonly [string, string],
  aiChecked: (n: number, judgment: string): string => `AI 補查 ${n} 處 · ${judgment}`,
  foldedAddresses: (n: number): string => (n === 1 ? '另外 1 個地址沒有要你看的結果' : `另外 ${n} 個地址都沒有要你看的結果`),
  noPast: '這個操作沒有研究過去交易。',
  compare: '比對',
  compareHashesWhat: 'domain hash 和 message hash，都是 0x 開頭 64 個字元',
  automatic: '程式每次簽名自動做的事',
  addressRule:
    '每個地址至少要在兩個地方確認：官方頁（GitHub 上的檔案算它的 GitHub 組織，跟文件網站是不同的地方）、協議 API、CoinGecko、登記工廠（連同它的檢查問到的其他合約）、Immunefi 漏洞賞金範圍、釘選的 SDK 套件或共用的部署者列出同一個地址。高信心：沒有要你看的結果，確認的地方有官方頁，code pin 也在鏈上確認過。中信心：沒有要你看的結果，但確認的地方沒有官方頁，或少了 code pin 的確認。低信心：有結果要你看。標「–」的是那個來源沒資料，只是不算確認，不是問題；來源下面的「網站」行標「–」，不影響那個來源算不算確認。AI 補查不改變信心等級。',
  addressRuleLabel: '信心等級說明',
  descriptors: 'ERC-7730 描述檔',
  addressCount: (n: string): string => `${n} 個`,
  pageTitle: (id: string): string => `${id} 報告`,
};

export type Words = typeof ZH;

/**
 * A card field `card new` reads an entry for: as the price of a floor, or as a computed field's read; `supports` when
 * the entry is not read itself but an attribute or dependency of one that is. `field` is the field's name, or its word.
 */
export type ReadFor = { readonly field: string; readonly price: boolean; readonly supports: boolean };

const EN: Words = {
  sep: ', ',
  list: (items) => items.join(', '),
  sentences: (items) => items.join(' '),

  tag: { research: 'AI research', ai: 'AI', safe: 'AI research: OK to use', caution: 'AI research: be careful' },
  strip: { sources: 'Transaction addresses', reference: 'Reference addresses', abi: 'Source verified', code: 'Code unchanged', params: 'Parameter checks', trace: 'Call traces', providers: 'Two providers' },
  kind: {
    token: 'token',
    vault: 'vault',
    router: 'router',
    multisend: 'MultiSend',
    adapter: 'adapter',
    factory: 'factory',
    distributor: 'distributor',
    bridge: 'bridge',
    lending: 'lending contract',
    oracle: 'price source',
    irm: 'interest rate model',
    allowance: 'allowance contract',
    singleton: 'Safe singleton',
    pool: 'pool',
    'pool-manager': 'pool manager',
    hook: 'hook',
  },
  part: { asset: 'asset', factory: 'factory', adapter: 'adapter', lending: 'lending contract', loanToken: 'loan token', collateralToken: 'collateral token', oracle: 'oracle', irm: 'interest rate model', lltv: 'LLTV' },
  field: {
    floor: 'minimum to receive',
    ceiling: 'maximum to pay',
    shares: 'shares',
    amount: 'amount',
    address: 'address',
    recipient: 'recipient',
    nonce: 'nonce',
    owner: 'signer',
    threshold: 'threshold',
    market: 'market',
    percent: 'percent',
  },
  named: (word, name) => `${word} (${name})`,
  partOf: (field, part) => `${part} of the ${field}`,
  typed: (by) => enField(by),
  picked: (field) => `the ${field} you pick`,
  atLeastTyped: (by) => `at least ${enField(by)}`,
  atMostTyped: (by) => `at most ${enField(by)}`,
  exactlyTyped: (by) => `exactly ${enField(by)}`,
  equalsTyped: (by) => `equals ${enField(by)}`,

  free: {
    scalar: 'tested with other values: the same result or the transaction fails',
    proof: 'the contract verifies it; another value makes the transaction fail',
    unread: 'the contract does not read it; another value gives the same result',
    route: 'tested with other values: it takes other pools and still receives no less than the card',
  },
  freeCaught: {
    scalar: "Only the effects check limits it, and only through the card's amount rules: a value that keeps what the Safe gives and gets within them passes, even if the Safe then gets less. What tests saw: ",
    route: "Only the effects check limits it, and only through the card's amount rules: another route that keeps what the Safe gives and gets within them passes, even at a worse price. What tests saw: ",
  },
  freeReason: (why) => `Why the template leaves it open: ${why}`,
  cardHolds: 'the card holds it; another value in the transaction is a MISMATCH',
  bookHolds: 'picked from your address book; the card holds the full address, and another one in the transaction is a MISMATCH',
  freeNotTested: 'no test tried another value',
  freeAllFailed: 'tested with other values: each time the transaction failed or did not match the card',
  freeKeyNotTested: 'The template allows any value; no test tried another.',
  freeKeySomeNotTested: 'The template allows any value; for some of these, no test tried another.',
  freeKeyAllFailed: 'Every other value tested made the transaction fail or not match the card.',
  freeKey: {
    scalar: 'Another value gives the same result or the transaction fails.',
    proof: 'Another value makes the transaction fail.',
    unread: 'The contract does not read it, so another value gives the same result.',
    route: 'Another value takes other pools, but what the Safe gives and receives must still match the card, or the transaction fails or is a MISMATCH.',
  },
  freeMember: 'a value in the order, locked by its hash; the template allows any value and no perturbation test tries another',
  source: { api: 'protocol API', coingecko: 'CoinGecko', factory: 'factory', bounty: 'Immunefi bug bounty scope', deployer: 'deployer' },
  factoryChecks: 'factory and every check it declares',
  officialPage: 'official page',
  docsPage: 'docs page',
  standardPage: (name) => `${name} standard's page`,
  standardNote: 'the standard defines this function; that does not mean the contract follows the standard',
  githubDomains: 'GitHub verified domains',
  deployer: (address, siblings) => `deployer ${address}${siblings.length === 0 ? '' : `, which also deployed ${siblings.join(', ')}`}`,
  confirmed: (places, enough) =>
    places.length === 0 ? 'Confirmed nowhere' : `Confirmed in ${enough ? '' : 'only '}${places.length} ${plural(places.length, 'place', 'places')}: ${places.join(', ')}`,
  fewConfirmations: (address, places, min) =>
    places.length === 0
      ? ['Found nowhere: ', address, `; at least ${min} ${plural(min, 'place is', 'places are')} needed.`]
      : [`Found only in ${places.join(', ')}: `, address, `; at least ${min} ${plural(min, 'place is', 'places are')} needed.`],
  readFor: (reads) => `Needs 1 place: ${reads.map((r) => `it ${r.supports ? 'supports' : 'is'} the ${r.price ? 'price source' : 'read'} for the ${r.field}`).join(' and ')}, and you confirm the number card new prints.`,
  referenceExplain: (counted, review, siteOnly, price) =>
    `${counted === 1 ? 'This reference address needs' : `These ${counted} reference addresses need`} 1 place: the transaction never touches ${counted === 1 ? 'it' : 'them'}, and card new only reads a number from ${counted === 1 ? 'it' : 'them'}, which you confirm. ${
      price ? "A wrong price source lowers the minimum, and a pool's mean price checks it only when the pair has a pool." : 'A wrong read changes that number, and only your check of what card new prints catches it.'
    }${review === 0 ? '' : ` ${review} ${plural(review, 'has', 'have')} results for you to review; see "To review".`}${siteOnly.length === 0 ? '' : ` The site results of ${siteOnly.join(', ')} are for reference: they stay under "Addresses", not under "To review".`}`,
  addressGroup: { touched: (n) => `Addresses the transaction touches ${n}`, reference: (n) => `Reference addresses ${n} (not in the transaction)` },
  referenceLead: (price) => `When you fill in the card, the program reads ${price ? 'prices' : 'the numbers the card needs'} from these addresses. The transaction never touches them.`,
  sourceWhy: (why) => {
    switch (why.kind) {
      case 'site-differs': {
        const { found, listed } = why.seen;
        if (found.kind === 'site') {
          const lists = listed.length === 0 ? `DefiLlama lists no ${found.site.startsWith('github.com/') ? 'GitHub organization' : 'website'} for the protocol` : `DefiLlama lists ${listed.join(', ')}`;
          return `${why.via === 'bounty' ? 'The page links to' : 'The site is'} ${found.site}; ${lists}.`;
        }
        if (found.kind === 'none') return listed.length === 0 ? 'Immunefi gives this program no website or GitHub organization, and DefiLlama lists none for the protocol.' : `Immunefi gives this program no website or GitHub organization to match ${listed.join(', ')}, which DefiLlama lists.`;
        const given = `The website Immunefi gives, ${found.host}, has no registrable domain or is a shared host`;
        return listed.length === 0 ? `${given}, and DefiLlama lists no website or GitHub organization for the protocol.` : `${given}, so it matches none of ${listed.join(', ')}, which DefiLlama lists.`;
      }
      case 'no-second-source':
        return `The site is ${why.site}; DefiLlama lists no ${why.site.startsWith('github.com/') ? 'GitHub organization' : 'website'} to compare, and nothing else shows it is the protocol's.`;
      case 'site-not-compared':
        return NOT_COMPARED_EN[why.cause];
      case 'coin':
        return why.named === undefined ? `CoinGecko lists ${why.coins.join(', ')} at this address; the entry names no coingecko id.` : `CoinGecko lists ${why.coins.join(', ')} at this address; the entry names ${why.named}.`;
      case 'commit':
        return why.commit.kind === 'unpinned'
          ? 'The URL is not pinned to a commit.'
          : why.commit.kind === 'unknown'
            ? `The check could not tell whether commit ${why.commit.commit} is on the default branch.`
            : `Commit ${why.commit.commit} is not on the default branch ${why.commit.branch}.`;
    }
  },
  seeReview: (reason, review) => [`${reason === '' ? '' : `${reason} `}See "`, review, '".'],
  referenceSite: (reason) => `${reason === '' ? '' : `${reason} `}A reference address's site results are for reference only, not under To review.`,

  finding: {
    'site-differs': { title: 'site differs from the one DefiLlama lists', why: "This page's domain or GitHub organization is not one DefiLlama lists for this protocol." },
    'other-coin': { title: 'address differs from CoinGecko', why: 'CoinGecko lists a coin at this address that is not the registered one, or more than one.' },
    'other-answer': { title: 'protocol API answered another address', why: 'The protocol API answered another address at the registered path, no address, or no JSON.' },
    'pin-not-run': { title: 'the chain ran other code than the registered code', why: 'The code the chain ran in this block range differs from what the code pin records.' },
    'proof-not-pin': { title: 'the proved code is not the current registered code', why: "The ABI proof's code is not the code pin's current code." },
    'not-created': { title: 'the factory says it did not create this contract', why: "The registered factory answers that this address is not one it created, so it does not belong to the factory's protocol." },
    'factory-other-answer': {
      title: "the factory's answer cannot be read",
      why: "Asked whether it created this contract, the registered factory did not answer true, false or an address (for example, it reverted), so the contract cannot be said to belong to the factory's protocol.",
    },
    'check-denied': {
      title: "a check the factory declares says no",
      why: "A view the factory's instanceCheck lists, asked not of the factory but of this contract, a registered contract it names, or one that names it, answered false or another address: for example, a vault answering isAdapter false, or an adapter answering that it was made for another vault.",
    },
    'check-other-answer': {
      title: "a check the factory declares cannot be read",
      why: "A view the factory's instanceCheck lists did not answer true, false or an address (for example, it reverted).",
    },
    refused: { title: 'ABI proof refused', why: "Compiling the source verified on Etherscan again does not give the code on chain." },
    'fn-not-in-abi': { title: 'a function the template uses is not in the proven ABI', why: 'The template calls or reads functions on this contract that the compiled ABI does not hold:' },
    'metadata-differs': {
      title: 'the source is not the deployed text',
      why: "Compiled again, every byte equals the code on chain except the metadata hash, so the function selectors and parameter types are proven. The metadata hash differs, so the source text on Etherscan (comments, file names or parameter names) is not the deployed text, and the parameter names are not proven.",
    },
    'judged-otherwise': { title: 'the test transaction is judged differently now', why: 'Running the recorded test transaction again with the current template gives another result than when it was recorded.' },
    'line-not-every': {
      title: 'not every past transaction shows this flow line',
      why: 'In the call traces, not every past transaction makes this call under the call the line follows. A flow line must hold on every one; a path that depends on state or on a choice is split by a card field or another template.',
    },
    'money-uncovered': { title: 'a call inside moves money and nothing explains it', why: "A call trace holds a token transfer, approval or ETH transfer that touches the sender's money, and no call the template binds and no flow line explains it." },
    'no-answer': { title: 'a read got no answer', why: 'The program got no answer even after retrying; it counts as UNVERIFIABLE.' },
    'site-not-compared': { title: 'the source site cannot be compared', why: 'DefiLlama does not know this protocol, or the domain cannot be determined.' },
    'no-second-source': {
      title: 'no second source',
      why: "Neither DefiLlama, CoinGecko's coin data, Immunefi nor GitHub's verified domains list this site, and CoinGecko lists no registered coin at this address, so no other source shows that this site belongs to the protocol.",
    },
    'label-differs': {
      title: 'the label lists another address',
      why: 'The pinned official page or SDK file lists another address, not this one, next to the label the registry names:',
    },
    'newer-differs': {
      title: 'the newest version lists another address',
      why: "The same GitHub file at the tip of its default branch, or the same SDK in npm's latest version, lists another address next to the same label. The protocol may have moved the contract, or the pinned version is out of date.",
    },
    'package-differs': { title: 'the SDK package is not the pinned one', why: "The downloaded npm package's sha256 differs from the registered pin, or does not match the integrity npm gives." },
    'provenance-other-tarball': {
      title: "the SDK's build provenance names another tarball",
      why: "npm's provenance for this SDK version names another tarball than the one downloaded, so nothing ties this tarball to its build.",
    },
    'unexplained-coin': {
      title: 'CoinGecko lists a coin at this address, but the registry gives no id',
      why: 'The registry has no coingecko id, so the program did not check whether the coin CoinGecko lists at this address is this contract.',
    },
    'commit-unconfirmed': { title: 'GitHub commit not confirmed', why: 'The program could not confirm that the GitHub page is pinned to a commit on the default branch.' },
    'page-not-fetched': { title: 'docs page not read', why: 'The program does not have the content of this docs page.' },
    'name-not-on-page': {
      title: 'function not found on the docs page',
      why: "The docs page's source does not write the function's name as code: followed by a bracket, in backticks, or on its own line (such as a heading, a list item or a table cell). A mention in plain text does not count.",
    },
    'no-chain-result': { title: 'no chain result for the code span', why: 'No verdict was read from the chain for this span of the code pin.' },
    'factory-unread': { title: "the factory's answer was not read", why: 'Whether the registered factory created this contract was not recorded.' },
    'check-unread': {
      title: 'a check the factory declares was not read',
      why: "The answer of a view the factory's instanceCheck lists was not recorded, or it has nothing to ask, such as no registered contract naming this one. Without it, the other answers do not show the role this contract plays.",
    },
    'not-pinned': { title: 'no code pin', why: 'This contract has no registered code; signing will be UNVERIFIABLE.' },
    'no-abi-case': { title: 'no recorded ABI proof', why: 'testdata/abi has no ABI proof of this contract; the program did not compare its source.' },
    'compiler-not-pinned': { title: 'compiler not pinned', why: "The solc version this contract uses is not pinned; the program did not compile its source again." },
    'pinned-before-spans': {
      title: 'the code pin has no span record',
      why: 'This code pin was written before block ranges were recorded; the program did not read from which block the chain runs this code.',
    },
    'few-confirmations': { title: 'address confirmed in too few places', why: '' },
  },
  needsReview: 'needs your review',
  flowLine: (n) => `Flow line ${n}`,
  money: {
    sender: 'the sender',
    inPast: (n) => `In ${n} past ${plural(n, 'transaction', 'transactions')}, `,
    transfer: (from, to, token) => `${from} paid ${token} to ${to}`,
    approve: (from, to, token) => `${from} let ${to} spend its ${token}`,
    eth: (from, to) => `${from} paid ETH to ${to}`,
    inSome: (n) => `in ${n} of them `,
    unread: (kind, call, token) =>
      ({
        transfer: `a step under call ${call} moved the sender's ${token}, to whom was not read`,
        transferFrom: `a transferFrom the sender made under call ${call} moved ${token}, from whom to whom was not read`,
        approve: `a step under call ${call} let a spender that was not read spend the sender's ${token}`,
        eth: `a step under call ${call} paid ETH, to whom was not read`,
      })[kind],
    and: (said) => said.join('; '),
    notDescribed: '; the template does not describe this step',
    several: (n, what) => `${n} different ${what}`,
    addresses: 'addresses',
    under: (call) => `Under call ${call}.`,
    parties: (pairs, all) => `From → to${all > pairs.length ? ` (${pairs.length} of ${all})` : ''}: ${pairs.join(', ')}.`,
  },
  seenIn: (seen, of) => `Seen in ${seen} of ${of}.`,
  outsideRegistry: (shown, all) => `Addresses outside the registry${all > shown.length ? ` (${shown.length} of ${all})` : ''}: ${shown.join(', ')}.`,
  docSubject: (page, fn) => [`${page} `, fn],
  notInStandard: (standard) => `The standard's page does not hold this function's declaration in ${standard}.`,
  span: (n) => `span ${n}`,
  latestBlock: 'latest block',
  refusedWhy: (why) => ` Reason: ${why}.`,
  resultSubject: (source, where) => (source === undefined ? (where === undefined ? undefined : `${where.charAt(0).toUpperCase()}${where.slice(1)}`) : where === undefined ? source : `${source} (${where})`),

  noComputation: 'cannot compute: the denominator is 0',
  market: (loan, collateral, lltv) => `${loan} / ${collateral}, LLTV ${lltv}`,
  marketId: ', market id ',
  baseUnits: ' base units',
  baseUnitsOf: (token) => ` base units of ${token}`,
  decimalsUnread: 'decimals() not read',

  safe: 'your Safe',
  role: { sender: 'sender', contract: 'contract', fixed: 'fixed address', picked: 'you pick' },
  who: { 'you-type': 'you type', 'you-pick': 'you pick', computed: 'computed', reads: 'program reads', fixed: 'fixed', free: 'not checked here', bounded: 'up to a limit' },
  chip: (who, field) => `${who}: ${field}`,
  whoMeans: { 'you-type': 'You type it at each signing.', 'you-pick': 'You pick it from a list at each signing.', computed: 'card new reads it from the chain at each signing. You check it.', floor: 'card new computes it from price feeds and pools at each signing, and you check it; with no independent price to use, you type it.', reads: "verify reads it on chain from the Safe's getOwners() at each check. Any other value is a MISMATCH.", fixed: 'The template sets it. Any change is a MISMATCH.', bounded: 'Past the limit is a MISMATCH.', member: 'A value in the order, locked by the order\'s hash.' },
  whoGroup: { you: 'You', program: 'kiss-sign', app: 'The app' },
  change: { increases: 'increases', decreases: 'decreases', same: 'unchanged' },
  inParens: (items) => ` (${items.join(', ')})`,

  zeroAddress: 'none (zero address)',
  fixedAddress: 'a fixed address',
  asWord: ', as a 32-byte word left-padded with 12 zero bytes',
  fixedTo: (value) => `fixed to ${value}`,
  fixedValue: 'a fixed value',
  differs: 'differs each time',
  sameAs: (path) => ['the same number as ', path],
  ownerBefore: (owner) => `the owner just before the ${owner} in the Safe's owner list`,
  ownerBeforeShort: (owner) => `the owner just before the ${owner} in the owner list`,
  ownerBeforeHow: 'the program reads getOwners() on chain; you do not type it',
  priceMax: 'price ceiling',
  priceMin: 'price floor',
  priceHow: "computed from the card's amount and shares; the transaction's must be as strict or stricter",
  atLeastHow: 'less than this is a MISMATCH',
  atMostHow: 'more than this is a MISMATCH',
  within: (seconds) => `at most ${enDuration(seconds, 'exact')} after the block's time`,
  withinHow: (seconds) => `Exactly ${seconds} seconds. The block's time: for a transaction not yet executed, the latest block verify reads; for an executed one, the block it ran in. Later is a MISMATCH.`,
  withinLabel: 'How it is counted',
  argsOf: (fn) => ['the arguments of ', fn],
  packed: (bytes, parts) => `${bytes} bytes, ${parts} parts joined`,
  eip712: (struct) => ['the EIP-712 hash of ', struct],
  eip712How: 'verify reads the original back from lookup, and the hash it computes must be the same',
  keccak: (fn) => ['keccak256, ', fn],
  items: (n) => `${n} ${plural(n, 'item', 'items')}`,
  parts: (n) => `${n} ${plural(n, 'part', 'parts')}`,
  marketHow: (n) => `${n} values; any one different is a MISMATCH`,
  callsThen: (fn) => ['calls ', fn, '; arguments under Flow'],
  seeFlow: 'see Flow',
  any: 'any',

  self: 'itself',
  sendEth: 'send ETH',
  noDataZero: '0 ETH, no data',
  noData: 'no data',
  narrateCall: (n, target, fn) => `Call ${n}: the Safe calls ${fn} on ${target}.`,
  narrateEmpty: (n, target, sendsEth) => `Call ${n}: the Safe ${sendsEth ? `sends ETH to ${target}, no data` : `calls ${target}, 0 ETH, no data`}.`,
  youGet: (token) => `you get ${token ?? 'tokens'}`,
  youMayGet: (token) => `you may get ${token ?? 'tokens'}`,
  increases: (contract, value) => `${value} of ${contract} increases`,
  result: (text) => `Result: ${text}.`,
  emptyHead: (target, sendsEth) => (sendsEth ? `Send ETH to ${target}` : `Call ${target}, 0 ETH, no data`),
  sends: (words) => ['Sends ETH: ', ...words],

  all: 'all',
  givesMore: 'gives more than 0',
  getsMore: 'receives more than 0',
  getsAny: 'receives 0 or more',
  riseOrStay: 'may rise or stay the same, never fall',
  getsAtLeast: (by) => `receives no less than ${enField(by)}`,
  givesAtMost: (by) => `gives no more than ${enField(by)}, and gains none`,
  tolerance: (less, more) => `the Safe's balance may end ${toleranceSpan(less, more)}, for rounding`,
  touched: 'changes only by rounding',
  listSep: '; ',
  wholeBalance: 'the whole balance; none is left after the transaction',
  directionOnly: 'the program checks only the direction, not the amount',
  toWhom: (to) => `, to the ${to}`,
  safeOf: (token) => `Safe's ${token}`,
  replaces: (removed, added) => `replaces the ${removed} with the ${added}`,
  adds: (added) => `adds the ${added}`,
  removes: (removed) => `removes the ${removed}`,
  unchanged: 'unchanged',
  safeOwners: "Safe's signers",
  ownersHow: 'getOwners() is read before and after the transaction; no other signer may change',
  safeThreshold: "Safe's threshold",
  becomesTyped: (by) => `becomes ${enField(by)}`,
  thresholdHow: 'getThreshold() is read before and after the transaction',
  readAround: (view) => `${view}, read before and after the transaction`,
  allowance: (spender, token, permit2) => [`${token} allowance ${permit2 ? 'through Permit2 ' : ''}for `, ...spender],
  usedUp: 'used up within the transaction; may not end higher than before',
  keptForOrder: 'kept for an order that fills later; may not exceed this',
  mayRemain: 'may remain, any amount',
  registryWhy: 'the registry says why this contract may keep an allowance',
  permit2Expiry: 'its expiry is kept in Permit2; the verify page shows it',

  flow: 'Flow',
  calls: (n) => `${n} ${plural(n, 'call', 'calls')}`,

  notRead: 'could not be read',
  noneFromDefillama: 'DefiLlama gives none',
  onEthereum: 'on Ethereum ',
  listed: 'Listed',
  listedHow: 'the date DefiLlama first listed it',
  proxy: { proxy: 'a proxy; its implementation can change', 'not a proxy': 'not a proxy', 'not pinned': 'no code pin' },
  fromPin: ', read from the code pin',
  fromPinAlone: 'read from the code pin',
  contracts: (n) => `${n} ${plural(n, 'contract', 'contracts')}`,
  audits: 'Audits',
  incidents: 'Incidents',
  incidentCount: (n) => `${n}`,
  incidentsHow: 'DefiLlama hacks listed under this protocol or its parent',
  noAmount: 'no amount given',
  atBlock: (call, block) => `${call}, block ${block}`,
  protocolData: 'Protocol data',
  notReadShort: 'not read',
  noProtocolData: "this report's recording has no protocol data: TVL, listing date, proxy, incidents and facts have no program result",
  onChain: 'the chain',
  readApi: 'the protocol API',

  vault: 'Instance',
  point: { unread: 'could not be read', 'no-code': 'no code yet', reverted: 'totalAssets() reverted' },
  vaultLead: (vault, command) => [vault, ': the recorded output of ', command, '. Every number was asked of two providers; only the list of addresses that ever received shares comes from Alchemy alone. No conversion to US dollars here.'],
  vaultNone: (vault, command) => [vault, ': no recording of ', command, '.'],
  dateUnknown: 'date unknown',
  factory: 'Factory',
  answers: (factory, check, answer) => [factory, ' answers ', check, ` = ${answer}`],
  noFactory: 'no registered factory; no factory vouches for its code',
  noFactoryAnswer: (factory) => `no recorded answer from ${factory} that it created this contract`,
  block: (block) => `block ${block}`,
  sizeNow: (view) => `${view} now`,
  holders: 'Holders',
  holderCount: (holders, candidates) => [holders, ' addresses hold shares, of ', candidates, ' that ever received them'],
  largest: 'Largest holder',
  ofShares: 'of all shares',
  top10: 'Top 10',

  review: 'To review',
  wallet: 'Wallet display',
  walletArg: {
    assets: 'amount',
    amount: 'amount',
    value: 'amount',
    shares: 'shares',
    deadline: 'deadline',
    loanToken: 'loan token',
    collateralToken: 'collateral token',
    oracle: 'oracle',
    irm: 'interest rate model',
    lltv: 'LLTV',
    receiver: 'receiving address',
    spender: 'spender',
    referralFeePct: 'referral fee share',
    referralFeeRecipient: 'referral fee recipient',
  },
  descriptorsOf: (n, described, without) => `Call ${n}: these are the descriptors of ${described.join(', ')}; ${without.join(', ')} has none, so the wallet shows only raw data.`,
  walletHides: (n, paths) => [`Call ${n}: the wallet does not show `, ...paths.flatMap((p, i): Span[] => [...(i === 0 ? [] : [', ']), p]), '.'],
  sameTokens: (n) => `Call ${n}: different markets of the same two tokens look the same on the wallet.`,
  safeTxTitle: 'The Safe transaction (SafeTx)',
  safeTxCall: 'Call (0)',
  safeTxDelegate: 'Delegate Call (1), to the official MultiSend',
  officialMultiSendOf: (n) => `the official MultiSend, one of these ${n} Safe deployments:`,
  innerCall: 'call 1 below',
  multisendData: 'the calls MultiSend packs, shown only as raw data',
  emptyData: 'empty',
  safeTxHides: (paths) => ['SafeTx: the wallet does not show ', ...paths.flatMap((p, i): Span[] => [...(i === 0 ? [] : [', ']), p]), '; only the hashes cover them.'],
  safeTxWrapped:
    'The Safe transaction may also wrap this one call in the official MultiSend (Delegate Call (1)), which verify accepts too: then to is the official MultiSend, value is 0, and the call shows only as raw data.',
  safeTxDescriptorsOf: (described, without) => `SafeTx: these are the descriptors of ${described.join(', ')}; ${without.join(', ')} has none, so a wallet signing for a Safe that runs it shows only raw data.`,
  throughProxy: (proxy, implementations) =>
    `${proxy} is a proxy: a Ledger resolves it to ${implementations.join(' or ')} through Ledger's own server to use these descriptors; a wallet that does not resolve proxies shows only raw data.`,
  ledgerHash:
    'On a Ledger, first turn on "Transaction hash" in the Ethereum app\'s settings: with a descriptor applied, the device shows the domain hash and the message hash only when it is on. Comparing those hashes is the check kiss-sign relies on, however right the decoded fields look.',
  ethSent: 'ETH sent',
  notAnArgument: 'not an argument of this function',
  noValue: 'none',

  checkedWith: (dependents) => [' At each signing that touches ', ...dependents, ", the program also checks that its code is still the code pin's."],
  checkedWhenUsed: " At each signing whose card uses it, the program checks that its code is still the code pin's.",
  readAtLatest: ' Signing does not touch it; the report reads the code it runs at the latest block and compares it with the current code pin.',
  noProof: (checked) => ['No call goes to this contract directly, so it has no ABI proof.', ...checked],
  routes: (n, provable) =>
    `It routes each call by function selector to its own implementation${provable ? '' : ', so no one code can have an ABI proof'}. The code pin's seeds reach ${n} ${plural(n, 'implementation', 'implementations')}:`,
  route: (address, hash, functions) => [address, ', code hash ', hash, `, ${functions} ${plural(functions, 'function', 'functions')}`],
  unseeded: 'An implementation no seed reaches is not in the code pin, and the program does not check it.',
  addresses: 'Addresses',

  misfit: {
    allowed: (expected) => (expected.length === 1 ? `the template's ${expected[0]}` : `${expected.slice(0, -1).join(', ')} or ${expected.at(-1)}, which the template allows`),
    to: (actual, allowed) => ['The called contract is ', actual, `, not ${allowed}`],
    entry: (at, actual, allowed) => [at, ' is ', actual, `, not ${allowed}`],
    calls: (template) => ['The calls differ from the template, which is ', template],
    items: (at, got, expected) => [at, ` has ${got} ${plural(got, 'item', 'items')}; the template has ${expected}`],
    field: (at, expected, actual) => [at, ' was ', actual, ', the template wants ', expected],
    notSender: (at) => [at, ' is not the Safe or address that sent the transaction'],
    differs: (at, other) => [at, ' differs from ', other, '; the template wants them the same'],
    late: (at, seconds) => [at, ` is more than ${enDuration(seconds, 'exact')} after the time of the block it ran in, which the template refuses`],
    trailer: (at) => ['Bytes the template does not allow follow the arguments, at ', at],
    foreignDelegatecall: 'A delegatecall to a contract that is not the official MultiSend',
    noncanonical: 'A MultiSend encoding that is not the standard one',
    other: "A shape other than the template's",
  },
  inCalls: ', calling ',
  noDataParens: '(no data)',
  shortDataParens: (bytes) => `(no function: ${bytes} bytes of data)`,
  creation: '(contract creation)',
  bareCall: (contract, word) => `${contract} ${word}`,
  otherContract: 'another contract',
  senderItself: 'itself',
  anchor: { mintVault: 'mint (deposit)', mint: 'mint', burnVault: 'burn (withdrawal)', burn: 'burn', transfer: 'transfer' },
  outsideKind: { market: 'market', token: 'token', vault: 'vault', address: 'address' },
  sameShapeBut: (parts) => ['Same shape, but ', ...parts.flatMap(([at, kind], i): Span[] => [...(i === 0 ? [] : [', ']), at, ` is ${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind} outside the registry`])],
  otherOperations: (n, top, more) => [
    `${n} more are other operations, not counted: `,
    ...top.flatMap(([name, k], i): Span[] => [...(i === 0 ? [] : [', ']), name, ` ${k}`]),
    ...(more ? [', and others'] : []),
    '.',
  ],
  skipped: (n) => `${n} more came from contracts that are not Safes, failed, or could not be read, and are not counted.`,
  searchCount: (token, anchor, found, studied, safes) =>
    `Search of ${token} ${anchor}: ${found} found, ${studied} studied${
      safes?.read === undefined ? '' : safes.read === found ? ', every one read for a Safe party' : `, ${safes.read} of the ${found} read for a Safe party`
    }${
      safes === undefined ? ''
      : safes.found === 0 ? ', none with a proven Safe party'
      : safes.studied === safes.found ? `, ${safes.found === 1 ? 'the one' : `all ${safes.found}`} with a proven Safe party`
      : `, ${safes.studied} of ${safes.found} with a proven Safe party`
    }`,
  searchSpan: ({ kind, from, to, time, cap }) => {
    const at = (block: bigint, seconds: bigint | undefined) => `block ${block}${seconds === undefined ? '' : ` (${dateOf(seconds)})`}`;
    const blocks = `from ${at(from, time?.from)} to ${at(to, time?.to)}`;
    if (kind === 'year') return `Every transaction of the last year was searched, ${blocks}, with no gap. `;
    const length = `${to - from + 1n} blocks${time === undefined ? '' : `, about ${enDuration(time.to - time.from, 'down')}`}`;
    return `Every transaction ${blocks} was searched, newest first, ${length}, with no gap; the search stops at its cap of ${cap} pages of 1,000, so the year's older transactions were not searched. `;
  },
  searchEtherscanOnly: (count) => ['Only Etherscan searches an event, and found ', count, "; Alchemy's eth_getLogs reads at most 10 blocks at a time on the free plan."],
  searchSame: (same, counts) => [same ? 'Alchemy and Etherscan found exactly the same' : 'Alchemy and Etherscan found different transactions', ' (', counts, ').'],
  amountsTitle: 'Did the balances move by exactly the stated amount?',
  amountsLead: 'Each matching transaction was run again alone on its parent block, and the balances before and after it were compared with the amount it states.',
  amountsTolerance: (less, more) => (less === 0n && more === 0n ? 'The template declares no tolerance, so it allows 0' : `The template's tolerance: up to ${less} ${plural(Number(less), 'base unit', 'base units')} lower, ${more} higher`),
  amountsToken: (token, n, safes, eoas) => `${token}: ${n} ${plural(n, 'transaction', 'transactions')} (${safes} from Safes, ${eoas} from EOAs)`,
  amountsHead: { by: 'The balance ended', sender: 'Sender', receiver: 'Receiver' },
  amountsOutside: (n) => `${n} ${plural(n, 'token', 'tokens')} outside the registry; no card can name ${plural(n, 'it', 'them')}, so nothing to review`,
  amountsBy: (by) => (by === 0n ? 'as stated' : `${by < 0n ? -by : by} ${plural(Number(by < 0n ? -by : by), 'base unit', 'base units')} ${by < 0n ? 'lower' : 'higher'}`),
  amountsBeyond: (lower, higher) =>
    `A sender's balance ended up to ${[lower > 0n ? `${lower} base units lower` : '', higher > 0n ? `${higher} base units higher` : ''].filter((t) => t !== '').join(' and ')} than stated, beyond the template's tolerance; such a transaction to sign would be MISMATCH.`,
  amountsUnfounded: 'The template declares a tolerance, but every measured transaction moved exactly the stated amount: no evidence for it.',
  amountsUnmeasured: (n) => `${n} more could not be measured (the run alone failed, its logs differed from the executed one, or a read got no answer).`,
  past: 'Past transactions',
  pastWorked: "1. Has this template's transaction worked before?",
  pastYes: (times, senders) => `Yes, ${times} ${plural(times, 'time', 'times')}, by ${senders} ${plural(senders, 'Safe', 'Safes')}.`,
  pastNo: 'Not by a Safe, in what was studied.',
  pastEoa: (times, senders, oneCall) => (times === 0 ? 'EOA: 0.' : `EOA: ${times} ${plural(times, 'time', 'times')}, from ${senders} ${plural(senders, 'address', 'addresses')}${oneCall ? '' : ", each sending one of the template's calls"}.`),
  pastNewest: (when) => `The newest: ${when}.`,
  pastSucceeded: 'All of them succeeded.',
  pastLinks: (n, newest) => ` ${newest ? (n === 1 ? 'The newest one' : `The newest ${n}`) : `${n} of them`}: `,
  pastSucceededWhy: 'These transactions were found through event logs, and a failed transaction leaves none.',
  atBlockNumber: (block) => `block ${block}`,
  pastNumbers: '2. What values are normal in what the app fills?',
  pastNoNumbers: 'This template leaves no value for the app to fill.',
  pastNoNumberValues: 'No studied transaction holds this value.',
  pastTimeLead: 'how far ahead it was set, counted from the block the transaction ran in',
  pastNumberLead: 'the number that was set',
  pastValueLead: 'the value that was set',
  pastGroup: { 'safe-exact': 'Safe, matches the template', 'safe-differs': 'Safe, differs elsewhere', 'eoa-exact': 'EOA, its call matches the template', 'eoa-differs': 'EOA, differs elsewhere' },
  pastHead: { transactions: 'Transactions', count: 'Count', shortest: 'Shortest', smallest: 'Smallest', half: 'Half at or under', most: '99% at or under', longest: 'Longest', largest: 'Largest', value: 'Value', distinct: 'Different values', commonest: 'Most common', safe: 'Safe', eoa: 'EOA', what: 'What was different', newest: 'Newest', example: 'Examples (up to 3)' },
  pastNone: 'none',
  pastLimit: (seconds) => ['Template limit: ', enDuration(seconds, 'exact'), '. Longer is a MISMATCH.'],
  pastNotRecorded: 'not recorded',
  pastUnrecorded: (group, n) => `${group}: ${n} more ${plural(n, 'has', 'have')} no recorded block time and ${plural(n, 'is', 'are')} not in the table.`,
  pastZero: (group, n) => `${group}: ${n} more set it to 0, which is no time (a contract reads it as unset or as its block's own time), and ${plural(n, 'is', 'are')} not in the table.`,
  pastNoEnd: (group, n) => `${group}: ${n} more set it to the largest number it holds, which is no end, and ${plural(n, 'is', 'are')} not in the table.`,
  pastMost: (value, times) => [value, `, in ${times}`],
  pastExact: 'Exact numbers',
  pastExactTime: (path) => [path, ', in seconds: '],
  duration: (seconds, rounding) => (seconds < 0n ? `${enDuration(-seconds, opposite(rounding))} before` : enDuration(seconds, rounding)),
  pastDiffer: '3. How did the others differ?',
  pastDifferLead: (n) => `${n} ${plural(n, 'transaction', 'transactions')} did something this template refuses.`,
  pastNoDiffer: 'No studied transaction did this operation another way.',
  pastDifferShow: (n) => `Show the ${n} ${plural(n, 'kind', 'kinds')} of difference`,
  pastSearch: 'How the program searched',
  pastCallsOther: (calls) => ['Called other functions: ', calls],
  pastCallsMissing: (missing, calls) => ['No ', missing, ' in it: only ', calls],
  pastCallsExtra: (calls) => ["The template's calls and others: ", calls],
  pastBatch: (n) => `A batch of more than ${n} calls`,
  pastFieldMany: (at, n, expected) => [at, ` was ${n} other values, the template wants `, expected],
  pastEncoding: (at) => ['The data is not the standard encoding of ', at],
  pastEntryMany: (at, n, allowed) => [at, ` was ${n} other addresses, not ${allowed}`],

  prompt: (word, name) => [`${word} (`, name, ')'],
  pickOnly: (only, address) => [': it lists the contracts you can pick, each with its full address. Pick ', only, ', address ', address],
  byName: (name) => ["The numbers in the list may differ from someone else's, so pick by name; you can also type the name ", name, '.'],
  pickKind: (kind, part) => `: it lists each ${kind} you can pick${part === undefined ? '' : ` that is the ${part} of a market in registry/markets.json`}, with its full address. Pick the one you want; both its name and its full address must be right.`,
  pickMarket: ': it lists each market with its id, its lltv and the full address of each part. Pick the market you want; its id must be right.',
  pickAddress: ': it lists your Safe and the names in your address book, each with its full address. Pick the one you want; its full address must be right.',
  typeNonce: ": type the Safe transaction's nonce, digits only.",
  typePercent: (a, b) => [': type a percent, at most 100, such as ', a, ' or ', b, '.'],
  percentPrints: 'The card it shows before asking [y/N] gives the percent and the base units (100% is 10^18); check that the number is what you want.',
  typeThreshold: ': type the new threshold, the number of signers needed to execute, digits only, at least 1.',
  pickOwner: ': it lists the names in your address book, each with its full address. Pick the signer you want; its full address must be right.',
  typeAmount: (token, a, b) => [`: type the amount of ${token} in whole tokens, such as `, a, '; thousands commas are allowed, such as ', b, '.'],
  amountPrints: 'The card it shows before asking [y/N] gives it both in whole tokens and in base units; check that the number is what you want.',
  orMax: (max, value) => ['You can also type ', max, `, which is ${value} base units; card new prints the template's reason.`],
  margin: (margin) => ` plus a ${margin} margin`,
  aiChose: (what, why) => `The AI chose ${what}, not the protocol or its app. Why: ${why}`,
  aiChoseNoted: (what, noted) => `The AI chose ${what}, not the protocol or its app; ${noted ? 'the note above says why.' : 'no note gives its reason.'}`,
  marginChosen: (margin) => `the ${margin} margin`,
  liquidityChosen: (pool, least) => `the minimum liquidity ${least} of the pool ${pool}`,
  limitChosen: (seconds) => `the limit of ${enDuration(seconds, 'exact')}`,
  trailerChosen: (bytes) => `to let through at most ${bytes} bytes after the arguments`,
  toleranceChosen: 'this tolerance',
  maxWhy: (why) => `Why max is offered: ${why}`,
  computedPrompt: (carried) =>
    carried
      ? ": you do not type it. The protocol's app fills this value without asking its user, so the program computes it."
      : ': you do not type it. The transaction does not carry this value, so the program computes it, and verify holds the simulated result to it.',
  computedHow: (fn, token, floor, slippage, preset, margin) => [
    'It reads ',
    fn,
    ` on chain, uses the answer only when both providers agree, prints the expected amount of ${token}, then takes ${slippage} ${floor ? 'less' : 'more'} (the protocol's default ${preset}${margin}), rounded ${floor ? 'down' : 'up'}.`,
  ],
  floorPrompt: (sells) => [': the program computes the least to receive for ', sells, ' from an independent price of the two tokens you picked.'],
  floorHow: (token, preset, most, margin) => `When both tokens have a price feed and share a peg, it asks the slippage the app shows (Enter is ${preset}, at most ${most}), prints the prices it read, and takes the stricter one less the slippage and a ${margin} margin, rounded down. The margin is the program's, the same for every pair: room for the feeds' own error and a fee inside the app's minimum. Check that the app's minimum received is not below the amount of ${token} it prints.`,
  floorPair: (sell, buy, computes, feeds, second) =>
    `${sell} for ${buy}: ${computes ? 'computed when the live checks pass' : 'you type it and the program compares it with the price'}, from the price feeds ${feeds}${second.map((clause) => `; ${clause}`).join('')}.`,
  secondPool: (pools) => `the pool ${pools} is a second source`,
  floorAlone: {
    'no-pool': 'one price source only: the registry has no pool between the two tokens',
    'shared-upstream': 'one price source only: a feed here already reads decentralized exchanges, so a pool would not be independent of it',
    'own-pool': 'one price source only: every pool between the two tokens is one the transaction may trade through, named by the template or the card, so none is an independent price',
  },
  unlessPicked: (pools) => `the pool ${pools} is a second source only when your card does not pick it`,
  floorLive:
    '"Computed" holds only when card new\'s live checks pass at signing: each feed recent enough, each pegged token near its peg, the feeds and pools agreeing, and each pool deep enough and answering. When any fails, it says which, and you type the minimum received the app shows instead, twice.',
  poolLiquidity: (pool, least) => `${pool} (liquidity at least ${least})`,
  floorRest: (n) => `${n === 1 ? 'The other pair' : `The other ${n} pairs`}: one of the two tokens has no price feed in the registry, so you type it and the program has nothing to compare it with.`,
  floorNone: 'In this report no pair of tokens the card can name has a price feed for both, so the program computes nothing: you type the minimum received the app shows, and the program has nothing to compare it with.',
  floorTypedPrompt: (sells) => [': type the least to receive for ', sells, ', in whole tokens.'],
  howFilled: 'how card new fills it in this report',
  request: 'Your request, as you wrote it, when this template was built',
  instanceRequest: 'Your request, as you wrote it, when this report was added',
  floorElse: (retype) => `Otherwise it computes nothing and you type the minimum received the app shows: where there is a price the program compares the two, and a minimum more than ${retype} below it, or a price in doubt, must be typed twice; where a token has no feed it says there is nothing to compare with.`,
  presetSource: (source) => ['Source of the default: ', source, '. Check that the expected amount and the final number it prints are reasonable.'],

  next: 'Next steps',
  trial: (vault) => ` (the first time you use this template${vault ? ' or this contract' : ''}, start with a small amount)`,
  openSources: (addresses) => ["Before you approve, open each address's sources in ", addresses, " and check that each domain is the protocol's own and that the page lists the address."],
  approveSay: 'The first time you use this template, or after it changes, approve it',
  approveThen: (y) => ["It prints the template, the commit of main on GitHub and the template's keccak256. Answer ", y, ' only if it is the one you reviewed.'],
  ownerBook: 'First add each signer you will add, remove or replace to your address book. Pick a name in lowercase English joined with -; get the address from a source outside the chat',
  recipientBook: 'When the recipient is not your Safe, first add it to your address book. Pick a name in lowercase English joined with -; get the address from a source outside the chat',
  bookThen: (ask, y, recipient) => [
    'It prints the name and the full address and asks ',
    ask,
    '. Type ',
    y,
    recipient ? ' only after checking every character against a source outside the chat. Add each recipient once.' : ' only after checking every character against a source outside the chat. Add each person once.',
  ],
  makeCard: 'Make the card',
  cardNewStops: (templates, registry, pull) => ['When ', templates, ' or ', registry, ' in your clone differs from main on GitHub, it stops before asking anything and tells you to run ', pull, ' first.'],
  sealSay: (ask, y) => ['It prints the whole card, each name with its full address, and asks ', ask, '. Type ', y, ' only if all of it is what you want.'],
  sealThen: (sealed) => ['It prints ', sealed, ", the card's hash, which the next step uses."],
  propose: (trial) => `Propose the transaction in the Safe web app${trial}, copy its safeTxHash, then run`,
  onMatch: (match) => [match, ': it prints the safeTxHash and the path of a page with the domain hash, the message hash and the checklist. Go on.'],
  onMismatch: (mismatch, unverifiable, review) => [mismatch, ' or ', unverifiable, ': do not sign. Read the checks it lists, then the AI judgment under "', review, '" in this report, which may explain why.'],
  hardened: 'Hardened tier: on an independent computer, run',
  hardenedThen: (verify) => ["Compare the hashes it computes with the hardware wallet, and its page's checklist row by row with the ", verify, ' page.'],
  compareHashes: (verify) => ['Compare the domain hash and the message hash on the hardware wallet character by character with the ', verify, ' page. Sign only if they are the same.'],
  onlyCalls: (n) => `The transaction has only ${n === 1 ? 'this call' : `these ${n} calls`}, counting each call inside a MultiSend`,
  everyArgument: 'Every argument follows the rules above, and encoding them again gives exactly the same bytes',
  gives: (token, amount) =>
    `After simulation, the ${token} the Safe gives is ${amount.kind === 'card' ? `exactly ${enField(amount.by)}` : amount.kind === 'at-most' ? `at most ${enField(amount.by)}` : amount.kind === 'all' ? 'its whole balance' : 'more than 0'}`,
  toleranceLine: (token, tolerance) => `After simulation, the Safe's ${token}: ${tolerance}`,
  gets: (token, atLeast) => [`After simulation, the Safe receives ${token}`, ...(atLeast === undefined ? [] : [`, no less than ${enField(atLeast)}`])],
  getsAnyAmount: (token) => `After simulation, the Safe's ${token} may rise or stay the same, never fall`,
  noBalanceChange: 'After simulation, no balance of the Safe may change at all',
  nonceIs: "The Safe transaction's nonce is ",
  safeSettings: "The Safe's signers and threshold are read before and after simulation: only what the card names may change; the modules, guard, fallback handler and singleton may not",
  noAllowance: 'No allowance is higher after the transaction',
  allowanceKeptFor: (spenders) => `No allowance is higher after the transaction, except that the allowance kept for ${spenders.join(', ')} is at most the amount you type`,
  allowanceKept: 'No allowance is higher after the transaction, except those "After the transaction" above lists as allowed to remain',
  viewChanges: (changes) => `: ${changes.map(([value, change]) => `${value} ${change}`).join(', ')}`,
  equalsTypedList: (by) => `equals ${enField(by)}`,
  pinned: 'Every registry contract the card uses still runs the code its code pin records',

  unrecorded: 'The template has arguments that take any value, but no perturbation test is recorded, so the program has not tested them.',
  allBound: (member) =>
    `${member ? 'The only values that may be anything are in the signed order, locked by its hash, and they are not perturbed. ' : ''}The template has no argument that takes any value: each is bound to the card or to a fixed value, so nothing needs a perturbation test and none is recorded. At each signing, verify changes every bound argument one by one and checks that each becomes a MISMATCH.`,
  sourcesOk: (counted, min) =>
    `${counted === 1 ? 'This address is' : `All ${counted} addresses are`} confirmed in at least ${min} places: the official page (a github.com file counts as its GitHub organization, a place apart from the docs site), the protocol API, CoinGecko, the registered factory (with each other contract its check asks), the Immunefi bug bounty scope, the pinned SDK package or a shared deployer lists the same address.`,
  sourcesSome: (failed, passed, min) =>
    `${failed === 0 ? '' : `${failed} ${plural(failed, 'address has', 'addresses have')} results for you to review; see "To review". `}${
      passed === 0 ? '' : passed === 1 ? `The other address is confirmed in at least ${min} places.` : `The other ${passed} are all confirmed in at least ${min} places.`
    }`,
  abiExplain: (notCalled, unprovable, masked) =>
    `The source verified on Etherscan, compiled again with a pinned compiler, gives exactly the code on chain, so the function definitions used to decode the transaction belong to these contracts.${
      masked.length === 0 ? '' : ` ${masked.join(', ')}: compiled again, only the metadata hash differs from the code on chain, so ${plural(masked.length, 'its', 'their')} function selectors and parameter types are proven and ${plural(masked.length, 'it counts', 'they count')} as passed; ${plural(masked.length, 'its', 'their')} parameter names are not proven.`
    }${
      notCalled.length === 0 ? '' : ` ${notCalled.join(', ')}: no call goes to it directly and no function definition of it decodes anything, so it has no proof and is not counted; the code it runs is compared under "Code unchanged".`
    }${unprovable.length === 0 ? '' : ` ${unprovable.join(', ')}: it routes each call by function selector to its own implementation, so no one code can be proved and it is not counted; its routes are compared under "Code unchanged".`}`,
  codeExplain: (one, reportOnly, today, routed) =>
    `At each signing, the program checks that ${one ? 'the contract' : 'every contract'} the card uses still runs the code it was researched with. An upgrade or a replacement is stopped.${
      reportOnly.length === 0 ? '' : ` Signing does not touch ${reportOnly.join(', ')}; only the report compares ${plural(reportOnly.length, 'its', 'their')} code.`
    }${today.length === 0 ? '' : ` No ABI proof compares the code ${today.join(', ')} runs today, so the report reads it at the latest block and compares it with the current code pin.`}${
      routed.length === 0 ? '' : ` ${routed.join(', ')}: it routes each call by function selector to its own implementation; each implementation the seeds reach, with its function list, is checked the same way, and one no seed reaches is not checked.`
    }`,
  paramsExplain: (counted, eoas) =>
    `The program changed every bound argument of ${counted} test ${plural(counted, 'transaction', 'transactions')} one by one, and each must become a MISMATCH; an argument that takes any value must give the same result with another value.${eoas === 0 ? '' : ` ${eoas} of them ${eoas === 1 ? 'was' : 'were'} sent by an EOA, not a Safe: ${eoas === 1 ? 'it tests' : 'they test'} the template's calls, not what only a Safe has, its settings, nonce and delegatecalls, and the Safe transaction's own fields (its gas and refund fields are filled with zero).`}`,
  eoaTx: " (an EOA's transaction)",
  noTests: 'no tests',
  providersExplain:
    "Every chain read asks two providers; when they disagree, there is no result. Three research reads have one source, and none of them reaches a verdict: past transactions' call traces (drpc), the search for past transactions (a transaction either Alchemy or Etherscan finds counts; only Etherscan searches for an event), and the addresses that ever received a vault's shares (Alchemy; each one's balance is still read through both).",
  traceExplain: (passed, counted, untested) =>
    `The program looks for each of the AI's flow lines in the call traces of past transactions, and checks that the template or a flow line explains every call inside that moves money; ${passed} of ${counted} passed${untested === 0 ? '' : `, not counting ${untested} ${plural(untested, 'line', 'lines')} confirmed only for the tokens seen`}. The traces come from drpc alone; their token transfers and approvals are checked against the receipt both providers agree on.`,
  usage: 'AI usage',
  usageUnmeasured: 'The AI usage of this report was not measured.',
  usageCalls: (models, calls, minutes) => `${models} made this report in ${calls} ${plural(calls, 'call', 'calls')} over ${minutes} ${plural(minutes, 'minute', 'minutes')}.`,
  usageItem: 'Item',
  usageTokens: 'Tokens',
  usageReread: 'Re-read (cache reads)',
  usageFresh: 'Newly read (input and cache writes)',
  usageOutput: 'Output',
  usageTotal: 'Total',
  usagePartial: 'Only the search of past transactions was run again; the usage covers that part alone.',
  usageSource: "Source: the usage the API reported, in Claude Code's transcripts, without the coordinator. No program checks these numbers.",
  footer: (command, sources, fetched, test, notes, usage) => [
    'Written by ',
    command,
    ' from ',
    ...sources.flatMap((s, i): Span[] => [...(i === 0 ? [] : [', ']), s]),
    `; the data was read on ${fetched}. Do not edit it by hand; `,
    test,
    ` computes it again and compares. ${notes} is written by the AI; no program checks the text tagged AI${usage ? ' or the usage numbers' : ''}.`,
  ],

  state: { ok: 'pass', warn: 'attention', bad: 'fail', na: 'nothing to compare', ask: 'AI judgment' },
  phrase: {
    unread: 'could not be read',
    'other-address': 'another address',
    'other-site': 'another site',
    'nothing-to-compare': 'nothing to compare',
    'not-created': 'the factory says it did not create it',
    'check-denied': 'a check the factory declares says no',
    'not-on-page': 'function not on the page',
    'not-listed': 'address not listed',
    'other-file': 'another file',
    'no-provenance': 'no build provenance',
    'creation-unproven': 'not proven',
    'deployer-alone': 'no confirmed contract shares it',
    'url-holds-address': 'the URL holds the address',
  },
  aiResult: { pass: 'AI judgment: no problem', attention: 'AI judgment: needs attention', fail: 'AI judgment: problem' },
  reviewed: { confirmed: 'AI confirmed', concern: 'AI has concerns' },
  confidence: { high: 'high confidence', medium: 'medium confidence', low: 'low confidence' },
  sourceLink: (n) => `source${n === undefined ? '' : ` ${n}`}`,
  explain: 'Explanation',
  advice: 'Advice',
  onlyIn: 'This report exists only in English.',
  contents: 'Contents',
  diagramTitle: 'Transaction flow',
  scrollTo: (last) => `Scroll the diagram sideways; ${last} is at the far right`,
  fixedFold: (n) => `${n} fixed ${plural(n, 'value', 'values')}; any change is a MISMATCH`,
  docs: 'Docs: ',
  callsLead: "The transaction's calls, one by one. Each argument shows who decides it, its value or the rule it must follow, and what it does.",
  flowLead: "Solid lines are the Safe's calls, the calls the template binds inside them, and flow lines the program saw in past transactions; dashed lines are AI research not checked; green lines are what you get.",
  seenOf: (seen, of) => `${seen} of ${of}`,
  seenByToken: (field, tested, untested) => `${field}: ${[...tested, ...(untested.length === 0 ? [] : [`no transaction with ${untested.join(', ')}`])].join(', ')}`,
  inner: (text) => ` [${text}]`,
  sentence: (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`,
  tokensOf: (field, tokens) => `${field} ${tokens}`,
  onlyTokens: (tokens) => ` (seen only with ${tokens.join('; ')})`,
  legendSomeTokens: (counts) => ['Confirmed two ways only for the tokens seen: the program saw the line in the call traces of past transactions (', ...counts, "), and the AI read the contract's source; a token no transaction held is not confirmed. The words beside each line are the AI's."],
  legendConfirmed: (counts) => ['Confirmed two ways: the program saw the line in the call traces of past transactions (', ...counts, "), and the AI read the contract's source; the words beside each line are the AI's."],
  legendPartial: (counts) => ['Seen in the call traces of only some past transactions (', ...counts, '), so not confirmed.'],
  traceNote: 'A call trace shows only the path past transactions took; a contract may take another path on other state, and what protects you at signing is the effects check.',
  whoDecides: 'Who decides each value',
  safeTx: 'Safe transaction',
  afterTx: 'After the transaction',
  noAssets: 'The Safe gives and receives no asset: any change to its balances after simulation is a MISMATCH.',
  readSources: (date) => `On ${date} the program read `,
  sourcesJoin: (i, n) => (i === 0 ? '' : i === n - 1 ? ' and ' : ', '),
  sourcesEnd: '. What is tagged AI research, the AI looked up.',
  monthly: 'Monthly totalAssets',
  month: (month) => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1] ?? `${month}`,
  barTitle: (date, words) => `${date}: ${words}`,
  chartDesc: (months, span, most) => `${months} ${plural(months, 'month', 'months')}, ${span}, highest ${most}`,
  chartSpan: (from, to) => `${from} to ${to}`,
  highest: (most) => `highest ${most}`,
  monthsFigures: (n) => `Figures for ${n} ${plural(n, 'month', 'months')}`,
  nothingToReview: 'No result for you to review.',
  grade: { key: 'key', reference: 'reference' },
  gradeName: 'Grade: ',
  reviewLead: 'The AI checked each item first and gives its advice.',
  seeSource: 'see source',
  details: 'Details',
  multisendLead: (n) => [`This Safe transaction packs ${n} calls with MultiSend, and no descriptor decodes the calls inside, so compare the domain hash and the message hash on the device with the ones on the page `, ' writes.'],
  noDataLead: "This transaction's calls have no data, so there is no function for an ERC-7730 descriptor to show.",
  walletLead: 'A Ledger that supports ERC-7730 shows the Safe transaction (SafeTx) with a descriptor first, then the call inside it.',
  walletRules: " The right column holds the template's rules, not the descriptor's text.",
  noDescriptor: 'no descriptor lists this address; the wallet shows only raw data',
  siteOk: (slug) => `site belongs to ${slug}`,
  siteNot: (phrase) => `site: ${phrase}`,
  newestOk: (where) => `newest version (${where}) lists it too`,
  newestNot: (where, phrase) => `newest version (${where}): ${phrase}`,
  newestOther: (where, others) => `newest version (${where}) lists ${others.join(', ')} under the same label`,
  labelOther: (others) => `lists ${others.join(', ')} under the label`,
  compared: [' (compared with ', ')'],
  aiChecked: (n, judgment) => `AI also checked ${n} ${plural(n, 'place', 'places')} · ${judgment}`,
  foldedAddresses: (n) => (n === 1 ? '1 more address has no result for you to review' : `${n} more addresses have no result for you to review`),
  noPast: 'No past transactions were studied for this operation.',
  compare: 'Compare',
  compareHashesWhat: 'the domain hash and the message hash, each 0x followed by 64 characters',
  automatic: 'What the program does at each signing',
  addressRule:
    "Each address must be confirmed in at least two places: the official page (a github.com file counts as its GitHub organization, a place apart from the docs site), the protocol API, CoinGecko, the registered factory (with each other contract its check asks), the Immunefi bug bounty scope, the pinned SDK package or a shared deployer lists the same address. High confidence: no result for you to review, an official page among the confirmations, and the code pin confirmed on chain. Medium confidence: no result for you to review, but no official page among the confirmations, or no code pin confirmation. Low confidence: a result for you to review. A source marked \"–\" had nothing to compare: it does not count as a confirmation, but it is not a problem; a \"site\" line under a source marked \"–\" does not change whether that source counts. What the AI also checked does not change the confidence.",
  addressRuleLabel: 'About confidence',
  descriptors: 'ERC-7730 descriptors',
  addressCount: (n) => n,
  pageTitle: (id) => `${id} report`,
};

/** Every word the signer's HTML report prints, in each language. */
export const WORDS: Readonly<Record<Language, Words>> = { en: EN, 'zh-TW': ZH };
