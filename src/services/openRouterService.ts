

export interface AIFieldMapping {
  unifiedFields: { id: string; label: string; type: string }[];
  mapping: Record<string, Record<string, string>>;
}

export const RECOMMENDED_MODELS = [
  // Premium Tier - Best for PDF Processing
  { id: "openai/gpt-4o", name: "GPT-4o", provider: "OpenAI", description: "Best overall - Superior reasoning for complex forms", tier: "premium", isBest: true, supportsVision: true },
  { id: "anthropic/claude-3.5-sonnet", name: "Claude 3.5 Sonnet", provider: "Anthropic", description: "Excellent document understanding and field mapping", tier: "premium", isBest: false, supportsVision: true },
  { id: "google/gemini-pro-1.5", name: "Gemini 1.5 Pro", provider: "Google", description: "Massive context - handles many large documents", tier: "premium", isBest: false, supportsVision: true },
  { id: "openai/gpt-4-turbo", name: "GPT-4 Turbo", provider: "OpenAI", description: "Fast and accurate for structured data extraction", tier: "premium", isBest: false, supportsVision: true },

  // Mid Tier - Good Balance
  { id: "google/gemini-flash-1.5", name: "Gemini 1.5 Flash", provider: "Google", description: "Fast and affordable - great for simple forms", tier: "mid", isBest: false, supportsVision: true },
  { id: "anthropic/claude-3-haiku", name: "Claude 3 Haiku", provider: "Anthropic", description: "Quick processing with solid accuracy", tier: "mid", isBest: false, supportsVision: true },
  { id: "meta-llama/llama-3.1-70b-instruct", name: "Llama 3.1 70B", provider: "Meta", description: "Strong open-source option for form analysis", tier: "mid", isBest: false, supportsVision: false },

  // Free Tier - Budget Friendly
  { id: "meta-llama/llama-3.2-3b-instruct:free", name: "Llama 3.2 3B (Free)", provider: "Meta", description: "Free - Good for basic forms with simple fields", tier: "free", isBest: false, supportsVision: false },
  { id: "google/gemini-flash-1.5-8b", name: "Gemini Flash 1.5 8B", provider: "Google", description: "Very fast and cost-effective for basic tasks", tier: "free", isBest: false, supportsVision: true },
  { id: "qwen/qwen-2-7b-instruct:free", name: "Qwen 2 7B (Free)", provider: "Alibaba", description: "Free - Decent for structured data extraction", tier: "free", isBest: false, supportsVision: false },
  { id: "microsoft/phi-3-medium-128k-instruct:free", name: "Phi-3 Medium (Free)", provider: "Microsoft", description: "Free - Compact model for simple form filling", tier: "free", isBest: false, supportsVision: false },
];

export const analyzeFieldsWithAI = async (
  filesData: { name: string; fields: { name: string; type: string }[]; textContent?: string }[],
  apiKey: string,
  model: string = "openai/gpt-4o"
): Promise<AIFieldMapping> => {
  const prompt = `
    You are an AI assistant specialized in analyzing PDF document structures and form fields.
    I have multiple documents. Some have interactive form fields, while others might be "flat" (no fields) where you have to infer what's needed from the text.

    DOCUMENT DATA:
    ${JSON.stringify(filesData, null, 2)}

    TASK:
    1. Identify all fields (explicit or inferred) across all documents.
    2. Create a "unified field list" where overlapping fields (e.g., "First Name", "FName", "Name") are merged into one.
    3. For documents with NO interactive fields, look at the "textContent" to see what information they are asking for (e.g., looking for labels followed by colons or lines).
    4. Provide a mapping: document_name -> original_field_name -> unified_id.
    5. VERY IMPORTANT: If a document has NO interactive fields, you should still create "virtual" fields in your mapping if the text clearly asks for info. 
       Use the pattern "virtual_field_[descriptor]" as the original field name for these.

    Return the result strictly as a JSON object with this structure:
    {
      "unifiedFields": [
        { "id": "unique_id", "label": "Human Readable Label", "type": "text|checkbox|dropdown|etc" }
      ],
      "mapping": {
        "FileName.pdf": {
          "OriginalFieldNameOrVirtual": "unique_id"
        }
      }
    }
  `;

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://CraniumIT - PDF Tools.com",
        "X-Title": "CraniumIT - PDF Tools",
      },
      body: JSON.stringify({
        model: model,
        messages: [{ role: "user", content: prompt }]
        // Note: response_format removed as not all models support it
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: { message: `HTTP ${response.status}` } }));
      console.error("OpenRouter API Error Details:", JSON.stringify(errorData, null, 2));
      const errorMsg = errorData.error?.message || errorData.message || `API Error: ${response.status}`;
      throw new Error(errorMsg);
    }

    const data = await response.json();
    let resultText = data.choices[0].message.content;

    // Try multiple extraction methods
    let jsonText = resultText;

    // Method 1: Extract from markdown code blocks
    const markdownMatch = resultText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    if (markdownMatch) {
      jsonText = markdownMatch[1];
    } else {
      // Method 2: Extract JSON object from text (handles explanations before/after)
      const jsonObjectMatch = resultText.match(/\{[\s\S]*"unifiedFields"[\s\S]*"mapping"[\s\S]*\}/);
      if (jsonObjectMatch) {
        jsonText = jsonObjectMatch[0];
      }
    }

    // Try to parse JSON
    try {
      return JSON.parse(jsonText) as AIFieldMapping;
    } catch (parseError) {
      console.error("Failed to parse AI response as JSON:", resultText);
      throw new Error("AI returned invalid JSON. Please try again or use a different model.");
    }
  } catch (error) {
    console.error("OpenRouter AI Error:", error);
    throw error;
  }
};

