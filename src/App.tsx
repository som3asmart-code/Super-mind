import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, X } from 'lucide-react';
import { EvaluationSection } from './components/EvaluationSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeOverview } from './components/HomeOverview';
import { LoginWelcomeScreen } from './components/LoginWelcomeScreen';
import { OwnerAuthModal } from './components/OwnerAuthModal';
import { OwnerDashboard } from './components/OwnerDashboard';
import { PasskeyManagerPanel } from './components/PasskeyManagerPanel';
import { ProgramGuide } from './components/ProgramGuide';
import { RewardsView } from './components/RewardsView';
import { SorobanAbacus } from './components/SorobanAbacus';
import { SpeedTests } from './components/SpeedTests';
import { TeacherModal } from './components/TeacherModal';
import { TimedExamRunner } from './components/TimedExamRunner';
import {
  AppView,
  EVALUATION_STORAGE_KEY,
  EvaluationRecord,
} from './types/evaluation';
import {
  AuthSessionUser,
  AuthStatusResponse,
  TimedExamConfig,
} from './types/exams';
import {
  DEFAULT_SITE_CONFIG,
  CertificateRecord,
  DEFAULT_PERMISSIONS,
  ProgramTrack,
  RewardItem,
  SiteConfig,
  VisibilityPermissions,
} from './types/platform';
import {
  STORAGE_KEYS,
  TeacherProfile,
} from './types/ucmas';
import { api, setAuthToken } from './utils/api';
import { readStorage, removeStorage, writeStorage } from './utils/storage';

