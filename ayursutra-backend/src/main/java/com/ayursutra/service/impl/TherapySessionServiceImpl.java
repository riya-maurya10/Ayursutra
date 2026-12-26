package com.ayursutra.service.impl;

import com.ayursutra.constant.NotificationType;
import com.ayursutra.constant.TherapySessionStatus;
import com.ayursutra.dto.request.TherapySessionRequest;
import com.ayursutra.dto.response.TherapySessionResponse;
import com.ayursutra.entity.Patient;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.TherapyPlan;
import com.ayursutra.entity.TherapySession;
import com.ayursutra.mapper.TherapySessionMapper;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.TherapyPlanRepository;
import com.ayursutra.repository.TherapySessionRepository;
import com.ayursutra.security.UserPrincipal;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.TherapySessionService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

@Slf4j
@Service
public class TherapySessionServiceImpl
        implements TherapySessionService {

    private final TherapySessionRepository
            therapySessionRepository;

    private final TherapySessionMapper
            therapySessionMapper;

    private final TherapyPlanRepository
            therapyPlanRepository;

    private final NotificationService
            notificationService;

    private final PatientRepository
            patientRepository;

    private final TherapistRepository
            therapistRepository;

    public TherapySessionServiceImpl(
            TherapySessionRepository therapySessionRepository,
            TherapySessionMapper therapySessionMapper,
            TherapyPlanRepository therapyPlanRepository,
            @Lazy NotificationService notificationService) {
        this(therapySessionRepository, therapySessionMapper, therapyPlanRepository, notificationService, null, null);
    }

    public TherapySessionServiceImpl(
            TherapySessionRepository therapySessionRepository,
            TherapySessionMapper therapySessionMapper,
            TherapyPlanRepository therapyPlanRepository,
            @Lazy NotificationService notificationService,
            PatientRepository patientRepository) {
        this(therapySessionRepository, therapySessionMapper, therapyPlanRepository, notificationService, patientRepository, null);
    }

    @Autowired
    public TherapySessionServiceImpl(
            TherapySessionRepository therapySessionRepository,
            TherapySessionMapper therapySessionMapper,
            TherapyPlanRepository therapyPlanRepository,
            @Lazy NotificationService notificationService,
            @Autowired(required = false) PatientRepository patientRepository,
            @Autowired(required = false) TherapistRepository therapistRepository) {
        this.therapySessionRepository = therapySessionRepository;
        this.therapySessionMapper = therapySessionMapper;
        this.therapyPlanRepository = therapyPlanRepository;
        this.notificationService = notificationService;
        this.patientRepository = patientRepository;
        this.therapistRepository = therapistRepository;
    }


    // =====================================================
    // CREATE SESSION
    // =====================================================

    @Override
    public TherapySessionResponse createSession(
            TherapySessionRequest request) {
        return createSession(request, true);
    }

    @Override
    public TherapySessionResponse createSession(
            TherapySessionRequest request,
            boolean sendNotifications) {

        validateRequest(request);

        TherapySession session =
                therapySessionMapper.toEntity(request);

        TherapySession savedSession =
                therapySessionRepository.save(session);

        /*
         * Recalculate the Therapy Plan status after
         * creating a session.
         */
        updateTherapyPlanStatus(
                savedSession.getTherapyPlanId()
        );

        TherapySessionResponse response = therapySessionMapper.toResponse(savedSession);

        if (sendNotifications) {
            sendScheduledNotifications(List.of(response));
        }

        return response;
    }

    @Override
    public void sendScheduledNotifications(List<TherapySessionResponse> sessions) {
        if (sessions == null || sessions.isEmpty() || notificationService == null) {
            return;
        }
        for (TherapySessionResponse savedSession : sessions) {
            String patientUserId = resolvePatientUserId(savedSession.getPatientId());
            if (patientUserId != null) {
                sendNotificationSafely(
                        patientUserId,
                        "Therapy Session Scheduled",
                        "Your session for " + (savedSession.getTherapyName() != null ? savedSession.getTherapyName() : "Ayurvedic Therapy")
                                + " is scheduled on " + savedSession.getSessionDate() + " at " + savedSession.getStartTime() + ".",
                        NotificationType.THERAPY_SCHEDULED,
                        "/patient/sessions",
                        savedSession.getId()
                );
            } else if (savedSession.getPatientId() != null) {
                log.debug("Skipping patient notification for sessionId={}: no linked user account", savedSession.getId());
            }

            String therapistUserId = resolveTherapistUserId(savedSession.getTherapistId());
            if (therapistUserId != null) {
                sendNotificationSafely(
                        therapistUserId,
                        "New Therapy Session Assigned",
                        "Session for " + (savedSession.getTherapyName() != null ? savedSession.getTherapyName() : "Therapy")
                                + " scheduled on " + savedSession.getSessionDate() + " at " + savedSession.getStartTime() + ".",
                        NotificationType.THERAPY_SCHEDULED,
                        "/therapist/sessions",
                        savedSession.getId()
                );
            } else if (savedSession.getTherapistId() != null) {
                log.debug("Skipping therapist notification for sessionId={}: no linked user account", savedSession.getId());
            }
        }
    }

    private String resolvePatientUserId(String patientId) {
        if (patientId == null || patientId.isBlank() || patientRepository == null) {
            return null;
        }
        return patientRepository.findById(patientId)
                .map(Patient::getUserId)
                .filter(uid -> uid != null && !uid.isBlank())
                .orElse(null);
    }

    private String resolveTherapistUserId(String therapistId) {
        if (therapistId == null || therapistId.isBlank() || therapistRepository == null) {
            return null;
        }
        return therapistRepository.findById(therapistId)
                .map(Therapist::getUserId)
                .filter(uid -> uid != null && !uid.isBlank())
                .orElse(null);
    }

    private void sendNotificationSafely(
            String recipientUserId,
            String title,
            String message,
            NotificationType type,
            String link,
            String sessionId) {
        if (recipientUserId == null || recipientUserId.isBlank() || notificationService == null) {
            return;
        }
        try {
            notificationService.sendNotificationToUser(recipientUserId, title, message, type, link);
        } catch (Exception ex) {
            // Notification failures must not roll back or invalidate committed sessions; avoid PII in logs
            log.warn("Notification dispatch failed for sessionId={} type={}: {}", sessionId, type, ex.getMessage());
        }
    }


    // =====================================================
    // GET ALL
    // =====================================================

    @Override
    public List<TherapySessionResponse> getAllSessions() {

        denyRolesIfAuthenticated("ROLE_PATIENT", "ROLE_THERAPIST");

        return therapySessionRepository.findAll()
                .stream()
                .map(therapySessionMapper::toResponse)
                .toList();
    }


    // =====================================================
    // GET BY ID
    // =====================================================

    @Override
    public TherapySessionResponse getSessionById(
            String id) {

        TherapySession session =
                therapySessionRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Therapy session not found"
                                )
                        );

        verifyPatientOwnershipIfPatient(session.getPatientId());

        return therapySessionMapper.toResponse(
                session
        );
    }


    @Override
    public List<TherapySessionResponse> getMySessions() {
        if (patientRepository == null) {
            throw new RuntimeException("Patient repository unavailable");
        }
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            throw new AccessDeniedException("Authentication required");
        }
        String userId = principal.getUser().getId();
        var patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("Patient profile not found"));

        return therapySessionRepository
                .findByPatientId(patient.getId())
                .stream()
                .map(therapySessionMapper::toResponse)
                .toList();
    }


    // =====================================================
    // GET BY PATIENT
    // =====================================================

    @Override
    public List<TherapySessionResponse>
    getSessionsByPatient(String patientId) {

        verifyPatientOwnershipIfPatient(patientId);

        return therapySessionRepository
                .findByPatientId(patientId)
                .stream()
                .map(therapySessionMapper::toResponse)
                .toList();
    }


    // =====================================================
    // GET BY THERAPY PLAN
    // =====================================================

    @Override
    public List<TherapySessionResponse>
    getSessionsByTherapyPlan(
            String therapyPlanId) {

        TherapyPlan plan = therapyPlanRepository.findById(therapyPlanId).orElse(null);
        verifyPatientOwnershipIfPatient(plan != null ? plan.getPatientId() : null);

        return therapySessionRepository
                .findByTherapyPlanId(therapyPlanId)
                .stream()
                .map(therapySessionMapper::toResponse)
                .toList();
    }

    private void verifyPatientOwnershipIfPatient(String targetPatientId) {
        if (patientRepository == null) {
            return;
        }
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            return;
        }
        boolean isPatient = principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_PATIENT".equals(a.getAuthority()));
        if (!isPatient) {
            return;
        }
        String userId = principal.getUser().getId();
        var patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new AccessDeniedException("Access Denied: Patient profile not found."));
        if (targetPatientId == null || !Objects.equals(targetPatientId, patient.getId())) {
            throw new AccessDeniedException("Access Denied: You can only view your own therapy sessions.");
        }
    }

    private void verifyTherapistAccess(String targetTherapistId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            return;
        }
        boolean isPatient = principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_PATIENT".equals(a.getAuthority()));
        if (isPatient) {
            throw new AccessDeniedException("Access Denied: You do not have permission to view therapist sessions.");
        }
        boolean isTherapist = principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_THERAPIST".equals(a.getAuthority()));
        if (!isTherapist) {
            return;
        }
        if (therapistRepository == null) {
            throw new AccessDeniedException("Access Denied: Therapist profile repository unavailable.");
        }
        String userId = principal.getUser().getId();
        var therapist = therapistRepository.findByUserId(userId)
                .orElseThrow(() -> new AccessDeniedException("Access Denied: Therapist profile not found."));
        if (!Objects.equals(targetTherapistId, therapist.getId())) {
            throw new AccessDeniedException("Access Denied: You can only view your own therapy sessions.");
        }
    }

    private void verifyTherapistMutationOwnershipIfTherapist(String targetTherapistId, String requestedTherapistId, boolean checkReassign) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            return;
        }
        boolean isTherapist = principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_THERAPIST".equals(a.getAuthority()));
        if (!isTherapist) {
            return;
        }
        if (therapistRepository == null) {
            throw new AccessDeniedException("Access Denied: Therapist profile repository unavailable.");
        }
        String userId = principal.getUser().getId();
        var therapist = therapistRepository.findByUserId(userId)
                .orElseThrow(() -> new AccessDeniedException("Access Denied: Therapist profile not found."));
        if (!Objects.equals(targetTherapistId, therapist.getId())) {
            throw new AccessDeniedException("Access Denied: You can only update your own assigned therapy sessions.");
        }
        if (checkReassign && !Objects.equals(targetTherapistId, requestedTherapistId)) {
            throw new AccessDeniedException("Access Denied: Therapists cannot reassign therapy sessions.");
        }
    }

    private void denyRolesIfAuthenticated(String... forbiddenRoles) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            return;
        }
        for (String role : forbiddenRoles) {
            boolean matches = principal.getAuthorities().stream()
                    .anyMatch(a -> role.equals(a.getAuthority()));
            if (matches) {
                throw new AccessDeniedException("Access Denied: You do not have permission to access this resource.");
            }
        }
    }


    // =====================================================
    // GET BY THERAPIST
    // =====================================================

    @Override
    public List<TherapySessionResponse>
    getSessionsByTherapist(
            String therapistId) {

        verifyTherapistAccess(therapistId);

        return therapySessionRepository
                .findByTherapistId(therapistId)
                .stream()
                .map(therapySessionMapper::toResponse)
                .toList();
    }


    // =====================================================
    // GET BY ROOM
    // =====================================================

    @Override
    public List<TherapySessionResponse>
    getSessionsByRoom(String roomId) {

        return therapySessionRepository
                .findByRoomId(roomId)
                .stream()
                .map(therapySessionMapper::toResponse)
                .toList();
    }


    // =====================================================
    // GET BY DATE
    // =====================================================

    @Override
    public List<TherapySessionResponse>
    getSessionsByDate(String date) {

        denyRolesIfAuthenticated("ROLE_PATIENT", "ROLE_THERAPIST", "ROLE_DOCTOR");

        LocalDate sessionDate;

        try {

            sessionDate =
                    LocalDate.parse(date);

        } catch (Exception e) {

            throw new RuntimeException(
                    "Invalid date format. Use yyyy-MM-dd"
            );
        }

        return therapySessionRepository
                .findBySessionDate(sessionDate)
                .stream()
                .map(therapySessionMapper::toResponse)
                .toList();
    }


    // =====================================================
    // GET BY PLAN + DAY
    // =====================================================

    @Override
    public List<TherapySessionResponse>
    getSessionsByPlanAndDay(
            String therapyPlanId,
            Integer dayNumber) {

        TherapyPlan plan = therapyPlanRepository.findById(therapyPlanId).orElse(null);
        verifyPatientOwnershipIfPatient(plan != null ? plan.getPatientId() : null);

        return therapySessionRepository
                .findByTherapyPlanIdAndDayNumber(
                        therapyPlanId,
                        dayNumber
                )
                .stream()
                .map(therapySessionMapper::toResponse)
                .toList();
    }


    // =====================================================
    // UPDATE SESSION
    // =====================================================

    @Override
    public TherapySessionResponse updateSession(
            String id,
            TherapySessionRequest request) {

        validateRequest(request);

        TherapySession session =
                therapySessionRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Therapy session not found"
                                )
                        );

        verifyTherapistMutationOwnershipIfTherapist(session.getTherapistId(), request.getTherapistId(), true);

        /*
         * Keep the old Therapy Plan ID.
         *
         * This matters if an existing session is moved
         * from one Therapy Plan to another.
         */
        String oldTherapyPlanId =
                session.getTherapyPlanId();

        session.setTherapyPlanId(
                request.getTherapyPlanId()
        );

        session.setPatientId(
                request.getPatientId()
        );

        session.setTherapistId(
                request.getTherapistId()
        );

        session.setRoomId(
                request.getRoomId()
        );

        session.setTherapyId(
                request.getTherapyId()
        );

        session.setTherapyName(
                request.getTherapyName()
        );

        session.setDayNumber(
                request.getDayNumber()
        );

        session.setSequenceOrder(
                request.getSequenceOrder()
        );

        session.setSessionDate(
                request.getSessionDate()
        );

        session.setStartTime(
                request.getStartTime()
        );

        session.setEndTime(
                request.getEndTime()
        );

        session.setPlannedDurationMinutes(
                request.getPlannedDurationMinutes()
        );

        session.setActualDurationMinutes(
                request.getActualDurationMinutes()
        );

        if (request.getStatus() != null) {

            session.setStatus(
                    request.getStatus()
            );
        }

        session.setNotes(
                request.getNotes()
        );

        TherapySession updatedSession =
                therapySessionRepository.save(session);


        /*
         * Recalculate the NEW Therapy Plan status.
         *
         * This is especially important when a session
         * status changes to COMPLETED, IN_PROGRESS,
         * CANCELLED or SKIPPED.
         */
        updateTherapyPlanStatus(
                updatedSession.getTherapyPlanId()
        );


        /*
         * If the session was moved from another plan,
         * recalculate the OLD plan as well.
         */
        if (oldTherapyPlanId != null
                && !oldTherapyPlanId.equals(
                updatedSession.getTherapyPlanId())) {

            updateTherapyPlanStatus(
                    oldTherapyPlanId
            );
        }

        return therapySessionMapper.toResponse(
                updatedSession
        );
    }

    @Override
    public TherapySessionResponse updateSessionStatus(
            String id,
            String status,
            String notes) {
        return updateSessionStatus(id, status, notes, true);
    }

    @Override
    public TherapySessionResponse updateSessionStatus(
            String id,
            String status,
            String notes,
            boolean sendNotifications) {

        TherapySession session = therapySessionRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Therapy session not found with ID: " + id));

        verifyTherapistMutationOwnershipIfTherapist(session.getTherapistId(), null, false);

        if (status != null && !status.isBlank()) {
            session.setStatus(com.ayursutra.constant.TherapySessionStatus.valueOf(status.trim().toUpperCase()));
        }

        if (notes != null && !notes.isBlank()) {
            String existingNotes = session.getNotes();
            session.setNotes(existingNotes == null || existingNotes.isBlank() ? notes : existingNotes + " | " + notes);
        }

        TherapySession saved = therapySessionRepository.save(session);

        updateTherapyPlanStatus(saved.getTherapyPlanId());

        TherapySessionResponse response = therapySessionMapper.toResponse(saved);
        if (sendNotifications) {
            sendStatusNotification(response);
        }

        return response;
    }

    @Override
    public void sendStatusNotification(TherapySessionResponse saved) {
        if (saved == null) {
            return;
        }
        String patientUserId = resolvePatientUserId(saved.getPatientId());
        if (patientUserId != null) {
            if (saved.getStatus() == TherapySessionStatus.COMPLETED) {
                sendNotificationSafely(
                        patientUserId,
                        "Therapy Session Completed",
                        "Your " + (saved.getTherapyName() != null ? saved.getTherapyName() : "Therapy") + " session has been completed.",
                        NotificationType.THERAPY_COMPLETED,
                        "/patient/sessions",
                        saved.getId()
                );
            } else if (saved.getStatus() == TherapySessionStatus.CANCELLED) {
                sendNotificationSafely(
                        patientUserId,
                        "Therapy Session Cancelled",
                        "Your " + (saved.getTherapyName() != null ? saved.getTherapyName() : "Therapy") + " session on " + saved.getSessionDate() + " was cancelled.",
                        NotificationType.THERAPY_CANCELLED,
                        "/patient/sessions",
                        saved.getId()
                );
            }
        }
    }

    // =====================================================
    // DELETE
    // =====================================================

    @Override
    public void deleteSession(String id) {

        TherapySession session =
                therapySessionRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Therapy session not found"
                                )
                        );

        String therapyPlanId =
                session.getTherapyPlanId();

        therapySessionRepository.deleteById(id);

        /*
         * Recalculate the plan after deleting a session.
         *
         * This keeps the plan status synchronized
         * with the remaining sessions.
         */
        if (therapyPlanId != null) {

            updateTherapyPlanStatus(
                    therapyPlanId
            );
        }
    }


    // =====================================================
    // UPDATE THERAPY PLAN STATUS
    // =====================================================

    private void updateTherapyPlanStatus(
            String therapyPlanId) {

        if (therapyPlanId == null ||
                therapyPlanId.isBlank()) {

            return;
        }

        TherapyPlan plan =
                therapyPlanRepository.findById(
                        therapyPlanId
                ).orElse(null);

        if (plan == null) {
            return;
        }


        /*
         * If the Therapy Plan itself has been cancelled,
         * do not automatically change it based on sessions.
         */
        if ("CANCELLED".equalsIgnoreCase(
                plan.getStatus())) {

            return;
        }


        List<TherapySession> sessions =
                therapySessionRepository
                        .findByTherapyPlanId(
                                therapyPlanId
                        );


        /*
         * A plan with no sessions cannot be considered
         * completed.
         */
        if (sessions.isEmpty()) {

            plan.setStatus("PLANNED");

            therapyPlanRepository.save(plan);

            return;
        }


        boolean allCompleted =
                sessions.stream()
                        .allMatch(session ->
                                session.getStatus()
                                        == TherapySessionStatus.COMPLETED
                        );


        /*
         * If every session is completed,
         * the entire Therapy Plan is completed.
         */
        if (allCompleted) {

            plan.setStatus("COMPLETED");

            therapyPlanRepository.save(plan);

            return;
        }


        /*
         * Check whether treatment has started.
         *
         * COMPLETED and IN_PROGRESS both mean that
         * treatment activity has started.
         */
        boolean treatmentStarted =
                sessions.stream()
                        .anyMatch(session ->

                                session.getStatus()
                                        == TherapySessionStatus.IN_PROGRESS

                                        ||

                                        session.getStatus()
                                                == TherapySessionStatus.COMPLETED
                        );


        if (treatmentStarted) {

            plan.setStatus("IN_PROGRESS");

        } else {

            /*
             * PLANNED / SCHEDULED / CANCELLED / SKIPPED
             * without any completed or in-progress session
             * means treatment has not actually started.
             */
            plan.setStatus("PLANNED");
        }


        therapyPlanRepository.save(plan);
    }


    // =====================================================
    // VALIDATION
    // =====================================================

    private void validateRequest(
            TherapySessionRequest request) {

        if (request.getDayNumber() <= 0) {

            throw new RuntimeException(
                    "Day number must be greater than zero"
            );
        }

        if (request.getSequenceOrder() <= 0) {

            throw new RuntimeException(
                    "Sequence order must be greater than zero"
            );
        }

        if (request.getPlannedDurationMinutes() <= 0) {

            throw new RuntimeException(
                    "Planned duration must be greater than zero"
            );
        }


        // Validate start and end time (supporting legitimate midnight wrap matching plannedDurationMinutes)
        if (request.getStartTime() != null &&
                request.getEndTime() != null) {

            boolean endsAfterStart = request.getEndTime().isAfter(request.getStartTime());
            boolean validCrossMidnight = request.getPlannedDurationMinutes() > 0
                    && request.getPlannedDurationMinutes() < 1440
                    && request.getStartTime().plusMinutes(request.getPlannedDurationMinutes()).equals(request.getEndTime());

            if (!endsAfterStart && !validCrossMidnight) {

                throw new RuntimeException(
                        "End time must be after start time"
                );
            }
        }


        if (request.getActualDurationMinutes() != null &&
                request.getActualDurationMinutes() < 0) {

            throw new RuntimeException(
                    "Actual duration cannot be negative"
            );
        }
    }
}