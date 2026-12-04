package com.happenu.exception;

/**
 * Base checked exception for all domain errors in HappenU.
 * Carries a machine-readable errorCode and an HTTP status code so both
 * the REST API server and the console menu can report errors consistently.
 */
public abstract class HappenUException extends Exception {
    private final String errorCode;
    private final int httpStatus;

    public HappenUException(String errorCode, int httpStatus, String message) {
        super(message);
        this.errorCode = errorCode;
        this.httpStatus = httpStatus;
    }

    public HappenUException(String errorCode, int httpStatus, String message, Throwable cause) {
        super(message, cause);
        this.errorCode = errorCode;
        this.httpStatus = httpStatus;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public int getHttpStatus() {
        return httpStatus;
    }
}
