package com.happenu;

import com.happenu.ai.AIHelper;
import com.happenu.console.ConsoleApp;
import com.happenu.manager.HappenUApp;
import com.happenu.server.HttpApiServer;
import java.io.File;

/**
 * Main entry point for the HappenU pure-Java backend.
 * Modes:
 *   (default)        Starts the HTTP REST API + React SPA server on PORT env var (or --port=XXXX, default 8080)
 *   --console        Starts the interactive Scanner text menu
 */
public class Main {
    public static void main(String[] args) {
        boolean consoleMode = false;
        int port = resolveDefaultPort();

        for (int i = 0; i < args.length; i++) {
            if ("--console".equalsIgnoreCase(args[i])) {
                consoleMode = true;
            } else if (args[i].startsWith("--port=")) {
                try {
                    port = Integer.parseInt(args[i].substring("--port=".length()));
                } catch (NumberFormatException ignored) {
                    System.out.println("Invalid port argument, using default " + port + ".");
                }
            }
        }

        // Resolve data/, reports/, and config.txt whether launched from repo root or backend/
        String baseDir = resolveBackendBaseDir();
        String dataDir = baseDir + File.separator + "data";
        String reportsDir = baseDir + File.separator + "reports";
        String configPath = baseDir + File.separator + "config.txt";

        try {
            HappenUApp app = new HappenUApp(dataDir, reportsDir, configPath);

            if (consoleMode) {
                ConsoleApp console = new ConsoleApp(app);
                console.run();
            } else {
                HttpApiServer server = new HttpApiServer(app, port);
                server.start();
                System.out.println("==========================================================");
                System.out.println("  HappenU Pure-Java Full-Stack Server RUNNING");
                System.out.println("  Web App URL  : http://localhost:" + server.getPort() + "/");
                System.out.println("  API Base URL : http://localhost:" + server.getPort() + "/api");
                System.out.println("  Health Check : http://localhost:" + server.getPort() + "/api/health");
                System.out.println("  API Tester   : http://localhost:" + server.getPort() + "/playground.html");
                System.out.println("  Data Folder  : " + new File(dataDir).getAbsolutePath());
                System.out.println("  AI Configured: " + (AIHelper.isConfigured() ? "YES (live)" : "NO (graceful offline fallback)"));
                System.out.println("==========================================================");
            }
        } catch (Exception e) {
            System.err.println("Failed to start HappenU backend: " + e.getMessage());
            e.printStackTrace();
        }
    }

    private static int resolveDefaultPort() {
        String envPort = System.getenv("PORT");
        if (envPort != null && !envPort.trim().isEmpty()) {
            try {
                return Integer.parseInt(envPort.trim());
            } catch (NumberFormatException ignored) {
                // fall back to 8080
            }
        }
        return 8080;
    }

    private static String resolveBackendBaseDir() {
        File backendDir = new File("backend");
        if (backendDir.exists() && backendDir.isDirectory()) {
            return "backend";
        }
        return ".";
    }
}
