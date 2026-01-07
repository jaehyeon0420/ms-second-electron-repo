
import { GoogleGenAI } from "@google/genai";

// Get API key from environment (works in both Vite dev and Electron)
const getApiKey = async (): Promise<string> => {
  // Check if we're in Electron environment
  if (typeof window !== 'undefined' && (window as any).electronAPI?.getEnv) {
    try {
      const apiKey = await (window as any).electronAPI.getEnv('GEMINI_API_KEY');
      if (apiKey) return apiKey;
    } catch (error) {
      console.error('Failed to get API key from Electron:', error);
    }
  }
  // Fallback to process.env (injected by Vite during build)
  return process.env.API_KEY || process.env.GEMINI_API_KEY || '';
};

export const getGeminiResponse = async (prompt: string, history: { role: string, parts: { text: string }[] }[]) => {
  const apiKey = await getApiKey();
  if (!apiKey) {
    console.error('GEMINI_API_KEY is not set');
    return "Error: API key is not configured. Please set GEMINI_API_KEY in your environment variables.";
  }
  
  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        ...history,
        { role: 'user', parts: [{ text: prompt }] }
      ],
      config: {
        systemInstruction: "You are 'Deep Nexus', a helpful internal corporate AI assistant. You help employees find information from company documents, generate reports, and assist with workflows. Keep responses professional, concise, and accurate.",
      }
    });

    // Access the .text property directly (not a method).
    return response.text || "I'm sorry, I couldn't generate a response.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Error: Unable to connect to the AI service.";
  }
};