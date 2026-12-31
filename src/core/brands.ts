import type { AccountType } from '../db/types';

/** Banks and e-wallets used in the Philippines. `color` fills the wallet card. `words` are the names people type. Names and logos belong to their owners. */
export type BrandKind = 'ewallet' | 'digital' | 'bank' | 'savings' | 'rural' | 'credit';
export type Brand = { id: string; name: string; kind: BrandKind; color: string; words: string[] };
export const BRAND_KINDS: Record<BrandKind, { label: string; type: AccountType }> = {
  ewallet: { label: 'E-wallets', type: 'ewallet' }, digital: { label: 'Digital banks', type: 'bank' }, bank: { label: 'Banks', type: 'bank' },
  savings: { label: 'Savings banks', type: 'bank' }, rural: { label: 'Rural and cooperative banks', type: 'bank' }, credit: { label: 'Credit cards and pay later', type: 'credit' },
};

const list = (kind: BrandKind, rows: string): Brand[] => rows.trim().split('\n').map((r) => {
  const [id, name, color, words = ''] = r.trim().split('|');
  return { id, name, kind, color, words: [name, ...words.split(',').filter(Boolean)] };
});

export const BRANDS: Brand[] = [
  ...list('ewallet', `
gcash|GCash|#0A6BE0|g cash,g-xchange
maya|Maya|#3DDC97|paymaya,pay maya,maya bank,maya wallet
shopeepay|ShopeePay|#D63F22|shopee pay,shopee,spay
grabpay|GrabPay|#00803A|grab pay,grab,grab wallet
coins|Coins.ph|#1F5BE0|coinsph,dcpay
palawanpay|PalawanPay|#0A5A32|palawan pay,palawan
starpay|StarPay|#324696|star pay
omnipay|OmniPay|#C93A12|omni pay
tayocash|TayoCash|#321EAA|tayo cash
toktok|toktokwallet|#F98A1E|toktok,toktok wallet
topwallet|TopWallet|#B30F45|top wallet,topjuan,top juan
traxion|TraxionPay|#2F62A8|traxion,traxion pay
ussc|U Money by USSC|#0A46FA|ussc,panalo wallet,u money
bayad|Bayad|#C9430F|bayad center,cis bayad
emango|eMango Wallet|#E3C04C|emango,speedypay
iremit|iRemit|#0A1EFA|i-remit,iremitx
mlwallet|ML Wallet|#C40D0D|mcash,mcash wallet,m lhuillier,mlhuillier
lulu|LuLu Money|#0B73BD|lulu
juanpay|JuanCash|#0E76B8|juan cash,juanpay,juan pay,zybi
paymongo|PayMongo|#0B6B53|pay mongo
bananapay|BananaPay|#FFD43B|banana pay
infoserve|Infoserve|#1D4E89|nationlink
pdax|PDAX|#0F2A66|
moneygment|Moneygment|#1E6289|
lazada|Lazada Wallet|#D3146B|lazada,lazpay
beep|beep|#2A2A72|beep card
alipay|Alipay|#0F66E8|
paypal|PayPal|#0A3296|pay pal
wise|Wise|#9FE870|transferwise
payoneer|Payoneer|#D13F08|`),
  ...list('digital', `
gotyme|GoTyme Bank|#00E5E5|gotyme,go tyme,gotime
maribank|MariBank|#C74C06|mari bank,seabank,sea bank
tonik|Tonik|#6C48E0|tonik bank
uno|UNO Digital Bank|#8A12C2|uno bank,uno digital,unobank
uniondigital|UnionDigital Bank|#54408A|uniondigital,union digital,ud bank
ofbank|OFBank|#1F3FB5|overseas filipino bank
komo|Komo|#98094F|komo by eastwest
diskartech|DiskarTech|#0B7285|rcbc diskartech
hellomoney|HelloMoney|#CF2A17|hello money,aub hellomoney`),
  ...list('bank', `
bdo|BDO|#0A46AA|bdo unibank,banco de oro
bdopay|BDO Pay|#0A46AA|
bpi|BPI|#B11116|bank of the philippine islands
metrobank|Metrobank|#5A4AAE|metro bank
landbank|Landbank|#0B7F2B|land bank,lbp,land bank of the philippines
pnb|PNB|#0A3282|philippine national bank
securitybank|Security Bank|#33425B|securitybank
unionbank|UnionBank|#F57C00|union bank,union bank of the philippines
chinabank|Chinabank|#D01414|china bank,cbc,china banking
rcbc|RCBC|#0B72B9|rizal commercial banking corporation,rcbc pulz
eastwest|EastWest|#6E1E96|eastwest bank,east west bank,east west
dbp|DBP|#1D3C8F|development bank of the philippines
aub|AUB|#B81A1A|asia united bank
bankcom|Bank of Commerce|#14147A|bankcom
pbcom|PBCOM|#D30A0A|philippine bank of communications
philtrust|Philtrust Bank|#8C1D2C|philtrust,philippine trust company
veterans|Veterans Bank|#0B5A40|philippine veterans bank,pvb
maybank|Maybank|#FFC20E|maybank2u
cimb|CIMB|#C40A0A|cimb bank
hsbc|HSBC|#C8000A|
ctbc|CTBC Bank|#087474|ctbc,chinatrust
stanchart|Standard Chartered|#0A5FD0|stanchart
boc|Bank of China|#A7112B|
alamanah|Al-Amanah Islamic Bank|#0B6B3A|al amanah,alamanah`),
  ...list('savings', `
psbank|PSBank|#BE0A0A|ps bank,philippine savings bank
banko|BanKo|#FBB01B|bpi banko,bpi direct banko
chinabanksavings|China Bank Savings|#C91616|chinabank savings,cbs
citysavings|CitySavings|#FAA932|city savings,city savings bank
allbank|AllBank|#2E7D32|all bank
sterling|Sterling Bank of Asia|#1E3F6E|sterling bank
pbb|Philippine Business Bank|#0A6E6E|pbb
producers|Producers Bank|#0A7A35|producers savings bank,psbc
malayan|Malayan Bank|#32328C|malayan savings bank
luzondev|Luzon Development Bank|#1E4696|ldb
isla|ISLA Bank|#0A6E5E|
queenbank|Queenbank|#1A1A96|queen city development bank,queen bank
cardsme|CARD SME Bank|#4A7028|
fcb|FCB|#1C6B3C|first consolidated bank
valley|1st Valley Bank|#1B7A3D|first valley bank
citystate|Citystate Savings Bank|#1F4E9E|citystate
equicom|Equicom Savings Bank|#B3282D|equicom
makati|Bank of Makati|#B01C2E|bmi
wealth|Wealth Bank|#0A67B1|wealth development bank,woori,woori bank
legazpi|Legazpi Savings Bank|#1F5B3A|
sunsavings|Sun Savings Bank|#F5A81C|
pacificace|Pacific Ace Savings Bank|#17508C|pacific ace
dumaguete|DC Bank|#1C5FA8|dumaguete city development bank
ucpbsavings|UCPB Savings|#0C6B3E|ucpb savings bank,ucpb`),
  ...list('rural', `
bdonetwork|BDO Network Bank|#0A46AA|one network bank
netbank|Netbank|#0A46AA|
ownbank|OwnBank|#2B2B2B|own bank
cebuana|Cebuana Lhuillier|#0A3A6B|cebuana,ecebuana
card|CARD Bank|#F5E400|konek2card,card mri,card mri rizal bank
dungganon|Dungganon Bank|#324696|dungganon
eastwestrural|EastWest Rural Bank|#6E1E96|ewrb
cantilan|Cantilan Bank|#0A7F8C|cantilan
camalig|Camalig Bank|#0A32AA|camalig
guinobatan|Rural Bank of Guinobatan|#0A5E6E|asenso
rangay|Rang-ay Bank|#1E6E0A|rangay bank
quezoncapital|Quezon Capital Rural Bank|#14146E|qcrb
partner|Partner Rural Bank|#1D5FA6|
mccb|Mindanao Consolidated CoopBank|#0A326E|mccb,mindanao consolidated cooperative bank
mabuhay|Banco Mabuhay|#A5281B|bangko mabuhay
entrebank|Entrebank|#C2410C|entrepreneur bank,entrepreneur rural bank
lifebank|LifeBank|#C93F1C|life bank
rbt|RBT Bank|#D9E021|rural bank of tandag
topbank|TopBank|#F98A1E|top bank,country builders bank
agribank|Agribank|#3F7D20|agribusiness rural bank
porac|Porac Bank|#3240D2|
vbank|VBank|#C70A2B|vigan banco rural
fico|FICOBank|#0F6B35|fico bank,first isabela cooperative bank
cauayan|Rural Bank of Cauayan|#1C6B45|`),
  ...list('credit', `
atome|Atome|#F0FF5F|
billease|BillEase|#3F63D8|
salmon|Salmon|#C9393F|salmon bank
skyro|Skyro|#4338CA|
zed|Zed|#FAFA0A|zed card`),
];