// Analyze PDF image to detect field coordinates using AI vision
export interface FieldCoordinateMapping {
  fieldId: string;
  label: string;
  x: number;
  y: number;
  page: number;
  fontSize: number;
  width: number; // Available width for the field
}

export interface AICoordinateMapping extends AIFieldMapping {
  coordinates: Record<string, FieldCoordinateMapping[]>; // filename -> coordinates
}

export const detectFieldCoordinates = async (
  filesData: {
    name: string;
    fields: { name: string; type: string }[];
    textContent?: string;
    imageData?: string; // base64 image of the PDF page
    pageWidth?: number;
    pageHeight?: number;
  }[],
  apiKey: string,
  model: string = "openai/gpt-4o"
): Promise<AICoordinateMapping> => {
  // First, get the field mapping
  const fieldMapping = await analyzeFieldsWithAI(filesData, apiKey, model);

  // Now, for files with no interactive fields, use vision to detect coordinates
  const coordinates: Record<string, FieldCoordinateMapping[]> = {};

  for (const fileData of filesData) {
    if (fileData.fields.length === 0 && fileData.imageData) {
      // This is a non-interactive PDF, use vision to detect coordinates
      console.log(`Detecting coordinates for ${fileData.name} using AI vision...`);

      const visionPrompt = `
You are analyzing a PDF form image to detect where text should be placed.

TASK:
1. Identify all blank fields in the image (look for blank lines, dotted lines, underscores, or empty spaces after labels)
2. For each field, determine:
   - The label/description (e.g., "Name:", "Signature:", "Date:")
   - The X,Y coordinates where text should START (in pixels from top-left)
   - The approximate font size that would fit
   - The available width for the text

3. The image dimensions are: ${fileData.pageWidth || 'unknown'}px wide x ${fileData.pageHeight || 'unknown'}px tall

IMPORTANT GUIDELINES:
- Coordinates should be where the TEXT STARTS, not where the label is
- X coordinate: horizontal position from left edge
- Y coordinate: vertical position from top edge
- Font size: typically 10-14px for forms
- Width: how much horizontal space is available

Return ONLY a JSON array with this structure:
[
  {
    "label": "Field Label",
    "x": 100,
    "y": 150,
    "fontSize": 12,
    "width": 200
  }
]

If you cannot detect any fields, return an empty array: []
`;

      try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://CraniumIT - PDF Tools.com",
            "X-Title": "CraniumIT - PDF Tools - Vision Analysis",
          },
          body: JSON.stringify({
            model: model,
            messages: [{
              role: "user",
              content: [
                { type: "text", text: visionPrompt },
                { type: "image_url", image_url: { url: fileData.imageData } }
              ]
            }]
            // Note: response_format removed as not all models support it with vision
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: { message: `HTTP ${response.status}` } }));
          console.error(`Vision API Error for ${fileData.name}:`, JSON.stringify(errorData, null, 2));
          console.warn(`Vision analysis failed for ${fileData.name}:`, errorData.error?.message || errorData.message);
          continue;
        }

        const data = await response.json();
        let resultText = data.choices[0].message.content;

        console.log(`🔍 Raw AI vision response for ${fileData.name}:`, resultText);

        // Extract JSON from markdown code blocks if present
        const jsonMatch = resultText.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
        if (jsonMatch) {
          resultText = jsonMatch[1];
          console.log('✅ Extracted from markdown code block');
        } else {
          // Try to extract JSON array from anywhere in the text
          const arrayMatch = resultText.match(/\[[\s\S]*?\]/);
          if (arrayMatch) {
            resultText = arrayMatch[0];
            console.log('✅ Extracted JSON array from text');
          } else {
            console.warn('⚠️ No JSON array found in response');
          }
        }

        // Try to parse JSON
        let detectedFields;
        try {
          const parsed = JSON.parse(resultText);
          console.log('📦 Parsed JSON:', parsed);
          // Handle both array and object responses
          detectedFields = Array.isArray(parsed) ? parsed : (parsed.fields || []);
          console.log(`✨ Extracted ${detectedFields.length} field(s):`, detectedFields);
        } catch (parseError) {
          console.error(`❌ Failed to parse vision response for ${fileData.name}:`, resultText);
          console.error('Parse error details:', parseError);
          continue;
        }

        console.log(`Detected ${detectedFields.length} fields in ${fileData.name}`);

        // Map detected fields to unified field IDs
        const fileMapping = fieldMapping.mapping[fileData.name] || {};
        const fileCoordinates: FieldCoordinateMapping[] = [];

        detectedFields.forEach((detected: any, index: number) => {
          // Try to match the detected label to a unified field
          const virtualFieldName = `virtual_field_${index}`;
          const unifiedId = fileMapping[virtualFieldName] || `field_${index}`;

          fileCoordinates.push({
            fieldId: unifiedId,
            label: detected.label,
            x: detected.x,
            y: detected.y,
            page: 0, // Assuming first page for now
            fontSize: detected.fontSize || 12,
            width: detected.width || 200
          });
        });

        coordinates[fileData.name] = fileCoordinates;

      } catch (error) {
        console.error(`Failed to detect coordinates for ${fileData.name}:`, error);
      }
    }
  }

  return {
    ...fieldMapping,
    coordinates
  };
};


