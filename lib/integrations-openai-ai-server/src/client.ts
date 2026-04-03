import OpenAI from "openai";

if (!process.env.XAI_API_KEY) {
  throw new Error(
    "XAI_API_KEY must be set. Please provide your xAI API key.",
  );
}

export const openai = new OpenAI({
  apiKey: process.env.XAI_API_KEY,
  baseURL: "https://api.x.ai/v1",
});
