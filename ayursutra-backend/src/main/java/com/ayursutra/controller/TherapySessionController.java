package com.ayursutra.controller;

import com.ayursutra.constant.AuditAction;
import com.ayursutra.dto.request.AuditLogRequest;
import com.ayursutra.dto.request.TherapySessionRequest;
import com.ayursutra.dto.response.TherapySessionResponse;
import com.ayursutra.scheduler.SchedulingService;
import com.ayursutra.service.AuditService;
import com.ayursutra.service.TherapySessionService;
import com.ayursutra.util.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/therapy-sessions")
@RequiredArgsConstructor
public class TherapySessionController {

    private final TherapySessionService therapySessionService;

    private final AuditService auditService;

    @Autowired(required = false)
    private SchedulingService schedulingService;


    // =========================
    // CREATE SESSION
    // =========================

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST')")
    public ApiResponse<TherapySessionResponse> createSession(
            @Valid @RequestBody TherapySessionRequest request) {

        TherapySessionResponse session = schedulingService != null
                ? schedulingService.scheduleDirectSession(request)
                : therapySessionService.createSession(request);

        AuditLogRequest audit =
                new AuditLogRequest();

        audit.setAction(AuditAction.CREATE);
        audit.setEntityType("THERAPY_SESSION");
        audit.setEntityId(session.getId());
        audit.setDescription(
                "Therapy session created"
        );

        auditService.createAuditLog(audit);

        return new ApiResponse<>(
                true,
                "Therapy session created successfully",
                session
        );
    }


    // =========================
    // GET ALL
    // =========================

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST')")
    public ApiResponse<List<TherapySessionResponse>>
    getAllSessions() {

        return new ApiResponse<>(
                true,
                "Therapy sessions fetched successfully",
                therapySessionService.getAllSessions()
        );
    }


    // =========================
    // PATIENT - MY SESSIONS
    // =========================

    @GetMapping("/my")
    @PreAuthorize("hasRole('PATIENT')")
    public ApiResponse<List<TherapySessionResponse>>
    getMySessions() {

        return new ApiResponse<>(
                true,
                "Patient therapy sessions fetched successfully",
                therapySessionService.getMySessions()
        );
    }


    // =========================
    // GET BY ID
    // =========================

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST','THERAPIST','PATIENT')")
    public ApiResponse<TherapySessionResponse>
    getSessionById(
            @PathVariable String id) {

        return new ApiResponse<>(
                true,
                "Therapy session fetched successfully",
                therapySessionService.getSessionById(id)
        );
    }


    // =========================
    // GET BY PATIENT
    // =========================

    @GetMapping("/patient/{patientId}")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST','THERAPIST','PATIENT')")
    public ApiResponse<List<TherapySessionResponse>>
    getSessionsByPatient(
            @PathVariable String patientId) {

        return new ApiResponse<>(
                true,
                "Patient therapy sessions fetched successfully",
                therapySessionService
                        .getSessionsByPatient(patientId)
        );
    }


    // =========================
    // GET BY PLAN
    // =========================

    @GetMapping("/plan/{therapyPlanId}")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST','THERAPIST','PATIENT')")
    public ApiResponse<List<TherapySessionResponse>>
    getSessionsByTherapyPlan(
            @PathVariable String therapyPlanId) {

        return new ApiResponse<>(
                true,
                "Therapy plan sessions fetched successfully",
                therapySessionService
                        .getSessionsByTherapyPlan(therapyPlanId)
        );
    }


    // =========================
    // GET BY THERAPIST
    // =========================

    @GetMapping("/therapist/{therapistId}")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST','THERAPIST')")
    public ApiResponse<List<TherapySessionResponse>>
    getSessionsByTherapist(
            @PathVariable String therapistId) {

        return new ApiResponse<>(
                true,
                "Therapist sessions fetched successfully",
                therapySessionService
                        .getSessionsByTherapist(therapistId)
        );
    }


    // =========================
    // GET BY DATE
    // =========================

    @GetMapping("/date/{date}")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ApiResponse<List<TherapySessionResponse>>
    getSessionsByDate(
            @PathVariable String date) {

        return new ApiResponse<>(
                true,
                "Sessions for date fetched successfully",
                therapySessionService.getSessionsByDate(date)
        );
    }


    // =========================
    // GET BY PLAN + DAY
    // =========================

    @GetMapping("/plan/{therapyPlanId}/day/{dayNumber}")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST','THERAPIST','PATIENT')")
    public ApiResponse<List<TherapySessionResponse>>
    getSessionsByPlanAndDay(
            @PathVariable String therapyPlanId,
            @PathVariable Integer dayNumber) {

        return new ApiResponse<>(
                true,
                "Therapy plan day sessions fetched successfully",
                therapySessionService
                        .getSessionsByPlanAndDay(
                                therapyPlanId,
                                dayNumber
                        )
        );
    }


    // =========================
    // UPDATE
    // =========================

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST','THERAPIST')")
    public ApiResponse<TherapySessionResponse>
    updateSession(
            @PathVariable String id,
            @Valid @RequestBody TherapySessionRequest request) {

        TherapySessionResponse session = schedulingService != null
                ? schedulingService.updateDirectSession(id, request)
                : therapySessionService.updateSession(id, request);

        AuditLogRequest audit =
                new AuditLogRequest();

        audit.setAction(AuditAction.UPDATE);
        audit.setEntityType("THERAPY_SESSION");
        audit.setEntityId(session.getId());
        audit.setDescription(
                "Therapy session updated"
        );

        auditService.createAuditLog(audit);

        return new ApiResponse<>(
                true,
                "Therapy session updated successfully",
                session
        );
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST','THERAPIST')")
    public ApiResponse<TherapySessionResponse> updateSessionStatus(
            @PathVariable String id,
            @RequestBody java.util.Map<String, String> payload) {

        String status = payload.get("status");
        String notes = payload.get("notes");

        TherapySessionResponse session = schedulingService != null
                ? schedulingService.updateDirectSessionStatus(id, status, notes)
                : therapySessionService.updateSessionStatus(id, status, notes);

        AuditLogRequest audit = new AuditLogRequest();
        audit.setAction(AuditAction.UPDATE);
        audit.setEntityType("THERAPY_SESSION");
        audit.setEntityId(session.getId());
        audit.setDescription("Therapy session status changed to " + status);
        auditService.createAuditLog(audit);

        return new ApiResponse<>(
                true,
                "Session status updated successfully",
                session
        );
    }

    // =========================
    // DELETE
    // =========================

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST')")
    public ApiResponse<String> deleteSession(
            @PathVariable String id) {

        therapySessionService.deleteSession(id);

        AuditLogRequest audit =
                new AuditLogRequest();

        audit.setAction(AuditAction.DELETE);
        audit.setEntityType("THERAPY_SESSION");
        audit.setEntityId(id);
        audit.setDescription(
                "Therapy session deleted"
        );

        auditService.createAuditLog(audit);

        return new ApiResponse<>(
                true,
                "Therapy session deleted successfully",
                null
        );
    }
}