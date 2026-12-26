package com.ayursutra.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "therapy_dependencies")
public class TherapyDependency {

    @Id
    private String id;

    private String therapyId;

    private String relatedTherapyId;

    private DependencyType dependencyType;

    private Integer minimumGapMinutes;

    private Integer minimumGapDays;

    private Boolean sameDayOnly;

    private RuleScope scope;

    private Boolean mandatory;

    private String protocolReference;

    private ApprovalStatus approvalStatus;

    private String approvedByDoctorId;

    private LocalDateTime approvedAt;

    private String description;

    private Boolean active;

    public enum DependencyType {
        BEFORE,
        AFTER,
        REQUIRES,
        CONFLICTS,
        MIN_GAP
    }

    public enum RuleScope {
        UNIVERSAL_SAFETY,
        PROTOCOL_SPECIFIC,
        PHYSICIAN_CONFIGURABLE
    }

    public enum ApprovalStatus {
        PENDING_APPROVAL,
        APPROVED,
        REJECTED
    }
}
