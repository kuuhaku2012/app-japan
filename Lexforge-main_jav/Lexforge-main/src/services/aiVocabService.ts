// src/services/aiVocabService.ts
import { db } from './database';

export interface AIVocabWord {
  english: string;
  vietnamese: string;
  pronunciation: string;
  partOfSpeech: string;
  example: string;
  exampleVi: string;
}

export const CATEGORIES = [
  { id: 'jlpt5', label: 'JLPT N5 (Sơ cấp)', icon: '🏮', color: '#10b981' },
  { id: 'jlpt4', label: 'JLPT N4 (Sơ cấp)', icon: '🍣', color: '#3b82f6' },
  { id: 'jlpt3', label: 'JLPT N3 (Trung cấp)', icon: '🌸', color: '#6366f1' },
  { id: 'jlpt2', label: 'JLPT N2 (Thượng trung cấp)', icon: '🏯', color: '#ec4899' },
  { id: 'jlpt1', label: 'JLPT N1 (Cao cấp)', icon: '👑', color: '#f59e0b' },
  { id: 'communication', label: 'Giao tiếp đời sống', icon: '💬', color: '#8b5cf6' },
];

export const DEFAULT_TOPICS: Record<string, string[]> = {
  jlpt5: [
    'Chào hỏi & Giới thiệu',
    'Gia đình & Nhà cửa',
    'Đồ ăn & Thức uống',
    'Sinh hoạt hàng ngày',
    'Thời tiết & Thời gian',
    'Trường học & Học tập',
    'Vị trí & Chỉ hướng',
    'Màu sắc & Cơ thể',
  ],
  jlpt4: [
    'Du lịch & Khách sạn',
    'Sở thích & Giải trí',
    'Mua sắm & Giá cả',
    'Sức khỏe & Bệnh viện',
    'Phương tiện giao thông',
    'Lễ hội & Thời tiết',
    'Động vật & Thiên nhiên',
    'Công việc bán thời gian',
  ],
  jlpt3: [
    'Đời sống đô thị',
    'Công việc văn phòng',
    'Môi trường & Thiên nhiên',
    'Truyền thông & Tin tức',
    'Mối quan hệ xã hội',
    'Cảm xúc & Tính cách',
    'Sự kiện & Hoạt động',
    'Mua sắm trực tuyến',
  ],
  jlpt2: [
    'Xã hội & Kinh tế',
    'Công nghệ & Khoa học',
    'Chính trị & Pháp luật',
    'Giáo dục & Tuyển dụng',
    'Y học & Đời sống',
    'Văn hóa & Nghệ thuật',
    'Kinh doanh & Đàm phán',
    'Tin tức thời sự',
  ],
  jlpt1: [
    'Triết học & Tư tưởng',
    'Kinh tế vĩ mô',
    'Vấn đề toàn cầu',
    'Văn học & Ngôn ngữ học',
    'Nghiên cứu khoa học',
    'Lịch sử & Di sản',
    'Luật pháp quốc tế',
    'Công nghệ tương lai',
  ],
  communication: [
    'Giao tiếp công sở',
    'Thảo luận ý kiến',
    'Giải quyết sự cố',
    'Hẹn hò & Tiệc tùng',
    'Đàm phán & Thương lượng',
    'Chia buồn & Chúc mừng',
    'Điện thoại & Email',
    'Kết bạn & Gặp gỡ',
  ],
};

