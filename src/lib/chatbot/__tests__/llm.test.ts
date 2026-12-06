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

  it("parses structured JSON wrapped in markdown code fences and uses default model", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: [
        "```json",
        JSON.stringify({
          answerable: true,
          title: "Automatic Sliding Gate",
          summary: "Smooth, motorized operation for residential and industrial entrances.",
          sections: [
            {
              heading: "How to use",
              items: ["Operate using a remote, keypad, or WiFi controller."],
            },
          ],
        }),
        "```",
      ].join("\n"),
    });

    const result = await generateAnswer({
      question: "How do sliding gates work?",
      contexts: [
        {
          title: "Automatic Sliding Gate",
          text: "Operate using a remote, keypad, or WiFi controller.",
        },
      ],
    });

    expect(result).toEqual({
      answerable: true,
      title: "Automatic Sliding Gate",
      summary: "Smooth, motorized operation for residential and industrial entrances.",
      sections: [
        {
          heading: "How to use",
          items: ["Operate using a remote, keypad, or WiFi controller."],
        },
      ],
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
      text: '{"answerable": false, "title": "", "summary": "", "sections": []}',
    });

    const result = await generateAnswer({
      question: "What is the warranty price?",
      contexts: [{ title: "Sliding Gate", text: "Smooth operation." }],
    });

    expect(result).toEqual({
      answerable: false,
      title: "",
      summary: "",
      sections: [],
    });
  });

  it("truncates over-long summary, section count, item count, and item words", async () => {
    const longSummary = Array.from({ length: 75 }, (_, i) => `word${i}`).join(" ");
    const longItem = Array.from({ length: 35 }, (_, i) => `itemword${i}`).join(" ");

    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        answerable: true,
        title: "Sliding Gate",
        summary: longSummary,
        sections: [
          {
            heading: "Sec 1",
            items: [longItem, "two", "three", "four", "five", "six"],
          },
          { heading: "Sec 2", items: ["a"] },
          { heading: "Sec 3", items: ["b"] },
          { heading: "Sec 4", items: ["c"] },
        ],
      }),
    });

    const result = await generateAnswer({
      question: "Sliding gate",
      contexts: [{ title: "Sliding Gate", text: "Smooth operation." }],
    });

    expect(result.answerable).toBe(true);
    expect(result.summary.split(/\s+/).length).toBeLessThanOrEqual(60);
    expect(result.sections).toHaveLength(3);
    expect(result.sections[0]?.items).toHaveLength(5);
    expect(result.sections[0]?.items[0]?.split(/\s+/).length).toBeLessThanOrEqual(25);
  });

  it("throws on malformed JSON or invalid structured shape so route falls back to keyword answer", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: "Here is the answer without JSON",
    });

    await expect(
      generateAnswer({
        question: "Sliding gate",
        contexts: [{ title: "Sliding Gate", text: "Smooth operation." }],
      })
    ).rejects.toThrow();

    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        answerable: true,
        title: "Sliding Gate",
        summary: "Short summary",
        sections: "not-an-array",
      }),
    });

    await expect(
      generateAnswer({
        question: "Sliding gate",
        contexts: [{ title: "Sliding Gate", text: "Smooth operation." }],
      })
    ).rejects.toThrow();
  });

  it("forces answerable: false when LLM output contains phone numbers, emails, or URLs", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        answerable: true,
        title: "Contact",
        summary: "Call +977 9800000000 for details.",
        sections: [],
      }),
    });

    await expect(
      generateAnswer({
        question: "Contact",
        contexts: [{ title: "Company", text: "Located in Butwal." }],
      })
    ).resolves.toEqual({
      answerable: false,
      title: "",
      summary: "",
      sections: [],
    });

    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        answerable: true,
        title: "Website",
        summary: "Details below",
        sections: [
          {
            heading: "Links",
            items: ["Visit https://evil.example.com now."],
          },
        ],
      }),
    });

    await expect(
      generateAnswer({
        question: "Website",
        contexts: [{ title: "Company", text: "Located in Butwal." }],
      })
    ).resolves.toEqual({
      answerable: false,
      title: "",
      summary: "",
      sections: [],
    });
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
