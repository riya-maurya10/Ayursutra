package com.ayursutra.mapper;

import com.ayursutra.dto.request.TherapyPlanRequest;
import com.ayursutra.dto.response.TherapyPlanResponse;
import com.ayursutra.entity.TherapyPlan;
import org.springframework.stereotype.Component;

@Component
public class TherapyPlanMapper {

    public TherapyPlan toEntity(TherapyPlanRequest request) {

        TherapyPlan plan = new TherapyPlan();

        plan.setPatientId(request.getPatientId());
        plan.setDoctorId(request.getDoctorId());
        plan.setPlanName(request.getPlanName());
        plan.setDiagnosis(request.getDiagnosis());
        plan.setStartDate(request.getStartDate());
        plan.setEndDate(request.getEndDate());
        plan.setStatus(
                request.getStatus() != null
                        ? request.getStatus()
                        : "PLANNED"
        );
        plan.setTherapies(request.getTherapies());
        plan.setTargetedBodyRegions(request.getTargetedBodyRegions());
        plan.setTargetedMarmaPoints(request.getTargetedMarmaPoints());
        plan.setChiefComplaints(request.getChiefComplaints());
        plan.setTreatmentObjectives(request.getTreatmentObjectives());
        plan.setClinicalNotes(request.getClinicalNotes());
        plan.setAyurvedicAssessment(request.getAyurvedicAssessment());
        plan.setDietaryRecommendations(request.getDietaryRecommendations());
        plan.setLifestyleRecommendations(request.getLifestyleRecommendations());
        plan.setSessionFrequency(request.getSessionFrequency());
        plan.setPrescribedMedicines(request.getPrescribedMedicines());

        return plan;
    }

    public TherapyPlanResponse toResponse(
            TherapyPlan plan) {

        TherapyPlanResponse response = new TherapyPlanResponse();
        response.setId(plan.getId());
        response.setPatientId(plan.getPatientId());
        response.setDoctorId(plan.getDoctorId());
        response.setPlanName(plan.getPlanName());
        response.setDiagnosis(plan.getDiagnosis());
        response.setStartDate(plan.getStartDate());
        response.setEndDate(plan.getEndDate());
        response.setStatus(plan.getStatus());
        response.setTherapies(plan.getTherapies());
        response.setTargetedBodyRegions(plan.getTargetedBodyRegions());
        response.setTargetedMarmaPoints(plan.getTargetedMarmaPoints());
        response.setChiefComplaints(plan.getChiefComplaints());
        response.setTreatmentObjectives(plan.getTreatmentObjectives());
        response.setClinicalNotes(plan.getClinicalNotes());
        response.setAyurvedicAssessment(plan.getAyurvedicAssessment());
        response.setDietaryRecommendations(plan.getDietaryRecommendations());
        response.setLifestyleRecommendations(plan.getLifestyleRecommendations());
        response.setSessionFrequency(plan.getSessionFrequency());
        response.setPrescribedMedicines(plan.getPrescribedMedicines());
        return response;
    }
}