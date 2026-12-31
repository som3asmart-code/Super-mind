import { useCallback, useEffect, useState } from 'react';
import { EvaluationSection } from './components/EvaluationSection';
import { Footer } from './components/Footer';
import { GallerySection } from './components/GallerySection';
import { Header } from './components/Header';
import { HomeOverview } from './components/HomeOverview';
import { OwnerDashboard } from './components/OwnerDashboard';
import { ProgramGuide } from './components/ProgramGuide';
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

  // Server-backed session (token kept strictly in React/JS memory) & exam configs
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(null);
  const [publicExams, setPublicExams] = useState<TimedExamConfig[]>([]);
  const [requireStudentLogin, setRequireStudentLogin] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const refreshPublicExams = useCallback(async () => {
    try {
      const res = await api.getPublicExams();
      setPublicExams(res.exams);
      setRequireStudentLogin(res.requireStudentLogin);
    } catch {
      // Keep current list on transient error
    }
  }, []);

  useEffect(() => {
    void refreshPublicExams();
  }, [refreshPublicExams]);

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
    document.title = `سوبر مايند | Super Mind — ${profile.name}`;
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
        brandName="سوبر مايند | Super Mind"
        activeView={activeView}
        onNavigate={handleNavigate}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <>
            <HomeOverview
              profile={profile}
              selectedAge={selectedAge}
              totalTestsCompleted={evalRecords.length}
              onNavigate={handleNavigate}
            />
            <GallerySection
              photos={galleryPhotos}
              onAddPhoto={handleAddPhoto}
              onRemovePhoto={handleRemovePhoto}
            />
          </>
        )}

        {activeView === 'explain' && (
          <div className="animate-stage-pop">
            <ProgramGuide onNavigate={handleNavigate} />
          </div>
        )}

        {activeView === 'tests' && (
          <div className="animate-stage-pop">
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
                onRecordEvaluation={handleAddRecord}
              />
            </section>

            <SpeedTests
              soundEnabled={soundEnabled}
              selectedAge={selectedAge}
              onChangeAge={handleChangeAge}
              onRecordResult={handleAddRecord}
            />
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
          </div>
        )}

        {activeView === 'evaluate' && (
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

        {activeView === 'owner' && (
          <div className="animate-stage-pop">
            <OwnerDashboard
              sessionUser={sessionUser}
              onSessionChange={setSessionUser}
              onPublicDataChanged={() => void refreshPublicExams()}
              onOpenTeacherModal={() => setIsModalOpen(true)}
            />
          </div>
        )}
      </main>

      <Footer academyName={`سوبر مايند | Super Mind · ${profile.name}`} />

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
