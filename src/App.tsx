import { useCallback, useEffect, useState } from 'react';
import { EvaluationSection } from './components/EvaluationSection';
import { Footer } from './components/Footer';
import { GallerySection } from './components/GallerySection';
import { Header } from './components/Header';
import { HomeOverview } from './components/HomeOverview';
import { ProgramGuide } from './components/ProgramGuide';
import { SorobanAbacus } from './components/SorobanAbacus';
import { SpeedTests } from './components/SpeedTests';
import { TeacherModal } from './components/TeacherModal';
import {
  AppView,
  EVALUATION_STORAGE_KEY,
  EvaluationRecord,
} from './types/evaluation';
import {
  DEFAULT_TEACHER_PROFILE,
  GalleryPhoto,
  STORAGE_KEYS,
  TeacherProfile,
} from './types/ucmas';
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

  const [isModalOpen, setIsModalOpen] = useState(false);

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

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        brandName="سوبر مايند | Super Mind"
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenCustomize={() => setIsModalOpen(true)}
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