export const aiVocabService = {
  /**
   * Sinh danh sách 10 từ vựng từ Groq API
   */
  generateWords: async (category: string, topic: string): Promise<AIVocabWord[]> => {
    // 1. Lấy API Key từ Database
    const keyRes = await db.getSetting('groq_api_key');
    const apiKey = keyRes.success && keyRes.data?.[0]?.SettingValue;
    
    if (!apiKey || apiKey.trim() === '') {
      throw new Error('NO_KEY');
    }

    const catLabel = CATEGORIES.find(c => c.id === category)?.label || category;
    
    const systemPrompt = `You are an expert Japanese vocabulary builder and curriculum developer.
Generate exactly 10 Japanese words or common phrases suitable for:
Category: ${catLabel}
Topic: ${topic}

You MUST return a JSON object with a single key "words" containing an array of 10 objects.
Each word object must have exactly these keys:
- english: (string) the Japanese word or phrase in Kanji/Hiragana/Katakana (e.g., "食べる", "学生")
- vietnamese: (string) Vietnamese meaning
- pronunciation: (string) Reading of the word in Hiragana/Katakana and Romaji (e.g. "たべる [taberu]", "がくせい [gakusei]")
- partOfSpeech: (string) Japanese part of speech (e.g., danh từ, động từ nhóm 1, tính từ đuôi i, cụm từ)
- example: (string) a clear, short example sentence in Japanese using this word/phrase
- exampleVi: (string) natural Vietnamese translation of the Japanese example sentence

Keep the response strictly as valid JSON, with NO markdown block formatting (\`\`\`json), NO introduction, and NO trailing explanation.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Generate 10 words for ${catLabel} - Topic: ${topic}` },
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Groq Vocab Gen Error:', response.status, errText);
      throw new Error(`HTTP_${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('EMPTY_RESPONSE');
    }

    try {
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed.words) && parsed.words.length > 0) {
        return parsed.words as AIVocabWord[];
      }
      throw new Error('INVALID_JSON_STRUCTURE');
    } catch (e) {
      console.error('Failed to parse vocab response JSON:', content);
      throw new Error('JSON_PARSE_ERROR');
    }
  },

  /**
   * Lưu nhóm từ vựng và 10 từ vào SQLite
   */
  saveGeneratedWordsToDb: async (
    category: string,
    topic: string,
    words: AIVocabWord[]
  ): Promise<{ success: boolean; groupId?: number; error?: string }> => {
    try {
      const catObj = CATEGORIES.find(c => c.id === category) || CATEGORIES[0];
      const groupName = `[AI] ${category.toUpperCase()} - ${topic}`;
      const description = `Sinh tự động bằng AI ngày ${new Date().toLocaleDateString('vi-VN')}`;
      
      // Tạo nhóm từ mới
      const groupRes = await db.createGroup(
        groupName,
        description,
        catObj.color,
        catObj.icon
      );

      if (!groupRes.success || !groupRes.data || groupRes.data.length === 0) {
        return { success: false, error: 'Không thể tạo nhóm từ vựng mới.' };
      }

      const newGroupId = groupRes.data[0].Id;

      // Thêm 10 từ vào nhóm mới tạo
      for (const w of words) {
        await db.createWord({
          groupId: newGroupId,
          english: w.english,
          vietnamese: w.vietnamese,
          pronunciation: w.pronunciation,
          partOfSpeech: w.partOfSpeech,
          example: w.example,
          exampleVi: w.exampleVi,
        });
      }

      return { success: true, groupId: newGroupId };
    } catch (err: any) {
      console.error('Lỗi khi lưu từ vào DB:', err);
      return { success: false, error: err.message || 'Lỗi không xác định.' };
    }
  },

  /**
   * Tra cứu nghĩa của một từ tiếng Nhật bằng AI (Groq API).
   * Trả về nghĩa tiếng Việt phổ biến, phát âm Hiragana/Romaji, từ loại, ví dụ.
   */
  lookupWord: async (japanese: string): Promise<{
    vietnamese: string;
    pronunciation: string;
    partOfSpeech: string;
    example: string;
    exampleVi: string;
  }> => {
    const keyRes = await db.getSetting('groq_api_key');
    const apiKey = keyRes.success && keyRes.data?.[0]?.SettingValue;

    if (!apiKey || apiKey.trim() === '') {
      throw new Error('NO_KEY');
    }

    const systemPrompt = `You are an expert Japanese-Vietnamese dictionary.
Given a Japanese word or phrase, provide:
- vietnamese: 1–2 most common Vietnamese meanings, separated by comma
- pronunciation: Reading in Hiragana/Katakana and Romaji (e.g. "たべる [taberu]")
- partOfSpeech: the part of speech in Japanese (e.g. danh từ, động từ nhóm 1, tính từ đuôi i, cụm từ)
- example: a clear, short example sentence in Japanese using this word
- exampleVi: natural Vietnamese translation of the Japanese example sentence

Return ONLY a valid JSON object with exactly these 5 keys. No markdown, no introduction, no extra text.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Look up: ${japanese}` },
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Groq Lookup Error:', response.status, errText);
      throw new Error(`HTTP_${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('EMPTY_RESPONSE');
    }

    try {
      const parsed = JSON.parse(content);
      return {
        vietnamese: parsed.vietnamese || '',
        pronunciation: parsed.pronunciation || '',
        partOfSpeech: parsed.partOfSpeech || '',
        example: parsed.example || '',
        exampleVi: parsed.exampleVi || '',
      };
    } catch (e) {
      console.error('Failed to parse lookup response JSON:', content);
      throw new Error('JSON_PARSE_ERROR');
    }
  },
};
