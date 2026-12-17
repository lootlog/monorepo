import { useEffect } from "react";
import {
  readSoundSettings,
  useSoundSettings,
  type SoundSettings,
} from "@/lib/settings-persistence/use-sound-settings";
import {
  DEFAULT_SOUND_URLS,
  resolveCategorySoundUrl,
  type ConfigurableSoundCategory,
  type SoundCategory,
} from "@/lib/default-sounds";

import {
  acquireSoundPlayback,
  playSoundRequest,
  preloadSoundUrl,
} from "@/lib/shared-audio-playback";
import { useSettingsStore } from "@/store/settings.store";

let hasAudioInteraction = navigator.userActivation?.hasBeenActive ?? false;

export const useSoundPlayback = () => {
  const { data: soundSettings } = useSoundSettings();
  const masterVolume = useSettingsStore((state) => state.masterVolume);
  const soundsMuted = useSettingsStore((state) => state.soundsMuted);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- holds the shared sound playback while mounted
  useEffect(() => acquireSoundPlayback(), []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- preloads the configured sounds into the audio cache
  useEffect(() => {
    if (!soundSettings || soundsMuted || masterVolume === 0) {
      return;
    }

    const preloadConfiguredSounds = () => {
      const configurableCategories: ConfigurableSoundCategory[] = [
        "notifications",
        "detector",
        "timers",
      ];

      for (const category of configurableCategories) {
        if (soundSettings[`${category}Volume`] === 0) {
          continue;
        }

        const categoryConfig = soundSettings[`${category}Config`];

        for (const key of Object.keys(categoryConfig)) {
          const soundUrl = resolveCategorySoundUrl(
            soundSettings,
            category,
            key,
          );

          if (soundUrl) {
            preloadSoundUrl(soundUrl);
          }
        }
      }

      if (soundSettings.pingsVolume > 0 && DEFAULT_SOUND_URLS.mapPing) {
        preloadSoundUrl(DEFAULT_SOUND_URLS.mapPing);
      }
    };

    if (hasAudioInteraction || navigator.userActivation?.hasBeenActive) {
      hasAudioInteraction = true;
      preloadConfiguredSounds();

      return;
    }

    const handleFirstInteraction = () => {
      hasAudioInteraction = true;
      window.removeEventListener("keydown", handleFirstInteraction);
      window.removeEventListener("pointerdown", handleFirstInteraction);
      preloadConfiguredSounds();
    };

    window.addEventListener("keydown", handleFirstInteraction, { once: true });
    window.addEventListener("pointerdown", handleFirstInteraction, {
      once: true,
      passive: true,
    });

    return () => {
      window.removeEventListener("keydown", handleFirstInteraction);
      window.removeEventListener("pointerdown", handleFirstInteraction);
    };
  }, [masterVolume, soundSettings, soundsMuted]);

  const getLatestSettings = (): SoundSettings | undefined =>
    readSoundSettings() ?? soundSettings;

  const playSounds = (category: SoundCategory, keys: Iterable<string>) => {
    const settings = getLatestSettings();

    if (!settings) {
      return;
    }

    const categoryVolume = settings[`${category}Volume`];

    if (soundsMuted || masterVolume === 0 || categoryVolume === 0) {
      return;
    }

    const resolvedSoundUrls = new Set<string>();

    for (const key of keys) {
      const soundUrl = resolveCategorySoundUrl(settings, category, key);

      if (soundUrl) {
        resolvedSoundUrls.add(soundUrl);
      }
    }

    for (const soundUrl of resolvedSoundUrls) {
      playSoundRequest({
        url: soundUrl,
        volume: categoryVolume * masterVolume,
      });
    }
  };

  const playSound = (category: SoundCategory, key: string) => {
    playSounds(category, [key]);
  };

  const playSoundTest = (
    category: SoundCategory,
    key: string,
    customSoundUrl?: string,
  ) => {
    const settings = getLatestSettings();

    if (!settings) {
      return;
    }

    const categoryVolume = settings[`${category}Volume`];

    const soundUrl =
      customSoundUrl || resolveCategorySoundUrl(settings, category, key);

    if (!soundUrl) {
      return;
    }

    const effectiveVolume =
      soundsMuted || masterVolume === 0 || categoryVolume === 0
        ? 1.0
        : categoryVolume * masterVolume;

    playSoundRequest({
      url: soundUrl,
      volume: effectiveVolume,
    });
  };

  return { playSound, playSounds, playSoundTest };
};
