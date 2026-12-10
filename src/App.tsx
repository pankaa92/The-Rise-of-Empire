import { useCallback, useEffect, useState } from 'react';
import { EarningsModal } from './components/EarningsModal';
import { Garage3D } from './components/Garage3D';
import { MainMenu3D } from './components/MainMenu3D';
import { OpenWorldGame } from './components/OpenWorldGame';
import { SettingsModal3D } from './components/SettingsModal3D';
import { StoryCampaignModal } from './components/StoryCampaignModal';
import { StoryResultsModal } from './components/StoryResultsModal';
import { STORY_CHAPTERS } from './data/storyData';
import {
  applyStoryReward,
  loadProfile,
  resetProfile,
  saveProfile,
} from './services/progression';
import { cityAudio } from './three/audioEngine';
import {
  DeliveryResult,
  PlayerProfile,
  ScreenMode,
  StoryChapterSpec,
  StoryResult,
} from './types/game';

function pickInitialStoryChapter(profile: PlayerProfile): StoryChapterSpec {
  const completed = profile.storyProgress.completedChapters;
  return (
    STORY_CHAPTERS.find((ch) => !completed.includes(ch.id)) ?? STORY_CHAPTERS[0]
  );
}

const NOOP_DELIVERY_FINISH = (_result: DeliveryResult) => {
  // Delivery shifts removed; story progression handles all payouts.
};

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [activeStoryChapter, setActiveStoryChapter] =
    useState<StoryChapterSpec | null>(() =>
      pickInitialStoryChapter(loadProfile())
    );
  const [screen, setScreen] = useState<ScreenMode>('STORY');
  const [launchSeq, setLaunchSeq] = useState(0);
  const [storyResult, setStoryResult] = useState<StoryResult | null>(null);

  // Modal overlays available from Main Menu
  const [showEarnings, setShowEarnings] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showStoryCampaign, setShowStoryCampaign] = useState(false);

  useEffect(() => {
    cityAudio.setEnabled(profile.soundEnabled);
    saveProfile(profile);
  }, [profile]);

  const launchStoryChapter = useCallback((chapter: StoryChapterSpec) => {
    cityAudio.playUiClick();
    setActiveStoryChapter(chapter);
    setStoryResult(null);
    setShowStoryCampaign(false);
    setLaunchSeq((s) => s + 1);
    setScreen('STORY');
  }, []);

  const handleContinueStory = useCallback(() => {
    const nextChapter = pickInitialStoryChapter(profile);
    launchStoryChapter(nextChapter);
  }, [launchStoryChapter, profile]);

  const handleStartFreeRide = useCallback(() => {
    cityAudio.playUiClick();
    setActiveStoryChapter(null);
    setStoryResult(null);
    setLaunchSeq((s) => s + 1);
    setScreen('FREE_RIDE');
  }, []);

  const handleFinishStory = useCallback(
    (result: StoryResult) => {
      if (activeStoryChapter) {
        setProfile((prev) =>
          applyStoryReward(prev, result, activeStoryChapter)
        );
      }
      setStoryResult(result);
    },
    [activeStoryChapter]
  );

  const handleSpendFuelCoins = useCallback(
    (amount: number): boolean => {
      if (profile.coins < amount) {
        return false;
      }
      setProfile((prev) =>
        prev.coins >= amount ? { ...prev, coins: prev.coins - amount } : prev
      );
      return true;
    },
    [profile.coins]
  );

  return (
    <>
      {screen === 'MENU' && (
        <MainMenu3D
          profile={profile}
          onContinueStory={handleContinueStory}
          onOpenChapters={() => {
            cityAudio.playUiClick();
            setShowStoryCampaign(true);
          }}
          onFreeRide={handleStartFreeRide}
          onOpenGarage={() => {
            cityAudio.playUiClick();
            setScreen('GARAGE');
          }}
          onOpenEarnings={() => {
            cityAudio.playUiClick();
            setShowEarnings(true);
          }}
          onOpenSettings={() => {
            cityAudio.playUiClick();
            setShowSettings(true);
          }}
        />
      )}

      {screen === 'GARAGE' && (
        <Garage3D
          profile={profile}
          onUpdateProfile={setProfile}
          onBack={() => {
            cityAudio.playUiClick();
            setScreen('MENU');
          }}
        />
      )}

      {(screen === 'FREE_RIDE' || screen === 'STORY') && (
        <OpenWorldGame
          key={
            screen === 'STORY'
              ? `story-${activeStoryChapter?.id ?? 'none'}-${launchSeq}`
              : `free-${launchSeq}`
          }
          profile={profile}
          mission={null}
          storyChapter={screen === 'STORY' ? activeStoryChapter : null}
          onFinishMission={NOOP_DELIVERY_FINISH}
          onFinishStory={handleFinishStory}
          onExitToMenu={() => {
            cityAudio.playUiClick();
            setStoryResult(null);
            setActiveStoryChapter(null);
            setScreen('MENU');
          }}
          onSpendFuelCoins={handleSpendFuelCoins}
          onUpdateProfile={setProfile}
        />
      )}

      {showEarnings && (
        <EarningsModal
          profile={profile}
          onClose={() => setShowEarnings(false)}
        />
      )}

      {showSettings && (
        <SettingsModal3D
          profile={profile}
          onUpdateProfile={setProfile}
          onResetProfile={() => {
            const fresh = resetProfile();
            setProfile(fresh);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showStoryCampaign && (
        <StoryCampaignModal
          profile={profile}
          onLaunchChapter={launchStoryChapter}
          onClose={() => setShowStoryCampaign(false)}
        />
      )}

      {storyResult &&
        activeStoryChapter &&
        (() => {
          const idx = STORY_CHAPTERS.findIndex(
            (c) => c.id === activeStoryChapter.id
          );
          const hasNextChapter = idx >= 0 && idx < STORY_CHAPTERS.length - 1;
          return (
            <StoryResultsModal
              result={storyResult}
              hasNextChapter={hasNextChapter}
              onNextChapter={() => {
                if (hasNextChapter) {
                  launchStoryChapter(STORY_CHAPTERS[idx + 1]);
                }
              }}
              onReplay={() => launchStoryChapter(activeStoryChapter)}
              onReturnToMenu={() => {
                cityAudio.playUiClick();
                setStoryResult(null);
                setActiveStoryChapter(null);
                setScreen('MENU');
              }}
            />
          );
        })()}
    </>
  );
}
