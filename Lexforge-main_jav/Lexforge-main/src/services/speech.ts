// src/services/speech.ts

export const speechService = {
  speak: async (text: string, lang: 'ja-JP' | 'vi-VN' = 'ja-JP', rate = 0.9): Promise<void> => {
    // Dừng câu đang đọc dở trước đó
    speechService.stop();

    if (!('speechSynthesis' in window)) {
      console.warn("Trình duyệt không hỗ trợ Web Speech API");
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate; // Tốc độ đọc (0.9 nghe rất tự nhiên)

    // Tìm và ép trình duyệt sử dụng giọng chuẩn, tự nhiên nhất của Google
    const voices = window.speechSynthesis.getVoices();
    
    if (lang === 'ja-JP') {
      // Ưu tiên giọng Google Japanese hoặc giọng ja-JP bất kỳ
      const jaVoice = voices.find(v => v.name.includes('Google') && v.lang.startsWith('ja') || v.lang.startsWith('ja'));
      if (jaVoice) {
        utterance.voice = jaVoice;
      }
    } else {
      // Nếu là tiếng Việt thì bốc giọng Google tiếng Việt
      const viVoice = voices.find(v => v.lang.startsWith('vi'));
      if (viVoice) utterance.voice = viVoice;
    }

    // Phát âm thanh
    window.speechSynthesis.speak(utterance);
  },

  stop: (): void => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  },

  isSupported: (): boolean => true,
};

// Kích hoạt load giọng nói ngầm của trình duyệt
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }
}