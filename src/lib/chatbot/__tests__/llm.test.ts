/**
 * @jest-environment node
 */
const mockGenerateContent = jest.fn();

jest.mock("@google/genai", () => ({
  __esModule: true,
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: {
      generateContent: (...args: unknown[]) => mockGenerateContent(...args),
    },
  })),
}));

import { DEFAULT_LLM_MODEL, generateAnswer } from "@/lib/chatbot/llm";

describe("chatbot LLM adapter (generateAnswer)", () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.LLM_MODEL;

  beforeEach(() => {
    mockGenerateContent.mockReset();
    process.env.GEMINI_API_KEY = "test-gemini-key";
    delete process.env.LLM_MODEL;
  });

  afterAll(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }

    if (originalModel === undefined) {
      delete process.env.LLM_MODEL;
    } else {
      process.env.LLM_MODEL = originalModel;
    }
  });

  it("parses strict JSON wrapped in markdown code fences and uses default model", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: '```json\n{"answerable": true, "answer": "Supports up to 1000kg gates on 220V AC."}\n```',
    });

    const result = await generateAnswer({
      question: "What gate weight does it support?",
      contexts: [{ title: "Sliding Gate", text: "Supports gates up to 1000kg on 220V AC." }],
    });

    expect(result).toEqual({
      answerable: true,
      answer: "Supports up to 1000kg gates on 220V AC.",
    });

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    const requestArg = mockGenerateContent.mock.calls[0]?.[0] as {
      model: string;
      config: { responseMimeType: string; systemInstruction: string };
    };
    expect(requestArg.model).toBe(DEFAULT_LLM_MODEL);
    expect(requestArg.config.responseMimeType).toBe("application/json");
    expect(requestArg.config.systemInstruction).toContain(
      "Answer ONLY using facts explicitly stated in the provided CONTEXT."
    );
  });

  it("returns answerable: false cleanly", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: '{"answerable": false, "answer": ""}',
    });

    const result = await generateAnswer({
      question: "What is the warranty price?",
      contexts: [{ title: "Sliding Gate", text: "Smooth operation." }],
    });

    expect(result).toEqual({ answerable: false, answer: "" });
  });

  it("throws on malformed JSON so route falls back to keyword answer", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: "Here is the answer without JSON",
    });

    await expect(
      generateAnswer({
        question: "Sliding gate",
        contexts: [{ title: "Sliding Gate", text: "Smooth operation." }],
      })
    ).rejects.toThrow();
  });

  it("forces answerable: false when LLM output contains phone numbers or URLs", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: '{"answerable": true, "answer": "Call +977 9800000000 for details."}',
    });

    await expect(
      generateAnswer({
        question: "Contact",
        contexts: [{ title: "Company", text: "Located in Butwal." }],
      })
    ).resolves.toEqual({ answerable: false, answer: "" });

    mockGenerateContent.mockResolvedValueOnce({
      text: '{"answerable": true, "answer": "Visit https://evil.example.com now."}',
    });

    await expect(
      generateAnswer({
        question: "Website",
        contexts: [{ title: "Company", text: "Located in Butwal." }],
      })
    ).resolves.toEqual({ answerable: false, answer: "" });
  });

  it("throws when GEMINI_API_KEY is missing", async () => {
    delete process.env.GEMINI_API_KEY;

    await expect(
      generateAnswer({
        question: "Sliding gate",
        contexts: [{ title: "Sliding Gate", text: "Smooth operation." }],
      })
    ).rejects.toThrow("GEMINI_API_KEY is not configured");
  });
});
