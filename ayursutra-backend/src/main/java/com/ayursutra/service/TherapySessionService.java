package com.ayursutra.service;

import com.ayursutra.dto.request.TherapySessionRequest;
import com.ayursutra.dto.response.TherapySessionResponse;

import java.util.List;

public interface TherapySessionService {

    TherapySessionResponse createSession(
            TherapySessionRequest request
    );

    default TherapySessionResponse createSession(
            TherapySessionRequest request,
            boolean sendNotifications
    ) {
        return createSession(request);
    }

    default void sendScheduledNotifications(List<TherapySessionResponse> sessions) {
    }

    List<TherapySessionResponse> getAllSessions();

    TherapySessionResponse getSessionById(
            String id
    );

    List<TherapySessionResponse> getMySessions();

    List<TherapySessionResponse> getSessionsByPatient(
            String patientId
    );

    List<TherapySessionResponse> getSessionsByTherapyPlan(
            String therapyPlanId
    );

    List<TherapySessionResponse> getSessionsByTherapist(
            String therapistId
    );

    List<TherapySessionResponse> getSessionsByRoom(
            String roomId
    );

    List<TherapySessionResponse> getSessionsByDate(
            String date
    );

    List<TherapySessionResponse> getSessionsByPlanAndDay(
            String therapyPlanId,
            Integer dayNumber
    );

    TherapySessionResponse updateSession(
            String id,
            TherapySessionRequest request
    );

    TherapySessionResponse updateSessionStatus(
            String id,
            String status,
            String notes
    );

    default TherapySessionResponse updateSessionStatus(
            String id,
            String status,
            String notes,
            boolean sendNotifications
    ) {
        return updateSessionStatus(id, status, notes);
    }

    default void sendStatusNotification(TherapySessionResponse session) {
    }

    void deleteSession(
            String id
    );
}
