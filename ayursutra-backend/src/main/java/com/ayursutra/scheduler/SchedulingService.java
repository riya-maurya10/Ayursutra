package com.ayursutra.scheduler;

import com.ayursutra.dto.request.TherapySessionRequest;
import com.ayursutra.dto.response.TherapySessionResponse;

import java.util.Collections;
import java.util.List;

public interface SchedulingService {

    SchedulingResponse scheduleTherapy(
            SchedulingRequest request
    );

    default TherapySessionRequest validateAndPrepareSession(
            SchedulingRequest request,
            List<TherapySessionResponse> stagedBatchSessions
    ) {
        throw new UnsupportedOperationException("Batch dry-run validation not implemented");
    }

    default TherapySessionRequest validateAndPrepareSession(
            SchedulingRequest request,
            List<TherapySessionResponse> stagedBatchSessions,
            String excludeSessionId
    ) {
        return validateAndPrepareSession(request, stagedBatchSessions);
    }

    default TherapySessionRequest validateAndPrepareSession(SchedulingRequest request) {
        return validateAndPrepareSession(request, Collections.emptyList());
    }

    default TherapySessionResponse scheduleDirectSession(TherapySessionRequest request) {
        throw new UnsupportedOperationException("Direct session scheduling not implemented");
    }

    default TherapySessionResponse updateDirectSession(String id, TherapySessionRequest request) {
        throw new UnsupportedOperationException("Direct session update not implemented");
    }

    default TherapySessionResponse updateDirectSessionStatus(String id, String status, String notes) {
        throw new UnsupportedOperationException("Direct session status update not implemented");
    }
}
