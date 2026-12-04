package com.happenu.exception;

/**
 * Thrown by AIHelper when the API key is missing, the internet is unreachable,
 * or the external AI service returns an error. Callers catch this exception and
 * show a clear fallback message while keeping the rest of HappenU working.
 */
public class AIServiceException extends HappenUException {
    public AIServiceException(String message) {
        super("AI_SERVICE_UNAVAILABLE", 503, message);
    }

    public AIServiceException(String message, Throwable cause) {
        super("AI_SERVICE_UNAVAILABLE", 503, message, cause);
    }
}
