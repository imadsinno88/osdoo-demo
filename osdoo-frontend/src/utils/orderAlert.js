export function createAudioInstance() {
  const audio = new Audio("/alert.mp3");
  audio.volume = 1.0;
  return audio;
}

export function registerAudioInstance(audio, activeAudioInstancesRef) {
  activeAudioInstancesRef.current.push(audio);

  const cleanup = () => {
    activeAudioInstancesRef.current = activeAudioInstancesRef.current.filter(
      (item) => item !== audio
    );
  };

  audio.addEventListener("ended", cleanup, { once: true });
  audio.addEventListener("pause", cleanup, { once: true });
}

export function stopAllPlayingAudio(activeAudioInstancesRef) {
  activeAudioInstancesRef.current.forEach((audio) => {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch (e) {
      console.error("Audio stop failed:", e);
    }
  });

  activeAudioInstancesRef.current = [];
}

export function clearSecondBeepTimeouts(secondBeepTimeoutsRef) {
  secondBeepTimeoutsRef.current.forEach((timeoutId) => clearTimeout(timeoutId));
  secondBeepTimeoutsRef.current = [];
}

export function stopRepeatingAlarm({
  repeatAlarmIntervalRef,
  activeAlertOrderIdsRef,
  secondBeepTimeoutsRef,
  activeAudioInstancesRef,
}) {
  if (repeatAlarmIntervalRef.current) {
    clearInterval(repeatAlarmIntervalRef.current);
    repeatAlarmIntervalRef.current = null;
  }

  activeAlertOrderIdsRef.current.clear();
  clearSecondBeepTimeouts(secondBeepTimeoutsRef);
  stopAllPlayingAudio(activeAudioInstancesRef);
}

export async function playAlarmTwice({
  activeAudioInstancesRef,
  secondBeepTimeoutsRef,
}) {
  const first = createAudioInstance();
  registerAudioInstance(first, activeAudioInstancesRef);

  await first.play();

  const timeoutId = setTimeout(() => {
    const second = createAudioInstance();
    registerAudioInstance(second, activeAudioInstancesRef);

    second.play().catch((err) => {
      console.error("Second alarm play failed:", err);
    });
  }, 900);

  secondBeepTimeoutsRef.current.push(timeoutId);
}

export async function startRepeatingAlarmForOrders({
  orderIds,
  soundEnabledRef,
  activeAlertOrderIdsRef,
  repeatAlarmIntervalRef,
  activeAudioInstancesRef,
  secondBeepTimeoutsRef,
}) {
  if (!soundEnabledRef.current) return;
  if (!orderIds || orderIds.length === 0) return;

  orderIds.forEach((id) => activeAlertOrderIdsRef.current.add(id));

  if (repeatAlarmIntervalRef.current) return;

  await playAlarmTwice({
    activeAudioInstancesRef,
    secondBeepTimeoutsRef,
  }).catch((err) => {
    console.error("Initial repeating alarm failed:", err);
  });

  repeatAlarmIntervalRef.current = setInterval(() => {
    if (activeAlertOrderIdsRef.current.size === 0) {
      stopRepeatingAlarm({
        repeatAlarmIntervalRef,
        activeAlertOrderIdsRef,
        secondBeepTimeoutsRef,
        activeAudioInstancesRef,
      });
      return;
    }

    playAlarmTwice({
      activeAudioInstancesRef,
      secondBeepTimeoutsRef,
    }).catch((err) => {
      console.error("Repeating alarm failed:", err);
    });
  }, 5000);
}