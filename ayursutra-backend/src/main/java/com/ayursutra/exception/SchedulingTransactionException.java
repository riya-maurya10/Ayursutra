package com.ayursutra.exception;

import lombok.Getter;

@Getter
public class SchedulingTransactionException extends RuntimeException {

    private final String errorCode;

    public SchedulingTransactionException(String errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
    }

    public SchedulingTransactionException(String errorCode, String message, Throwable cause) {
        super(message, cause);
        this.errorCode = errorCode;
    }
}
