package com.ayursutra.service.impl;

import com.ayursutra.dto.request.TherapyPlanRequest;
import com.ayursutra.dto.response.TherapyPlanResponse;
import com.ayursutra.entity.TherapyPlan;
import com.ayursutra.entity.TherapySession;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.TherapyPlanRepository;
import com.ayursutra.repository.TherapySessionRepository;
import com.ayursutra.service.TherapyPlanService;
import com.ayursutra.mapper.TherapyPlanMapper;
import com.ayursutra.security.UserPrincipal;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TherapyPlanServiceImpl implements TherapyPlanService {

    private final TherapyPlanRepository therapyPlanRepository;
    private final TherapyPlanMapper therapyPlanMapper;

    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;

    /*
     * Used to calculate Therapy Plan status automatically
     * from its Therapy Sessions.
     */
    private final TherapySessionRepository therapySessionRepository;


    // =========================================================
    // CREATE PLAN
    // =========================================================

    @Override
    public TherapyPlanResponse createPlan(TherapyPlanRequest request) {

        validatePlanDates(request);

        patientRepository.findById(request.getPatientId())
                .orElseThrow(() -> new com.ayursutra.exception.BadRequestException(
                        "Patient not found with ID: " + request.getPatientId()
                ));

        String verifiedDoctorId = resolveVerifiedDoctorIdForMutation(request.getDoctorId());

        TherapyPlan plan =
                therapyPlanMapper.toEntity(request);

        /*
         * Always generate a fresh ID and start new plans in PLANNED status
         * without automatically scheduling sessions.
         */
        plan.setId(null);
        plan.setDoctorId(verifiedDoctorId);
        plan.setStatus("PLANNED");

        TherapyPlan saved =
                therapyPlanRepository.save(plan);

        return therapyPlanMapper.toResponse(saved);
    }

    private String resolveVerifiedDoctorIdForMutation(String requestedDoctorId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            return requestedDoctorId;
        }
        boolean isAdmin = principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        boolean isDoctor = principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_DOCTOR".equals(a.getAuthority()));
        if (!isDoctor || isAdmin) {
            return requestedDoctorId;
        }
        String userId = principal.getUser().getId();
        var doctor = doctorRepository.findByUserId(userId)
                .orElseThrow(() -> new org.springframework.security.access.AccessDeniedException(
                        "Access Denied: Doctor profile not found."
                ));
        if (requestedDoctorId != null && !requestedDoctorId.isBlank()
                && !java.util.Objects.equals(requestedDoctorId, doctor.getId())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Access Denied: Doctors can only create therapy plans under their own profile."
            );
        }
        return doctor.getId();
    }


    // =========================================================
    // GET ALL PLANS
    // =========================================================

    @Override
    public List<TherapyPlanResponse> getAllPlans() {

        List<TherapyPlan> plans =
                therapyPlanRepository.findAll();

        /*
         * IMPORTANT:
         *
         * Recalculate status before sending plans
         * to Admin / Doctor / other consumers.
         *
         * This also fixes old plans whose stored status
         * was not updated previously.
         */
        plans.forEach(this::refreshPlanStatus);

        return plans.stream()
                .map(therapyPlanMapper::toResponse)
                .toList();
    }


    // =========================================================
    // GET MY PATIENT PLANS
    // =========================================================

    @Override
    public List<TherapyPlanResponse> getMyPlans() {

        Authentication authentication =
                SecurityContextHolder
                        .getContext()
                        .getAuthentication();

        UserPrincipal principal =
                (UserPrincipal) authentication.getPrincipal();

        String userId =
                principal.getUser().getId();

        var patient =
                patientRepository
                        .findByUserId(userId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Patient profile not found"
                                )
                        );

        List<TherapyPlan> plans =
                therapyPlanRepository
                        .findByPatientId(patient.getId());

        /*
         * Recalculate status for every plan.
         */
        plans.forEach(this::refreshPlanStatus);

        return plans.stream()
                .map(therapyPlanMapper::toResponse)
                .toList();
    }


    // =========================================================
    // GET MY DOCTOR PLANS
    // =========================================================

    @Override
    public List<TherapyPlanResponse> getMyDoctorPlans() {

        Authentication authentication =
                SecurityContextHolder
                        .getContext()
                        .getAuthentication();

        UserPrincipal principal =
                (UserPrincipal) authentication.getPrincipal();

        String userId =
                principal.getUser().getId();

        var doctor =
                doctorRepository
                        .findByUserId(userId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Doctor profile not found"
                                )
                        );

        List<TherapyPlan> plans =
                therapyPlanRepository
                        .findByDoctorId(doctor.getId());

        /*
         * Recalculate status for every plan.
         */
        plans.forEach(this::refreshPlanStatus);

        return plans.stream()
                .map(therapyPlanMapper::toResponse)
                .toList();
    }


    // =========================================================
    // GET PLAN BY ID
    // =========================================================

    @Override
    public TherapyPlanResponse getPlanById(String id) {

        TherapyPlan plan =
                therapyPlanRepository
                        .findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Therapy plan not found"
                                )
                        );

        verifyPatientOwnershipIfPatient(plan.getPatientId());

        /*
         * Recalculate status before returning.
         */
        refreshPlanStatus(plan);

        return therapyPlanMapper.toResponse(plan);
    }

    private void verifyPatientOwnershipIfPatient(String planPatientId) {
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
                .orElseThrow(() -> new org.springframework.security.access.AccessDeniedException(
                        "Access Denied: Patient profile not found."
                ));
        if (!java.util.Objects.equals(planPatientId, patient.getId())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Access Denied: You can only view your own therapy plans."
            );
        }
    }


    // =========================================================
    // UPDATE PLAN
    // =========================================================

    @Override
    public TherapyPlanResponse updatePlan(
            String id,
            TherapyPlanRequest request
    ) {

        validatePlanDates(request);

        TherapyPlan existingPlan =
                therapyPlanRepository
                        .findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Therapy plan not found"
                                )
                        );

        existingPlan.setPatientId(
                request.getPatientId()
        );

        existingPlan.setDoctorId(
                request.getDoctorId()
        );

        existingPlan.setPlanName(
                request.getPlanName()
        );

        existingPlan.setDiagnosis(
                request.getDiagnosis()
        );

        existingPlan.setStartDate(
                request.getStartDate()
        );

        existingPlan.setEndDate(
                request.getEndDate()
        );

        /*
         * Do NOT blindly trust the status coming
         * from frontend.
         *
         * Status should be derived from sessions.
         */

        existingPlan.setTherapies(
                request.getTherapies()
        );

        existingPlan.setTargetedBodyRegions(
                request.getTargetedBodyRegions()
        );

        existingPlan.setTargetedMarmaPoints(
                request.getTargetedMarmaPoints()
        );

        existingPlan.setChiefComplaints(
                request.getChiefComplaints()
        );

        existingPlan.setTreatmentObjectives(
                request.getTreatmentObjectives()
        );

        existingPlan.setClinicalNotes(
                request.getClinicalNotes()
        );

        existingPlan.setAyurvedicAssessment(
                request.getAyurvedicAssessment()
        );

        existingPlan.setDietaryRecommendations(
                request.getDietaryRecommendations()
        );

        existingPlan.setLifestyleRecommendations(
                request.getLifestyleRecommendations()
        );

        existingPlan.setSessionFrequency(
                request.getSessionFrequency()
        );

        existingPlan.setPrescribedMedicines(
                request.getPrescribedMedicines()
        );

        TherapyPlan saved =
                therapyPlanRepository.save(existingPlan);

        /*
         * Recalculate after update.
         */
        refreshPlanStatus(saved);

        return therapyPlanMapper.toResponse(saved);
    }


    // =========================================================
    // DELETE PLAN
    // =========================================================

    @Override
    public void deletePlan(String id) {

        if (!therapyPlanRepository.existsById(id)) {
            throw new RuntimeException(
                    "Therapy plan not found"
            );
        }

        therapyPlanRepository.deleteById(id);
    }


    // =========================================================
    // AUTOMATIC STATUS CALCULATION
    // =========================================================

    private void refreshPlanStatus(TherapyPlan plan) {

        if (plan == null || plan.getId() == null) {
            return;
        }

        /*
         * If the plan itself has been explicitly cancelled,
         * don't automatically change it.
         */
        if ("CANCELLED".equalsIgnoreCase(
                plan.getStatus()
        )) {
            return;
        }

        List<TherapySession> sessions =
                therapySessionRepository
                        .findByTherapyPlanId(plan.getId());

        /*
         * No sessions yet.
         */
        if (sessions == null || sessions.isEmpty()) {

            if (!"PLANNED".equalsIgnoreCase(
                    plan.getStatus()
            )) {

                plan.setStatus("PLANNED");

                therapyPlanRepository.save(plan);
            }

            return;
        }


        // =====================================================
        // CHECK COMPLETION
        // =====================================================

        boolean allCompleted =
                sessions.stream()
                        .allMatch(session ->
                                "COMPLETED".equalsIgnoreCase(
                                        session.getStatus() != null
                                                ? session.getStatus().name()
                                                : ""
                                )
                        );

        if (allCompleted) {

            if (!"COMPLETED".equalsIgnoreCase(
                    plan.getStatus()
            )) {

                plan.setStatus("COMPLETED");

                therapyPlanRepository.save(plan);
            }

            return;
        }


        // =====================================================
        // CHECK WHETHER TREATMENT HAS STARTED
        // =====================================================

        boolean treatmentStarted =
                sessions.stream()
                        .anyMatch(session -> {

                            if (session.getStatus() == null) {
                                return false;
                            }

                            String status =
                                    session.getStatus().name();

                            return "IN_PROGRESS".equalsIgnoreCase(status)
                                    || "COMPLETED".equalsIgnoreCase(status);
                        });


        if (treatmentStarted) {

            if (!"IN_PROGRESS".equalsIgnoreCase(
                    plan.getStatus()
            )) {

                plan.setStatus("IN_PROGRESS");

                therapyPlanRepository.save(plan);
            }

            return;
        }


        // =====================================================
        // OTHERWISE PLAN IS STILL PLANNED
        // =====================================================

        if (!"PLANNED".equalsIgnoreCase(
                plan.getStatus()
        )) {

            plan.setStatus("PLANNED");

            therapyPlanRepository.save(plan);
        }
    }


    // =========================================================
    // VALIDATION
    // =========================================================

    private void validatePlanDates(
            TherapyPlanRequest request
    ) {

        if (request.getStartDate() == null) {
            throw new IllegalArgumentException(
                    "Start date is required"
            );
        }

        if (request.getEndDate() == null) {
            throw new IllegalArgumentException(
                    "End date is required"
            );
        }

        if (request.getEndDate()
                .isBefore(request.getStartDate())) {

            throw new IllegalArgumentException(
                    "End date cannot be before start date"
            );
        }
    }
}