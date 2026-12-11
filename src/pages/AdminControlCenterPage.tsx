/**
 * KetabGap - Comprehensive Admin Control Center (/admin)
 * Desktop-first, RTL Persian platform management center covering all 8 core modules:
 * 1. Admin Dashboard (KPIs, trend charts, popular items, recent events, date filters)
 * 2. User Management (search, roles, account types, warnings, suspensions, bans, capability restrictions)
 * 3. Live Room Management (monitor live/scheduled/completed rooms, real-time WebSocket termination, visibility)
 * 4. Moderation & Reports (review user reports, categorize violations, approve/reject/escalate + linked actions)
 * 5. System Notifications (one-way predefined templates via NotificationManager — NO direct messaging)
 * 6. Monetization Management (applications, eligibility, operator audio review, rates, monthly settlements)
 * 7. Content & Platform Management (books, topics, featured toggles, visibility, announcements & settings)
 * 8. Admin Roles & Activity History (4-tier RBAC + complete audit log)
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  Ban,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Coins,
  Eye,
  EyeOff,
  FileAudio,
  FileCheck,
  Filter,
  FolderKanban,
  History,
  LayoutDashboard,
  Lock,
  Megaphone,
  Mic,
  MicOff,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Unlock,
  UserCheck,
  UserCog,
  Users,
  UserX,
  Volume2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminService,
  getActiveAdminIdentity,
} from '../services/admin.service';
import { auth } from '../services/firebase/client';
import { DEFAULT_AVATAR, handleAvatarImgError, handleCoverImgError } from '../types';
import { MonetizationService } from '../services/monetization.service';
import { getTopicPersianLabel } from '../utils/topics';
import { BrandLogo } from '../components/ui/BrandLogo';
import {
  AccountModerationStatus,
  AdminActionCategory,
  AdminActiveSession,
  AdminAuditLogEntry,
  AdminAuthCheckResponse,
  AdminCatalogBookItem,
  AdminCatalogTopicItem,
  AdminCredentialMetadata,
  AdminDashboardDateRange,
  AdminDashboardOverview,
  AdminModerationReport,
  AdminNotificationObservabilityResponse,
  AdminRole,
  AdminRoomRecord,
  AdminUserRecord,
  MonetizationApplicationRecord,
  PlatformSettingsConfig,
  ReportResolutionStatus,
  RoomVisibilityStatus,
  SeedDataStatusResponse,
  SystemNotificationTemplate,
  UserAccountType,
  ViolationCategory,
} from '../types/admin';
import { NotificationDeliveryStatus } from '../types/notification';
import {
  AudioContentSubmission,
  CreatorProfile,
  MonetizationRateConfig,
  MonthlySettlementRecord,
  SettlementRequest,
  SettlementRequestStatus,
  UserWallet,
  WalletTransaction,
} from '../types/monetization';

type AdminModuleKey =
  | 'dashboard'
  | 'users'
  | 'rooms'
  | 'reports'
  | 'notifications'
  | 'monetization'
  | 'content'
  | 'roles_audit';

const VIOLATION_CATEGORY_LABELS: Record<ViolationCategory, string> = {
  inappropriate_content: 'محتوای نامناسب',
  harassment: 'مزاحمت و رفتار توهین‌آمیز',
  hate_speech: 'نفرت‌پراکنی و توهین قومیتی/عقیدتی',
  disruption: 'اخلال در نظم اتاق گفت‌وگو',
  misleading_info: 'اطلاعات گمراه‌کننده',
  guideline_violation: 'نقض قوانین عمومی لایبروم',
  copyright: 'نقض حقوق ناشر و مؤلف (روخوانی بدون مجوز)',
  spam: 'اسپم و تبلیغات غیرمجاز',
  other: 'سایر موارد انضباطی',
};

const ACCOUNT_TYPE_LABELS: Record<UserAccountType, string> = {
  regular: 'کاربر عادی',
  host: 'میزبان روم (Host)',
  publisher: 'ناشر (Publisher)',
  facilitator: 'تسهیل‌گر ادبی (Facilitator)',
  voice_actor: 'گوینده و راوی (Voice Actor)',
};

const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'مدیر ارشد (Super Admin)',
  admin: 'مدیر سامانه (Administrator)',
  content_moderator: 'ناظر محتوا (Content Moderator)',
  financial_operator: 'اپراتور مالی (Financial Operator)',
};

function formatFaNum(val: number | undefined | null): string {
  if (val === undefined || val === null || Number.isNaN(val)) return '۰';
  return val.toLocaleString('fa-IR');
}

function formatFaDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AdminControlCenterPage: React.FC = () => {
  const navigate = useNavigate();

  // Active Admin Identity & RBAC State
  const [activeAdminUserId, setActiveAdminUserId] = useState<string>(
    () => getActiveAdminIdentity().userId
  );
  const [authState, setAuthState] = useState<AdminAuthCheckResponse | null>(null);
  const [activeModule, setActiveModule] = useState<AdminModuleKey>('dashboard');
  const [loading, setLoading] = useState<boolean>(true);
  const [bannerFeedback, setBannerFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // High-Security Admin Login Gate State
  const [loginUsername, setLoginUsername] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginRemainingAttempts, setLoginRemainingAttempts] = useState<number | null>(null);
  const [loginLockedSeconds, setLoginLockedSeconds] = useState<number | null>(null);

  // Module 1: Dashboard State
  const [dateRange, setDateRange] = useState<AdminDashboardDateRange>('7d');
  const [dashboardData, setDashboardData] = useState<AdminDashboardOverview | null>(null);

  // Module 2: Users State
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<string>('all');
  const [userTypeFilter, setUserTypeFilter] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [userActionType, setUserActionType] = useState<
    | 'warn'
    | 'suspend'
    | 'ban'
    | 'restore'
    | 'restrict_room_creation'
    | 'restore_room_creation'
    | 'restrict_monetization'
    | 'restore_monetization'
  >('warn');
  const [userActionCategory, setUserActionCategory] =
    useState<ViolationCategory>('guideline_violation');
  const [userActionReason, setUserActionReason] = useState('');
  const [userSuspendDays, setUserSuspendDays] = useState<number>(7);
  const [userActionTemplateId, setUserActionTemplateId] = useState<string>('');

  // Module 3: Live Rooms State
  const [rooms, setRooms] = useState<AdminRoomRecord[]>([]);
  const [roomStatusFilter, setRoomStatusFilter] = useState<string>('all');
  const [roomVisibilityFilter, setRoomVisibilityFilter] = useState<string>('all');
  const [roomSearch, setRoomSearch] = useState('');
  const [selectedRoom, setSelectedRoom] = useState<AdminRoomRecord | null>(null);
  const [terminateModalRoom, setTerminateModalRoom] = useState<AdminRoomRecord | null>(null);
  const [terminateReason, setTerminateReason] = useState(
    'نقض دستورالعمل‌های محتوایی و اخلاقی لایبروم در جریان گفت‌وگوی زنده'
  );
  const [terminateCategory, setTerminateCategory] =
    useState<ViolationCategory>('guideline_violation');
  const [terminateHideRoom, setTerminateHideRoom] = useState(true);
  const [terminateRestrictHost, setTerminateRestrictHost] = useState(false);
  const [terminateSuspendHostDays, setTerminateSuspendHostDays] = useState<number>(0);
  const [deleteModalRoom, setDeleteModalRoom] = useState<AdminRoomRecord | null>(null);
  const [deleteRoomReason, setDeleteRoomReason] = useState(
    'حذف دائمی اتاق و اطلاعات مربوطه از پایگاه داده توسط مدیریت'
  );
  const [isDeletingRoom, setIsDeletingRoom] = useState(false);

  // Module 4: Moderation & Reports State
  const [reports, setReports] = useState<AdminModerationReport[]>([]);
  const [reportStatusFilter, setReportStatusFilter] = useState<string>('all');
  const [reportCategoryFilter, setReportCategoryFilter] = useState<string>('all');
  const [selectedReport, setSelectedReport] = useState<AdminModerationReport | null>(null);
  const [reportDecisionStatus, setReportDecisionStatus] =
    useState<ReportResolutionStatus>('approved');
  const [reportDecisionReason, setReportDecisionReason] = useState('');
  const [reportLinkedAction, setReportLinkedAction] = useState<
    | 'none'
    | 'warn_user'
    | 'suspend_user'
    | 'ban_user'
    | 'close_room'
    | 'hide_room'
    | 'restrict_room_creation'
    | 'restrict_monetization'
  >('warn_user');

  // Module 5: System Notifications State
  const [templates, setTemplates] = useState<SystemNotificationTemplate[]>([]);
  const [notifRecipient, setNotifRecipient] = useState<string>('user_reza_moradi');
  const [notifTemplateId, setNotifTemplateId] = useState<string>('tpl_user_warning_behavior');
  const [notifReason, setNotifReason] = useState<string>(
    'رعایت چارچوب گفت‌وگوی ادبی و پرهیز از مباحث حاشیه‌ای'
  );
  const [notifRoomTitle, setNotifRoomTitle] = useState<string>('شب‌های روشن');
  const [notifObservability, setNotifObservability] =
    useState<AdminNotificationObservabilityResponse | null>(null);
  const [dlvPlatformFilter, setDlvPlatformFilter] = useState<'all' | 'web' | 'android'>('all');
  const [dlvStatusFilter, setDlvStatusFilter] = useState<'all' | NotificationDeliveryStatus>('all');
  const [isRunningSchedulerTick, setIsRunningSchedulerTick] = useState(false);

  // Module 6: Monetization Management State
  const [monetizationTab, setMonetizationTab] = useState<
    'applications' | 'audio_queue' | 'settlements' | 'rates'
  >('applications');
  const [monetizationData, setMonetizationData] = useState<{
    activeRate: MonetizationRateConfig;
    rateHistory: MonetizationRateConfig[];
    settlements: MonthlySettlementRecord[];
    recentTransactions: WalletTransaction[];
    metrics: {
      totalApprovedContents: number;
      totalPendingReviews: number;
      totalValidatedListeningMinutes: number;
      totalConfirmedCreatorEarnings: number;
      totalPaidSettlements: number;
    };
    creatorProfiles: CreatorProfile[];
    wallets: UserWallet[];
    audioSubmissions: AudioContentSubmission[];
    applications: MonetizationApplicationRecord[];
    settlementRequests: SettlementRequest[];
  } | null>(null);
  const [appReviewNotes, setAppReviewNotes] = useState<Record<string, string>>({});
  const [audioReviewNotes, setAudioReviewNotes] = useState<Record<string, string>>({});
  const [settlementPeriodInput, setSettlementPeriodInput] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [payoutRefInputs, setPayoutRefInputs] = useState<Record<string, string>>({});
  const [newUploadRate, setNewUploadRate] = useState<number>(50000);
  const [newListenRate, setNewListenRate] = useState<number>(5000);
  const [newMinDurationSec, setNewMinDurationSec] = useState<number>(180);
  const [newRateNotes, setNewRateNotes] = useState<string>('');

  // Module 7: Content & Platform Settings State
  const [books, setBooks] = useState<AdminCatalogBookItem[]>([]);
  const [topics, setTopics] = useState<AdminCatalogTopicItem[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettingsConfig | null>(null);
  const [newBookTitle, setNewBookTitle] = useState('');
  const [newBookAuthor, setNewBookAuthor] = useState('');
  const [newBookPublisher, setNewBookPublisher] = useState('');
  const [newBookCoverUrl, setNewBookCoverUrl] = useState('');
  const [newBookCategory, setNewBookCategory] = useState('رمان و داستان');
  const [bookReviewNotes, setBookReviewNotes] = useState<Record<string, string>>({});
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicDesc, setNewTopicDesc] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'warning' | 'urgent'>('info');
  const [seedStatus, setSeedStatus] = useState<SeedDataStatusResponse | null>(null);
  const [isSyncingSeed, setIsSyncingSeed] = useState(false);
  const [isFirebaseLoggingIn, setIsFirebaseLoggingIn] = useState(false);

  // Module 8: Admin Roles, Security Credentials & Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<string>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [roleTargetUserId, setRoleTargetUserId] = useState<string>('user_mina');
  const [roleNewValue, setRoleNewValue] = useState<string>('content_moderator');
  const [roleNewAdminUsername, setRoleNewAdminUsername] = useState<string>('mina_mod');
  const [roleNewAdminPassword, setRoleNewAdminPassword] = useState<string>('LibRoom@2026!Mina');
  const [roleAssignReason, setRoleAssignReason] = useState<string>(
    'ارتقای دسترسی جهت همکاری در نظارت بر محتوای ادبی و اتاق‌ها'
  );

  // Admin Credentials & Active Sessions Management State
  const [adminCredentialsList, setAdminCredentialsList] = useState<AdminCredentialMetadata[]>([]);
  const [activeSessionsList, setActiveSessionsList] = useState<AdminActiveSession[]>([]);
  const [credTargetUserId, setCredTargetUserId] = useState<string>('user_sara_ahmadi');
  const [credNewUsername, setCredNewUsername] = useState<string>('sara_superadmin');
  const [credNewPassword, setCredNewPassword] = useState<string>('');
  const [showCredPassword, setShowCredPassword] = useState<boolean>(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setBannerFeedback({ type, text });
    setTimeout(() => {
      setBannerFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  // Master Data Loader
  const loadAdminCenterData = async (
    targetAdminUid = activeAdminUserId,
    range = dateRange
  ) => {
    setLoading(true);
    try {
      const authRes = await AdminService.verifyAccess(targetAdminUid);
      setAuthState(authRes);

      if (!authRes.isAuthorized || !authRes.isAuthenticatedSession) {
        setLoading(false);
        return;
      }

      if (authRes.userId && authRes.userId !== 'guest') {
        setActiveAdminUserId(authRes.userId);
      }

      // Parallel fetch based on role permissions
      const promises: Promise<void>[] = [];

      if (authRes.permissions.canViewDashboard) {
        promises.push(
          AdminService.getDashboardOverview(range, authRes.userId).then((ov) => {
            setDashboardData(ov);
          })
        );
      }

      promises.push(
        AdminService.getSecurityOverview(authRes.userId).then((sec) => {
          const creds = sec.credentials || [];
          setAdminCredentialsList(creds);
          setActiveSessionsList(sec.activeSessions || []);
          if (creds.length > 0 && !creds.some((c) => c.userId === credTargetUserId)) {
            setCredTargetUserId(creds[0].userId);
            setCredNewUsername(creds[0].username);
          }
        })
      );

      // Always load users & templates for authorized admins so selectors work
      promises.push(
        AdminService.getUsers({}, authRes.userId).then((uList) => {
          setUsers(uList);
          setSelectedUser((prev) => {
            if (prev) {
              return uList.find((u) => u.id === prev.id) || uList[0] || null;
            }
            return uList[4] || uList[0] || null;
          });
          if (
            notifRecipient !== 'all_users' &&
            notifRecipient !== 'all_hosts' &&
            !uList.some((u) => u.id === notifRecipient)
          ) {
            setNotifRecipient(uList[0]?.id || 'all_users');
          }
          if (uList.length > 0 && !uList.some((u) => u.id === roleTargetUserId)) {
            setRoleTargetUserId(uList[0].id);
          }
        })
      );

      promises.push(
        AdminService.getNotificationTemplates(authRes.userId).then((tpls) => {
          setTemplates(tpls);
        })
      );

      if (authRes.permissions.canSendSystemNotifications) {
        promises.push(
          AdminService.getNotificationObservability(
            {
              platform: dlvPlatformFilter,
              status: dlvStatusFilter,
              limit: 100,
            },
            authRes.userId
          ).then((obs) => {
            setNotifObservability(obs);
          })
        );
      }

      if (authRes.permissions.canManageLiveRooms) {
        promises.push(
          AdminService.getRooms({}, authRes.userId).then((rList) => {
            setRooms(rList);
            setSelectedRoom((prev) => {
              if (prev) {
                return rList.find((r) => r.roomId === prev.roomId) || rList[0] || null;
              }
              return rList[0] || null;
            });
          })
        );
      }

      if (authRes.permissions.canModerateReports) {
        promises.push(
          AdminService.getReports({}, authRes.userId).then((repList) => {
            setReports(repList);
            setSelectedReport((prev) => {
              if (prev) {
                return repList.find((r) => r.id === prev.id) || repList[0] || null;
              }
              return repList[0] || null;
            });
          })
        );
      }

      if (authRes.permissions.canManageMonetization) {
        promises.push(
          AdminService.getMonetizationControlData(authRes.userId).then((mData) => {
            setMonetizationData(mData);
            if (mData.activeRate) {
              setNewUploadRate(mData.activeRate.uploadRewardPerHour);
              setNewListenRate(mData.activeRate.listeningRewardPer30Min);
              setNewMinDurationSec(mData.activeRate.minAudioDurationSeconds);
            }
          })
        );
      }

      if (authRes.permissions.canManageContentAndSettings) {
        promises.push(
          AdminService.getContentAndSettings(authRes.userId).then((cData) => {
            setBooks(cData.books);
            setTopics(cData.topics);
            setPlatformSettings(cData.settings);
          })
        );
        promises.push(
          AdminService.getSeedDataStatus(authRes.userId).then((st) => {
            setSeedStatus(st);
          })
        );
      }

      if (authRes.permissions.canViewAuditLogs) {
        promises.push(
          AdminService.getAuditLogs({}, authRes.userId).then((logs) => {
            setAuditLogs(logs);
          })
        );
      }

      await Promise.allSettled(promises);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در بارگذاری اطلاعات مرکز مدیریت.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminCenterData(activeAdminUserId, dateRange);
  }, [dateRange]);

  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await AdminService.login(loginUsername, loginPassword);
      if (!res.success || !res.auth) {
        setLoginError(res.error || 'نام کاربری یا رمز عبور نامعتبر است.');
        setLoginRemainingAttempts(
          res.remainingAttempts !== undefined ? res.remainingAttempts : null
        );
        setLoginLockedSeconds(
          res.lockedUntilSeconds !== undefined ? res.lockedUntilSeconds : null
        );
        return;
      }

      setLoginPassword('');
      setLoginError(null);
      setLoginRemainingAttempts(null);
      setLoginLockedSeconds(null);
      setAuthState(res.auth);
      setActiveAdminUserId(res.auth.userId);

      if (
        res.auth.adminRole === 'financial_operator' &&
        !['dashboard', 'monetization', 'notifications', 'roles_audit'].includes(activeModule)
      ) {
        setActiveModule('monetization');
      } else if (res.auth.adminRole === 'content_moderator' && activeModule === 'monetization') {
        setActiveModule('reports');
      }

      showToast(
        'success',
        `احراز هویت امنیتی انجام شد. خوش آمدید «${res.auth.displayName}» (${
          res.auth.adminRole ? ADMIN_ROLE_LABELS[res.auth.adminRole] : ''
        }).`
      );
      await loadAdminCenterData(res.auth.userId, dateRange);
    } catch (err: any) {
      setLoginError(err?.message || 'خطا در برقراری ارتباط امن با سرور.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleFirebaseAdminLogin = async () => {
    setLoginError(null);
    setIsFirebaseLoggingIn(true);
    try {
      const res = await AdminService.loginWithFirebase();
      if (!res.success || !res.auth) {
        setLoginError(res.error || 'احراز هویت یکپارچه با فایربیس ناموفق بود.');
        return;
      }
      setAuthState(res.auth);
      setActiveAdminUserId(res.auth.userId);
      showToast(
        'success',
        `احراز هویت یکپارچه فایربیس انجام شد. خوش آمدید «${res.auth.displayName}».`
      );
      await loadAdminCenterData(res.auth.userId, dateRange);
    } catch (err: any) {
      setLoginError(err?.message || 'خطا در تایید توکن امنیتی فایربیس.');
    } finally {
      setIsFirebaseLoggingIn(false);
    }
  };

  const handleAdminLogout = async () => {
    await AdminService.logout();
    setAuthState(null);
    setLoginPassword('');
    setLoginError(null);
  };

  const handleUpdateAdminCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credNewUsername.trim()) {
      showToast('error', 'نام کاربری نمی‌تواند خالی باشد.');
      return;
    }
    try {
      const updated = await AdminService.updateCredentials(
        {
          targetUserId: credTargetUserId,
          newUsername: credNewUsername.trim(),
          newPassword: credNewPassword.trim() || undefined,
          unlockAccount: true,
        },
        activeAdminUserId
      );
      setCredNewPassword('');
      showToast(
        'success',
        `اطلاعات امنیتی ورود برای «${updated.displayName}» با نام کاربری «@${updated.username}» ذخیره و رمزنگاری شد.`
      );
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در به‌روزرسانی نام کاربری و رمز عبور.');
    }
  };

  const handleRevokeSession = async (tokenId: string) => {
    try {
      await AdminService.revokeSession(tokenId, activeAdminUserId);
      showToast('success', `نشست امنیتی (${tokenId}) با موفقیت خاتمه یافت.`);
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در خاتمه نشست.');
    }
  };

  // Filtered Lists
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (userStatusFilter !== 'all' && u.accountStatus !== userStatusFilter) return false;
      if (userTypeFilter !== 'all' && u.accountType !== userTypeFilter) return false;
      if (userSearch.trim()) {
        const q = userSearch.trim().toLowerCase();
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.city && u.city.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [users, userStatusFilter, userTypeFilter, userSearch]);

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (roomStatusFilter !== 'all' && r.status !== roomStatusFilter) return false;
      if (roomVisibilityFilter !== 'all' && r.visibility !== roomVisibilityFilter) return false;
      if (roomSearch.trim()) {
        const q = roomSearch.trim().toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.bookTitle.toLowerCase().includes(q) ||
          r.hostName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [rooms, roomStatusFilter, roomVisibilityFilter, roomSearch]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (reportStatusFilter !== 'all' && r.status !== reportStatusFilter) return false;
      if (reportCategoryFilter !== 'all' && r.category !== reportCategoryFilter) return false;
      return true;
    });
  }, [reports, reportStatusFilter, reportCategoryFilter]);

  const filteredAuditLogs = useMemo(() => {
    const categoryMatches = (logCat: string, filterCat: string): boolean => {
      if (filterCat === 'all') return true;
      if (logCat === filterCat) return true;
      if (filterCat === 'room_management' && logCat === 'room_moderation') return true;
      if (filterCat === 'report_review' && logCat === 'report_resolution') return true;
      if (
        filterCat === 'content_settings' &&
        (logCat === 'content_management' || logCat === 'platform_settings')
      ) {
        return true;
      }
      return false;
    };

    return auditLogs.filter((l) => {
      if (!categoryMatches(l.category, auditCategoryFilter)) return false;
      if (auditSearch.trim()) {
        const q = auditSearch.trim().toLowerCase();
        return (
          l.actionLabel.toLowerCase().includes(q) ||
          l.targetName.toLowerCase().includes(q) ||
          l.adminName.toLowerCase().includes(q) ||
          l.reason.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [auditLogs, auditCategoryFilter, auditSearch]);

  // Action Handlers
  const handleApplyUserModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (!userActionReason.trim()) {
      showToast('error', 'لطفاً دلیل ثبت اقدام مدیریتی را وارد کنید.');
      return;
    }
    try {
      const updated = await AdminService.applyUserAction(
        {
          targetUserId: selectedUser.id,
          action: userActionType,
          category: userActionCategory,
          reason: userActionReason.trim(),
          suspensionDays: userActionType === 'suspend' ? userSuspendDays : undefined,
          templateId: userActionTemplateId || undefined,
        },
        activeAdminUserId
      );
      setSelectedUser(updated);
      setUserActionReason('');
      showToast(
        'success',
        `اقدام مدیریتی بر روی حساب «${updated.displayName}» اعمال شد و اعلان سیستمی برای ایشان ارسال گردید.`
      );
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در اعمال اقدام مدیریتی.');
    }
  };

  const handleQuickCapabilityToggle = async (
    user: AdminUserRecord,
    capability: 'room' | 'monetize'
  ) => {
    try {
      const action =
        capability === 'room'
          ? user.capabilities.canCreateRooms
            ? 'restrict_room_creation'
            : 'restore_room_creation'
          : user.capabilities.canMonetize
            ? 'restrict_monetization'
            : 'restore_monetization';

      const reason =
        capability === 'room'
          ? user.capabilities.canCreateRooms
            ? 'محدودیت ایجاد اتاق توسط مدیریت سامانه'
            : 'رفع محدودیت ایجاد اتاق توسط مدیریت سامانه'
          : user.capabilities.canMonetize
            ? 'تعلیق دسترسی درآمدزایی توسط مدیریت'
            : 'تأیید و فعال‌سازی مجدد دسترسی درآمدزایی';

      const updated = await AdminService.applyUserAction(
        {
          targetUserId: user.id,
          action,
          reason,
        },
        activeAdminUserId
      );
      setSelectedUser(updated);
      showToast('success', `سطح دسترسی «${updated.displayName}» با موفقیت به‌روزرسانی شد.`);
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در تغییر قابلیت کاربر.');
    }
  };

  const handleUpdateUserAccountType = async (
    user: AdminUserRecord,
    newType: UserAccountType
  ) => {
    try {
      const updated = await AdminService.applyUserAction(
        {
          targetUserId: user.id,
          action: 'update_account_type',
          accountType: newType,
          reason: `تغییر نوع حساب به ${ACCOUNT_TYPE_LABELS[newType]}`,
        },
        activeAdminUserId
      );
      setSelectedUser(updated);
      showToast('success', `نوع حساب «${updated.displayName}» به «${ACCOUNT_TYPE_LABELS[newType]}» تغییر یافت.`);
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در تغییر نوع حساب.');
    }
  };

  const handleTerminateRoomConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminateModalRoom) return;
    if (!terminateReason.trim()) {
      showToast('error', 'لطفاً دلیل بستن اتاق را وارد کنید.');
      return;
    }
    try {
      const updated = await AdminService.terminateRoom(
        {
          roomId: terminateModalRoom.roomId,
          reason: terminateReason.trim(),
          category: terminateCategory,
          hideFromDiscovery: terminateHideRoom,
          restrictHostRoomCreation: terminateRestrictHost,
          suspendHostDays: terminateSuspendHostDays > 0 ? terminateSuspendHostDays : undefined,
        },
        activeAdminUserId
      );
      setTerminateModalRoom(null);
      setSelectedRoom(updated);
      showToast(
        'success',
        `اتاق «${updated.title}» به صورت آنی برای تمامی شرکت‌کنندگان بسته شد و اعلان سیستمی ارسال گردید.`
      );
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در بستن اتاق.');
    }
  };

  const handleRoomVisibilityChange = async (
    room: AdminRoomRecord,
    visibility: RoomVisibilityStatus,
    isFeatured?: boolean
  ) => {
    try {
      const updated = await AdminService.updateRoomVisibility(
        {
          roomId: room.roomId,
          visibility,
          isFeatured: isFeatured !== undefined ? isFeatured : room.isFeatured,
          reason: 'تنظیم وضعیت نمایش عمومی در بخش کاوش توسط ادمین',
        },
        activeAdminUserId
      );
      setSelectedRoom(updated);
      showToast('success', `وضعیت نمایش اتاق «${updated.title}» به‌روزرسانی شد.`);
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در تغییر وضعیت نمایش اتاق.');
    }
  };

  const handleDeleteRoomConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteModalRoom || isDeletingRoom) return;
    setIsDeletingRoom(true);
    try {
      await AdminService.deleteRoom(
        {
          roomId: deleteModalRoom.roomId,
          reason: deleteRoomReason.trim() || undefined,
        },
        activeAdminUserId
      );
      const deletedTitle = deleteModalRoom.title;
      const deletedId = deleteModalRoom.roomId;
      setRooms((prev) => prev.filter((r) => r.roomId !== deletedId));
      if (selectedRoom?.roomId === deletedId) {
        setSelectedRoom(null);
      }
      setDeleteModalRoom(null);
      showToast(
        'success',
        `اتاق «${deletedTitle}»، اطلاعات و کارت آن به طور کامل از دیتابیس و تایم‌لاین حذف شد.`
      );
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در حذف دائمی اتاق.');
    } finally {
      setIsDeletingRoom(false);
    }
  };

  const handleAdjudicateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    if (!reportDecisionReason.trim()) {
      showToast('error', 'لطفاً توضیح و علت تصمیم نظارتی را وارد کنید.');
      return;
    }
    try {
      const updated = await AdminService.adjudicateReport(
        {
          reportId: selectedReport.id,
          status: reportDecisionStatus,
          decisionReason: reportDecisionReason.trim(),
          linkedAction: reportDecisionStatus === 'approved' ? reportLinkedAction : 'none',
        },
        activeAdminUserId
      );
      setSelectedReport(updated);
      setReportDecisionReason('');
      showToast('success', 'تصمیم نظارتی گزارش ثبت شد و اقدامات مرتبط اعمال گردید.');
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در ثبت تصمیم گزارش.');
    }
  };

  const handleRefreshNotifObservability = async (
    nextPlatform: 'all' | 'web' | 'android' = dlvPlatformFilter,
    nextStatus: 'all' | NotificationDeliveryStatus = dlvStatusFilter
  ) => {
    try {
      const obs = await AdminService.getNotificationObservability(
        {
          platform: nextPlatform,
          status: nextStatus,
          limit: 100,
        },
        activeAdminUserId
      );
      setNotifObservability(obs);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در به‌روزرسانی آمار تحویل اعلان‌ها.');
    }
  };

  const handleRunSchedulerTick = async () => {
    setIsRunningSchedulerTick(true);
    try {
      const res = await AdminService.triggerNotificationSchedulerTick(activeAdminUserId);
      setNotifObservability({
        metrics: res.metrics,
        logs: res.logs,
        jobs: res.jobs,
      });
      showToast(
        'success',
        `بررسی زمان‌بند اعلان‌ها انجام شد (${formatFaNum(res.evaluated)} روم زمان‌بندی‌شده پردازش شد).`
      );
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در اجرای دستی زمان‌بند اعلان‌ها.');
    } finally {
      setIsRunningSchedulerTick(false);
    }
  };

  const handleDispatchSystemNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifReason.trim()) {
      showToast('error', 'لطفاً علت و توضیح اعلان سیستمی را وارد کنید.');
      return;
    }
    try {
      const res = await AdminService.dispatchSystemNotification(
        {
          recipientUserId: notifRecipient,
          templateId: notifTemplateId,
          reason: notifReason.trim(),
          roomTitle: notifRoomTitle.trim() || undefined,
        },
        activeAdminUserId
      );
      showToast(
        'success',
        `اعلان سیستمی رسمی با موفقیت برای ${formatFaNum(res.deliveredCount)} کاربر در مرکز اعلان‌های درون‌برنامه‌ای ارسال شد.`
      );
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در ارسال اعلان سیستمی.');
    }
  };

  const handleReviewMonetizationApp = async (
    appId: string,
    decision: 'approved' | 'rejected' | 'suspended'
  ) => {
    const notes =
      (appReviewNotes[appId] || '').trim() ||
      (decision === 'approved'
        ? 'احراز صلاحیت تخصصی تولید محتوای تحلیلی و تایید شماره شبا'
        : 'عدم احراز شرایط تخصصی طرح درآمدزایی');
    try {
      await AdminService.reviewMonetizationApplication(
        {
          applicationId: appId,
          decision,
          reviewNotes: notes,
        },
        activeAdminUserId
      );
      showToast('success', 'وضعیت درخواست درآمدزایی به‌روزرسانی شد و اعلان سیستمی ارسال گردید.');
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در بررسی درخواست درآمدزایی.');
    }
  };

  const handleOperatorAudioReview = async (
    contentId: string,
    decision: 'approved' | 'correction_requested' | 'rejected'
  ) => {
    const notes =
      (audioReviewNotes[contentId] || '').trim() ||
      (decision === 'approved'
        ? 'کیفیت صوتی استاندارد و محتوای تفسیری اصیل تأیید شد.'
        : decision === 'correction_requested'
          ? 'لطفاً نویز پس‌زمینه را کاهش داده و بخش تحلیلی را تقویت کنید.'
          : 'به دلیل روخوانی صرف بدون تحلیل و تفسیر ادبی رد شد.');
    try {
      await MonetizationService.submitOperatorReview({
        operatorUserId: activeAdminUserId,
        operatorEmail: authState?.email,
        contentId,
        decision,
        audioQualityScore: decision === 'approved' ? 'good' : 'acceptable',
        contentQualityScore:
          decision === 'approved'
            ? 'meaningful_commentary'
            : decision === 'correction_requested'
              ? 'superficial'
              : 'pure_reading_ineligible',
        isPureReadingFlagged: decision === 'rejected',
        reviewNotes: notes,
        operatorName: authState?.displayName || 'مدیر لایبروم',
      });
      showToast('success', 'نتیجه بررسی فایل صوتی ثبت شد و به تولیدکننده اطلاع داده شد.');
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در بررسی محتوای صوتی.');
    }
  };

  const handleRunMonthlySettlement = async () => {
    try {
      const res = await MonetizationService.runMonthlySettlement({
        adminUserId: activeAdminUserId,
        adminEmail: authState?.email,
        periodYearMonth: settlementPeriodInput,
      });
      showToast(
        'success',
        `تسویه حساب دوره ${res.periodYearMonth} با موفقیت اجرا شد (${formatFaNum(res.processedSettlements.length)} رکورد جدید).`
      );
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در اجرای تسویه ماهانه.');
    }
  };

  const handleUpdateSettlementStatus = async (
    settlementId: string,
    payoutStatus: 'unpaid' | 'processing' | 'paid'
  ) => {
    try {
      await MonetizationService.updateSettlementPayoutStatus({
        adminUserId: activeAdminUserId,
        adminEmail: authState?.email,
        settlementId,
        payoutStatus,
        payoutReference: payoutRefInputs[settlementId] || undefined,
      });
      showToast('success', 'وضعیت پرداخت تسویه ماهانه به‌روزرسانی شد.');
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در تغییر وضعیت تسویه.');
    }
  };

  const handleReviewSettlementRequest = async (
    requestId: string,
    decision: Extract<SettlementRequestStatus, 'approved' | 'paid' | 'rejected'>
  ) => {
    try {
      await AdminService.reviewSettlementRequest(
        {
          requestId,
          decision,
          payoutReference: payoutRefInputs[requestId]?.trim() || undefined,
        },
        activeAdminUserId,
        authState?.email
      );
      const msg =
        decision === 'paid'
          ? 'پرداخت درخواست تسویه با موفقیت ثبت شد.'
          : decision === 'approved'
            ? 'درخواست تسویه حساب تایید اولیه شد.'
            : 'درخواست تسویه رد شد و مبلغ به کیف پول کاربر بازگشت.';
      showToast('success', msg);
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در بررسی درخواست تسویه.');
    }
  };

  const handleCreateNewRate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await MonetizationService.updateMonetizationRates({
        adminUserId: activeAdminUserId,
        adminEmail: authState?.email,
        uploadRewardPerHour: newUploadRate,
        listeningRewardPer30Min: newListenRate,
        minAudioDurationSeconds: newMinDurationSec,
        minValidSessionSeconds: monetizationData?.activeRate?.minValidSessionSeconds,
        maxMonthlyCreatorEarnings: monetizationData?.activeRate?.maxMonthlyCreatorEarnings,
        maxMonthlyPlatformBudget: monetizationData?.activeRate?.maxMonthlyPlatformBudget,
        notes: newRateNotes.trim() || 'به‌روزرسانی نرخ مصوب از مرکز کنترل و مدیریت',
      });
      setNewRateNotes('');
      showToast('success', 'نرخ جدید با تاریخ مؤثر ثبت شد (درآمدهای پیشین بدون تغییر حفظ شدند).');
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در ثبت نرخ جدید.');
    }
  };

  const handleAssignAdminRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const roleVal =
        roleNewValue === 'none' ? null : (roleNewValue as AdminRole);
      const updated = await AdminService.assignAdminRole(
        {
          targetUserId: roleTargetUserId,
          newAdminRole: roleVal,
          adminUsername: roleVal ? roleNewAdminUsername.trim() : undefined,
          adminPassword: roleVal ? roleNewAdminPassword.trim() : undefined,
          reason: roleAssignReason.trim() || 'تغییر سطح دسترسی مدیریتی',
        },
        activeAdminUserId
      );
      showToast(
        'success',
        roleVal
          ? `سطح دسترسی «${updated.displayName}» با نام کاربری ورود «@${updated.adminUsername || roleNewAdminUsername}» ثبت شد.`
          : `سطح دسترسی مدیریتی «${updated.displayName}» لغو گردید.`
      );
      await loadAdminCenterData(activeAdminUserId, dateRange);
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در تخصیص نقش مدیریتی.');
    }
  };

  const selectedTemplatePreview = useMemo(() => {
    const tpl =
      templates.find((t) => t.id === notifTemplateId) || templates[0];
    if (!tpl) return null;
    const targetUser = users.find((u) => u.id === notifRecipient);
    const uName =
      notifRecipient === 'all_users'
        ? 'کاربر گرامی'
        : notifRecipient === 'all_hosts'
          ? 'میزبان گرامی'
          : targetUser?.displayName || 'کاربر گرامی';
    const rawTitle = (tpl as any).titleTemplate || tpl.defaultTitle || tpl.title || '';
    const rawBody = tpl.bodyTemplate || '';
    return {
      title: rawTitle
        .replaceAll('{{userName}}', uName)
        .replaceAll('{{roomTitle}}', notifRoomTitle || 'هم‌نشینی'),
      body: rawBody
        .replaceAll('{{userName}}', uName)
        .replaceAll('{{reason}}', notifReason || 'رعایت قوانین لایبروم')
        .replaceAll('{{roomTitle}}', notifRoomTitle || 'هم‌نشینی'),
    };
  }, [templates, notifTemplateId, notifRecipient, notifReason, notifRoomTitle, users]);

  // Navigation items for the 8 Core Modules
  const navItems: {
    key: AdminModuleKey;
    label: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
    allowed: boolean;
    badge?: number;
    badgeColor?: string;
  }[] = [
    {
      key: 'dashboard',
      label: 'پیشخوان مدیریت',
      subtitle: 'آمار کلان، روندها و رویدادها',
      icon: LayoutDashboard,
      allowed: Boolean(authState?.permissions.canViewDashboard),
    },
    {
      key: 'users',
      label: 'مدیریت کاربران',
      subtitle: 'نقش‌ها، اخطار، تعلیق و دسترسی‌ها',
      icon: Users,
      allowed: Boolean(authState?.permissions.canManageUsers),
      badge: users.filter((u) => u.accountStatus !== 'active').length,
      badgeColor: 'bg-[#2F435C] text-[#E5DFD3]',
    },
    {
      key: 'rooms',
      label: 'مدیریت اتاق‌های زنده',
      subtitle: 'پایش زنده، بستن اضطراری و کاوش',
      icon: Radio,
      allowed: Boolean(authState?.permissions.canManageLiveRooms),
      badge: rooms.filter((r) => r.status === 'live').length,
      badgeColor: 'bg-rose-600 text-white',
    },
    {
      key: 'reports',
      label: 'نظارت و گزارش‌های تخلف',
      subtitle: 'بررسی شکایات و اعمال قانون',
      icon: ShieldAlert,
      allowed: Boolean(authState?.permissions.canModerateReports),
      badge: reports.filter((r) => r.status === 'pending').length,
      badgeColor: 'bg-amber-500 text-white',
    },
    {
      key: 'notifications',
      label: 'اعلان‌های سیستمی',
      subtitle: 'قالب‌های رسمی یک‌طرفه سامانه',
      icon: Bell,
      allowed: Boolean(authState?.permissions.canSendSystemNotifications),
    },
    {
      key: 'monetization',
      label: 'مدیریت مالی و درآمدزایی',
      subtitle: 'درخواست‌ها، تسویه‌ها و نرخ‌ها',
      icon: Coins,
      allowed: Boolean(authState?.permissions.canManageMonetization),
      badge:
        (monetizationData?.applications.filter((a) => a.status === 'pending').length || 0) +
        (monetizationData?.audioSubmissions.filter((s) => s.status === 'pending_review').length || 0),
      badgeColor: 'bg-[#C1A46B] text-[#141B24]',
    },
    {
      key: 'content',
      label: 'محتوا و تنظیمات سامانه',
      subtitle: 'کتاب‌ها، موضوعات و اطلاعیه‌ها',
      icon: FolderKanban,
      allowed: Boolean(authState?.permissions.canManageContentAndSettings),
      badge: books.filter((b) => b.approvalStatus === 'pending').length,
      badgeColor: 'bg-amber-500 text-white',
    },
    {
      key: 'roles_audit',
      label: 'نقش‌ها، امنیت و لاگ عملیات',
      subtitle: 'نام کاربری، رمز عبور و لاگ ممیزی',
      icon: History,
      allowed: Boolean(authState?.permissions.canViewAuditLogs),
    },
  ];

  // ============================================================================
  // HIGH-SECURITY ADMIN LOGIN GATE (When Not Authenticated)
  // ============================================================================
  if (!authState || !authState.isAuthenticatedSession || !authState.isAuthorized) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#141B24] text-[#F5F0E6] flex flex-col justify-center items-center p-4 sm:p-6 font-sans relative overflow-hidden"
      >
        {/* Subtle Ambient Glow */}
        <div className="pointer-events-none absolute top-0 inset-x-0 h-80 bg-gradient-to-b from-[#C1A46B]/15 to-transparent" />

        <div className="w-full max-w-xl relative z-10 space-y-5">
          {/* Top Navigation Return */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="بازگشت به خانه"
                className="w-10 h-10 rounded-full bg-[#1B2735]/90 hover:bg-[#26364A] border border-[#2F435C] flex items-center justify-center text-[#E5DFD3] transition active:scale-95 shrink-0"
              >
                <ArrowRight className="w-5 h-5 stroke-[2]" />
              </button>
              <BrandLogo size="md" className="w-10 h-10 shadow-lg shadow-black/30" />
              <div>
                <h1 className="text-base font-black text-[#F5F0E6]">
                  درگاه امنیتی مدیریت لایبروم
                </h1>
                <p className="text-[11px] text-[#9FAFC2]">
                  احراز هویت دوگانه‌ و محافظت‌شده ویژه مدیران سامانه
                </p>
              </div>
            </div>
          </div>

          {/* Main Cryptographic Login Card */}
          <div className="bg-[#1B2735]/95 border border-[#2F435C] rounded-[28px] p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#2F435C]">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#D4BC84]" />
                <span className="text-sm font-extrabold text-[#F5F0E6]">
                  ورود امن با نام کاربری و رمز عبور مدیریتی
                </span>
              </div>
            </div>

            {loginError && (
              <div className="p-4 rounded-2xl bg-rose-950/70 border border-rose-800/80 text-rose-200 text-xs space-y-1.5">
                <div className="flex items-center gap-2 font-black text-rose-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>خطای امنیتی احراز هویت</span>
                </div>
                <p className="leading-relaxed">{loginError}</p>
                {loginRemainingAttempts !== null && loginRemainingAttempts > 0 && (
                  <p className="text-[11px] text-amber-300 font-bold">
                    هشدار امنیتی: پس از {formatFaNum(loginRemainingAttempts)} تلاش ناموفق دیگر، حساب مدیریتی به مدت ۱۵ دقیقه قفل خواهد شد.
                  </p>
                )}
                {loginLockedSeconds !== null && loginLockedSeconds > 0 && (
                  <p className="text-[11px] text-rose-300 font-bold">
                    قفل ضد Brute-Force فعال است. زمان باقی‌مانده تا بازگشایی خودکار: {formatFaNum(Math.ceil(loginLockedSeconds / 60))} دقیقه.
                  </p>
                )}
              </div>
            )}

            <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#E5DFD3] mb-1.5">
                  نام کاربری امنیتی ادمین (Username):
                </label>
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="نام کاربری خود را وارد کنید"
                  className="w-full px-4 py-3 rounded-[16px] bg-[#141B24] border border-[#2F435C] focus:border-[#C1A46B] focus:outline-none text-sm font-mono text-[#F5F0E6] placeholder:text-[#758496] text-left"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#E5DFD3] mb-1.5">
                  رمز عبور مدیریتی (Password):
                </label>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••••••••••••"
                    className="w-full ps-11 pe-4 py-3 rounded-[16px] bg-[#141B24] border border-[#2F435C] focus:border-[#C1A46B] focus:outline-none text-sm font-mono text-[#F5F0E6] placeholder:text-[#758496] text-left"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    className="absolute inset-y-0 start-0 px-3.5 flex items-center text-[#9FAFC2] hover:text-[#F5F0E6]"
                    title={showLoginPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3.5 rounded-[18px] bg-gradient-to-r from-[#C1A46B] to-[#87672B] hover:opacity-95 disabled:opacity-50 text-[#141B24] text-xs sm:text-sm font-black shadow-lg shadow-[#C1A46B]/20 flex items-center justify-center gap-2 transition"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isLoggingIn
                    ? 'در حال اعتبارسنجی رمزنگاری و صدور توکن امنیتی...'
                    : 'احراز هویت و ورود به مرکز کنترل'}
                </span>
              </button>
            </form>

            {auth?.currentUser?.email && (
              <div className="pt-3 border-t border-[#2F435C] space-y-2">
                <button
                  type="button"
                  disabled={isFirebaseLoggingIn}
                  onClick={handleFirebaseAdminLogin}
                  className="w-full py-3 rounded-[16px] bg-[#26364A] hover:bg-[#2F435C] border border-[#2F435C] text-[#F5F0E6] text-xs font-bold flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>
                    {isFirebaseLoggingIn
                      ? 'در حال اعتبارسنجی توکن فایربیس...'
                      : `ورود یکپارچه با حساب تأییدشده فایربیس (${auth.currentUser.email})`}
                  </span>
                </button>
              </div>
            )}

            {/* Security Policy Footer */}
            <div className="pt-3 border-t border-[#2F435C] flex items-center gap-1.5 text-[11px] text-[#9FAFC2]">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>قفل خودکار بعد از ۵ خطا</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F2EEE5] text-[#26364A] flex flex-col lg:flex-row font-sans"
    >
      {/* RIGHT SIDEBAR (Desktop-First RTL Navigation) */}
      <aside className="w-full lg:w-72 xl:w-80 bg-[#1B2735] text-[#F5F0E6] flex-shrink-0 flex flex-col justify-between border-e border-[#2F435C]">
        <div>
          {/* Brand Header */}
          <div className="p-5 border-b border-[#2F435C] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="بازگشت به خانه"
                title="بازگشت به خانه"
                className="w-10 h-10 rounded-full bg-[#26364A] hover:bg-[#2F435C] border border-[#2F435C] flex items-center justify-center text-[#E5DFD3] transition active:scale-95 shrink-0"
              >
                <ArrowRight className="w-5 h-5 stroke-[2]" />
              </button>
              <BrandLogo size="md" className="w-10 h-10 shadow-sm" />
              <div>
                <h1 className="text-base font-bold tracking-tight text-[#F5F0E6]">
                  مرکز کنترل لایبروم
                </h1>
                <p className="text-xs text-[#9FAFC2]">
                  مدیریت یکپارچه پلتفرم و نظارت
                </p>
              </div>
            </div>
          </div>

          {/* Active Admin Identity Card */}
          <div className="p-4 mx-3 mt-4 rounded-2xl bg-[#141B24]/90 border border-[#2F435C] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#9FAFC2]">نشست امنیتی فعال:</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                احراز هویت شده
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-[#F5F0E6]">
                  {authState?.displayName || 'مدیر سامانه'}
                </div>
                <div className="text-[11px] font-mono text-[#9FAFC2]" dir="ltr">
                  @{authState?.username || 'admin'}
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-[#26364A] text-[#D4BC84] border border-[#C1A46B]/40">
                {authState?.adminRole
                  ? ADMIN_ROLE_LABELS[authState.adminRole]
                  : 'مدیر'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleAdminLogout}
              className="w-full py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-800/60 text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>خروج امن و قفل پنل مدیریت</span>
            </button>
          </div>

          {/* 8 Core Modules Navigation */}
          <nav className="p-3 space-y-1 mt-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    if (!item.allowed) {
                      showToast(
                        'error',
                        `نقش فعلی شما (${authState?.adminRole ? ADMIN_ROLE_LABELS[authState.adminRole] : 'کاربر'}) مجوز دسترسی به بخش «${item.label}» را ندارد.`
                      );
                      return;
                    }
                    setActiveModule(item.key);
                  }}
                  className={`w-full text-start px-3.5 py-2.5 rounded-2xl flex items-center justify-between transition-all ${
                    isActive
                      ? 'bg-[#C1A46B] text-[#141B24] shadow-sm'
                      : item.allowed
                        ? 'text-[#E5DFD3] hover:bg-[#26364A]/80 hover:text-[#FAF8F5]'
                        : 'text-[#758496] opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 ${
                        isActive ? 'text-[#141B24]' : 'text-[#9FAFC2]'
                      }`}
                    />
                    <div className="truncate">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div
                        className={`text-[10px] truncate ${
                          isActive ? 'text-[#26364A]/90' : 'text-[#9FAFC2]'
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {!item.allowed && <Lock className="w-3.5 h-3.5 text-[#758496]" />}
                    {item.allowed && item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-lg tabular-nums ${
                          isActive
                            ? 'bg-[#141B24] text-[#D4BC84]'
                            : item.badgeColor || 'bg-[#2F435C] text-[#E5DFD3]'
                        }`}
                      >
                        {formatFaNum(item.badge)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Quick Links to Standalone Monetization Routes & App */}
        <div className="p-4 border-t border-[#2F435C] space-y-2 text-xs">
          <div className="text-[11px] text-[#9FAFC2] font-medium mb-1">
            مسیرهای مرتبط سامانه:
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => navigate('/monetization/admin')}
              className="px-2.5 py-2 rounded-xl bg-[#26364A] hover:bg-[#2F435C] text-[#E5DFD3] text-center transition-colors truncate"
            >
              پنل نرخ و تسویه
            </button>
            <button
              onClick={() => navigate('/monetization/operator')}
              className="px-2.5 py-2 rounded-xl bg-[#26364A] hover:bg-[#2F435C] text-[#E5DFD3] text-center transition-colors truncate"
            >
              میز بررسی اپراتور
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header */}
        <header className="bg-[#FAF8F5] border-b border-[#E5DFD3] px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-20">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-extrabold text-[#26364A]">
                {navItems.find((n) => n.key === activeModule)?.label}
              </h2>
              <span className="text-xs text-[#4B627F] hidden sm:inline">
                • {navItems.find((n) => n.key === activeModule)?.subtitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Date Filter when on Dashboard */}
            {activeModule === 'dashboard' && (
              <div className="flex items-center bg-[#F2EEE5] p-1 rounded-xl border border-[#E5DFD3]">
                {(
                  [
                    { id: 'today', label: 'امروز' },
                    { id: '7d', label: '۷ روز گذشته' },
                    { id: '30d', label: '۳۰ روز گذشته' },
                  ] as { id: AdminDashboardDateRange; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setDateRange(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      dateRange === tab.id
                        ? 'bg-[#26364A] text-[#FAF8F5]'
                        : 'text-[#4B627F] hover:text-[#26364A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={() => loadAdminCenterData(activeAdminUserId, dateRange)}
              className="px-3.5 py-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] hover:bg-[#F2EEE5] text-xs font-bold text-[#26364A] flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#87672B]' : ''}`} />
              <span>به‌روزرسانی</span>
            </button>

            <button
              onClick={() => navigate('/notifications')}
              className="px-3.5 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#F2EEE5] text-[#87672B] border border-[#C1A46B]/40 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>صندوق اعلان‌ها</span>
            </button>

            <button
              onClick={handleAdminLogout}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
              title="قفل فوری پنل مدیریت"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>قفل پنل</span>
            </button>
          </div>
        </header>

        {/* Feedback Toast Banner */}
        {bannerFeedback && (
          <div
            className={`mx-6 mt-4 px-4 py-3 rounded-2xl border flex items-center justify-between text-xs font-bold ${
              bannerFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {bannerFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              )}
              <span>{bannerFeedback.text}</span>
            </div>
            <button
              onClick={() => setBannerFeedback(null)}
              className="p-1 hover:bg-black/5 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {(
          <div className="p-6 space-y-6 flex-1 overflow-y-auto">
            {/* ================================================================
                MODULE 1: ADMIN DASHBOARD
               ================================================================ */}
            {activeModule === 'dashboard' && dashboardData && (
              <div className="space-y-6">
                {/* 4 Primary KPI Cards (Max 3 data points per card, single elevation) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="bg-[#FAF8F5] p-5 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-[#4B627F]">
                        کل کاربران و رشد جامعه
                      </span>
                      <Users className="w-4 h-4 text-[#87672B]" />
                    </div>
                    <div className="text-2xl font-black text-[#26364A] tabular-nums mb-1">
                      {formatFaNum(dashboardData.kpis.totalUsers)} کاربر
                    </div>
                    <div className="text-xs text-[#4B627F] flex items-center justify-between">
                      <span>
                        ثبت‌نام دوره:{' '}
                        <strong className="text-emerald-700 tabular-nums">
                          +{formatFaNum(dashboardData.kpis.newRegistrationsInPeriod)}
                        </strong>
                      </span>
                      <span>
                        فعال:{' '}
                        <strong className="text-[#26364A] tabular-nums">
                          {formatFaNum(dashboardData.kpis.activeUsersInPeriod)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#FAF8F5] p-5 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-[#4B627F]">
                        اتاق‌های زنده و مشارکت
                      </span>
                      <Radio className="w-4 h-4 text-rose-600" />
                    </div>
                    <div className="text-2xl font-black text-[#26364A] tabular-nums mb-1">
                      {formatFaNum(dashboardData.kpis.liveRoomsCount)} اتاق زنده
                    </div>
                    <div className="text-xs text-[#4B627F] flex items-center justify-between">
                      <span>
                        حاضران زنده:{' '}
                        <strong className="text-[#26364A] tabular-nums">
                          {formatFaNum(dashboardData.kpis.totalParticipantsActive)} نفر
                        </strong>
                      </span>
                      <span>
                        پایان‌یافته:{' '}
                        <strong className="text-[#26364A] tabular-nums">
                          {formatFaNum(dashboardData.kpis.completedRoomsCount)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#FAF8F5] p-5 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-[#4B627F]">
                        عملکرد مالی و تسویه‌ها
                      </span>
                      <Wallet className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="text-2xl font-black text-[#26364A] tabular-nums mb-1">
                      {formatFaNum(dashboardData.kpis.totalRevenueConfirmed)}{' '}
                      <span className="text-xs font-normal text-[#4B627F]">تومان</span>
                    </div>
                    <div className="text-xs text-[#4B627F] flex items-center justify-between">
                      <span>
                        در انتظار تسویه:{' '}
                        <strong className="text-amber-700 tabular-nums">
                          {formatFaNum(dashboardData.kpis.pendingSettlementsAmount)} ت
                        </strong>
                      </span>
                      <span>
                        درخواست بررسی:{' '}
                        <strong className="text-[#87672B] tabular-nums">
                          {formatFaNum(dashboardData.kpis.pendingMonetizationApps)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#FAF8F5] p-5 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-[#4B627F]">
                        گزارش‌های تخلف و ایمنی
                      </span>
                      <ShieldAlert className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="text-2xl font-black text-[#26364A] tabular-nums mb-1">
                      {formatFaNum(dashboardData.kpis.pendingReportsCount)} گزارش باز
                    </div>
                    <div className="text-xs text-[#4B627F] flex items-center justify-between">
                      <span>
                        اولویت بالا:{' '}
                        <strong className="text-rose-600 tabular-nums">
                          {formatFaNum(dashboardData.kpis.highSeverityAlertsCount)} مورد
                        </strong>
                      </span>
                      <span>
                        حساب تعلیق/مسدود:{' '}
                        <strong className="text-[#26364A] tabular-nums">
                          {formatFaNum(dashboardData.kpis.suspendedOrBannedUsers)}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Trend Charts Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Engagement & Participants Trend */}
                  <div className="bg-[#FAF8F5] p-6 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#26364A]">
                          روند مشارکت کاربران و شنوندگان اتاق‌ها
                        </h3>
                        <p className="text-xs text-[#4B627F]">
                          مقایسه کاربران فعال و مجموع شرکت‌کنندگان روم‌ها
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#87672B] bg-[#FAF6EE] border border-[#C1A46B]/40 px-2.5 py-1 rounded-lg">
                        میانگین حضور: {formatFaNum(dashboardData.kpis.avgEngagementMinutes)} دقیقه
                      </span>
                    </div>
                    <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 items-end h-44 pt-6 border-b border-[#E5DFD3]">
                      {dashboardData.trends.map((pt, idx) => {
                        const maxPart = Math.max(
                          ...dashboardData.trends.map((t) => t.participantsCount ?? t.participants ?? 0),
                          1
                        );
                        const pCount = pt.participantsCount ?? pt.participants ?? 0;
                        const heightPct = Math.max(
                          16,
                          Math.round((pCount / maxPart) * 100)
                        );
                        return (
                          <div
                            key={`trend-p-${pt.label}-${idx}`}
                            className="flex flex-col items-center justify-end h-full gap-1.5"
                          >
                            <span className="text-[10px] font-bold text-[#26364A] tabular-nums">
                              {formatFaNum(pCount)}
                            </span>
                            <div
                              className="w-full max-w-[34px] rounded-t-xl bg-gradient-to-t from-[#87672B] to-[#C1A46B] transition-all"
                              style={{ height: `${heightPct}%` }}
                              title={`${pt.label}: ${formatFaNum(pCount)} شرکت‌کننده`}
                            />
                            <span className="text-[10px] text-[#4B627F] truncate">
                              {pt.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Financial & Rooms Activity Trend */}
                  <div className="bg-[#FAF8F5] p-6 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#26364A]">
                          روند تولید محتوا و پاداش‌های تأییدشده (تومان)
                        </h3>
                        <p className="text-xs text-[#4B627F]">
                          مجموع پاداش انتشار گفتارهای تحلیلی و شنیدن معتبر
                        </p>
                      </div>
                      <TrendingUp className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 items-end h-44 pt-6 border-b border-[#E5DFD3]">
                      {dashboardData.trends.map((pt, idx) => {
                        const maxRev = Math.max(
                          ...dashboardData.trends.map((t) => t.revenueAmount ?? t.revenueToman ?? 0),
                          1
                        );
                        const revVal = pt.revenueAmount ?? pt.revenueToman ?? 0;
                        const heightPct = Math.max(
                          16,
                          Math.round((revVal / maxRev) * 100)
                        );
                        return (
                          <div
                            key={`trend-r-${pt.label}-${idx}`}
                            className="flex flex-col items-center justify-end h-full gap-1.5"
                          >
                            <span className="text-[10px] font-bold text-emerald-800 tabular-nums">
                              {formatFaNum(Math.round(revVal / 1000))}هزار
                            </span>
                            <div
                              className="w-full max-w-[34px] rounded-t-xl bg-emerald-600 transition-all"
                              style={{ height: `${heightPct}%` }}
                            />
                            <span className="text-[10px] text-[#4B627F] truncate">
                              {pt.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Popular Books, Popular Topics & Active Rooms */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Popular Rooms */}
                  <div className="bg-[#FAF8F5] p-5 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        اتاق‌های فعال و پرمخاطب
                      </h3>
                      <button
                        onClick={() => setActiveModule('rooms')}
                        className="text-xs font-bold text-[#87672B] hover:underline"
                      >
                        مدیریت اتاق‌ها
                      </button>
                    </div>
                    <div className="space-y-3">
                      {dashboardData.popularRooms.map((rm) => (
                        <div
                          key={rm.roomId}
                          className="p-3 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {rm.status === 'live' && (
                                <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
                              )}
                              <div className="text-xs font-bold text-[#26364A] truncate">
                                {rm.title}
                              </div>
                            </div>
                            <div className="text-[11px] text-[#4B627F] truncate mt-0.5">
                              میزبان: {rm.hostName} • کتاب: {rm.bookTitle}
                            </div>
                          </div>
                          <span className="text-xs font-bold text-[#26364A] tabular-nums flex-shrink-0">
                            {formatFaNum(rm.participantsCount)} نفر
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Popular Books */}
                  <div className="bg-[#FAF8F5] p-5 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        محبوب‌ترین کتاب‌های مورد بحث
                      </h3>
                      <button
                        onClick={() => setActiveModule('content')}
                        className="text-xs font-bold text-[#87672B] hover:underline"
                      >
                        کاتالوگ کتاب‌ها
                      </button>
                    </div>
                    <div className="space-y-3">
                      {dashboardData.popularBooks.map((bk) => (
                        <div
                          key={bk.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-[#F2EEE5]/70"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={bk.coverUrl || '/covers/white-nights.jpg'}
                              alt={bk.title}
                              referrerPolicy="no-referrer"
                              onError={handleCoverImgError}
                              className="w-9 h-12 rounded-lg object-cover border border-[#E5DFD3] flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#26364A] truncate">
                                {bk.title}
                              </div>
                              <div className="text-[11px] text-[#4B627F] truncate">
                                {bk.author}
                              </div>
                            </div>
                          </div>
                          <div className="text-end flex-shrink-0">
                            <div className="text-xs font-bold text-[#26364A] tabular-nums">
                              {formatFaNum(bk.roomsCount)} اتاق
                            </div>
                            <div className="text-[10px] text-[#4B627F] tabular-nums">
                              {formatFaNum(bk.participantsCount)} مخاطب
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recent Platform Events */}
                  <div className="bg-[#FAF8F5] p-5 rounded-[24px] border border-[#E5DFD3]">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        آخرین رویدادهای مهم سامانه
                      </h3>
                      <button
                        onClick={() => setActiveModule('roles_audit')}
                        className="text-xs font-bold text-[#87672B] hover:underline"
                      >
                        مشاهده لاگ کامل
                      </button>
                    </div>
                    <div className="space-y-3">
                      {dashboardData.recentEvents.slice(0, 4).map((ev) => (
                        <div
                          key={ev.id}
                          className="p-3 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] text-xs"
                        >
                          <div className="flex items-center justify-between text-[11px] text-[#4B627F] mb-1">
                            <span className="font-bold text-[#26364A]">{ev.adminName}</span>
                            <span>{formatFaDate(ev.timestamp)}</span>
                          </div>
                          <div className="font-bold text-[#87672B] mb-0.5">
                            {ev.actionLabel} — {ev.targetName}
                          </div>
                          <div className="text-[11px] text-[#4B627F] line-clamp-1">
                            علت: {ev.reason}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================
                MODULE 2: USER MANAGEMENT
               ================================================================ */}
            {activeModule === 'users' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Users Directory Table (7 Cols) */}
                <div className="xl:col-span-7 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-extrabold text-[#26364A]">
                      فهرست کاربران لایبروم ({formatFaNum(filteredUsers.length)} نفر)
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#4B627F] absolute start-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="جست‌وجوی نام، نام کاربری، شهر..."
                          className="ps-8 pe-3 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] placeholder:text-[#758496] focus:bg-[#FAF8F5] focus:outline-none focus:border-[#C1A46B]"
                        />
                      </div>
                      <select
                        value={userStatusFilter}
                        onChange={(e) => setUserStatusFilter(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A]"
                      >
                        <option value="all">همه وضعیت‌ها</option>
                        <option value="active">فعال</option>
                        <option value="warned">دارای اخطار</option>
                        <option value="suspended">تعلیق موقت</option>
                        <option value="banned">مسدود دائم</option>
                      </select>
                      <select
                        value={userTypeFilter}
                        onChange={(e) => setUserTypeFilter(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A]"
                      >
                        <option value="all">همه نقش‌های کاربری</option>
                        <option value="regular">کاربر عادی</option>
                        <option value="host">میزبان روم</option>
                        <option value="publisher">ناشر</option>
                        <option value="facilitator">تسهیل‌گر ادبی</option>
                        <option value="voice_actor">گوینده و راوی</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E5DFD3] text-[#4B627F]">
                          <th className="py-3 px-2 font-bold text-start">کاربر</th>
                          <th className="py-3 px-2 font-bold text-start">نوع حساب و نقش</th>
                          <th className="py-3 px-2 font-bold text-start">وضعیت</th>
                          <th className="py-3 px-2 font-bold text-start">دسترسی‌ها</th>
                          <th className="py-3 px-2 font-bold text-end">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DFD3]">
                        {filteredUsers.map((u) => {
                          const isSelected = selectedUser?.id === u.id;
                          return (
                            <tr
                              key={u.id}
                              onClick={() => setSelectedUser(u)}
                              className={`cursor-pointer transition-colors ${
                                isSelected ? 'bg-[#FAF6EE]' : 'hover:bg-[#F2EEE5]/70'
                              }`}
                            >
                              <td className="py-3 px-2">
                                <div className="flex items-center gap-2.5">
                                  <img
                                    src={u.photoURL || DEFAULT_AVATAR}
                                    alt={u.displayName}
                                    referrerPolicy="no-referrer"
                                    onError={handleAvatarImgError}
                                    className="w-9 h-9 rounded-full object-cover border border-[#E5DFD3] flex-shrink-0"
                                  />
                                  <div>
                                    <div className="font-bold text-[#26364A]">
                                      {u.displayName}
                                    </div>
                                    <div className="text-[11px] text-[#4B627F]">
                                      @{u.username} • {u.city || 'ایران'}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-2">
                                <div className="font-semibold text-[#26364A]">
                                  {ACCOUNT_TYPE_LABELS[u.accountType]}
                                </div>
                                {u.adminRole && (
                                  <div className="text-[10px] font-bold text-[#87672B] mt-0.5">
                                    {ADMIN_ROLE_LABELS[u.adminRole]}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-2">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                    u.accountStatus === 'active'
                                      ? 'bg-emerald-50 text-emerald-800'
                                      : u.accountStatus === 'warned'
                                        ? 'bg-amber-50 text-amber-800'
                                        : u.accountStatus === 'suspended'
                                          ? 'bg-orange-100 text-orange-900'
                                          : 'bg-rose-100 text-rose-900'
                                  }`}
                                >
                                  {u.accountStatus === 'active'
                                    ? 'فعال'
                                    : u.accountStatus === 'warned'
                                      ? 'دارای اخطار'
                                      : u.accountStatus === 'suspended'
                                        ? 'تعلیق موقت'
                                        : 'مسدود دائم'}
                                </span>
                              </td>
                              <td className="py-3 px-2 text-[11px] text-[#4B627F]">
                                <div>
                                  اتاق:{' '}
                                  <strong
                                    className={
                                      u.capabilities.canCreateRooms
                                        ? 'text-emerald-700'
                                        : 'text-rose-600'
                                    }
                                  >
                                    {u.capabilities.canCreateRooms ? 'مجاز' : 'محدود'}
                                  </strong>
                                </div>
                                <div>
                                  درآمدزایی:{' '}
                                  <strong
                                    className={
                                      u.capabilities.canMonetize
                                        ? 'text-emerald-700'
                                        : 'text-rose-600'
                                    }
                                  >
                                    {u.capabilities.canMonetize ? 'مجاز' : 'محدود'}
                                  </strong>
                                </div>
                              </td>
                              <td className="py-3 px-2 text-end">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedUser(u);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-[11px] font-bold"
                                >
                                  مدیریت حساب
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* User Inspection & Enforcement Panel (5 Cols) */}
                {selectedUser && (
                  <div className="xl:col-span-5 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-5">
                    <div className="flex items-start justify-between gap-3 border-b border-[#E5DFD3] pb-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={selectedUser.photoURL || DEFAULT_AVATAR}
                          alt={selectedUser.displayName}
                          referrerPolicy="no-referrer"
                          onError={handleAvatarImgError}
                          className="w-12 h-12 rounded-full object-cover border border-[#E5DFD3]"
                        />
                        <div>
                          <h4 className="text-base font-extrabold text-[#26364A]">
                            {selectedUser.displayName}
                          </h4>
                          <p className="text-xs text-[#4B627F]">
                            @{selectedUser.username} • عضویت:{' '}
                            {formatFaDate(selectedUser.registeredAt)}
                          </p>
                        </div>
                      </div>
                      {selectedUser.accountStatus !== 'active' && (
                        <button
                          onClick={async () => {
                            const updated = await AdminService.applyUserAction(
                              {
                                targetUserId: selectedUser.id,
                                action: 'restore',
                                reason: 'رفع تعلیق و بازگردانی کامل دسترسی‌ها توسط ادمین',
                              },
                              activeAdminUserId
                            );
                            setSelectedUser(updated);
                            showToast(
                              'success',
                              `حساب کاربری «${updated.displayName}» به وضعیت فعال بازگردانده شد.`
                            );
                            await loadAdminCenterData(activeAdminUserId, dateRange);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>رفع تعلیق و بازگردانی</span>
                        </button>
                      )}
                    </div>

                    {/* Activity & Capability Controls */}
                    <div className="grid grid-cols-3 gap-2 text-center bg-[#F2EEE5] p-3 rounded-2xl border border-[#E5DFD3]">
                      <div>
                        <div className="text-sm font-black text-[#26364A] tabular-nums">
                          {formatFaNum(selectedUser.hostedRoomsCount)}
                        </div>
                        <div className="text-[11px] text-[#4B627F]">اتاق میزبانی‌شده</div>
                      </div>
                      <div>
                        <div className="text-sm font-black text-[#26364A] tabular-nums">
                          {formatFaNum(selectedUser.speakingMinutes)} دقیقه
                        </div>
                        <div className="text-[11px] text-[#4B627F]">سخنرانی و تحلیل</div>
                      </div>
                      <div>
                        <div className="text-sm font-black text-rose-600 tabular-nums">
                          {formatFaNum(selectedUser.violationsCount)} مورد
                        </div>
                        <div className="text-[11px] text-[#4B627F]">سابقه تخلف</div>
                      </div>
                    </div>

                    {/* Account Type & Granular Capability Switches */}
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-[#26364A]">
                          نقش کاربری در پلتفرم:
                        </label>
                        <select
                          value={selectedUser.accountType}
                          onChange={(e) =>
                            handleUpdateUserAccountType(
                              selectedUser,
                              e.target.value as UserAccountType
                            )
                          }
                          className="px-3 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] font-bold"
                        >
                          <option value="regular">کاربر عادی</option>
                          <option value="host">میزبان روم (Host)</option>
                          <option value="publisher">ناشر (Publisher)</option>
                          <option value="facilitator">تسهیل‌گر ادبی (Facilitator)</option>
                          <option value="voice_actor">گوینده و راوی (Voice Actor)</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between p-3 rounded-2xl border border-[#E5DFD3] bg-[#F2EEE5]">
                        <div>
                          <div className="text-xs font-bold text-[#26364A]">
                            قابلیت ایجاد و میزبانی اتاق گفت‌وگو
                          </div>
                          <div className="text-[11px] text-[#4B627F]">
                            در صورت محدودسازی، کاربر امکان ساخت اتاق جدید را نخواهد داشت
                          </div>
                        </div>
                        <button
                          onClick={() => handleQuickCapabilityToggle(selectedUser, 'room')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            selectedUser.capabilities.canCreateRooms
                              ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {selectedUser.capabilities.canCreateRooms
                            ? 'محدودسازی ایجاد اتاق'
                            : 'رفع محدودیت اتاق'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between p-3 rounded-2xl border border-[#E5DFD3] bg-[#F2EEE5]">
                        <div>
                          <div className="text-xs font-bold text-[#26364A]">
                            امتیاز مشارکت در سیستم درآمدزایی
                          </div>
                          <div className="text-[11px] text-[#4B627F]">
                            تولید محتوای صوتی تحلیلی و دریافت پاداش شنیدن
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            handleQuickCapabilityToggle(selectedUser, 'monetize')
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            selectedUser.capabilities.canMonetize
                              ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {selectedUser.capabilities.canMonetize
                            ? 'تعلیق درآمدزایی'
                            : 'فعال‌سازی درآمدزایی'}
                        </button>
                      </div>
                    </div>

                    {/* Formal Moderation Action Form */}
                    <form
                      onSubmit={handleApplyUserModeration}
                      className="p-4 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] space-y-3"
                    >
                      <div className="text-xs font-extrabold text-[#26364A] flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-[#87672B]" />
                        <span>اعمال اقدام انضباطی و ارسال اعلان سیستمی</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-[#4B627F] mb-1">
                            نوع اقدام:
                          </label>
                          <select
                            value={userActionType}
                            onChange={(e) => setUserActionType(e.target.value as any)}
                            className="w-full px-2.5 py-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs font-bold"
                          >
                            <option value="warn">اخطار رسمی به کاربر</option>
                            <option value="suspend">تعلیق موقت حساب کاربری</option>
                            <option value="ban">مسدودسازی دائم حساب</option>
                            <option value="restrict_room_creation">
                              محدودیت ایجاد اتاق
                            </option>
                            <option value="restrict_monetization">
                              تعلیق امتیاز درآمدزایی
                            </option>
                            <option value="restore">رفع کامل محدودیت‌ها</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] text-[#4B627F] mb-1">
                            دسته‌بندی تخلف:
                          </label>
                          <select
                            value={userActionCategory}
                            onChange={(e) =>
                              setUserActionCategory(e.target.value as ViolationCategory)
                            }
                            className="w-full px-2.5 py-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs"
                          >
                            {Object.entries(VIOLATION_CATEGORY_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {userActionType === 'suspend' && (
                        <div>
                          <label className="block text-[11px] text-[#4B627F] mb-1">
                            مدت تعلیق موقت (روز):
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={365}
                            value={userSuspendDays}
                            onChange={(e) => setUserSuspendDays(Number(e.target.value))}
                            className="w-full px-3 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] text-[#4B627F] mb-1">
                          قالب اعلان سیستمی (اختیاری):
                        </label>
                        <select
                          value={userActionTemplateId}
                          onChange={(e) => setUserActionTemplateId(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs"
                        >
                          <option value="">قالب خودکار متناسب با نوع اقدام</option>
                          {templates.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#4B627F] mb-1">
                          توضیح و علت رسمی (در اعلان کاربر و لاگ ثبت می‌شود):
                        </label>
                        <textarea
                          rows={2}
                          value={userActionReason}
                          onChange={(e) => setUserActionReason(e.target.value)}
                          placeholder="علت دقیق اقدام مدیریتی را بنویسید..."
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] text-xs focus:outline-none focus:border-[#C1A46B]"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-[16px] bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold transition-colors"
                      >
                        ثبت اقدام و ارسال اعلان سیستمی به کاربر
                      </button>
                    </form>

                    {/* Violation History */}
                    <div>
                      <h5 className="text-xs font-extrabold text-[#26364A] mb-2">
                        سوابق تخلفات و تصمیمات قبلی ({formatFaNum(selectedUser.violationHistory.length)})
                      </h5>
                      {selectedUser.violationHistory.length === 0 ? (
                        <div className="text-xs text-[#4B627F] bg-[#F2EEE5] p-3 rounded-xl border border-[#E5DFD3]">
                          هیچ سابقه تخلفی برای این کاربر ثبت نشده است.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-44 overflow-y-auto">
                          {selectedUser.violationHistory.map((v) => (
                            <div
                              key={v.id}
                              className="p-2.5 rounded-xl bg-[#F2EEE5] border border-[#E5DFD3] text-xs"
                            >
                              <div className="flex items-center justify-between text-[11px] text-[#4B627F]">
                                <span className="font-bold text-rose-700">
                                  {v.category ? VIOLATION_CATEGORY_LABELS[v.category] || 'تخلف' : 'تخلف'}
                                </span>
                                <span>{formatFaDate(v.createdAt)}</span>
                              </div>
                              <div className="text-[#26364A] font-medium mt-1">
                                {v.reason}
                              </div>
                              <div className="text-[10px] text-[#4B627F] mt-0.5">
                                ثبت توسط: {v.issuedByAdminName}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                MODULE 3: LIVE ROOM MANAGEMENT
               ================================================================ */}
            {activeModule === 'rooms' && (
              <div className="space-y-6">
                {/* Filter Bar */}
                <div className="bg-[#FAF8F5] p-4 rounded-[24px] border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'all', label: 'همه اتاق‌ها' },
                        { id: 'live', label: 'در حال برگزاری (زنده)' },
                        { id: 'scheduled', label: 'زمان‌بندی‌شده' },
                        { id: 'completed', label: 'پایان‌یافته' },
                        { id: 'cancelled', label: 'بسته‌شده / لغوشده' },
                      ] as { id: string; label: string }[]
                    ).map((st) => (
                      <button
                        key={st.id}
                        onClick={() => setRoomStatusFilter(st.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          roomStatusFilter === st.id
                            ? 'bg-[#26364A] text-[#FAF8F5]'
                            : 'bg-[#F2EEE5] text-[#4B627F] hover:text-[#26364A]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={roomSearch}
                      onChange={(e) => setRoomSearch(e.target.value)}
                      placeholder="جست‌وجوی اتاق، کتاب یا میزبان..."
                      className="px-3 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B]"
                    />
                    <select
                      value={roomVisibilityFilter}
                      onChange={(e) => setRoomVisibilityFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A]"
                    >
                      <option value="all">همه سطوح نمایش</option>
                      <option value="public">عمومی در کاوش</option>
                      <option value="unlisted">خارج از فهرست</option>
                      <option value="hidden">پنهان‌شده توسط ادمین</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  {/* Rooms List (7 Cols) */}
                  <div className="xl:col-span-7 space-y-3">
                    {filteredRooms.map((rm) => {
                      const isSelected = selectedRoom?.roomId === rm.roomId;
                      return (
                        <div
                          key={rm.roomId}
                          onClick={() => setSelectedRoom(rm)}
                          className={`p-5 rounded-[24px] bg-[#FAF8F5] border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#C1A46B] ring-2 ring-[#C1A46B]/15'
                              : 'border-[#E5DFD3] hover:border-[#C1A46B]/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-3.5 min-w-0">
                              <img
                                src={rm.coverImageUrl || '/covers/white-nights.jpg'}
                                alt={rm.bookTitle}
                                referrerPolicy="no-referrer"
                                onError={handleCoverImgError}
                                className="w-14 h-20 rounded-xl object-cover border border-[#E5DFD3] flex-shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                      rm.status === 'live'
                                        ? 'bg-rose-600 text-white'
                                        : rm.status === 'scheduled'
                                          ? 'bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B]/40'
                                          : rm.status === 'completed'
                                            ? 'bg-[#EAE4D8] text-[#4B627F]'
                                            : 'bg-rose-50 text-rose-800'
                                    }`}
                                  >
                                    {rm.status === 'live'
                                      ? '● زنده در حال برگزاری'
                                      : rm.status === 'scheduled'
                                        ? 'زمان‌بندی‌شده'
                                        : rm.status === 'completed'
                                          ? 'پایان‌یافته'
                                          : rm.terminatedByAdmin
                                            ? 'بسته‌شده توسط مدیریت'
                                            : 'لغوشده'}
                                  </span>
                                  <span className="text-[11px] text-[#4B627F]">
                                    • کتاب: {rm.bookTitle} ({rm.bookAuthor})
                                  </span>
                                  {rm.visibility === 'hidden' && (
                                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                                      حذف‌شده از کاوش عمومی
                                    </span>
                                  )}
                                  {rm.isPrivatePaid && (
                                    <span className="px-2 py-0.5 rounded-md bg-[#FAF6EE] border border-[#C1A46B]/50 text-[#87672B] text-[10px] font-bold tabular-nums">
                                      خصوصی • {formatFaNum(rm.entryFee || 0)} تومان
                                      {typeof rm.paidParticipantsCount === 'number'
                                        ? ` (${formatFaNum(rm.paidParticipantsCount)} پرداختی)`
                                        : ''}
                                    </span>
                                  )}
                                </div>

                                <h4 className="text-sm font-extrabold text-[#26364A] truncate">
                                  {rm.title}
                                </h4>
                                <p className="text-xs text-[#4B627F] mt-0.5">
                                  میزبان: <strong className="text-[#26364A]">{rm.hostName}</strong> • موضوع: {getTopicPersianLabel(rm.categoryName)}
                                </p>

                                {rm.terminatedByAdmin && rm.terminationReason && (
                                  <div className="mt-2 p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900">
                                    <strong>علت بسته شدن توسط ادمین:</strong> {rm.terminationReason}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="text-end flex-shrink-0 space-y-2">
                              <div className="text-xs font-bold text-[#26364A] tabular-nums">
                                {formatFaNum(rm.participantsCount)} شرکت‌کننده
                              </div>
                              <div className="flex items-center justify-end gap-1.5">
                                {rm.status === 'live' && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigate(`/room/${rm.roomId}`);
                                    }}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#C1A46B]/40 text-[#87672B] text-[11px] font-bold"
                                  >
                                    ورود ناظر
                                  </button>
                                )}
                                {(rm.status === 'live' || rm.status === 'scheduled') && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setTerminateModalRoom(rm);
                                    }}
                                    className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                                  >
                                    بستن فوری اتاق
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleteModalRoom(rm);
                                  }}
                                  title="حذف کامل اتاق از دیتابیس و تایم‌لاین"
                                  aria-label={`حذف دائمی اتاق ${rm.title}`}
                                  className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>حذف</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Selected Room Inspector (5 Cols) */}
                  {selectedRoom && (
                    <div className="xl:col-span-5 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-5">
                      <div className="border-b border-[#E5DFD3] pb-4">
                        <div className="text-xs text-[#87672B] font-bold mb-1">
                          بازرسی و کنترل اتاق گفت‌وگو
                        </div>
                        <h4 className="text-base font-extrabold text-[#26364A]">
                          {selectedRoom.title}
                        </h4>
                        <p className="text-xs text-[#4B627F] mt-1">
                          {selectedRoom.description || selectedRoom.subtitle}
                        </p>
                        {selectedRoom.isPrivatePaid && (
                          <div className="mt-2.5 inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#C1A46B]/45 text-[11px] font-bold text-[#87672B] tabular-nums">
                            <span>اتاق خصوصی پولی</span>
                            <span>• ورودی: {formatFaNum(selectedRoom.entryFee || 0)} تومان</span>
                            <span>• کارمزد سامانه: ۰٪</span>
                            <span>• پرداخت‌کنندگان: {formatFaNum(selectedRoom.paidParticipantsCount || 0)} نفر</span>
                          </div>
                        )}
                      </div>

                      {/* Visibility & Discovery Controls */}
                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-[#26364A]">
                          وضعیت نمایش در کاوش عمومی (Discovery Visibility):
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'public', label: 'عمومی در کاوش' },
                              { id: 'unlisted', label: 'فقط با لینک' },
                              { id: 'hidden', label: 'حذف از کاوش' },
                            ] as { id: RoomVisibilityStatus; label: string }[]
                          ).map((v) => (
                            <button
                              key={v.id}
                              onClick={() =>
                                handleRoomVisibilityChange(selectedRoom, v.id)
                              }
                              className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${
                                selectedRoom.visibility === v.id
                                  ? 'bg-[#26364A] text-[#FAF8F5] border-[#26364A]'
                                  : 'bg-[#F2EEE5] text-[#4B627F] border-[#E5DFD3] hover:text-[#26364A]'
                              }`}
                            >
                              {v.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Speakers & Listeners Live Stage Snapshot */}
                      <div className="p-4 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold text-[#26364A]">
                          <span>سخنرانان روی تریبون ({formatFaNum(selectedRoom.speakersCount)})</span>
                          <span>شنوندگان ({formatFaNum(selectedRoom.listenersCount)})</span>
                        </div>
                        <div className="space-y-1.5">
                          {selectedRoom.speakers.map((sp) => (
                            <div
                              key={sp.id}
                              className="flex items-center justify-between text-xs bg-[#FAF8F5] p-2 rounded-xl border border-[#E5DFD3]"
                            >
                              <div className="flex items-center gap-2">
                                {sp.isMuted ? (
                                  <MicOff className="w-3.5 h-3.5 text-[#758496]" />
                                ) : (
                                  <Mic className="w-3.5 h-3.5 text-emerald-600" />
                                )}
                                <span className="font-bold text-[#26364A]">
                                  {sp.displayName || sp.name || 'کاربر'}
                                </span>
                                <span className="text-[10px] text-[#4B627F]">
                                  ({sp.role === 'host' ? 'میزبان' : 'سخنران'})
                                </span>
                              </div>
                              <button
                                onClick={() => {
                                  const target = users.find((u) => u.id === sp.id);
                                  if (target) {
                                    setSelectedUser(target);
                                    setActiveModule('users');
                                  }
                                }}
                                className="text-[11px] text-[#87672B] font-bold hover:underline"
                              >
                                پرونده کاربر
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Immediate Room Termination Action */}
                      {(selectedRoom.status === 'live' ||
                        selectedRoom.status === 'scheduled') && (
                        <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-3">
                          <div className="text-xs font-extrabold text-rose-950 flex items-center gap-1.5">
                            <Ban className="w-4 h-4 text-rose-600" />
                            <span>بستن اضطراری اتاق (قطع فوری ارتباط صوتی همه اعضا)</span>
                          </div>
                          <p className="text-[11px] text-rose-800 leading-relaxed">
                            با بستن اتاق توسط مدیریت، جلسه صوتی و WebSocket بلافاصله برای میزبان و تمامی شنوندگان قطع شده و علت رسمی به آن‌ها نمایش داده می‌شود.
                          </p>
                          <button
                            onClick={() => setTerminateModalRoom(selectedRoom)}
                            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors"
                          >
                            بستن فوری اتاق «{selectedRoom.title}»
                          </button>
                        </div>
                      )}

                      {/* Permanent Room & Card Deletion Action */}
                      <div className="p-4 rounded-2xl bg-[#F2EEE5] border border-rose-200/80 space-y-2.5">
                        <div className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                          <Trash2 className="w-4 h-4 text-rose-600" />
                          <span>حذف دائمی اتاق از دیتابیس و تایم‌لاین</span>
                        </div>
                        <p className="text-[11px] text-[#4B627F] leading-relaxed">
                          با حذف این اتاق، تمامی اطلاعات آن از پایگاه داده و کارت مربوطه از فید و تایم‌لاین کاربران برای همیشه حذف می‌شود.
                        </p>
                        <button
                          type="button"
                          onClick={() => setDeleteModalRoom(selectedRoom)}
                          className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف دائمی اتاق «{selectedRoom.title}»</span>
                        </button>
                      </div>

                      {/* Room Moderation History */}
                      <div>
                        <h5 className="text-xs font-extrabold text-[#26364A] mb-2">
                          تاریخچه اقدامات نظارتی این اتاق ({formatFaNum(selectedRoom.moderationHistory.length)})
                        </h5>
                        {selectedRoom.moderationHistory.length === 0 ? (
                          <div className="text-xs text-[#4B627F] bg-[#F2EEE5] p-3 rounded-xl border border-[#E5DFD3]">
                            موردی ثبت نشده است.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {selectedRoom.moderationHistory.map((mh) => (
                              <div
                                key={mh.id}
                                className="p-2.5 rounded-xl bg-[#F2EEE5] border border-[#E5DFD3] text-xs"
                              >
                                <div className="font-bold text-[#26364A]">{mh.action}</div>
                                <div className="text-[11px] text-[#4B627F] mt-0.5">
                                  علت: {mh.reason} • توسط {mh.adminName}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Modal for Authoritative Room Termination */}
                {terminateModalRoom && (
                  <div className="fixed inset-0 z-50 bg-[#141B24]/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                      onSubmit={handleTerminateRoomConfirm}
                      className="bg-[#FAF8F5] rounded-[28px] border border-[#E5DFD3] max-w-lg w-full p-6 space-y-4 shadow-xl"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-rose-700">
                          <ShieldAlert className="w-5 h-5" />
                          <h3 className="text-base font-extrabold">
                            بستن فوری اتاق «{terminateModalRoom.title}»
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTerminateModalRoom(null)}
                          className="p-1 rounded-lg hover:bg-[#F2EEE5] text-[#26364A]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-xs text-[#4B627F] leading-relaxed">
                        این اقدام بلافاصله اتاق را برای میزبان ({terminateModalRoom.hostName}) و تمامی{' '}
                        {formatFaNum(terminateModalRoom.participantsCount)} شرکت‌کننده می‌بندد و اعلان سیستمی ارسال می‌کند.
                      </p>

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          نوع تخلف احرازشده:
                        </label>
                        <select
                          value={terminateCategory}
                          onChange={(e) =>
                            setTerminateCategory(e.target.value as ViolationCategory)
                          }
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A]"
                        >
                          {Object.entries(VIOLATION_CATEGORY_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          علت رسمی بستن اتاق (برای میزبان و اعضا ارسال می‌شود):
                        </label>
                        <textarea
                          rows={3}
                          value={terminateReason}
                          onChange={(e) => setTerminateReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] text-xs focus:outline-none focus:border-[#C1A46B]"
                        />
                      </div>

                      <div className="space-y-2 pt-1">
                        <label className="flex items-center gap-2 text-xs font-semibold text-[#26364A]">
                          <input
                            type="checkbox"
                            checked={terminateHideRoom}
                            onChange={(e) => setTerminateHideRoom(e.target.checked)}
                            className="rounded accent-[#87672B]"
                          />
                          <span>حذف هم‌زمان اتاق از فهرست کاوش عمومی</span>
                        </label>

                        <label className="flex items-center gap-2 text-xs font-semibold text-[#26364A]">
                          <input
                            type="checkbox"
                            checked={terminateRestrictHost}
                            onChange={(e) => setTerminateRestrictHost(e.target.checked)}
                            className="rounded accent-[#87672B]"
                          />
                          <span>
                            محدودسازی قابلیت ایجاد اتاق برای میزبان ({terminateModalRoom.hostName})
                          </span>
                        </label>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setTerminateModalRoom(null)}
                          className="px-4 py-2 rounded-xl border border-[#E5DFD3] text-xs font-bold text-[#4B627F] hover:bg-[#F2EEE5]"
                        >
                          انصراف
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                        >
                          تأیید و بستن فوری اتاق
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Modal for Permanent Room Deletion */}
                {deleteModalRoom && (
                  <div className="fixed inset-0 z-50 bg-[#141B24]/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                      onSubmit={handleDeleteRoomConfirm}
                      className="bg-[#FAF8F5] rounded-[28px] border border-[#E5DFD3] max-w-lg w-full p-6 space-y-4 shadow-xl"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-rose-700">
                          <Trash2 className="w-5 h-5" />
                          <h3 className="text-base font-extrabold">
                            حذف دائمی اتاق «{deleteModalRoom.title}»
                          </h3>
                        </div>
                        <button
                          type="button"
                          disabled={isDeletingRoom}
                          onClick={() => setDeleteModalRoom(null)}
                          className="p-1 rounded-lg hover:bg-[#F2EEE5] text-[#26364A]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-xs text-[#4B627F] leading-relaxed">
                        با تأیید این عملیات، اتاق «{deleteModalRoom.title}» به همراه تمام اطلاعات ثبت‌شده آن از پایگاه داده و فهرست اتاق‌ها حذف شده و کارت آن در تایم‌لاین و کاوش دیگر نمایش داده نخواهد شد. این اقدام غیرقابل بازگشت است.
                      </p>

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          علت حذف (جهت ثبت در تاریخچه ممیزی مدیران):
                        </label>
                        <input
                          type="text"
                          value={deleteRoomReason}
                          onChange={(e) => setDeleteRoomReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] text-xs focus:outline-none focus:border-[#C1A46B]"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                          type="button"
                          disabled={isDeletingRoom}
                          onClick={() => setDeleteModalRoom(null)}
                          className="px-4 py-2 rounded-xl border border-[#E5DFD3] text-xs font-bold text-[#4B627F] hover:bg-[#F2EEE5] disabled:opacity-50"
                        >
                          انصراف
                        </button>
                        <button
                          type="submit"
                          disabled={isDeletingRoom}
                          className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                        >
                          {isDeletingRoom ? 'در حال حذف دائمی...' : 'بله، حذف دائمی از دیتابیس'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                MODULE 4: MODERATION & REPORTS
               ================================================================ */}
            {activeModule === 'reports' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Reports List (7 Cols) */}
                <div className="xl:col-span-7 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-extrabold text-[#26364A]">
                      مرکز گزارش‌های تخلف کاربران ({formatFaNum(filteredReports.length)})
                    </h3>
                    <div className="flex items-center gap-2">
                      <select
                        value={reportStatusFilter}
                        onChange={(e) => setReportStatusFilter(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A]"
                      >
                        <option value="all">همه وضعیت‌ها</option>
                        <option value="pending">در انتظار بررسی</option>
                        <option value="approved">تأییدشده</option>
                        <option value="rejected">ردشده</option>
                        <option value="escalated">ارجاع به مدیر ارشد</option>
                      </select>
                      <select
                        value={reportCategoryFilter}
                        onChange={(e) => setReportCategoryFilter(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A]"
                      >
                        <option value="all">همه دسته‌بندی‌ها</option>
                        {Object.entries(VIOLATION_CATEGORY_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {filteredReports.map((rep) => {
                      const isSelected = selectedReport?.id === rep.id;
                      return (
                        <div
                          key={rep.id}
                          onClick={() => setSelectedReport(rep)}
                          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-[#C1A46B] bg-[#FAF6EE]'
                              : 'border-[#E5DFD3] hover:bg-[#F2EEE5]/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  rep.status === 'pending'
                                    ? 'bg-amber-100 text-amber-900'
                                    : rep.status === 'approved'
                                      ? 'bg-emerald-100 text-emerald-900'
                                      : rep.status === 'escalated'
                                        ? 'bg-purple-100 text-purple-900'
                                        : 'bg-[#EAE4D8] text-[#4B627F]'
                                }`}
                              >
                                {rep.status === 'pending'
                                  ? 'در انتظار بررسی'
                                  : rep.status === 'approved'
                                    ? 'تأیید و اعمال قانون'
                                    : rep.status === 'escalated'
                                      ? 'ارجاع به مدیر ارشد'
                                      : 'ردشده'}
                              </span>
                              <span className="text-xs font-extrabold text-rose-700">
                                {VIOLATION_CATEGORY_LABELS[rep.category]}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#4B627F]">
                              {formatFaDate(rep.createdAt)}
                            </span>
                          </div>

                          <div className="text-xs font-bold text-[#26364A]">
                            مورد گزارش‌شده: {rep.targetName}{' '}
                            {rep.roomTitle && `• در اتاق «${rep.roomTitle}»`}
                          </div>
                          <p className="text-xs text-[#4B627F] mt-1 line-clamp-2">
                            {rep.description}
                          </p>
                          <div className="text-[11px] text-[#4B627F] mt-2 flex items-center justify-between">
                            <span>گزارش‌دهنده: {rep.reporterName}</span>
                            {rep.actionTaken && (
                              <span className="text-emerald-700 font-bold">
                                اقدام: {rep.actionTaken}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Report Adjudication Panel (5 Cols) */}
                {selectedReport && (
                  <div className="xl:col-span-5 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <div className="border-b border-[#E5DFD3] pb-3">
                      <div className="text-xs font-bold text-[#87672B]">
                        پرونده گزارش تخلف #{selectedReport.id}
                      </div>
                      <h4 className="text-base font-extrabold text-[#26364A] mt-0.5">
                        {selectedReport.targetName}
                      </h4>
                      <div className="text-xs text-[#4B627F] mt-1">
                        دسته‌بندی: {VIOLATION_CATEGORY_LABELS[selectedReport.category]} • گزارش‌دهنده:{' '}
                        {selectedReport.reporterName}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] text-xs leading-relaxed text-[#26364A]">
                      <div className="font-bold text-[#4B627F] mb-1">شرح گزارش ارسالی:</div>
                      {selectedReport.description}
                    </div>

                    <form onSubmit={handleAdjudicateReport} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          رای و تصمیم کمیته نظارت:
                        </label>
                        <select
                          value={reportDecisionStatus}
                          onChange={(e) =>
                            setReportDecisionStatus(
                              e.target.value as ReportResolutionStatus
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] text-xs font-bold bg-[#F2EEE5] text-[#26364A]"
                        >
                          <option value="approved">تأیید گزارش تخلف و اعمال اقدام</option>
                          <option value="rejected">رد گزارش (عدم احراز تخلف)</option>
                          <option value="escalated">ارجاع پرونده به مدیر ارشد (Super Admin)</option>
                        </select>
                      </div>

                      {reportDecisionStatus === 'approved' && (
                        <div>
                          <label className="block text-xs font-bold text-[#26364A] mb-1">
                            اقدام اجرایی هم‌زمان بر روی کاربر یا اتاق متخلف:
                          </label>
                          <select
                            value={reportLinkedAction}
                            onChange={(e) =>
                              setReportLinkedAction(e.target.value as any)
                            }
                            className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] text-xs font-bold bg-[#F2EEE5] text-[#26364A]"
                          >
                            <option value="warn_user">ارسال اخطار رسمی به کاربر</option>
                            <option value="suspend_user">تعلیق موقت حساب کاربری (۷ روز)</option>
                            <option value="ban_user">مسدودسازی دائم حساب کاربری</option>
                            <option value="close_room">بستن فوری اتاق گفت‌وگو و حذف از کاوش</option>
                            <option value="hide_room">پنهان‌سازی اتاق از کاوش عمومی</option>
                            <option value="restrict_room_creation">
                              محدودسازی قابلیت ایجاد اتاق
                            </option>
                            <option value="restrict_monetization">
                              تعلیق دسترسی سیستم درآمدزایی
                            </option>
                            <option value="none">ثبت تأیید گزارش بدون اقدام تنبیهی اضافی</option>
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          استدلال و توضیح تصمیم نظارتی:
                        </label>
                        <textarea
                          rows={3}
                          value={reportDecisionReason}
                          onChange={(e) => setReportDecisionReason(e.target.value)}
                          placeholder="دلیل تأیید، رد یا ارجاع گزارش را به صورت شفاف بنویسید..."
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B] text-xs"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-[16px] bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold transition-colors"
                      >
                        ثبت رای نهایی و اجرای اقدام مرتبط
                      </button>
                    </form>

                    {selectedReport.resolvedAt && (
                      <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
                        <div className="font-bold">
                          بررسی‌شده توسط: {selectedReport.reviewedByAdminName} در{' '}
                          {formatFaDate(selectedReport.resolvedAt)}
                        </div>
                        <div className="mt-1">علت: {selectedReport.decisionReason}</div>
                        {selectedReport.actionTaken && (
                          <div className="mt-0.5 font-bold">
                            اقدام انجام‌شده: {selectedReport.actionTaken}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                MODULE 5: SYSTEM NOTIFICATIONS & PUSH DELIVERY OBSERVABILITY
               ================================================================ */}
            {activeModule === 'notifications' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3 border-b border-[#E5DFD3] pb-4">
                      <div>
                        <h3 className="text-base font-extrabold text-[#26364A]">
                          ارسال اعلان سیستمی رسمی (بر پایه قالب‌های استاندارد)
                        </h3>
                        <p className="text-xs text-[#4B627F] mt-1">
                          تمامی اعلان‌های مدیریتی به صورت یک‌طرفه و سیستمی در صندوق اعلان درون‌برنامه‌ای کاربر ثبت می‌شوند (بدون چت یا پیام مستقیم).
                        </p>
                      </div>
                      <Bell className="w-5 h-5 text-[#87672B] flex-shrink-0" />
                    </div>

                    <form onSubmit={handleDispatchSystemNotification} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#26364A] mb-1">
                            گیرنده اعلان سیستمی:
                          </label>
                          <select
                            value={notifRecipient}
                            onChange={(e) => setNotifRecipient(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] font-bold"
                          >
                            <option value="all_users">تمامی کاربران لایبروم</option>
                            <option value="all_hosts">
                              تمامی میزبانان، تسهیل‌گران و ناشران
                            </option>
                            {users.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.displayName} (@{u.username})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#26364A] mb-1">
                            قالب رسمی اعلان:
                          </label>
                          <select
                            value={notifTemplateId}
                            onChange={(e) => setNotifTemplateId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] font-bold"
                          >
                            {templates.map((tpl) => (
                              <option key={tpl.id} value={tpl.id}>
                                {tpl.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          نام اتاق مرتبط (در صورت ارتباط با اتاق):
                        </label>
                        <input
                          type="text"
                          value={notifRoomTitle}
                          onChange={(e) => setNotifRoomTitle(e.target.value)}
                          placeholder="مثلاً: شب‌های روشن"
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B] text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          توضیح شفاف علت اقدام (در متن قالب جایگذاری می‌شود):
                        </label>
                        <textarea
                          rows={3}
                          value={notifReason}
                          onChange={(e) => setNotifReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] focus:outline-none focus:border-[#C1A46B] text-xs"
                        />
                      </div>

                      <button
                        type="submit"
                        className="px-6 py-2.5 rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold transition-colors"
                      >
                        ارسال اعلان سیستمی به مرکز اعلان‌ها
                      </button>
                    </form>
                  </div>

                  {/* Live Notification Preview Card */}
                  <div className="lg:col-span-5 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-6 space-y-4">
                    <h4 className="text-sm font-extrabold text-[#26364A]">
                      پیش‌نمایش اعلان در صندوق کاربر
                    </h4>
                    {selectedTemplatePreview && (
                      <div className="p-4 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-md bg-[#26364A] text-[#FAF8F5] text-[10px] font-bold">
                            اعلان رسمی سامانه لایبروم
                          </span>
                          <span className="text-[11px] text-[#4B627F]">هم‌اکنون</span>
                        </div>
                        <div className="text-xs font-extrabold text-[#26364A]">
                          {selectedTemplatePreview.title}
                        </div>
                        <p className="text-xs text-[#4B627F] leading-relaxed">
                          {selectedTemplatePreview.body}
                        </p>
                        <div className="pt-2 border-t border-[#E5DFD3] text-[10px] text-[#4B627F]">
                          این پیام به صورت خودکار توسط سیستم نظارت لایبروم صادر شده و امکان پاسخ‌گویی متنی ندارد.
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 pt-2">
                      <div className="text-xs font-bold text-[#26364A]">
                        فهرست قالب‌های مصوب سامانه:
                      </div>
                      {templates.map((t) => (
                        <div
                          key={t.id}
                          onClick={() => setNotifTemplateId(t.id)}
                          className={`p-2.5 rounded-xl border text-xs cursor-pointer ${
                            notifTemplateId === t.id
                              ? 'border-[#C1A46B] bg-[#FAF6EE] text-[#26364A] font-bold'
                              : 'border-[#E5DFD3] text-[#3A4B5F] hover:bg-[#F2EEE5]/70'
                          }`}
                        >
                          {t.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Push Delivery Metrics, Provider Readiness & Scheduled Jobs Observability */}
                <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-4">
                    <div>
                      <h3 className="text-base font-extrabold text-[#26364A]">
                        پایش تحویل پوش‌نوتیفیکیشن (Web Push VAPID و FCM HTTP v1) و صف زمان‌بندی روم‌ها
                      </h3>
                      <p className="text-xs text-[#4B627F] mt-1">
                        گزارش لحظه‌ای ارسال اعلان‌های سررسید روم‌های لایبروم، وضعیت توکن‌ها و خطاهای انتقال در وب و اندروید.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRefreshNotifObservability()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] hover:bg-[#EAE3D5] text-xs font-bold text-[#26364A] transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>به‌روزرسانی</span>
                      </button>
                      <button
                        type="button"
                        disabled={isRunningSchedulerTick}
                        onClick={handleRunSchedulerTick}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#26364A] hover:bg-[#1B2735] disabled:opacity-60 text-xs font-bold text-[#FAF8F5] transition-colors"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>
                          {isRunningSchedulerTick ? 'در حال اجرا...' : 'اجرای بررسی زمان‌بند'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {notifObservability ? (
                    <>
                      {/* Provider & Scheduler Readiness Bar */}
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border ${
                            notifObservability.metrics.providers.webPushVapidConfigured
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          <Radio className="w-3.5 h-3.5" />
                          <span>
                            Web Push VAPID:{' '}
                            {notifObservability.metrics.providers.webPushVapidConfigured
                              ? 'فعال و آماده'
                              : 'پیکربندی نشده'}
                          </span>
                        </span>

                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border ${
                            notifObservability.metrics.providers.fcmV1Configured
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          <Radio className="w-3.5 h-3.5" />
                          <span>
                            FCM HTTP v1 (اندروید):{' '}
                            {notifObservability.metrics.providers.fcmV1Configured
                              ? 'فعال و آماده'
                              : 'نیازمند کلید سرویس فایربیس'}
                          </span>
                        </span>

                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A]">
                          <Clock className="w-3.5 h-3.5 text-[#87672B]" />
                          <span>
                            موتور زمان‌بند:{' '}
                            {notifObservability.metrics.scheduler.isRunning ? 'در حال اجرا' : 'متوقف'}
                            {notifObservability.metrics.scheduler.lastTickAt
                              ? ` • آخرین تیک: ${formatFaDate(notifObservability.metrics.scheduler.lastTickAt)}`
                              : ''}
                          </span>
                        </span>
                      </div>

                      {/* KPI Summary Cards */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                          <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تحویل موفق</span>
                          </div>
                          <div className="text-lg font-black text-emerald-900 tabular-nums mt-1">
                            {formatFaNum(notifObservability.metrics.delivered)}
                          </div>
                          <div className="text-[10px] text-emerald-700 mt-0.5 tabular-nums">
                            وب {formatFaNum(notifObservability.metrics.byPlatform.web.delivered)} | اندروید{' '}
                            {formatFaNum(notifObservability.metrics.byPlatform.android.delivered)}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200">
                          <div className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>خطای ارسال</span>
                          </div>
                          <div className="text-lg font-black text-rose-900 tabular-nums mt-1">
                            {formatFaNum(notifObservability.metrics.failed)}
                          </div>
                          <div className="text-[10px] text-rose-700 mt-0.5 tabular-nums">
                            وب {formatFaNum(notifObservability.metrics.byPlatform.web.failed)} | اندروید{' '}
                            {formatFaNum(notifObservability.metrics.byPlatform.android.failed)}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                          <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>توکن منقضی/نامعتبر</span>
                          </div>
                          <div className="text-lg font-black text-amber-900 tabular-nums mt-1">
                            {formatFaNum(notifObservability.metrics.invalidToken)}
                          </div>
                          <div className="text-[10px] text-amber-700 mt-0.5">غیرفعال‌سازی خودکار</div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3]">
                          <div className="text-[11px] font-bold text-[#4B627F]">
                            فیلتر ترجیحات / بدون سرویس
                          </div>
                          <div className="text-lg font-black text-[#26364A] tabular-nums mt-1">
                            {formatFaNum(
                              notifObservability.metrics.filteredByPreference +
                                notifObservability.metrics.providerUnconfigured
                            )}
                          </div>
                          <div className="text-[10px] text-[#4B627F] mt-0.5 tabular-nums">
                            ترجیح {formatFaNum(notifObservability.metrics.filteredByPreference)} | سرویس{' '}
                            {formatFaNum(notifObservability.metrics.providerUnconfigured)}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#C1A46B]/50">
                          <div className="text-[11px] font-bold text-[#87672B]">
                            روم‌های در صف زمان‌بندی
                          </div>
                          <div className="text-lg font-black text-[#26364A] tabular-nums mt-1">
                            {formatFaNum(notifObservability.metrics.scheduler.pendingJobs)}
                          </div>
                          <div className="text-[10px] text-[#4B627F] mt-0.5 tabular-nums">
                            ارسال‌شده {formatFaNum(notifObservability.metrics.scheduler.dispatchedJobs)} | لغو{' '}
                            {formatFaNum(notifObservability.metrics.scheduler.cancelledJobs)}
                          </div>
                        </div>
                      </div>

                      {/* Scheduled Jobs Queue Table */}
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-extrabold text-[#26364A]">
                          صف کارهای زمان‌بندی‌شده روم‌ها ({formatFaNum(notifObservability.jobs.length)})
                        </h4>
                        {notifObservability.jobs.length === 0 ? (
                          <div className="p-4 rounded-2xl bg-[#F2EEE5]/70 border border-[#E5DFD3] text-xs text-[#4B627F]">
                            هیچ روم زمان‌بندی‌شده‌ای در صف ثبت نشده است.
                          </div>
                        ) : (
                          <div className="overflow-x-auto rounded-2xl border border-[#E5DFD3]">
                            <table className="w-full text-start border-collapse text-xs">
                              <thead className="bg-[#F2EEE5] text-[#4B627F]">
                                <tr className="border-b border-[#E5DFD3]">
                                  <th className="py-2.5 px-3 text-start font-bold">روم / کتاب</th>
                                  <th className="py-2.5 px-3 text-start font-bold">زمان سررسید (منطقه زمانی)</th>
                                  <th className="py-2.5 px-3 text-start font-bold">نسخه</th>
                                  <th className="py-2.5 px-3 text-start font-bold">وضعیت</th>
                                  <th className="py-2.5 px-3 text-start font-bold">خلاصه ارسال</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#E5DFD3]">
                                {notifObservability.jobs.slice(0, 20).map((job) => (
                                  <tr key={job.jobId} className="hover:bg-[#F2EEE5]/40">
                                    <td className="py-2.5 px-3">
                                      <div className="font-bold text-[#26364A]">{job.roomTitle}</div>
                                      <div className="text-[11px] text-[#4B627F]">
                                        میزبان: {job.creatorName || job.creatorId}
                                        {job.bookTitle ? ` • کتاب: ${job.bookTitle}` : ''}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-[#26364A]">
                                      <div>{formatFaDate(job.scheduledStartTime)}</div>
                                      <div className="text-[10px] text-[#4B627F]" dir="ltr">
                                        {job.creatorTimeZone || 'Asia/Tehran'}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 tabular-nums font-bold text-[#26364A]">
                                      v{formatFaNum(job.scheduleVersion)}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span
                                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                          job.status === 'dispatched'
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : job.status === 'pending'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-slate-200 text-slate-700'
                                        }`}
                                      >
                                        {job.status === 'dispatched'
                                          ? 'ارسال شده'
                                          : job.status === 'pending'
                                          ? 'در انتظار سررسید'
                                          : job.status === 'cancelled'
                                          ? 'لغو شده'
                                          : job.status === 'skipped_already_live'
                                          ? 'شروع زودهنگام'
                                          : job.status}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-[11px] text-[#4B627F] tabular-nums">
                                      {job.dispatchedCounts
                                        ? `سازنده ${formatFaNum(job.dispatchedCounts.creator)} | دنبال‌کننده اتاق ${formatFaNum(job.dispatchedCounts.room)} | موضوع ${formatFaNum(job.dispatchedCounts.topic)} | کتاب ${formatFaNum(job.dispatchedCounts.book)}`
                                        : '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* Delivery Audit Ledger with Platform & Status Filters */}
                      <div className="space-y-3 pt-2 border-t border-[#E5DFD3]">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h4 className="text-xs font-extrabold text-[#26364A] flex items-center gap-1.5">
                            <Filter className="w-3.5 h-3.5 text-[#87672B]" />
                            <span>
                              گزارش ممیزی تحویل اعلان‌ها ({formatFaNum(notifObservability.logs.length)} رکورد)
                            </span>
                          </h4>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={dlvPlatformFilter}
                              onChange={(e) => {
                                const val = e.target.value as 'all' | 'web' | 'android';
                                setDlvPlatformFilter(val);
                                handleRefreshNotifObservability(val, dlvStatusFilter);
                              }}
                              className="px-3 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-xs font-bold text-[#26364A]"
                            >
                              <option value="all">همه پلتفرم‌ها</option>
                              <option value="web">وب (Web Push VAPID)</option>
                              <option value="android">اندروید (FCM HTTP v1)</option>
                            </select>

                            <select
                              value={dlvStatusFilter}
                              onChange={(e) => {
                                const val = e.target.value as 'all' | NotificationDeliveryStatus;
                                setDlvStatusFilter(val);
                                handleRefreshNotifObservability(dlvPlatformFilter, val);
                              }}
                              className="px-3 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-xs font-bold text-[#26364A]"
                            >
                              <option value="all">همه وضعیت‌ها</option>
                              <option value="delivered">تحویل موفق</option>
                              <option value="failed">خطای ارسال</option>
                              <option value="invalid_token">توکن نامعتبر/منقضی</option>
                              <option value="filtered_by_preference">فیلتر توسط تنظیمات کاربر</option>
                              <option value="provider_unconfigured">سرویس‌پوش پیکربندی نشده</option>
                            </select>
                          </div>
                        </div>

                        {notifObservability.logs.length === 0 ? (
                          <div className="p-4 rounded-2xl bg-[#F2EEE5]/70 border border-[#E5DFD3] text-xs text-[#4B627F]">
                            هنوز رکورد تحویل اعلانی با فیلتر انتخابی ثبت نشده است.
                          </div>
                        ) : (
                          <div className="overflow-x-auto rounded-2xl border border-[#E5DFD3]">
                            <table className="w-full text-start border-collapse text-xs">
                              <thead className="bg-[#F2EEE5] text-[#4B627F]">
                                <tr className="border-b border-[#E5DFD3]">
                                  <th className="py-2.5 px-3 text-start font-bold">زمان</th>
                                  <th className="py-2.5 px-3 text-start font-bold">کاربر</th>
                                  <th className="py-2.5 px-3 text-start font-bold">کانال / پلتفرم</th>
                                  <th className="py-2.5 px-3 text-start font-bold">نوع / عنوان اعلان</th>
                                  <th className="py-2.5 px-3 text-start font-bold">وضعیت تحویل</th>
                                  <th className="py-2.5 px-3 text-start font-bold">جزئیات خطا</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#E5DFD3]">
                                {notifObservability.logs.slice(0, 50).map((log) => (
                                  <tr key={log.deliveryId} className="hover:bg-[#F2EEE5]/40">
                                    <td className="py-2.5 px-3 text-[#4B627F] whitespace-nowrap">
                                      {formatFaDate(log.timestamp)}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-[#26364A]" dir="ltr">
                                      {log.userId}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span className="px-2 py-0.5 rounded-md bg-[#F2EEE5] border border-[#E5DFD3] text-[10px] font-bold text-[#26364A]">
                                        {log.channel} ({log.platform})
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <div className="font-bold text-[#26364A]">{log.title}</div>
                                      <div className="text-[10px] text-[#4B627F]">
                                        {log.entityType || 'system'} • {log.type}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span
                                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                          log.status === 'delivered'
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : log.status === 'failed'
                                            ? 'bg-rose-100 text-rose-800'
                                            : log.status === 'invalid_token'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-slate-200 text-slate-700'
                                        }`}
                                      >
                                        {log.status === 'delivered'
                                          ? 'تحویل موفق'
                                          : log.status === 'failed'
                                          ? 'خطای ارسال'
                                          : log.status === 'invalid_token'
                                          ? 'توکن نامعتبر'
                                          : log.status === 'filtered_by_preference'
                                          ? 'لغو توسط تنظیمات کاربر'
                                          : 'عدم پیکربندی سرویس'}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-[11px] text-[#4B627F]">
                                      {log.errorCode || log.errorMessage
                                        ? `${log.errorCode ? `[${log.errorCode}] ` : ''}${log.errorMessage || ''}`
                                        : '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#F2EEE5]/70 border border-[#E5DFD3] text-xs text-[#4B627F]">
                      در حال دریافت آمار تحویل اعلان‌ها...
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ================================================================
                MODULE 6: MONETIZATION MANAGEMENT
               ================================================================ */}
            {activeModule === 'monetization' && monetizationData && (
              <div className="space-y-6">
                {/* Sub-navigation Tabs */}
                <div className="bg-[#FAF8F5] p-3 rounded-[24px] border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setMonetizationTab('applications')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                        monetizationTab === 'applications'
                          ? 'bg-[#26364A] text-[#FAF8F5]'
                          : 'bg-[#F2EEE5] text-[#4B627F] hover:text-[#26364A]'
                      }`}
                    >
                      درخواست‌ها و صلاحیت تولیدکنندگان (
                      {formatFaNum(monetizationData.applications.length)})
                    </button>
                    <button
                      onClick={() => setMonetizationTab('audio_queue')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                        monetizationTab === 'audio_queue'
                          ? 'bg-[#26364A] text-[#FAF8F5]'
                          : 'bg-[#F2EEE5] text-[#4B627F] hover:text-[#26364A]'
                      }`}
                    >
                      صف بررسی فایل‌های صوتی (
                      {formatFaNum(
                        monetizationData.audioSubmissions.filter(
                          (s) => s.status === 'pending_review'
                        ).length
                      )}{' '}
                      در انتظار)
                    </button>
                    <button
                      onClick={() => setMonetizationTab('settlements')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                        monetizationTab === 'settlements'
                          ? 'bg-[#26364A] text-[#FAF8F5]'
                          : 'bg-[#F2EEE5] text-[#4B627F] hover:text-[#26364A]'
                      }`}
                    >
                      تسویه‌ها و درخواست‌های تسویه (
                      {formatFaNum(
                        (monetizationData.settlementRequests || []).filter(
                          (r) => r.status === 'pending' || r.status === 'approved'
                        ).length
                      )}{' '}
                      در انتظار)
                    </button>
                    <button
                      onClick={() => setMonetizationTab('rates')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                        monetizationTab === 'rates'
                          ? 'bg-[#26364A] text-[#FAF8F5]'
                          : 'bg-[#F2EEE5] text-[#4B627F] hover:text-[#26364A]'
                      }`}
                    >
                      مدیریت نرخ‌های مؤثر زمانی
                    </button>
                  </div>
                </div>

                {/* Sub-tab 1: Applications & Creator Eligibility */}
                {monetizationTab === 'applications' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        درخواست‌های عضویت در طرح درآمدزایی میزبانان و ناشران
                      </h3>
                      <div className="space-y-3">
                        {monetizationData.applications.map((app) => (
                          <div
                            key={app.id}
                            className="p-4 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <img
                                  src={app.photoURL || DEFAULT_AVATAR}
                                  alt={app.userDisplayName || app.displayName || 'کاربر'}
                                  referrerPolicy="no-referrer"
                                  onError={handleAvatarImgError}
                                  className="w-10 h-10 rounded-full object-cover"
                                />
                                <div>
                                  <div className="text-xs font-extrabold text-[#26364A]">
                                    {app.userDisplayName} •{' '}
                                    {ACCOUNT_TYPE_LABELS[app.accountType]}
                                  </div>
                                  <div className="text-[11px] text-[#4B627F]">
                                    حوزه تخصصی: {app.specialty}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                                  app.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : app.status === 'pending'
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-rose-100 text-rose-900'
                                }`}
                              >
                                {app.status === 'approved'
                                  ? 'تأییدشده'
                                  : app.status === 'pending'
                                    ? 'در انتظار بررسی'
                                    : app.status === 'suspended'
                                      ? 'تعلیق‌شده'
                                      : 'ردشده'}
                              </span>
                            </div>

                            <p className="text-xs text-[#26364A] leading-relaxed">
                              {app.portfolioSummary}
                            </p>
                            <div className="text-[11px] text-[#4B627F] font-mono">
                              شماره شبا: {app.shabaNumber}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <input
                                type="text"
                                value={appReviewNotes[app.id] || ''}
                                onChange={(e) =>
                                  setAppReviewNotes((prev) => ({
                                    ...prev,
                                    [app.id]: e.target.value,
                                  }))
                                }
                                placeholder="یادداشت بررسی صلاحیت..."
                                className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B] text-xs"
                              />
                              <button
                                onClick={() =>
                                  handleReviewMonetizationApp(app.id, 'approved')
                                }
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                              >
                                تأیید صلاحیت
                              </button>
                              <button
                                onClick={() =>
                                  handleReviewMonetizationApp(app.id, 'suspended')
                                }
                                className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold"
                              >
                                تعلیق
                              </button>
                              <button
                                onClick={() =>
                                  handleReviewMonetizationApp(app.id, 'rejected')
                                }
                                className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                              >
                                رد درخواست
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Active Creators & Wallets Summary */}
                    <div className="lg:col-span-5 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        وضعیت تولیدکنندگان محتوا و کیف پول‌ها
                      </h3>
                      <div className="space-y-3">
                        {monetizationData.creatorProfiles.map((cp) => {
                          const wallet = monetizationData.wallets.find(
                            (w) => w.userId === cp.userId
                          );
                          return (
                            <div
                              key={cp.userId}
                              className="p-3.5 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] flex items-center justify-between gap-3"
                            >
                              <div>
                                <div className="text-xs font-extrabold text-[#26364A]">
                                  {cp.displayName}
                                </div>
                                <div className="text-[11px] text-[#4B627F]">
                                  محتوای تأییدشده: {formatFaNum(cp.approvedContentCount)} • موجودی قابل تسویه:{' '}
                                  <strong className="text-emerald-700 tabular-nums">
                                    {formatFaNum(wallet?.confirmedUnsettledBalance ?? wallet?.confirmedEarnings ?? 0)} تومان
                                  </strong>
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  cp.monetizationStatus === 'active'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {cp.monetizationStatus === 'active' ? 'فعال' : 'تعلیق‌شده'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-tab 2: Audio Submissions Review Queue */}
                {monetizationTab === 'audio_queue' && (
                  <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <h3 className="text-sm font-extrabold text-[#26364A]">
                      صف بررسی محتوای صوتی تفسیری و تحلیلی کتاب‌ها
                    </h3>
                    <div className="space-y-4">
                      {monetizationData.audioSubmissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-4 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold me-2 ${
                                  sub.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : sub.status === 'pending_review'
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-rose-100 text-rose-900'
                                }`}
                              >
                                {sub.status === 'approved'
                                  ? 'تأییدشده'
                                  : sub.status === 'pending_review'
                                    ? 'در انتظار بررسی اپراتور'
                                    : sub.status === 'correction_requested'
                                      ? 'نیازمند اصلاح'
                                      : 'ردشده'}
                              </span>
                              <span className="text-xs font-extrabold text-[#26364A]">
                                {sub.title}
                              </span>
                            </div>
                            <span className="text-xs text-[#4B627F] tabular-nums">
                              تولیدکننده: {sub.creatorName} • کتاب: {sub.bookTitle} • مدت:{' '}
                              {formatFaNum(Math.round(sub.durationSeconds / 60))} دقیقه
                            </span>
                          </div>

                          <p className="text-xs text-[#4B627F] leading-relaxed">
                            {sub.description}
                          </p>

                          <audio
                            controls
                            preload="none"
                            src={MonetizationService.getAudioStreamUrl(sub)}
                            className="w-full h-9 rounded-lg"
                          />

                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={audioReviewNotes[sub.id] || ''}
                              onChange={(e) =>
                                setAudioReviewNotes((prev) => ({
                                  ...prev,
                                  [sub.id]: e.target.value,
                                }))
                              }
                              placeholder="یادداشت داوری (کیفیت صدا و اصالت تحلیل ادبی)..."
                              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B] text-xs"
                            />
                            <button
                              onClick={() =>
                                handleOperatorAudioReview(sub.id, 'approved')
                              }
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                            >
                              تأیید و انتشار
                            </button>
                            <button
                              onClick={() =>
                                handleOperatorAudioReview(
                                  sub.id,
                                  'correction_requested'
                                )
                              }
                              className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold"
                            >
                              درخواست اصلاح
                            </button>
                            <button
                              onClick={() =>
                                handleOperatorAudioReview(sub.id, 'rejected')
                              }
                              className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                            >
                              رد (روخوانی صرف)
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sub-tab 3: Host Settlement Requests & Monthly Settlements */}
                {monetizationTab === 'settlements' && (
                  <div className="space-y-6">
                    {/* Host & User Settlement Requests */}
                    <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold text-[#26364A]">
                            درخواست‌های تسویه حساب میزبانان و کاربران (
                            {formatFaNum((monetizationData.settlementRequests || []).length)})
                          </h3>
                          <p className="text-xs text-[#4B627F]">
                            بررسی، تایید یا رد درخواست‌های تسویه کیف پول (شامل ۱۰۰٪ درآمد اتاق‌های خصوصی پایان‌یافته)
                          </p>
                        </div>
                      </div>

                      {(monetizationData.settlementRequests || []).length === 0 ? (
                        <p className="text-xs text-[#4B627F] text-center py-4">
                          هنوز درخواست تسویه حسابی ثبت نشده است.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {(monetizationData.settlementRequests || []).map((req) => (
                            <div
                              key={req.id}
                              className="p-4 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-extrabold text-[#26364A]">
                                    {req.userDisplayName || req.userId}
                                  </span>
                                  {req.userUsername && (
                                    <span className="text-[11px] text-[#4B627F]">
                                      @{req.userUsername}
                                    </span>
                                  )}
                                  <span
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                                      req.status === 'paid'
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : req.status === 'approved'
                                          ? 'bg-blue-100 text-blue-900'
                                          : req.status === 'rejected'
                                            ? 'bg-rose-100 text-rose-900'
                                            : 'bg-amber-100 text-amber-900'
                                    }`}
                                  >
                                    {req.status === 'paid'
                                      ? 'پرداخت‌شده'
                                      : req.status === 'approved'
                                        ? 'تاییدشده'
                                        : req.status === 'rejected'
                                          ? 'رد شده'
                                          : 'در انتظار بررسی'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#4B627F] tabular-nums">
                                  مبلغ درخواستی:{' '}
                                  <strong className="text-emerald-700">
                                    {formatFaNum(req.amount)} تومان
                                  </strong>{' '}
                                  • تاریخ ثبت: {new Date(req.createdAt).toLocaleDateString('fa-IR')}
                                </div>
                                <div className="text-[11px] text-[#26364A] font-mono" dir="ltr">
                                  {req.shabaNumber}
                                </div>
                                {req.payoutReference && (
                                  <div className="text-[11px] text-[#4B627F] font-mono">
                                    شناسه مرجع بانکی: {req.payoutReference}
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {(req.status === 'pending' || req.status === 'approved') && (
                                  <>
                                    <input
                                      type="text"
                                      value={payoutRefInputs[req.id] || ''}
                                      onChange={(e) =>
                                        setPayoutRefInputs((prev) => ({
                                          ...prev,
                                          [req.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="شناسه مرجع بانکی..."
                                      className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs"
                                    />
                                    {req.status === 'pending' && (
                                      <button
                                        onClick={() =>
                                          handleReviewSettlementRequest(req.id, 'approved')
                                        }
                                        className="px-3 py-1.5 rounded-xl bg-[#26364A] text-[#FAF8F5] text-xs font-bold"
                                      >
                                        تایید اولیه
                                      </button>
                                    )}
                                    <button
                                      onClick={() =>
                                        handleReviewSettlementRequest(req.id, 'paid')
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                                    >
                                      ثبت پرداخت نهایی
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleReviewSettlementRequest(req.id, 'rejected')
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                                    >
                                      رد و بازگشت به کیف پول
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#26364A]">
                          اجرای تسویه حساب پایان ماه (Idempotent Monthly Settlement)
                        </h3>
                        <p className="text-xs text-[#4B627F]">
                          تجمیع پاداش‌های تأییدشده انتشار و شنیدن معتبر در دوره انتخابی بدون تکرار‌پذیری
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={settlementPeriodInput}
                          onChange={(e) => setSettlementPeriodInput(e.target.value)}
                          placeholder="2026-10"
                          className="px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] text-xs w-28 text-center font-mono focus:outline-none focus:border-[#C1A46B]"
                        />
                        <button
                          onClick={handleRunMonthlySettlement}
                          className="px-4 py-2 rounded-xl bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold"
                        >
                          اجرای تسویه دوره
                        </button>
                      </div>
                    </div>

                    <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                      <h4 className="text-sm font-extrabold text-[#26364A]">
                        رکوردهای تسویه ماهانه ({formatFaNum(monetizationData.settlements.length)})
                      </h4>
                      <div className="space-y-3">
                        {monetizationData.settlements.map((st) => (
                          <div
                            key={st.id}
                            className="p-4 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <div className="text-xs font-extrabold text-[#26364A]">
                                {st.userDisplayName} • دوره {st.periodYearMonth}
                              </div>
                              <div className="text-[11px] text-[#4B627F] mt-0.5 tabular-nums">
                                مبلغ کل:{' '}
                                <strong className="text-emerald-700">
                                  {formatFaNum(st.totalConfirmedAmount)} تومان
                                </strong>{' '}
                                (انتشار: {formatFaNum(st.uploadEarnings)} ت | شنیدن:{' '}
                                {formatFaNum(st.listeningEarnings)} ت)
                              </div>
                              {st.payoutReference && (
                                <div className="text-[11px] text-[#4B627F] font-mono mt-0.5">
                                  شناسه مرجع پایا: {st.payoutReference}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {st.payoutStatus !== 'paid' && (
                                <>
                                  <input
                                    type="text"
                                    value={payoutRefInputs[st.id] || ''}
                                    onChange={(e) =>
                                      setPayoutRefInputs((prev) => ({
                                        ...prev,
                                        [st.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="شناسه مرجع بانکی..."
                                    className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs"
                                  />
                                  <button
                                    onClick={() =>
                                      handleUpdateSettlementStatus(st.id, 'paid')
                                    }
                                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                                  >
                                    ثبت پرداخت نهایی
                                  </button>
                                </>
                              )}
                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                  st.payoutStatus === 'paid'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : st.payoutStatus === 'processing'
                                      ? 'bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B]/40'
                                      : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {st.payoutStatus === 'paid'
                                  ? 'پرداخت‌شده'
                                  : st.payoutStatus === 'processing'
                                    ? 'در حال پردازش'
                                    : 'در انتظار پرداخت'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-tab 4: Effective-Dated Rate Configuration */}
                {monetizationTab === 'rates' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <form
                      onSubmit={handleCreateNewRate}
                      className="lg:col-span-6 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4"
                    >
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        ثبت نرخ جدید مؤثر زمانی (Effective-Dated Rate)
                      </h3>
                      <p className="text-xs text-[#4B627F]">
                        تغییر نرخ تنها بر محتواها و روم‌های پس از تاریخ اعمال اثر می‌گذارد و تراکنش‌های قبلی را تغییر نمی‌دهد.
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#26364A] mb-1">
                            پاداش هر ساعت انتشار (تومان):
                          </label>
                          <input
                            type="number"
                            value={newUploadRate}
                            onChange={(e) => setNewUploadRate(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] text-xs focus:outline-none focus:border-[#C1A46B]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#26364A] mb-1">
                            پاداش هر ۳۰ دقیقه شنیدن (تومان):
                          </label>
                          <input
                            type="number"
                            value={newListenRate}
                            onChange={(e) => setNewListenRate(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] text-xs focus:outline-none focus:border-[#C1A46B]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          حداقل زمان مجاز فایل صوتی (ثانیه):
                        </label>
                        <input
                          type="number"
                          value={newMinDurationSec}
                          onChange={(e) => setNewMinDurationSec(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] text-xs focus:outline-none focus:border-[#C1A46B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          یادداشت مصوبه:
                        </label>
                        <input
                          type="text"
                          value={newRateNotes}
                          onChange={(e) => setNewRateNotes(e.target.value)}
                          placeholder="توضیح تغییر نرخ..."
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] placeholder:text-[#758496] text-xs focus:outline-none focus:border-[#C1A46B]"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold"
                      >
                        تصویب و فعال‌سازی نرخ جدید
                      </button>
                    </form>

                    <div className="lg:col-span-6 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-3">
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        تاریخچه نرخ‌های مصوب
                      </h3>
                      {monetizationData.rateHistory.map((rt) => (
                        <div
                          key={rt.id}
                          className="p-3.5 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between font-bold text-[#26364A]">
                            <span>
                              انتشار: {formatFaNum(rt.uploadRewardPerHour)} ت/ساعت • شنیدن:{' '}
                              {formatFaNum(rt.listeningRewardPer30Min)} ت/۳۰دقیقه
                            </span>
                            {rt.isActive && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px]">
                                نرخ فعال
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#4B627F]">
                            {rt.notes}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                MODULE 7: CONTENT & PLATFORM MANAGEMENT
               ================================================================ */}
            {activeModule === 'content' && platformSettings && (
              <div className="space-y-6">
                {/* Platform Announcements & Global Switches */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Announcements Publisher (7 Cols) */}
                  <div className="lg:col-span-7 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <h3 className="text-sm font-extrabold text-[#26364A] flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-[#87672B]" />
                      <span>اطلاعیه‌های سراسری پلتفرم لایبروم</span>
                    </h3>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!annTitle.trim() || !annMessage.trim()) return;
                        const updated = await AdminService.updatePlatformSettings(
                          {
                            newAnnouncement: {
                              title: annTitle,
                              message: annMessage,
                              severity: annSeverity,
                            },
                            reason: 'انتشار اطلاعیه سراسری جدید',
                          },
                          activeAdminUserId
                        );
                        setPlatformSettings(updated);
                        setAnnTitle('');
                        setAnnMessage('');
                        showToast('success', 'اطلاعیه سراسری منتشر شد و در صفحه خانه نمایش داده می‌شود.');
                      }}
                      className="p-4 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={annTitle}
                          onChange={(e) => setAnnTitle(e.target.value)}
                          placeholder="عنوان اطلاعیه سراسری..."
                          className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B] text-xs"
                        />
                        <select
                          value={annSeverity}
                          onChange={(e) => setAnnSeverity(e.target.value as any)}
                          className="px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs font-bold"
                        >
                          <option value="info">اطلاع‌رسانی عمومی</option>
                          <option value="warning">هشدار مهم</option>
                          <option value="urgent">فوری / اضطراری</option>
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        value={annMessage}
                        onChange={(e) => setAnnMessage(e.target.value)}
                        placeholder="متن کامل اطلاعیه برای نمایش در بالای فید لایبروم..."
                        className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B] text-xs"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold"
                      >
                        انتشار اطلاعیه سراسری
                      </button>
                    </form>

                    <div className="space-y-2">
                      {platformSettings.activeAnnouncements.map((ann) => (
                        <div
                          key={ann.id}
                          className="p-3.5 rounded-2xl border border-[#E5DFD3] flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#26364A]">{ann.title}</div>
                            <div className="text-[11px] text-[#4B627F] mt-0.5">
                              {ann.message}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              onClick={async () => {
                                try {
                                  const updated = await AdminService.updatePlatformSettings(
                                    { toggleAnnouncementId: ann.id },
                                    activeAdminUserId
                                  );
                                  setPlatformSettings(updated);
                                } catch (err: any) {
                                  showToast('error', err?.message || 'خطا در تغییر وضعیت اطلاعیه.');
                                }
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                ann.isActive
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-[#EAE4D8] text-[#4B627F]'
                              }`}
                            >
                              {ann.isActive ? 'فعال در فید' : 'غیرفعال'}
                            </button>
                            <button
                              onClick={async () => {
                                try {
                                  const updated = await AdminService.updatePlatformSettings(
                                    { deleteAnnouncementId: ann.id },
                                    activeAdminUserId
                                  );
                                  setPlatformSettings(updated);
                                } catch (err: any) {
                                  showToast('error', err?.message || 'خطا در حذف اطلاعیه.');
                                }
                              }}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Global Platform Switches (5 Cols) */}
                  <div className="lg:col-span-5 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <h3 className="text-sm font-extrabold text-[#26364A] flex items-center gap-2">
                      <Settings className="w-4 h-4 text-[#87672B]" />
                      <span>تنظیمات و کلیدهای کنترلی پلتفرم</span>
                    </h3>

                    {(
                      [
                        {
                          key: 'allowNewRoomCreation',
                          label: 'امکان ایجاد اتاق گفت‌وگوی جدید توسط کاربران',
                          val: platformSettings.allowNewRoomCreation,
                        },
                        {
                          key: 'allowNewRegistrations',
                          label: 'امکان ثبت‌نام کاربران جدید در سامانه',
                          val: platformSettings.allowNewRegistrations,
                        },
                        {
                          key: 'requireMonetizationApproval',
                          label: 'الزام تأیید پیشین برای مشارکت در درآمدزایی',
                          val: platformSettings.requireMonetizationApproval,
                        },
                        {
                          key: 'maintenanceMode',
                          label: 'حالت تعمیر و نگهداری سراسری (Maintenance)',
                          val: platformSettings.maintenanceMode,
                        },
                      ] as { key: string; label: string; val: boolean }[]
                    ).map((sw) => (
                      <div
                        key={sw.key}
                        className="p-3.5 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] flex items-center justify-between gap-3"
                      >
                        <span className="text-xs font-bold text-[#26364A]">
                          {sw.label}
                        </span>
                        <button
                          onClick={async () => {
                            try {
                              const updated = await AdminService.updatePlatformSettings(
                                { [sw.key]: !sw.val },
                                activeAdminUserId
                              );
                              setPlatformSettings(updated);
                              showToast('success', 'تنظیمات کلان پلتفرم ذخیره شد.');
                            } catch (err: any) {
                              showToast('error', err?.message || 'خطا در ذخیره تنظیمات سامانه.');
                            }
                          }}
                          className={`px-3 py-1 rounded-xl text-xs font-bold ${
                            sw.val
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#EAE4D8] text-[#4B627F]'
                          }`}
                        >
                          {sw.val ? 'فعال' : 'غیرفعال'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Books & Topics Management */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Books Catalog Control & Pending Explore Approval Queue */}
                  <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        مدیریت کتاب‌ها و ویترین برگزیده‌ها ({formatFaNum(books.length)})
                      </h3>
                      {books.some((b) => b.approvalStatus === 'pending') && (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-bold">
                          {formatFaNum(books.filter((b) => b.approvalStatus === 'pending').length)} کتاب در انتظار تایید کاوش
                        </span>
                      )}
                    </div>

                    {/* Pending Books Queue for Explore Archive */}
                    {books.some((b) => b.approvalStatus === 'pending') && (
                      <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4 text-amber-700" />
                            <span>کتاب‌های ثبت‌شده توسط کاربران (در انتظار تایید برای افزودن به کاوش)</span>
                          </h4>
                        </div>
                        <div className="space-y-3">
                          {books
                            .filter((b) => b.approvalStatus === 'pending')
                            .map((b) => (
                              <div
                                key={b.id}
                                className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-amber-200/80 space-y-2.5 text-xs"
                              >
                                <div className="flex items-start gap-3">
                                  <img
                                    src={(b as any).coverUrl || b.coverImageUrl || '/covers/white-nights.jpg'}
                                    alt={b.title}
                                    referrerPolicy="no-referrer"
                                    onError={handleCoverImgError}
                                    className="w-11 h-16 rounded-lg object-cover flex-shrink-0 border border-[#E5DFD3]"
                                  />
                                  <div className="flex-1 min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center justify-between gap-1">
                                      <span className="font-extrabold text-[#26364A]">{b.title}</span>
                                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                                        در انتظار تایید کاوش
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-[#4B627F]">
                                      نویسنده: {b.author} • موضوع: {getTopicPersianLabel(b.categoryName)}
                                    </div>
                                    {b.submittedByName && (
                                      <div className="text-[10px] text-[#758496]">
                                        ثبت‌شده توسط: {b.submittedByName}
                                        {b.submittedAt ? ` • ${formatFaDate(b.submittedAt)}` : ''}
                                      </div>
                                    )}
                                    {b.description && (
                                      <p className="text-[11px] text-[#4B627F] leading-relaxed line-clamp-2 pt-0.5">
                                        {b.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <input
                                    type="text"
                                    value={bookReviewNotes[b.id] || ''}
                                    onChange={(e) =>
                                      setBookReviewNotes((prev) => ({
                                        ...prev,
                                        [b.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="یادداشت بررسی (اختیاری)..."
                                    className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-[#E5DFD3] bg-white text-[#26364A] placeholder:text-[#758496] text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await AdminService.reviewBookForExplore(
                                          {
                                            bookId: b.id,
                                            decision: 'approved',
                                            reviewNotes: bookReviewNotes[b.id] || undefined,
                                          },
                                          activeAdminUserId
                                        );
                                        showToast(
                                          'success',
                                          `کتاب «${b.title}» تایید شد و به آرشیو بخش کاوش اضافه گردید.`
                                        );
                                        await loadAdminCenterData(activeAdminUserId, dateRange);
                                      } catch (err: any) {
                                        showToast('error', err?.message || 'خطا در تایید کتاب.');
                                      }
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>تایید و افزودن به کاوش</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await AdminService.reviewBookForExplore(
                                          {
                                            bookId: b.id,
                                            decision: 'rejected',
                                            reviewNotes: bookReviewNotes[b.id] || undefined,
                                          },
                                          activeAdminUserId
                                        );
                                        showToast(
                                          'success',
                                          `انتشار کتاب «${b.title}» در آرشیو کاوش رد شد.`
                                        );
                                        await loadAdminCenterData(activeAdminUserId, dateRange);
                                      } catch (err: any) {
                                        showToast('error', err?.message || 'خطا در رد کتاب.');
                                      }
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>رد برای کاوش</span>
                                  </button>
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newBookTitle.trim() || !newBookAuthor.trim()) return;
                        try {
                          await AdminService.updateBook(
                            {
                              bookId: `book_${Date.now()}`,
                              title: newBookTitle,
                              author: newBookAuthor,
                              publisher: newBookPublisher || 'نشر مرکز',
                              coverImageUrl: newBookCoverUrl.trim() || undefined,
                              categoryName: newBookCategory,
                              isFeatured: true,
                              isVisible: true,
                              approvalStatus: 'approved',
                            },
                            activeAdminUserId
                          );
                          setNewBookTitle('');
                          setNewBookAuthor('');
                          setNewBookPublisher('');
                          setNewBookCoverUrl('');
                          showToast('success', 'کتاب جدید به کاتالوگ لایبروم اضافه شد.');
                          await loadAdminCenterData(activeAdminUserId, dateRange);
                        } catch (err: any) {
                          showToast('error', err?.message || 'خطا در افزودن کتاب به کاتالوگ.');
                        }
                      }}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-[#F2EEE5] p-3 rounded-2xl border border-[#E5DFD3]"
                    >
                      <input
                        type="text"
                        value={newBookTitle}
                        onChange={(e) => setNewBookTitle(e.target.value)}
                        placeholder="عنوان کتاب..."
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] text-xs"
                      />
                      <input
                        type="text"
                        value={newBookAuthor}
                        onChange={(e) => setNewBookAuthor(e.target.value)}
                        placeholder="نویسنده..."
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] text-xs"
                      />
                      <input
                        type="text"
                        value={newBookPublisher}
                        onChange={(e) => setNewBookPublisher(e.target.value)}
                        placeholder="ناشر..."
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] text-xs"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={newBookCoverUrl}
                        onChange={(e) => setNewBookCoverUrl(e.target.value)}
                        placeholder="URL جلد کتاب (اختیاری)..."
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] text-xs text-left"
                      />
                      <button
                        type="submit"
                        className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold"
                      >
                        + افزودن مستقیم کتاب به آرشیو کاوش
                      </button>
                    </form>

                    <div className="space-y-2.5">
                      {books.map((b) => (
                        <div
                          key={b.id}
                          className="p-3 rounded-2xl border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={(b as any).coverUrl || b.coverImageUrl || '/covers/white-nights.jpg'}
                              alt={b.title}
                              referrerPolicy="no-referrer"
                              onError={handleCoverImgError}
                              className="w-8 h-11 rounded-md object-cover flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-[#26364A] truncate">{b.title}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                    b.approvalStatus === 'pending'
                                      ? 'bg-amber-100 text-amber-900'
                                      : b.approvalStatus === 'rejected'
                                      ? 'bg-rose-100 text-rose-900'
                                      : 'bg-emerald-100 text-emerald-900'
                                  }`}
                                >
                                  {b.approvalStatus === 'pending'
                                    ? 'در انتظار کاوش'
                                    : b.approvalStatus === 'rejected'
                                    ? 'رد شده'
                                    : 'در آرشیو کاوش'}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#4B627F] truncate">
                                {b.author} • {b.publisher}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {b.approvalStatus === 'pending' || b.approvalStatus === 'rejected' ? (
                              <button
                                onClick={async () => {
                                  try {
                                    await AdminService.reviewBookForExplore(
                                      { bookId: b.id, decision: 'approved' },
                                      activeAdminUserId
                                    );
                                    showToast('success', `کتاب «${b.title}» به آرشیو کاوش اضافه شد.`);
                                    await loadAdminCenterData(activeAdminUserId, dateRange);
                                  } catch (err: any) {
                                    showToast('error', err?.message || 'خطا در تایید کتاب.');
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                              >
                                تایید در کاوش
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={async () => {
                                    try {
                                      await AdminService.updateBook(
                                        { bookId: b.id, isFeatured: !b.isFeatured },
                                        activeAdminUserId
                                      );
                                      await loadAdminCenterData(activeAdminUserId, dateRange);
                                    } catch (err: any) {
                                      showToast('error', err?.message || 'خطا در تغییر وضعیت برگزیده کتاب.');
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                    b.isFeatured
                                      ? 'bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B]/50'
                                      : 'bg-[#EAE4D8] text-[#4B627F]'
                                  }`}
                                >
                                  {b.isFeatured ? '★ برگزیده' : 'عادی'}
                                </button>
                                <button
                                  onClick={async () => {
                                    try {
                                      await AdminService.updateBook(
                                        { bookId: b.id, isVisible: !b.isVisible },
                                        activeAdminUserId
                                      );
                                      await loadAdminCenterData(activeAdminUserId, dateRange);
                                    } catch (err: any) {
                                      showToast('error', err?.message || 'خطا در تغییر وضعیت نمایش کتاب.');
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                    b.isVisible
                                      ? 'bg-emerald-100 text-emerald-900'
                                      : 'bg-rose-100 text-rose-900'
                                  }`}
                                >
                                  {b.isVisible ? 'نمایش عمومی' : 'پنهان‌شده'}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Topics Control */}
                  <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <h3 className="text-sm font-extrabold text-[#26364A]">
                      مدیریت موضوعات و دسته‌بندی‌های ادبی ({formatFaNum(topics.length)})
                    </h3>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newTopicName.trim()) return;
                        try {
                          await AdminService.updateTopic(
                            {
                              topicId: `topic_${Date.now()}`,
                              name: newTopicName,
                              description: newTopicDesc || 'گفت‌وگوهای تخصصی لایبروم',
                              isFeatured: true,
                              isVisible: true,
                            },
                            activeAdminUserId
                          );
                          setNewTopicName('');
                          setNewTopicDesc('');
                          showToast('success', 'موضوع جدید اضافه شد.');
                          await loadAdminCenterData(activeAdminUserId, dateRange);
                        } catch (err: any) {
                          showToast('error', err?.message || 'خطا در افزودن موضوع جدید.');
                        }
                      }}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-[#F2EEE5] p-3 rounded-2xl border border-[#E5DFD3]"
                    >
                      <input
                        type="text"
                        value={newTopicName}
                        onChange={(e) => setNewTopicName(e.target.value)}
                        placeholder="نام موضوع..."
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] text-xs"
                      />
                      <input
                        type="text"
                        value={newTopicDesc}
                        onChange={(e) => setNewTopicDesc(e.target.value)}
                        placeholder="توضیح کوتاه..."
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] placeholder:text-[#758496] text-xs"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-xl bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold"
                      >
                        + افزودن موضوع
                      </button>
                    </form>

                    <div className="space-y-2.5">
                      {topics.map((tp) => (
                        <div
                          key={tp.id}
                          className="p-3 rounded-2xl border border-[#E5DFD3] flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#26364A]">
                              {tp.name} ({formatFaNum(tp.followersCount)} دنبال‌کننده)
                            </div>
                            <div className="text-[11px] text-[#4B627F] truncate">
                              {tp.description}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              onClick={async () => {
                                try {
                                  await AdminService.updateTopic(
                                    { topicId: tp.id, isFeatured: !tp.isFeatured },
                                    activeAdminUserId
                                  );
                                  await loadAdminCenterData(activeAdminUserId, dateRange);
                                } catch (err: any) {
                                  showToast('error', err?.message || 'خطا در تغییر وضعیت برگزیده موضوع.');
                                }
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                tp.isFeatured
                                  ? 'bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B]/50'
                                  : 'bg-[#EAE4D8] text-[#4B627F]'
                              }`}
                            >
                              {tp.isFeatured ? '★ برگزیده' : 'عادی'}
                            </button>
                            <button
                              onClick={async () => {
                                try {
                                  await AdminService.updateTopic(
                                    { topicId: tp.id, isVisible: !tp.isVisible },
                                    activeAdminUserId
                                  );
                                  await loadAdminCenterData(activeAdminUserId, dateRange);
                                } catch (err: any) {
                                  showToast('error', err?.message || 'خطا در تغییر وضعیت نمایش موضوع.');
                                }
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                tp.isVisible
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-rose-100 text-rose-900'
                              }`}
                            >
                              {tp.isVisible ? 'فعال' : 'غیرفعال'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Seed Data & Firestore Database Management */}
                <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#26364A]">
                        مدیریت داده‌های اولیه و همگام‌سازی پایگاه‌داده (Seed Data Control)
                      </h3>
                      <p className="text-xs text-[#4B627F] mt-0.5">
                        داده‌های نمایشی اولیه با برچسب مجزا نگهداری می‌شوند و قابل همگام‌سازی یا حذف ایمن بدون آسیب به کاربران و اتاق‌های واقعی هستند.
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-xl text-xs font-bold ${
                        seedStatus?.seedPurged
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {seedStatus?.seedPurged ? 'پاک‌سازی شده' : 'فعال و آماده نمایش'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3]">
                      <div className="text-[#4B627F]">اتاق‌های نمونه اولیه</div>
                      <div className="text-base font-black text-[#26364A] tabular-nums mt-0.5">
                        {formatFaNum(seedStatus?.seedRoomsCount ?? 0)}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3]">
                      <div className="text-[#4B627F]">اتاق‌های واقعی کاربران</div>
                      <div className="text-base font-black text-[#87672B] tabular-nums mt-0.5">
                        {formatFaNum(seedStatus?.customRoomsCount ?? 0)}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3]">
                      <div className="text-[#4B627F]">کاربران نمونه</div>
                      <div className="text-base font-black text-[#26364A] tabular-nums mt-0.5">
                        {formatFaNum(seedStatus?.seedUsersCount ?? 0)}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3]">
                      <div className="text-[#4B627F]">گزارش‌های نمونه</div>
                      <div className="text-base font-black text-[#26364A] tabular-nums mt-0.5">
                        {formatFaNum(seedStatus?.seedReportsCount ?? 0)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isSyncingSeed}
                      onClick={async () => {
                        setIsSyncingSeed(true);
                        try {
                          const synced = await AdminService.syncSeedDataToFirestore();
                          showToast(
                            'success',
                            `همگام‌سازی کامل شد: ${formatFaNum(synced.syncedRooms)} اتاق، ${formatFaNum(synced.syncedBooks)} کتاب و ${formatFaNum(synced.syncedTopics)} موضوع در فایراستور ذخیره شدند.`
                          );
                          await loadAdminCenterData(activeAdminUserId, dateRange);
                        } catch (err: any) {
                          showToast('error', err?.message || 'خطا در همگام‌سازی داده‌های اولیه با فایراستور.');
                        } finally {
                          setIsSyncingSeed(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[#26364A] hover:bg-[#1B2735] disabled:opacity-50 text-[#FAF8F5] text-xs font-bold"
                    >
                      {isSyncingSeed ? 'در حال همگام‌سازی...' : 'همگام‌سازی داده‌های اولیه با فایراستور'}
                    </button>

                    <button
                      type="button"
                      disabled={isSyncingSeed || Boolean(seedStatus?.seedPurged)}
                      onClick={async () => {
                        setIsSyncingSeed(true);
                        try {
                          const res = await AdminService.purgeAllSeedData(activeAdminUserId);
                          showToast(
                            'success',
                            `داده‌های اولیه پاک‌سازی شدند (${formatFaNum(res.removedRoomsCount)} اتاق، ${formatFaNum(res.removedUsersCount)} کاربر نمونه). داده‌های واقعی محفوظ ماندند.`
                          );
                          await loadAdminCenterData(activeAdminUserId, dateRange);
                        } catch (err: any) {
                          showToast('error', err?.message || 'خطا در پاک‌سازی داده‌های اولیه.');
                        } finally {
                          setIsSyncingSeed(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      پاک‌سازی کامل داده‌های نمونه
                    </button>

                    <button
                      type="button"
                      disabled={isSyncingSeed || !seedStatus?.seedPurged}
                      onClick={async () => {
                        setIsSyncingSeed(true);
                        try {
                          const res = await AdminService.restoreSeedData(activeAdminUserId);
                          showToast(
                            'success',
                            `داده‌های نمونه اولیه با موفقیت بازیابی شدند (${formatFaNum(res.restoredRoomsCount)} اتاق).`
                          );
                          await loadAdminCenterData(activeAdminUserId, dateRange);
                        } catch (err: any) {
                          showToast('error', err?.message || 'خطا در بازیابی داده‌های اولیه.');
                        } finally {
                          setIsSyncingSeed(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[#87672B] hover:bg-[#6E5320] disabled:opacity-50 text-[#FAF8F5] text-xs font-bold"
                    >
                      بازیابی داده‌های نمونه اولیه
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================
                MODULE 8: ADMIN ROLES, CREDENTIAL SECURITY & AUDIT LOG
               ================================================================ */}
            {activeModule === 'roles_audit' && (
              <div className="space-y-6">
                {/* 4-Tier RBAC Matrix & Role Assignment */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Active Admins & 4-Tier Structure (7 Cols) */}
                  <div className="lg:col-span-7 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <h3 className="text-sm font-extrabold text-[#26364A]">
                      ساختار ۴ لایه مدیران سامانه (Role-Based Access Control)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {users
                        .filter((u) => u.adminRole !== null)
                        .map((adm) => {
                          const credMeta = adminCredentialsList.find((c) => c.userId === adm.id);
                          return (
                            <div
                              key={adm.id}
                              className="p-3.5 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3] flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={adm.photoURL || DEFAULT_AVATAR}
                                  alt={adm.displayName}
                                  referrerPolicy="no-referrer"
                                  onError={handleAvatarImgError}
                                  className="w-10 h-10 rounded-full object-cover shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-extrabold text-[#26364A] truncate">
                                    {adm.displayName}
                                  </div>
                                  <div className="text-[11px] font-bold text-[#87672B] truncate">
                                    {ADMIN_ROLE_LABELS[adm.adminRole!]}
                                  </div>
                                  <div className="text-[10px] font-mono text-[#4B627F]" dir="ltr">
                                    User: @{credMeta?.username || adm.adminUsername || adm.username}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                                  activeAdminUserId === adm.id
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-[#EAE4D8] text-[#4B627F]'
                                }`}
                              >
                                {activeAdminUserId === adm.id ? 'نشست فعلی شما' : 'مدیر ثبت‌شده'}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  {/* Promote / Assign Admin Role Form (5 Cols) */}
                  <div className="lg:col-span-5 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <h3 className="text-sm font-extrabold text-[#26364A]">
                      اعطا یا تغییر سطح دسترسی ادمین (همراه با نام کاربری و رمز)
                    </h3>
                    <form onSubmit={handleAssignAdminRole} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          انتخاب کاربر:
                        </label>
                        <select
                          value={roleTargetUserId}
                          onChange={(e) => {
                            const uid = e.target.value;
                            setRoleTargetUserId(uid);
                            const u = users.find((x) => x.id === uid);
                            if (u) {
                              setRoleNewAdminUsername(u.adminUsername || `${u.username}_admin`);
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] font-bold"
                        >
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.displayName} (@{u.username}) —{' '}
                              {u.adminRole
                                ? ADMIN_ROLE_LABELS[u.adminRole]
                                : 'کاربر عادی'}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          نقش مدیریتی جدید:
                        </label>
                        <select
                          value={roleNewValue}
                          onChange={(e) => setRoleNewValue(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] font-bold"
                        >
                          <option value="super_admin">مدیر ارشد (Super Admin)</option>
                          <option value="admin">مدیر سامانه (Administrator)</option>
                          <option value="content_moderator">
                            ناظر محتوا (Content Moderator)
                          </option>
                          <option value="financial_operator">
                            اپراتور مالی (Financial Operator)
                          </option>
                          <option value="none">لغو دسترسی ادمین (بازگشت به کاربر عادی)</option>
                        </select>
                      </div>

                      {roleNewValue !== 'none' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-2xl bg-[#F2EEE5] border border-[#E5DFD3]">
                          <div>
                            <label className="block text-[11px] font-bold text-[#26364A] mb-1">
                              نام کاربری ورود ادمین:
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={roleNewAdminUsername}
                              onChange={(e) => setRoleNewAdminUsername(e.target.value)}
                              placeholder="mina_mod"
                              className="w-full px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs font-mono text-left"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#26364A] mb-1">
                              رمز عبور اولیه ادمین:
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={roleNewAdminPassword}
                              onChange={(e) => setRoleNewAdminPassword(e.target.value)}
                              placeholder="LibRoom@2026!Role"
                              className="w-full px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] text-[#26364A] text-xs font-mono text-left"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          علت و شرح حکم:
                        </label>
                        <input
                          type="text"
                          value={roleAssignReason}
                          onChange={(e) => setRoleAssignReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] text-xs focus:outline-none focus:border-[#C1A46B]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={!authState?.permissions.canManageAdminRoles}
                        className="w-full py-2.5 rounded-xl bg-[#26364A] hover:bg-[#1B2735] disabled:opacity-50 text-[#FAF8F5] text-xs font-bold"
                      >
                        ثبت نقش و ایجاد اطلاعات ورود امنیتی
                      </button>
                    </form>
                  </div>
                </div>

                {/* Admin Username & Password Security Management + Active Sessions */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Update Username & Password Form (5 Cols) */}
                  <div className="lg:col-span-5 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-[#26364A] flex items-center gap-2">
                        <Lock className="w-4 h-4 text-[#87672B]" />
                        <span>مدیریت نام کاربری و رمز عبور مدیران</span>
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B]/40">
                        رمزنگاری Scrypt
                      </span>
                    </div>

                    <form onSubmit={handleUpdateAdminCredentials} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          حساب مدیریتی هدف:
                        </label>
                        <select
                          value={credTargetUserId}
                          onChange={(e) => {
                            const uid = e.target.value;
                            setCredTargetUserId(uid);
                            const found = adminCredentialsList.find((c) => c.userId === uid);
                            if (found) {
                              setCredNewUsername(found.username);
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] font-bold"
                        >
                          {adminCredentialsList.map((cred) => (
                            <option key={cred.userId} value={cred.userId}>
                              {cred.displayName} (@{cred.username}) —{' '}
                              {ADMIN_ROLE_LABELS[cred.adminRole]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          نام کاربری جدید (Username):
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={credNewUsername}
                          onChange={(e) => setCredNewUsername(e.target.value)}
                          placeholder="sara_superadmin"
                          className="w-full px-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] text-xs font-mono text-left focus:outline-none focus:border-[#C1A46B]"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#26364A] mb-1">
                          رمز عبور جدید (حداقل ۱۰ کاراکتر، حروف بزرگ و کوچک، عدد و نماد):
                        </label>
                        <div className="relative">
                          <input
                            type={showCredPassword ? 'text' : 'password'}
                            dir="ltr"
                            value={credNewPassword}
                            onChange={(e) => setCredNewPassword(e.target.value)}
                            placeholder="در صورت عدم تغییر خالی بگذارید..."
                            className="w-full ps-9 pe-3 py-2 rounded-xl border border-[#E5DFD3] bg-[#F2EEE5] text-[#26364A] placeholder:text-[#758496] text-xs font-mono text-left focus:outline-none focus:border-[#C1A46B]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCredPassword((p) => !p)}
                            className="absolute inset-y-0 start-0 px-2.5 flex items-center text-[#4B627F]"
                          >
                            {showCredPassword ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-[#26364A] hover:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#D4BC84]" />
                        <span>ذخیره نام کاربری و رمز عبور جدید (و رفع قفل)</span>
                      </button>
                    </form>
                  </div>

                  {/* Credentials Status & Active Sessions Table (7 Cols) */}
                  <div className="lg:col-span-7 bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-5">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#26364A] mb-3">
                        وضعیت امنیتی حساب‌های مدیران ({formatFaNum(adminCredentialsList.length)} مدیر)
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-start border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#E5DFD3] text-[#4B627F]">
                              <th className="py-2 px-2 font-bold text-start">مدیر</th>
                              <th className="py-2 px-2 font-bold text-start">نام کاربری</th>
                              <th className="py-2 px-2 font-bold text-start">آخرین ورود موفق</th>
                              <th className="py-2 px-2 font-bold text-start">خطای رمز</th>
                              <th className="py-2 px-2 font-bold text-start">وضعیت قفل</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5DFD3]">
                            {adminCredentialsList.map((cred) => (
                              <tr key={cred.userId}>
                                <td className="py-2.5 px-2 font-bold text-[#26364A]">
                                  {cred.displayName}
                                </td>
                                <td className="py-2.5 px-2 font-mono text-[#87672B]" dir="ltr">
                                  @{cred.username}
                                </td>
                                <td className="py-2.5 px-2 text-[#4B627F]">
                                  {formatFaDate(cred.lastLoginAt)}
                                </td>
                                <td className="py-2.5 px-2 tabular-nums">
                                  {formatFaNum(cred.failedAttempts)} از ۵
                                </td>
                                <td className="py-2.5 px-2">
                                  {cred.lockedUntil ? (
                                    <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-bold">
                                      قفل شده
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                      ایمن و فعال
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E5DFD3]">
                      <h4 className="text-xs font-extrabold text-[#26364A] mb-2.5">
                        نشست‌های رمزنگاری‌شده فعال ({formatFaNum(activeSessionsList.length)} نشست)
                      </h4>
                      <div className="space-y-2">
                        {activeSessionsList.map((sess) => (
                          <div
                            key={sess.tokenId}
                            className="p-2.5 rounded-xl bg-[#F2EEE5] border border-[#E5DFD3] flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <span className="font-bold text-[#26364A]">{sess.displayName}</span>{' '}
                              <span className="font-mono text-[#87672B]" dir="ltr">
                                (@{sess.username})
                              </span>
                              <div className="text-[10px] text-[#4B627F]">
                                شناسه نشست: {sess.tokenId} • انقضا: {formatFaDate(sess.expiresAt)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRevokeSession(sess.tokenId)}
                              className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-[11px] font-bold"
                            >
                              خاتمه نشست
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Complete Audit Log Table */}
                <div className="bg-[#FAF8F5] rounded-[24px] border border-[#E5DFD3] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-extrabold text-[#26364A]">
                      تاریخچه کامل عملیات مدیران (Audit Log — {formatFaNum(filteredAuditLogs.length)} رکورد)
                    </h3>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="جست‌وجو در عملیات، ادمین، کاربر یا علت..."
                        className="px-3 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A] placeholder:text-[#758496] focus:outline-none focus:border-[#C1A46B]"
                      />
                      <select
                        value={auditCategoryFilter}
                        onChange={(e) => setAuditCategoryFilter(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E5DFD3] text-xs bg-[#F2EEE5] text-[#26364A]"
                      >
                        <option value="all">همه دسته‌ها</option>
                        <option value="security_auth">امنیت و ورود مدیران</option>
                        <option value="user_moderation">مدیریت کاربران</option>
                        <option value="room_management">مدیریت اتاق‌های زنده</option>
                        <option value="report_review">بررسی گزارش‌ها</option>
                        <option value="system_notification">اعلان‌های سیستمی</option>
                        <option value="monetization">مالی و درآمدزایی</option>
                        <option value="content_settings">محتوا و تنظیمات</option>
                        <option value="role_management">نقش‌های مدیریتی</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E5DFD3] text-[#4B627F]">
                          <th className="py-3 px-2 font-bold text-start">زمان</th>
                          <th className="py-3 px-2 font-bold text-start">مدیر مسئول</th>
                          <th className="py-3 px-2 font-bold text-start">نوع اقدام</th>
                          <th className="py-3 px-2 font-bold text-start">موجودیت هدف</th>
                          <th className="py-3 px-2 font-bold text-start">علت و شرح</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DFD3]">
                        {filteredAuditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#F2EEE5]/70">
                            <td className="py-3 px-2 text-[#4B627F] whitespace-nowrap">
                              {formatFaDate((log as any).timestamp || log.createdAt)}
                            </td>
                            <td className="py-3 px-2">
                              <div className="font-bold text-[#26364A]">{log.adminName}</div>
                              <div className="text-[10px] text-[#4B627F]">
                                {ADMIN_ROLE_LABELS[log.adminRole]}
                              </div>
                            </td>
                            <td className="py-3 px-2 font-bold text-[#87672B]">
                              {log.actionLabel}
                            </td>
                            <td className="py-3 px-2 font-semibold text-[#26364A]">
                              {log.targetName}
                            </td>
                            <td className="py-3 px-2 text-[#4B627F]">{log.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminControlCenterPage;