const DEFAULT_WELCOME_MSG =
  'أهلاً بكم أولياء الأمور وطلابي الأبطال في برنامج Super Mind بإشراف Miss Fatma Eldeep — فكّر أسرع.. احسب أذكى.';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.sound, true)
  );

  const [selectedAge, setSelectedAge] = useState<number>(() => {
    const saved = readStorage<number>('supermind_student_age_v1', 8);
    return saved >= 4 && saved <= 16 ? saved : 8;
  });

  const [evalRecords, setEvalRecords] = useState<EvaluationRecord[]>(() =>
    readStorage<EvaluationRecord[]>(EVALUATION_STORAGE_KEY, [])
  );

  // Server-backed session (token kept strictly in React/JS memory) & platform configs
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);

  const [publicExams, setPublicExams] = useState<TimedExamConfig[]>([]);
  const [requireStudentLogin, setRequireStudentLogin] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState(DEFAULT_WELCOME_MSG);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);

  const [permissions, setPermissions] = useState<VisibilityPermissions>(DEFAULT_PERMISSIONS);
  const [programs, setPrograms] = useState<ProgramTrack[]>([]);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [serverStudentPoints, setServerStudentPoints] = useState(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [ownerAuthOpen, setOwnerAuthOpen] = useState(false);
  const [studentAccountOpen, setStudentAccountOpen] = useState(false);

  // Hidden 5-tap trigger on Miss Fatma's logo for Owner password/fingerprint login
  const logoTapCountRef = useRef(0);
  const logoTapTimerRef = useRef<number | null>(null);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await api.authStatus();
      setAuthStatus(status);
      setRequireStudentLogin(status.requireStudentLogin);
      if (status.welcomeMessage) setWelcomeMessage(status.welcomeMessage);
      if (status.siteConfig) setSiteConfig(status.siteConfig);
    } catch {
      // Keep current state on transient error
    }
  }, []);

  const refreshPublicData = useCallback(async () => {
    try {
      const [examsRes, platformRes] = await Promise.all([
        api.getPublicExams(),
        api.getPlatformData(),
      ]);
      setPublicExams(examsRes.exams);
      setRequireStudentLogin(examsRes.requireStudentLogin);
      setPermissions(platformRes.permissions);
      setPrograms(platformRes.programs);
      setRewards(platformRes.rewards);
      setCertificates(platformRes.certificates);
      setServerStudentPoints(platformRes.studentPoints);
      if (platformRes.welcomeMessage) setWelcomeMessage(platformRes.welcomeMessage);
      if (platformRes.siteConfig) setSiteConfig(platformRes.siteConfig);
    } catch {
      // Keep current state on transient network errors
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
    void refreshPublicData();
  }, [refreshAuthStatus, refreshPublicData, sessionUser]);

  useEffect(() => {
    return () => {
      if (logoTapTimerRef.current !== null) {
        window.clearTimeout(logoTapTimerRef.current);
      }
    };
  }, []);

  const handleLogoTap = useCallback(() => {
    if (sessionUser?.role === 'owner') {
      setActiveView('owner');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    logoTapCountRef.current += 1;
    if (logoTapTimerRef.current !== null) {
      window.clearTimeout(logoTapTimerRef.current);
    }

    if (logoTapCountRef.current >= 5) {
      logoTapCountRef.current = 0;
      logoTapTimerRef.current = null;
      void refreshAuthStatus();
      setOwnerAuthOpen(true);
      return;
    }

    logoTapTimerRef.current = window.setTimeout(() => {
      logoTapCountRef.current = 0;
      logoTapTimerRef.current = null;
    }, 3500);
  }, [sessionUser, refreshAuthStatus]);

  // Redirect back to home if the Owner hides the currently open view
  useEffect(() => {
    if (activeView === 'explain' && !permissions.showExplain) {
      setActiveView('home');
    } else if (
      activeView === 'tests' &&
      !permissions.showTests &&
      !permissions.showFlashAnzan &&
      !permissions.showSoroban
    ) {
      setActiveView('home');
    } else if (activeView === 'evaluate' && !permissions.showEvaluate) {
      setActiveView('home');
    } else if (activeView === 'rewards' && !permissions.showRewards) {
      setActiveView('home');
    }
  }, [activeView, permissions]);

  // Calculate displayed points
  const localPoints = useMemo(
    () => evalRecords.reduce((sum, r) => sum + Math.max(0, r.score) * 10, 0),
    [evalRecords]
  );
  const studentPoints =
    sessionUser?.role === 'student' ? Math.max(serverStudentPoints, localPoints) : localPoints;

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeAge = (age: number) => {
    const clamped = Math.max(4, Math.min(16, Math.round(age)));
    setSelectedAge(clamped);
    writeStorage('supermind_student_age_v1', clamped);
  };

  const handleAddRecord = useCallback(
    (entry: Omit<EvaluationRecord, 'id' | 'createdAt'>) => {
      const record: EvaluationRecord = {
        ...entry,
        id: `eval-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      setEvalRecords((prev) => {
        const next = [record, ...prev].slice(0, 60);
        writeStorage(EVALUATION_STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const handleClearRecords = () => {
    setEvalRecords([]);
    removeStorage(EVALUATION_STORAGE_KEY);
  };

  const teacherProfile: TeacherProfile = useMemo(
    () => ({
      name: siteConfig.teacherName,
      title: siteConfig.teacherTitle,
      city: siteConfig.teacherCity,
      exp: siteConfig.teacherExp,
      students: siteConfig.teacherStudents,
      whatsapp: siteConfig.teacherWhatsapp,
      bio: siteConfig.heroSubtitle,
      avatar: siteConfig.teacherAvatar,
    }),
    [siteConfig]
  );

  useEffect(() => {
    document.title = `${siteConfig.brandName} · ${siteConfig.teacherName}`;
  }, [siteConfig.brandName, siteConfig.teacherName]);

  const handleSaveProfile = async (next: TeacherProfile): Promise<void> => {
    const res = await api.adminUpdateSiteConfig({
      teacherName: next.name,
      teacherTitle: next.title,
      teacherCity: next.city,
      teacherExp: next.exp,
      teacherStudents: next.students,
      teacherWhatsapp: next.whatsapp,
      heroSubtitle: next.bio,
      teacherAvatar: next.avatar,
    });
    setSiteConfig(res.siteConfig);
    void refreshAuthStatus();
    void refreshPublicData();
  };

  const handleResetProfile = async (): Promise<void> => {
    const res = await api.adminUpdateSiteConfig({
      teacherName: DEFAULT_SITE_CONFIG.teacherName,
      teacherTitle: DEFAULT_SITE_CONFIG.teacherTitle,
      teacherCity: DEFAULT_SITE_CONFIG.teacherCity,
      teacherExp: DEFAULT_SITE_CONFIG.teacherExp,
      teacherStudents: DEFAULT_SITE_CONFIG.teacherStudents,
      teacherWhatsapp: DEFAULT_SITE_CONFIG.teacherWhatsapp,
      heroSubtitle: DEFAULT_SITE_CONFIG.heroSubtitle,
      teacherAvatar: DEFAULT_SITE_CONFIG.teacherAvatar,
    });
    setSiteConfig(res.siteConfig);
    void refreshAuthStatus();
    void refreshPublicData();
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      writeStorage(STORAGE_KEYS.sound, next);
      return next;
    });
  };

  const handleLogout = () => {
    setAuthToken(null);
    setSessionUser(null);
    setStudentAccountOpen(false);
    setActiveView('home');
  };

  const handleLoginSuccess = (user: AuthSessionUser) => {
    setSessionUser(user);
    if (user.age) handleChangeAge(user.age);
    if (user.role === 'owner') {
      setActiveView('owner');
    } else {
      setActiveView('home');
    }
  };

  const showLoginGate = !sessionUser;

  return (
    <>
      {showLoginGate ? (
        <LoginWelcomeScreen
          welcomeMessage={welcomeMessage}
          siteConfig={siteConfig}
          onLogoTap={handleLogoTap}
          onLoginSuccess={handleLoginSuccess}
        />
      ) : (
        <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
          <Header
            brandName={siteConfig.brandName}
            logoImage={siteConfig.logoImage}
            showAnnouncement={siteConfig.showAnnouncement}
            announcementText={siteConfig.announcementText}
            announcementTone={siteConfig.announcementTone}
            activeView={activeView}
            permissions={permissions}
            sessionUser={sessionUser}
            onLogoTap={handleLogoTap}
            onOpenLogin={() => setSessionUser(null)}
            onOpenStudentAccount={() => setStudentAccountOpen(true)}
            onNavigate={handleNavigate}
          />

          <main className="flex-1">
            {activeView === 'home' && (
              <HomeOverview
                siteConfig={siteConfig}
                selectedAge={selectedAge}
                totalTestsCompleted={evalRecords.length}
                studentPoints={studentPoints}
                permissions={permissions}
                programs={programs}
                onNavigate={handleNavigate}
              />
            )}

            {activeView === 'explain' && permissions.showExplain && (
              <div className="animate-stage-pop">
                <ProgramGuide onNavigate={handleNavigate} />
              </div>
            )}

            {activeView === 'tests' && (
              <div className="animate-stage-pop">
                {permissions.showTests && (
                  <section className="mx-auto max-w-6xl px-3 pt-8 sm:px-6 sm:pt-12">
                    <div className="mx-auto mb-6 max-w-2xl text-center">
                      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                        {siteConfig.timedExamsHeading}
                      </h1>
                      {siteConfig.timedExamsSubtitle.trim() && (
                        <p className="mt-2 text-sm text-slate-600">
                          {siteConfig.timedExamsSubtitle}
                        </p>
                      )}
                    </div>
                    <TimedExamRunner
                      exams={publicExams}
                      requireStudentLogin={requireStudentLogin}
                      sessionUser={sessionUser}
                      selectedAge={selectedAge}
                      soundEnabled={soundEnabled}
                      onLoginSuccess={handleLoginSuccess}
                      onLogout={handleLogout}
                      onRecordEvaluation={(rec) => {
                        handleAddRecord(rec);
                        void refreshPublicData();
                      }}
                    />
                  </section>
                )}

                {permissions.showFlashAnzan && (
                  <SpeedTests
                    soundEnabled={soundEnabled}
                    selectedAge={selectedAge}
                    onChangeAge={handleChangeAge}
                    onRecordResult={handleAddRecord}
                  />
                )}

                {permissions.showSoroban && (
                  <SorobanAbacus
                    soundEnabled={soundEnabled}
                    onToggleSound={handleToggleSound}
                    selectedAge={selectedAge}
                    onChallengeSolved={(target) =>
                      handleAddRecord({
                        kind: 'soroban',
                        age: selectedAge,
                        score: 1,
                        total: 1,
                        accuracy: 100,
                        detail: `تمثيل الرقم ${target.toLocaleString('en-US')}`,
                      })
                    }
                  />
                )}
              </div>
            )}

            {activeView === 'evaluate' && permissions.showEvaluate && (
              <div className="animate-stage-pop">
                <EvaluationSection
                  profile={teacherProfile}
                  selectedAge={selectedAge}
                  onChangeAge={handleChangeAge}
                  records={evalRecords}
                  soundEnabled={soundEnabled}
                  onAddRecord={handleAddRecord}
                  onClearRecords={handleClearRecords}
                  onNavigate={handleNavigate}
                />
              </div>
            )}

            {activeView === 'rewards' && permissions.showRewards && (
              <div className="animate-stage-pop">
                <RewardsView
                  programs={programs}
                  rewards={rewards}
                  certificates={certificates}
                  studentPoints={studentPoints}
                  sessionUser={sessionUser}
                  teacherName={teacherProfile.name || 'Miss Fatma Eldeep'}
                />
              </div>
            )}

            {activeView === 'owner' && (
              <div className="animate-stage-pop">
                <OwnerDashboard
                  sessionUser={sessionUser}
                  externalSiteConfig={siteConfig}
                  onSessionChange={(next) => {
                    setSessionUser(next);
                    if (!next) {
                      setActiveView('home');
                    }
                  }}
                  onPublicDataChanged={() => {
                    void refreshAuthStatus();
                    void refreshPublicData();
                  }}
                  onOpenTeacherModal={() => setIsModalOpen(true)}
                />
              </div>
            )}
          </main>

          <Footer
            academyName={`${siteConfig.brandName} · ${siteConfig.teacherName}`}
            footerText={siteConfig.footerText}
          />

          <TeacherModal
            isOpen={isModalOpen}
            profile={teacherProfile}
            onClose={() => setIsModalOpen(false)}
            onSave={handleSaveProfile}
            onReset={handleResetProfile}
          />
        </div>
      )}

      {/* Hidden Owner Login Modal triggered by tapping Miss Fatma's logo 5 times */}
      <OwnerAuthModal
        isOpen={ownerAuthOpen}
        authStatus={authStatus}
        onClose={() => setOwnerAuthOpen(false)}
        onSuccess={handleLoginSuccess}
        onStatusRefresh={() => void refreshAuthStatus()}
      />

      {/* Student Account & Fingerprint Modal */}
      {studentAccountOpen && sessionUser?.role === 'student' && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setStudentAccountOpen(false);
          }}
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  حسابي: {sessionUser.displayName}
                </h2>
                <p className="font-mono text-xs text-slate-500" dir="ltr">
                  @{sessionUser.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStudentAccountOpen(false)}
                aria-label="إغلاق"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <PasskeyManagerPanel
              title="بصمة الدخول السريع"
              subtitle="فعّل بصمة جهازك لتسجيل الدخول لاحقاً بدون كتابة كلمة المرور."
            />

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              تسجيل الخروج
            </button>
          </div>
        </div>
      )}
    </>
  );
}
