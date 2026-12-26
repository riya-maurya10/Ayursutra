package com.ayursutra.dto.response;

import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UserResponse {

    private String id;

    private String fullName;

    private String email;

    private String phone;

    private Role role;

    private boolean enabled;

    private VerificationStatus verificationStatus;

    private String rejectionReason;

    private String clinicId;

    private String profilePictureUrl;

    private String gender;

    private java.time.LocalDate dateOfBirth;

    private String emergencyContact;

    private String bloodGroup;

    private String address;

    private java.time.LocalDateTime lastLogin;

    private java.time.LocalDateTime createdAt;

    public UserResponse(String id, String fullName, String email, String phone, Role role, boolean enabled) {
        this(id, fullName, email, phone, role, enabled, null);
    }

    public UserResponse(String id, String fullName, String email, String phone, Role role, boolean enabled,
                        VerificationStatus verificationStatus) {
        this.id = id;
        this.fullName = fullName;
        this.email = email;
        this.phone = phone;
        this.role = role;
        this.enabled = enabled;
        if (verificationStatus != null) {
            this.verificationStatus = verificationStatus;
        } else if (role == Role.PATIENT || role == Role.ADMIN || enabled) {
            this.verificationStatus = VerificationStatus.APPROVED;
        } else {
            this.verificationStatus = null;
        }
        this.clinicId = "CLINIC-MAIN";
    }
}