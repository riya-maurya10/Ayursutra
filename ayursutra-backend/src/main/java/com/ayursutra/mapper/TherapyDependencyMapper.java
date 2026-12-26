package com.ayursutra.mapper;

import com.ayursutra.dto.request.TherapyDependencyRequest;
import com.ayursutra.dto.response.TherapyDependencyResponse;
import com.ayursutra.entity.TherapyDependency;
import org.springframework.stereotype.Component;

@Component
public class TherapyDependencyMapper {

    public TherapyDependency toEntity(TherapyDependencyRequest request) {

        return TherapyDependency.builder()
                .therapyId(request.getTherapyId())
                .relatedTherapyId(request.getRelatedTherapyId())
                .dependencyType(request.getDependencyType())
                .minimumGapMinutes(request.getMinimumGapMinutes())
                .minimumGapDays(request.getMinimumGapDays())
                .sameDayOnly(request.getSameDayOnly())
                .scope(request.getScope())
                .mandatory(request.getMandatory())
                .protocolReference(request.getProtocolReference())
                .approvalStatus(TherapyDependency.ApprovalStatus.PENDING_APPROVAL)
                .description(request.getDescription())
                // Unapproved rules must not block scheduling until a doctor approves them
                .active(false)
                .build();
    }

    public TherapyDependencyResponse toResponse(TherapyDependency entity) {

        return TherapyDependencyResponse.builder()
                .id(entity.getId())
                .therapyId(entity.getTherapyId())
                .relatedTherapyId(entity.getRelatedTherapyId())
                .dependencyType(entity.getDependencyType())
                .minimumGapMinutes(entity.getMinimumGapMinutes())
                .minimumGapDays(entity.getMinimumGapDays())
                .sameDayOnly(entity.getSameDayOnly())
                .scope(entity.getScope())
                .mandatory(entity.getMandatory())
                .protocolReference(entity.getProtocolReference())
                .approvalStatus(entity.getApprovalStatus())
                .approvedByDoctorId(entity.getApprovedByDoctorId())
                .approvedAt(entity.getApprovedAt())
                .description(entity.getDescription())
                .active(entity.getActive())
                .build();
    }

    public void updateEntity(
            TherapyDependency entity,
            TherapyDependencyRequest request
    ) {

        entity.setTherapyId(request.getTherapyId());
        entity.setRelatedTherapyId(request.getRelatedTherapyId());
        entity.setDependencyType(request.getDependencyType());
        entity.setMinimumGapMinutes(request.getMinimumGapMinutes());
        entity.setMinimumGapDays(request.getMinimumGapDays());
        entity.setSameDayOnly(request.getSameDayOnly());
        entity.setScope(request.getScope());
        entity.setMandatory(request.getMandatory());
        entity.setProtocolReference(request.getProtocolReference());
        entity.setDescription(request.getDescription());

        // Require re-approval whenever a clinical dependency rule definition changes
        entity.setApprovalStatus(TherapyDependency.ApprovalStatus.PENDING_APPROVAL);
        entity.setApprovedByDoctorId(null);
        entity.setApprovedAt(null);
        entity.setActive(false);
    }
}
