package com.happenu.exception;

/**
 * Thrown when reading from or writing to a persistent .txt data file fails.
 */
public class DataPersistenceException extends HappenUException {
    public DataPersistenceException(String message, Throwable cause) {
        super("DATA_PERSISTENCE_ERROR", 500, message, cause);
    }

    public DataPersistenceException(String message) {
        super("DATA_PERSISTENCE_ERROR", 500, message);
    }
}
