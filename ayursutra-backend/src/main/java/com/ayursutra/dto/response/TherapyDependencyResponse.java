package com.ayursutra.dto.response;

import com.ayursutra.entity.TherapyDependency;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TherapyDependencyResponse {

    private String id;

    private String therapyId;

    private String relatedTherapyId;

    private TherapyDependency.DependencyType dependencyType;

    private Integer minimumGapMinutes;

    private Integer minimumGapDays;

    private Boolean sameDayOnly;

    private TherapyDependency.RuleScope scope;

    private Boolean mandatory;

    private String protocolReference;

    private TherapyDependency.ApprovalStatus approvalStatus;

    private String approvedByDoctorId;

    private LocalDateTime approvedAt;

    private String description;

    private Boolean active;
}
