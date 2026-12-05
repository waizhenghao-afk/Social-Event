package com.happenu.ai;

import com.happenu.exception.AIServiceException;
import com.happenu.util.JsonUtil;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Single AI integration gateway required by the WIX1002 FOP Hackathon spec.
 * - Routes every AI request through ask(String prompt).
 * - Reads API key, endpoint URL, and model from local config.txt (never hardcoded).
 * - Sends HTTP POST requests via java.net.HttpURLConnection.
 * - Builds and parses JSON purely via String methods (no external JSON libraries).
 * - Throws AIServiceException on missing key, network failure, or API error.
 */
public class AIHelper {
    public static final String DEFAULT_API_URL = "https://api.ilmu.ai/v1/chat/completions";
    public static final String DEFAULT_MODEL = "ilmu/nemo-super";
    public static final int DEFAULT_TIMEOUT_MS = 15000;

    private static String configPath = "config.txt";

    /**
     * Allows configuring the location of config.txt (e.g. backend/config.txt).
     */
    public static void setConfigPath(String path) {
        if (path != null && !path.trim().isEmpty()) {
            configPath = path.trim();
        }
    }

    public static String getConfigPath() {
        return configPath;
    }

    /**
     * Checks whether a non-placeholder API key is currently present in config.txt.
     */
    public static boolean isConfigured() {
        try {
            ConfigValues cfg = loadConfig();
            return cfg.apiKey != null && !cfg.apiKey.isEmpty() && !isPlaceholderKey(cfg.apiKey);
        } catch (AIServiceException e) {
            return false;
        }
    }

    /**
     * Required WIX1002 AI gateway method: sends a prompt to the configured LLM API
     * (default: Malaysia's ILMU API) and returns the plain text response.
     */
    public static String ask(String prompt) throws AIServiceException {
        if (prompt == null || prompt.trim().isEmpty()) {
            throw new AIServiceException("AI prompt cannot be empty.");
        }

        ConfigValues cfg = loadConfig();
        if (cfg.apiKey == null || cfg.apiKey.isEmpty() || isPlaceholderKey(cfg.apiKey)) {
            throw new AIServiceException(
                    "AI service is currently unavailable: valid API key not configured in " + configPath + ".");
        }

        String requestBody = buildChatCompletionRequest(cfg.model, prompt);
        HttpURLConnection conn = null;
        try {
            URL url = URI.create(cfg.apiUrl).toURL();
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(cfg.timeoutMs);
            conn.setReadTimeout(cfg.timeoutMs);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            conn.setRequestProperty("Authorization", "Bearer " + cfg.apiKey);

            byte[] payload = requestBody.getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload);
                os.flush();
            }

            int status = conn.getResponseCode();
            InputStream stream = (status >= 200 && status < 300)
                    ? conn.getInputStream()
                    : conn.getErrorStream();
            String responseBody = readAll(stream);

            if (status < 200 || status >= 300) {
                String apiErr = JsonUtil.extractErrorMessage(responseBody);
                throw new AIServiceException("AI provider returned HTTP " + status
                        + (apiErr != null ? ": " + apiErr : "."));
            }

