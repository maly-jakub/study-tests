import { createApp } from "./app.js";
import { createGeminiExplainer, mockExplainer } from "./explain.js";
import { createGeminiGenerator } from "./generate.js";
import { mockGenerator } from "./mock.js";

// Load settings from server/.env if it exists (see .env.example).
try {
  process.loadEnvFile();
} catch {
  // No .env file: use the real environment variables.
}

const port = Number(process.env.PORT ?? 3000);
const useMock = process.env.MOCK_AI === "1";

const app = useMock
  ? createApp(mockGenerator, mockExplainer)
  : createApp(createGeminiGenerator(), createGeminiExplainer());

// 0.0.0.0 so phones on the same Wi-Fi can reach the server.
app.listen(port, "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${port}`);
  console.log(useMock ? "MOCK_AI=1: returning a sample test, no AI calls." : "Using Gemini.");
});
