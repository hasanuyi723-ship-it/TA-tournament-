export type Language = 'en' | 'bn';

export type MainCategoryId = 'BR' | 'CS' | 'LW' | 'ONE_HP';

export type SubCategoryId =
  | 'br_solo'
  | 'br_duo'
  | 'br_pro'
  | 'cs_4v4'
  | 'cs_1v1'
  | 'cs_headshot'
  | 'cs_1hp'
  | 'lw_1v1'
  | 'lw_2v2'
  | 'lw_1hp'
  | 'lw_lose_to_win';

export type BottomTab = 'results' | 'play' | 'my-matches' | 'profile';

export interface User {
  id: string;
  zvyId: string;
  username: string;
  email: string;
  phone: string;
  balance: number;
  depositedBalance: number;
  winningBalance: number;
  matchesPlayed: number;
  totalKills: number;
  totalWon: number;
  dailyWithdrawsUsed: number;
  lastWithdrawDate: string;
  avatarUrl?: string;
  isAdmin?: boolean;
  banned?: boolean;
  banReason?: string;
}

export interface SlotParticipant {
  slot: number;
  userId: string;
  zvyId: string;
  players: string[];
  joinedAt: string;
}

export interface PrizeTier {
  rank: string;
  amount: number;
}

export interface WinPoolDraftEntry {
  userId: string;
  zvyId: string;
  playerName: string;
  slot: number;
  position: number;
  positionPrize: number;
  kills: number;
  extraAmount: number;
  outcome: 'winner' | 'loser';
}

export interface ResultDraftEntry {
  userId: string;
  zvyId: string;
  playerName: string;
  slot: number;
  position: number;
  kills: number;
  extraAmount: number;
}

export interface MatchItem {
  id: string;
  matchNumber: string;
  category: MainCategoryId;
  subCategory: SubCategoryId;
  title: string;
  scheduleLabel: string;
  startsAtMs: number;
  prizePool: number;
  perKill: number;
  entryFee: number;
  entryType: 'Solo' | 'Duo' | 'Squad' | '1v1' | '2v2' | '4v4';
  playersPerSlot: number;
  map: string;
  version: 'TPP' | 'FPP';
  deviceMode?: 'PC & Mobile' | 'Mobile' | 'PC';
  totalSlots: number;
  participants: SlotParticipant[];
  roomId: string;
  roomPassword: string;
  roomVisibleBeforeMin: number;
  rulesBn: string[];
  rulesEn: string[];
  prizeBreakdown: PrizeTier[];
  status: 'upcoming' | 'live' | 'completed';
  winPoolDrafts?: Record<string, WinPoolDraftEntry>;
  resultDrafts?: Record<string, ResultDraftEntry>;
}

export interface Transaction {
  id: string;
  type: 'deposit' | 'withdraw' | 'entry_fee' | 'winning' | 'transfer' | 'refund' | 'cut';
  title: string;
  amount: number;
  method?: string;
  accountNumber?: string;
  status: 'completed' | 'pending' | 'rejected';
  createdAt: string;
}

export interface MatchResult {
  id: string;
  matchNumber: string;
  title: string;
  category: MainCategoryId;
  subCategory: SubCategoryId;
  subCategoryLabel: string;
  dateLabel: string;
  prizePool: number;
  perKill: number;
  entryFee: number;
  entryType: string;
  version: 'TPP' | 'FPP';
  map: string;
  standings: {
    rank: number;
    playerName: string;
    zvyId: string;
    kills: number;
    prizeTk: number;
  }[];
}

export interface NotificationItem {
  id: string;
  category?: 'app' | 'matches' | 'yours';
  title: string;
  body: string;
  timeAgo: string;
  read: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  userId?: string;
  username: string;
  matchesPlayed: number;
  earnings: number;
  avatarUrl?: string;
}

export interface LeaderboardData {
  weekly: LeaderboardEntry[];
  monthly: LeaderboardEntry[];
  allTime: LeaderboardEntry[];
}

export interface DepositNumbers {
  bkash: string;
  nagad: string;
  rocket: string;
}

export interface TutorialVideos {
  addMoney: string;
  joinMatch: string;
  withdraw: string;
}

export interface StoryboardSlide {
  id: string;
  image: string;
  tagBn: string;
  tagEn: string;
  titleBn: string;
  titleEn: string;
  ctaBn: string;
  ctaEn: string;
  action: 'br' | 'cs' | 'lw' | 'one_hp' | 'wallet' | 'telegram';
}

export interface AdminConfig {
  supportWhatsapp: string;
  supportName: string;
  depositNumbers?: DepositNumbers;
  minDeposit?: number;
  minWithdraw?: number;
  welcomeNotice?: string;
  tutorialVideos?: TutorialVideos;
  storyboardSlides?: StoryboardSlide[];
  apkDownloadUrl?: string;
}

export interface SmsTransactionRecord {
  id: string;
  trxId: string;
  amount: number;
  method: 'bKash' | 'Nagad' | 'Rocket' | 'BKASH & NAGAD';
  sender?: string;
  rawMessage?: string;
  source: 'sms' | 'admin';
  status: 'pending' | 'verified';
  claimedByUserId?: string;
  claimedByZvyId?: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface AppValueStats {
  todayDepositTotal: number;
  todayDepositCount: number;
  totalDepositAllTime: number;
  totalWithdrawCompleted: number;
  totalMatchesPlayed: number;
  totalMatchesCount: number;
  totalUsers: number;
}

export interface AdminUserTransaction extends Transaction {
  userId: string;
  username: string;
  zvyId: string;
}

export interface AdminOverviewPayload {
  users: User[];
  transactions: AdminUserTransaction[];
  adminConfig: AdminConfig;
  smsTransactions?: SmsTransactionRecord[];
  smsWebhookSecret?: string;
  appUrl?: string;
  appValue?: AppValueStats;
  apkFileMeta?: {
    filename: string;
    sizeBytes: number;
    uploadedAt: string;
  } | null;
}

export interface AppStatePayload {
  user: User | null;
  matches: MatchItem[];
  results: MatchResult[];
  transactions: Transaction[];
  notifications: NotificationItem[];
  leaderboard: LeaderboardData;
  adminConfig: AdminConfig;
}