            String assistantReply = JsonUtil.extractAssistantContent(responseBody);
            if (assistantReply == null || assistantReply.trim().isEmpty()) {
                throw new AIServiceException("AI provider returned an empty or unreadable response.");
            }
            return assistantReply.trim();
        } catch (AIServiceException e) {
            throw e;
        } catch (IOException e) {
            throw new AIServiceException(
                    "AI service is currently unreachable (" + e.getClass().getSimpleName() + "). "
                            + "You can still browse, publish, and register for events.", e);
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    /**
     * Builds an OpenAI/ILMU-compatible chat completion JSON request using plain StringBuilder.
     */
    private static String buildChatCompletionRequest(String model, String userPrompt) {
        String systemPrompt = "You are HappenU AI, a concise, accurate assistant for Universiti Malaya students. "
                + "Never fabricate event names, dates, or venues. Keep answers clear, structured, and grounded strictly in the provided data.";
        StringBuilder sb = new StringBuilder(userPrompt.length() + 256);
        sb.append('{');
        sb.append("\"model\":").append(JsonUtil.quote(model)).append(',');
        sb.append("\"temperature\":0.3,");
        sb.append("\"messages\":[");
        sb.append("{\"role\":\"system\",\"content\":").append(JsonUtil.quote(systemPrompt)).append("},");
        sb.append("{\"role\":\"user\",\"content\":").append(JsonUtil.quote(userPrompt)).append('}');
        sb.append("]}");
        return sb.toString();
    }

    /**
     * Reads API_KEY, API_URL, MODEL, and TIMEOUT_MS from config.txt first (WIX1002 spec).
     * When running in a cloud container (e.g. Render) without a local config.txt,
     * safely falls back to ILMU_API_KEY / ILMU_API_URL / ILMU_MODEL environment variables.
     */
    private static ConfigValues loadConfig() throws AIServiceException {
        File file = resolveConfigFile();
        if (file == null || !file.exists() || !file.isFile()) {
            String envKey = System.getenv("ILMU_API_KEY");
            if (envKey != null && !envKey.trim().isEmpty() && !isPlaceholderKey(envKey)) {
                ConfigValues envCfg = new ConfigValues();
                envCfg.apiKey = envKey.trim();
                String envUrl = System.getenv("ILMU_API_URL");
                if (envUrl != null && !envUrl.trim().isEmpty()) envCfg.apiUrl = envUrl.trim();
                String envModel = System.getenv("ILMU_MODEL");
                if (envModel != null && !envModel.trim().isEmpty()) envCfg.model = envModel.trim();
                return envCfg;
            }
            throw new AIServiceException("AI service is currently unavailable: " + configPath + " file not found.");
        }

        ConfigValues cfg = new ConfigValues();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String trimmed = line.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                    continue;
                }
                int eq = trimmed.indexOf('=');
                if (eq > 0) {
                    String key = trimmed.substring(0, eq).trim().toUpperCase();
                    String val = trimmed.substring(eq + 1).trim();
                    if ("API_KEY".equals(key)) {
                        cfg.apiKey = val;
                    } else if ("API_URL".equals(key) && !val.isEmpty()) {
                        cfg.apiUrl = val;
                    } else if ("MODEL".equals(key) && !val.isEmpty()) {
                        cfg.model = val;
                    } else if ("TIMEOUT_MS".equals(key) && !val.isEmpty()) {
                        try {
                            int parsed = Integer.parseInt(val);
                            if (parsed >= 1000 && parsed <= 60000) {
                                cfg.timeoutMs = parsed;
                            }
                        } catch (NumberFormatException ignored) {
                            // keep default timeout
                        }
                    }
                } else if (cfg.apiKey == null || cfg.apiKey.isEmpty()) {
                    // Fallback: support a plain single-line API key file
                    cfg.apiKey = trimmed;
                }
            }
        } catch (IOException e) {
            throw new AIServiceException("Unable to read " + file.getPath() + ".", e);
        }
        return cfg;
    }

    private static File resolveConfigFile() {
        File direct = new File(configPath);
        if (direct.exists()) {
            return direct;
        }
        File inBackend = new File("backend", configPath);
        if (inBackend.exists()) {
            return inBackend;
        }
        return direct;
    }

    private static boolean isPlaceholderKey(String key) {
        String upper = key.trim().toUpperCase();
        return upper.startsWith("YOUR_") || upper.equals("REPLACE_ME") || upper.equals("NONE");
    }

    private static String readAll(InputStream stream) throws IOException {
        if (stream == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line).append('\n');
            }
        }
        return sb.toString();
    }

    private static class ConfigValues {
        String apiUrl = DEFAULT_API_URL;
        String apiKey = "";
        String model = DEFAULT_MODEL;
        int timeoutMs = DEFAULT_TIMEOUT_MS;
    }
}