const BY_ID = new Map(BRANDS.map((b) => [b.id, b]));
const plain = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
/** Too common as ordinary words to match inside a longer name. */
const WHOLE = new Set(['maya', 'grab', 'wise', 'beep', 'uno', 'zed', 'salmon', 'palawan', 'lulu', 'cbs', 'cbc', 'bmi', 'asenso', 'shopee', 'lazada', 'traxion', 'lbp', 'bayad']);
// Longest first, so "BDO Pay" is not read as "BDO".
const WORDS = BRANDS.flatMap((b) => b.words.map((w) => ({ w: plain(w), b }))).sort((a, b) => b.w.length - a.w.length);

/** The bank or e-wallet of an account: the one the person chose, else the one its name says. An empty choice means none. */
export function brandOf(a: { name: string; type: AccountType; brand: string | null }): Brand | undefined {
  if (a.type === 'cash') return undefined;
  if (a.brand !== null) return BY_ID.get(a.brand);
  const name = plain(a.name);
  return WORDS.find(({ w }) => (WHOLE.has(w.trim()) ? name === w || name.replace(/ (wallet|savings|card|account|bank|credit|loan) $/, ' ') === w : name.includes(w)))?.b;
}
export const findBrands = (text: string) => { const q = plain(text).trim(); return q ? BRANDS.filter((b) => b.words.some((w) => plain(w).includes(q) || plain(w).replace(/ /g, '').includes(q.replace(/ /g, '')))) : BRANDS; };

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** White where it can be read, else near black. */
export const inkOn = (fill: string) => (contrast(fill, '#FFFFFF') >= 4.5 ? '#FFFFFF' : '#141414');
/** A brand's name, numbered when another account has it, since one person may keep two wallets with the same company. */
export function freeName(name: string, taken: string[]) {
  const used = new Set(taken.map((x) => x.trim().toLowerCase()));
  let free = name;
  for (let n = 2; used.has(free.toLowerCase()); n++) free = `${name} ${n}`;
  return free;
}
