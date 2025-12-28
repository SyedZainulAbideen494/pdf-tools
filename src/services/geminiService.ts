import { GoogleGenAI, Type } from "@google/genai";
import { EmailDraftRequest, EmailDraftResponse } from "../types";

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("API_KEY is not set. AI features will not work.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateEmailDraft = async (request: EmailDraftRequest): Promise<EmailDraftResponse | null> => {
  const ai = getAiClient();
  if (!ai) return null;

  const { fileNames, recipient, tone, context } = request;

  const prompt = `
    I have merged the following PDF files: ${fileNames.join(', ')}.
    Please write a professional email to send these attachments.
    
    Recipient: ${recipient || "To whom it may concern"}
    Tone: ${tone || "Professional and concise"}
    Additional Context: ${context || "None"}

    Return the result as a JSON object with 'subject' and 'body' fields.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            body: { type: Type.STRING },
          },
          required: ["subject", "body"],
        },
      },
    });

    const text = response.text;
    if (!text) return null;

    return JSON.parse(text) as EmailDraftResponse;
  } catch (error) {
    console.error("Error generating email draft:", error);
    throw error;
  }
};
