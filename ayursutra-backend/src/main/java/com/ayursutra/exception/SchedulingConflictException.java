package com.ayursutra.exception;

import lombok.Getter;

@Getter
public class SchedulingConflictException extends RuntimeException {

    private final String errorCode;

    public SchedulingConflictException(String message) {
        this("SCHEDULER_BUSY", message);
    }

    public SchedulingConflictException(String errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
    }

    public SchedulingConflictException(String errorCode, String message, Throwable cause) {
        super(message, cause);
        this.errorCode = errorCode;
    }
}
