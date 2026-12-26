package com.ayursutra.scheduler;

public final class SchedulingErrorCode {

    private SchedulingErrorCode() {}

    public static final String CLINICAL_DEPENDENCY_VIOLATION = "CLINICAL_DEPENDENCY_VIOLATION";
    public static final String MISSING_THERAPIST_SPECIALIZATION = "MISSING_THERAPIST_SPECIALIZATION";
    public static final String THERAPIST_UNAVAILABLE = "THERAPIST_UNAVAILABLE";
    public static final String ROOM_UNAVAILABLE = "ROOM_UNAVAILABLE";
    public static final String PATIENT_TIME_CONFLICT = "PATIENT_TIME_CONFLICT";
    public static final String DUPLICATE_SESSION = "DUPLICATE_SESSION";
    public static final String INVALID_SEQUENCE = "INVALID_SEQUENCE";
    public static final String SCHEDULER_BUSY = "SCHEDULER_BUSY";
    public static final String TRANSACTIONS_UNAVAILABLE = "TRANSACTIONS_UNAVAILABLE";
    public static final String TRANSACTION_FAILED = "TRANSACTION_FAILED";
}
