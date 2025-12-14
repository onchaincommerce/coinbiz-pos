// Sound utility for POS system
// Uses Web Audio API for cross-platform compatibility (iOS/Android PWA + Desktop)

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

// Simple cash register click sound - short percussive click
export function playClick() {
  try {
    const ctx = getAudioContext();
    
    // Resume context if suspended (iOS requirement)
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    // Short click sound
    oscillator.frequency.setValueAtTime(800, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.05);
    
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);
    
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.05);
  } catch (e) {
    console.warn('Sound playback failed:', e);
  }
}

// Ka-ching! Payment success sound - two-tone bell
export function playKaching() {
  try {
    const ctx = getAudioContext();
    
    // Resume context if suspended (iOS requirement)
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    
    // First bell tone (higher)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    osc1.frequency.setValueAtTime(1200, ctx.currentTime);
    osc1.type = 'sine';
    gain1.gain.setValueAtTime(0.4, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.3);
    
    // Second bell tone (lower) - delayed slightly
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    
    osc2.frequency.setValueAtTime(900, ctx.currentTime + 0.1);
    osc2.type = 'sine';
    gain2.gain.setValueAtTime(0, ctx.currentTime);
    gain2.gain.setValueAtTime(0.5, ctx.currentTime + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    
    osc2.start(ctx.currentTime + 0.1);
    osc2.stop(ctx.currentTime + 0.5);
    
    // Third tone for the "ching" - metallic shimmer
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    
    osc3.frequency.setValueAtTime(1500, ctx.currentTime + 0.15);
    osc3.type = 'triangle';
    gain3.gain.setValueAtTime(0, ctx.currentTime);
    gain3.gain.setValueAtTime(0.3, ctx.currentTime + 0.15);
    gain3.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
    
    osc3.start(ctx.currentTime + 0.15);
    osc3.stop(ctx.currentTime + 0.6);
    
  } catch (e) {
    console.warn('Sound playback failed:', e);
  }
}

// Initialize audio context on first user interaction (required for iOS)
export function initAudio() {
  try {
    getAudioContext();
  } catch (e) {
    console.warn('Audio init failed:', e);
  }
}



