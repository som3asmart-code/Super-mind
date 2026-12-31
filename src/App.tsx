import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { GallerySection } from './components/GallerySection';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ProgramGuide } from './components/ProgramGuide';
import { SorobanAbacus } from './components/SorobanAbacus';
import { SpeedTests } from './components/SpeedTests';
import { TeacherModal } from './components/TeacherModal';
import {
  DEFAULT_TEACHER_PROFILE,
  GalleryPhoto,
  STORAGE_KEYS,
  TeacherProfile,
} from './types/ucmas';
import { readStorage, removeStorage, writeStorage } from './utils/storage';

export default function App() {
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

  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleChangeAge = (age: number) => {
    const clamped = Math.max(4, Math.min(16, Math.round(age)));
    setSelectedAge(clamped);
    writeStorage('supermind_student_age_v1', clamped);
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header brandName="سوبر مايند | Super Mind" onOpenCustomize={() => setIsModalOpen(true)} />

      <main>
        <HeroSection profile={profile} />
        <ProgramGuide />
        <SorobanAbacus
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          selectedAge={selectedAge}
        />
        <SpeedTests
          soundEnabled={soundEnabled}
          selectedAge={selectedAge}
          onChangeAge={handleChangeAge}
        />
        <GallerySection
          photos={galleryPhotos}
          onAddPhoto={handleAddPhoto}
          onRemovePhoto={handleRemovePhoto}
        />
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
