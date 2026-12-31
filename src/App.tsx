import { useCallback, useEffect, useMemo, useState } from 'react';
import { CurriculumView } from './components/CurriculumView';
import { EvaluationSection } from './components/EvaluationSection';
import { Footer } from './components/Footer';
import { GallerySection } from './components/GallerySection';
import { Header } from './components/Header';
import { HomeOverview } from './components/HomeOverview';
import { OwnerDashboard } from './components/OwnerDashboard';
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
import { AuthSessionUser, TimedExamConfig } from './types/exams';
import {
  CertificateRecord,
  DEFAULT_PERMISSIONS,
  ProgramTrack,
  RewardItem,
  VisibilityPermissions,
} from './types/platform';
import {
  DEFAULT_TEACHER_PROFILE,
  GalleryPhoto,
  STORAGE_KEYS,
  TeacherProfile,
} from './types/ucmas';
import { api, setAuthToken } from './utils/api';
import { readStorage, removeStorage, writeStorage } from './utils/storage';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');

  const [profile, setProfile] = useState<TeacherProfile>(() => ({
    ...DEFAULT_TEACHER_PROFILE,
    ...readStorage<Partial<TeacherProfile>>(STORAGE_KEYS.profile, {}),
  }));

  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>(() =>
    readStorage<GalleryPhoto[]>(STORAGE_KEYS.gallery, [])
  );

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
  const [publicExams, setPublicExams] = useState<TimedExamConfig[]>([]);
  const [requireStudentLogin, setRequireStudentLogin] = useState(false);

  const [permissions, setPermissions] = useState<VisibilityPermissions>(DEFAULT_PERMISSIONS);
  const [programs, setPrograms] = useState<ProgramTrack[]>([]);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [serverStudentPoints, setServerStudentPoints] = useState(0);

  const [isModalOpen, setIsModalOpen] = useState(false);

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
    } catch {
      // Keep current state on transient network errors
    }
  }, []);

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData, sessionUser]);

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

  // Calculate displayed points (server points for signed-in students, local history sum for guests)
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

  useEffect(() => {
    document.title = 'Super Mind by Fatma Eldeep | منهج MINDORA';
  }, [profile.name]);

  const handleSaveProfile = (next: TeacherProfile): boolean => {
    const saved = writeStorage(STORAGE_KEYS.profile, next);
    if (saved) {
      setProfile(next);
    }
    return saved;
  };

  const handleResetProfile = () => {
    removeStorage(STORAGE_KEYS.profile);
    setProfile(DEFAULT_TEACHER_PROFILE);
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      writeStorage(STORAGE_KEYS.sound, next);
      return next;
    });
  };

  const handleAddPhoto = (photo: GalleryPhoto): boolean => {
    const next = [photo, ...galleryPhotos];
    const saved = writeStorage(STORAGE_KEYS.gallery, next);
    if (saved) {
      setGalleryPhotos(next);
    }
    return saved;
  };

  const handleRemovePhoto = (id: string) => {
    const next = galleryPhotos.filter((p) => p.id !== id);
    setGalleryPhotos(next);
    writeStorage(STORAGE_KEYS.gallery, next);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setSessionUser(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        brandName="Super Mind"
        activeView={activeView}
        permissions={permissions}
        onNavigate={handleNavigate}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <>
            <HomeOverview
              profile={profile}
              selectedAge={selectedAge}
              totalTestsCompleted={evalRecords.length}
              studentPoints={studentPoints}
              permissions={permissions}
              programs={programs}
              onNavigate={handleNavigate}
            />
            {permissions.showGallery && (
              <GallerySection
                photos={galleryPhotos}
                onAddPhoto={handleAddPhoto}
                onRemovePhoto={handleRemovePhoto}
              />
            )}
          </>
        )}

        {activeView === 'explain' && permissions.showExplain && (
          <div className="animate-stage-pop">
            <CurriculumView
              selectedAge={selectedAge}
              soundEnabled={soundEnabled}
              onRecordEvaluation={handleAddRecord}
              onNavigate={handleNavigate}
            />
            <ProgramGuide onNavigate={handleNavigate} />
          </div>
        )}

        {activeView === 'tests' && (
          <div className="animate-stage-pop">
            {permissions.showTests && (
              <section className="mx-auto max-w-6xl px-3 pt-8 sm:px-6 sm:pt-12">
                <div className="mx-auto mb-6 max-w-2xl text-center">
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    الاختبارات المحددة بوقت
                  </h1>
                </div>
                <TimedExamRunner
                  exams={publicExams}
                  requireStudentLogin={requireStudentLogin}
                  sessionUser={sessionUser}
                  selectedAge={selectedAge}
                  soundEnabled={soundEnabled}
                  onLoginSuccess={(user) => {
                    setSessionUser(user);
                    if (user.age) handleChangeAge(user.age);
                  }}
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
              profile={profile}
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
              teacherName="Fatma Eldeep"
            />
          </div>
        )}

        {activeView === 'owner' && (
          <div className="animate-stage-pop">
            <OwnerDashboard
              sessionUser={sessionUser}
              onSessionChange={setSessionUser}
              onPublicDataChanged={() => void refreshPublicData()}
              onOpenTeacherModal={() => setIsModalOpen(true)}
            />
          </div>
        )}
      </main>

      <Footer academyName="Super Mind by Fatma Eldeep · منهج MINDORA" />

      <TeacherModal
        isOpen={isModalOpen}
        profile={profile}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveProfile}
        onReset={handleResetProfile}
      />
    </div>
  );
}
